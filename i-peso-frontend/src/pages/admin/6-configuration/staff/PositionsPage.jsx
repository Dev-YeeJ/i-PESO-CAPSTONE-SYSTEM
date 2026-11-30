import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import toast from '@/lib/toast'
import { Badge, Button, Card, ConfirmDialog, ErrorState, LoadingSkeleton } from '@/components/ui'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import PageHeader from '@/pages/admin/_components/PageHeader'
import { staffService } from '@/services/staffService'
import { useAuthStore } from '@/stores/authStore'
import { isSystemAdministrator } from '@/utils/adminAccess'
import { errorMessage, fieldErrorsFrom } from './staffDisplay'

const POSITIONS_KEY = ['admin', 'positions']
const OFFICE_MANAGER = 'peso_office_manager'

/**
 * Position Management: the office's staff positions (what a person *is* on the org
 * chart). The system administrator adds, renames and removes them; everyone with
 * Configuration access can look. Picking a position when adding staff pre-selects
 * its default access role.
 */
export default function PositionsPage() {
  const user = useAuthStore((state) => state.user)
  const canEdit = isSystemAdministrator(user)
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(null) // null | 'new' | a position
  const [removing, setRemoving] = useState(null)

  const { data, isLoading, error, refetch } = useQuery({ queryKey: POSITIONS_KEY, queryFn: staffService.getPositions })
  const positions = data?.data ?? []
  const roles = data?.roles ?? []
  const roleName = (slug) => roles.find((role) => role.slug === slug)?.name ?? slug ?? '—'
  const positionName = (value) => positions.find((position) => position.value === value)?.label ?? '—'

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: POSITIONS_KEY })
    queryClient.invalidateQueries({ queryKey: ['admin', 'staff'] })
  }

  const remove = useMutation({
    mutationFn: (value) => staffService.deletePosition(value),
    onSuccess: (res) => { toast.success(res.message); setRemoving(null); refresh() },
    onError: (err) => { toast.error(errorMessage(err, 'The position could not be removed.')); setRemoving(null) },
  })

  return (
    <div className="portal-page">
      <PageHeader
        title="Positions"
        subtitle="The positions on the office's organizational chart. When you add a staff member, their position sets their default access role."
        eyebrow="Configuration"
        actions={canEdit ? [{ label: 'Add position', icon: Plus, variant: 'primary', onClick: () => setEditing('new') }] : []}
      />

      {!canEdit && (
        <p className="mt-4 rounded-lg border border-[#c4d9f7] bg-[#e8f0fc] px-4 py-3 text-sm text-brand-navy">
          You can view positions here. Only the system administrator can change them.
        </p>
      )}

      {isLoading ? (
        <div className="mt-6"><LoadingSkeleton variant="card" rows={4} /></div>
      ) : error ? (
        <div className="mt-6"><ErrorState description="Positions could not be loaded." onRetry={refetch} error={error} /></div>
      ) : (
        <Card padding="none" className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Default access role</th>
                <th className="px-4 py-3">Reports to</th>
                <th className="px-4 py-3 text-right">Staff</th>
                {canEdit && <th className="px-4 py-3"><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {positions.map((position) => (
                <tr key={position.value} className="align-top">
                  <td className="px-4 py-3">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      {position.label}
                      {position.is_system && <Badge variant="info" icon={false}>Built-in</Badge>}
                    </p>
                    {position.title && position.title !== position.label && <p className="mt-0.5 text-xs text-slate-500">{position.title}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{roleName(position.default_role)}</td>
                  <td className="px-4 py-3 text-slate-700">{position.reports_to ? positionName(position.reports_to) : 'Head of the office'}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{position.staff_count}</td>
                  {canEdit && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" icon={Pencil} onClick={() => setEditing(position)} aria-label={`Edit ${position.label}`}>Edit</Button>
                        {!position.is_system && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Trash2}
                            className="text-red-700 hover:bg-red-50"
                            disabled={position.staff_count > 0}
                            title={position.staff_count > 0 ? 'Move its staff to another position first' : undefined}
                            onClick={() => setRemoving(position)}
                            aria-label={`Remove ${position.label}`}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <PositionFormDialog
          position={editing === 'new' ? null : editing}
          positions={positions}
          roles={roles}
          onClose={() => setEditing(null)}
          onSaved={(res) => { toast.success(res.message); setEditing(null); refresh() }}
        />
      )}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && !remove.isPending && setRemoving(null)}
        title={`Remove ${removing?.label ?? 'this position'}?`}
        description="It will no longer appear when adding staff or on the org chart."
        confirmLabel="Remove position"
        busy={remove.isPending}
        onConfirm={() => remove.mutate(removing.value)}
      />
    </div>
  )
}

function PositionFormDialog({ position, positions, roles, onClose, onSaved }) {
  const isNew = !position
  const isOfficeManager = position?.value === OFFICE_MANAGER
  const [form, setForm] = useState({
    label: position?.label ?? '',
    title: position?.title && position.title !== position.label ? position.title : '',
    default_role: position?.default_role ?? '',
    reports_to: position?.reports_to ?? OFFICE_MANAGER,
  })
  const [errors, setErrors] = useState({})
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  // Only the Office Manager is the system administrator, so that role isn't offered elsewhere.
  const roleChoices = isOfficeManager ? roles.filter((role) => role.slug === 'administrator') : roles.filter((role) => role.slug !== 'administrator')
  const reportChoices = positions.filter((item) => item.value !== position?.value)

  const save = useMutation({
    mutationFn: () => {
      const payload = { label: form.label.trim(), title: form.title.trim(), default_role: form.default_role, reports_to: isOfficeManager ? null : form.reports_to }
      return isNew ? staffService.createPosition(payload) : staffService.updatePosition(position.value, payload)
    },
    onSuccess: onSaved,
    onError: (err) => {
      const fields = fieldErrorsFrom(err)
      setErrors(Object.keys(fields).length ? fields : { form: errorMessage(err, 'The position could not be saved.') })
    },
  })

  const submit = (event) => {
    event.preventDefault()
    const next = {}
    if (!form.label.trim()) next.label = 'Enter the position name.'
    if (!form.default_role) next.default_role = 'Choose a default access role.'
    setErrors(next)
    if (!Object.keys(next).length) save.mutate()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add position' : `Edit ${position.label}`}</DialogTitle>
          <DialogDescription>New staff given this position start with its default access role. You can change what each role can open under Duties and responsibilities.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          {errors.form && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</p>}
          <Field label="Position name" required error={errors.label} htmlFor="position-label">
            <input id="position-label" value={form.label} onChange={set('label')} maxLength={100} className={inputClass(errors.label)} />
          </Field>
          <Field label="Full title" hint="As written on the organizational chart. Leave blank to use the position name." error={errors.title} htmlFor="position-title">
            <input id="position-title" value={form.title} onChange={set('title')} maxLength={255} className={inputClass(errors.title)} />
          </Field>
          <Field label="Default access role" required error={errors.default_role} htmlFor="position-role">
            <select id="position-role" value={form.default_role} onChange={set('default_role')} className={inputClass(errors.default_role)}>
              <option value="" disabled>Choose a role…</option>
              {roleChoices.map((role) => <option key={role.slug} value={role.slug}>{role.name}</option>)}
            </select>
          </Field>
          {!isOfficeManager && (
            <Field label="Reports to" error={errors.reports_to} htmlFor="position-reports-to">
              <select id="position-reports-to" value={form.reports_to ?? ''} onChange={set('reports_to')} className={inputClass(errors.reports_to)}>
                {reportChoices.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
            <Button type="submit" variant="navy" loading={save.isPending}>{isNew ? 'Add position' : 'Save changes'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const inputClass = (error) =>
  `mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition focus:outline-none focus:ring-2 focus:ring-brand-navy/20 ${error ? 'border-red-400' : 'border-slate-300 focus:border-brand-navy'}`

function Field({ label, required, hint, error, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-slate-700">
        {label}{required && <span className="text-red-600"> *</span>}
      </label>
      {children}
      {error
        ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>
        : hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </div>
  )
}
