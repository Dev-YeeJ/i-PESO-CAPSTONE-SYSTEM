import { createElement, useState } from 'react'
import { useUnsavedEntries } from '@/hooks/useUnsavedChanges'
import UnsavedChangesBar from '@/components/common/UnsavedChangesBar'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from '@/lib/toast'
import {
  Activity, AlertTriangle, Bot, Building2, CheckCircle2, KeyRound, MessageSquareText, Plus, RefreshCw, RotateCcw, Save, Search, Send, Undo2, UserPlus, Wrench, X, XCircle,
} from 'lucide-react'
import { Button, Card, ErrorState, LoadingSkeleton } from '@/components/ui'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import PageHeader from '@/pages/admin/_components/PageHeader'
import { adminSystemSettingsService } from '@/services/systemSettingsService'
import { formatWhen, inputClass, labelClass } from '@/pages/admin/6-configuration/content/site-content/formStyles'

const SECTIONS = [
  { value: 'status', label: 'System status', icon: Activity },
  { value: 'maintenance', label: 'Maintenance', icon: Wrench },
  { value: 'registration', label: 'Registration', icon: UserPlus },
  { value: 'assistant', label: 'Assistant', icon: Bot },
  { value: 'sms', label: 'SMS', icon: MessageSquareText },
  { value: 'employer_rules', label: 'Employer rules', icon: Building2 },
]
const SETTING_SECTIONS = SECTIONS.filter((section) => section.value !== 'status')

// What a section is for, shown under its title.
const GROUP_INTROS = {
  employer_rules: 'Deadlines employers must meet, and the reminders i-PESO sends them automatically. Changes apply from the next reminder run; no one needs to send these by hand.',
}

/** A setting's default, in words, for the "Reset to default" link. */
const describeDefault = (setting) => {
  const value = setting.default
  if (setting.type === 'bool') return value ? 'on' : 'off'
  if (setting.type === 'text') return 'the original message'
  if (setting.type === 'int_list') return value?.length ? value.map((day) => describeOffset(setting.key, day)).join(', ') : 'no reminders'
  if (setting.key === 'sms.monthly_cap' && value === 0) return 'no limit'
  return String(value)
}

const isDefault = (setting, value) => JSON.stringify(value) === JSON.stringify(setting.default)

/** Case- and spacing-insensitive match on a setting's name and description. */
const matches = (setting, query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = `${setting.label} ${setting.help}`.toLowerCase()
  return words.every((word) => text.includes(word))
}

const STATUS_META = {
  ok: { icon: CheckCircle2, className: 'text-emerald-500', ring: 'border-slate-200 bg-white', label: 'Working' },
  warn: { icon: AlertTriangle, className: 'text-amber-500', ring: 'border-slate-200 bg-white', label: 'Check this' },
  error: { icon: XCircle, className: 'text-red-500', ring: 'border-slate-200 border-l-4 border-l-red-300 bg-white', label: 'Not working' },
}

/** How a reminder-day number reads to a person. */
const describeOffset = (key, day) => {
  if (key === 'placement.reminder_offsets') {
    if (day === 0) return 'on the due day'
    return day > 0 ? `${day} day${day === 1 ? '' : 's'} before` : `${-day} day${day === -1 ? '' : 's'} after (overdue)`
  }
  return day === 0 ? 'on the expiry day' : `${day} day${day === 1 ? '' : 's'} before`
}


/**
 * Configuration → System Settings: how i-PESO behaves — whether each service
 * really works, maintenance and registration switches, SMS cost control,
 * and employer deadlines. Only the system administrator can change it.
 */
export default function SystemSettingsPage() {
  const [params, setParams] = useSearchParams()
  // Sections with unsaved changes get a dot (ids are 'settings:<section>').
  const unsaved = new Set(useUnsavedEntries().map((entry) => entry.id))
  const active = SECTIONS.some((s) => s.value === params.get('section')) ? params.get('section') : 'status'
  const settings = useQuery({ queryKey: ['admin-system-settings'], queryFn: adminSystemSettingsService.list })
  const status = useQuery({ queryKey: ['admin-system-status'], queryFn: adminSystemSettingsService.status, staleTime: 30 * 1000 })
  const [search, setSearch] = useState('')
  const query = search.trim()

  const problems = status.data?.checks.filter((check) => check.status !== 'ok').length ?? 0
  const smsUsage = status.data?.checks.find((c) => c.id === 'sms')?.details
  const open = (section) => { setSearch(''); setParams(section === 'status' ? {} : { section }) }

  return (
    <div className="w-full space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="System Settings"
        subtitle="How i-PESO behaves: whether each service is working, maintenance, registration, the assistant, SMS limits and employer deadlines. API keys stay in the server's .env file and never appear here."
      />

      {settings.data && <SettingsSummary settings={settings.data.settings} smsUsage={smsUsage} onOpen={open} />}

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-6 lg:self-start">
          <label className="relative mb-3 block">
            <span className="sr-only">Search settings</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search settings"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/15"
            />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:pb-0">
            {SECTIONS.map((section) => {
              const selected = !query && section.value === active
              return (
                <button
                  key={section.value}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => open(section.value)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-bold transition ${
                    selected ? 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-200' : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 lg:border-transparent lg:bg-transparent lg:hover:bg-white/70'
                  }`}
                >
                  {createElement(section.icon, { className: 'h-4 w-4 shrink-0', 'aria-hidden': true })}
                  <span className="flex-1 whitespace-nowrap">{section.label}</span>
                  {unsaved.has(`settings:${section.value}`) && (<><span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" title="Unsaved changes" aria-hidden="true" /><span className="sr-only">(unsaved changes)</span></>)}
                  {section.value === 'status' && problems > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700`} aria-label={`${problems} to check`}>{problems}</span>
                  )}
                </button>
              )
            })}
          </div>
        </nav>

        <section aria-label={SECTIONS.find((s) => s.value === active)?.label} className="min-w-0 space-y-4">
          {settings.isLoading ? (
            <LoadingSkeleton variant="card" rows={4} />
          ) : settings.isError ? (
            <ErrorState onRetry={() => settings.refetch()} />
          ) : (
            <>
              {!settings.data.can_edit && (
                <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  You can view these settings. Only the system administrator (PESO Office Manager) can change them or send test messages.
                </div>
              )}
              {query ? (
                <SearchResults query={query} data={settings.data} smsUsage={smsUsage} />
              ) : active === 'status' ? (
                <StatusPanel status={status} canEdit={settings.data.can_edit} />
              ) : (
                <SettingsGroup
                  key={active}
                  group={active}
                  title={settings.data.groups[active]}
                  settings={settings.data.settings.filter((s) => s.group === active)}
                  canEdit={settings.data.can_edit}
                  smsUsage={smsUsage}
                />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}

// ── At a glance and search ─────────────────────────────────────────────

/** The switches people ask about most, readable at a glance; each opens its section. */
function SettingsSummary({ settings, smsUsage, onOpen }) {
  const value = (key) => settings.find((s) => s.key === key)?.value
  const cap = Number(value('sms.monthly_cap') ?? 0)
  const sent = Number(smsUsage?.['Sent this month'] ?? 0)
  const items = [
    { section: 'maintenance', label: 'Maintenance', text: value('maintenance.enabled') ? 'On, portal closed' : 'Off', alert: Boolean(value('maintenance.enabled')) },
    { section: 'registration', label: 'Job seeker sign-ups', text: value('registration.seekers_open') === false ? 'Paused' : 'Open', alert: value('registration.seekers_open') === false },
    { section: 'registration', label: 'Employer sign-ups', text: value('registration.employers_open') === false ? 'Paused' : 'Open', alert: value('registration.employers_open') === false },
    { section: 'assistant', label: 'Assistant', text: value('chatbot.enabled') === false ? 'Off' : 'On', alert: value('chatbot.enabled') === false },
    {
      section: 'sms',
      label: 'SMS this month',
      text: value('sms.enabled') === false ? 'Sending off' : `${sent}${cap > 0 ? ` of ${cap}` : ' sent'}`,
      alert: value('sms.enabled') === false || (cap > 0 && sent >= cap),
    },
  ]

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-label="Settings at a glance">
      {items.map((item) => (
        <li key={item.label}>
          <button
            type="button"
            onClick={() => onOpen(item.section)}
            className={`flex h-full w-full flex-col rounded-2xl border px-4 py-3 text-left transition hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy/30 ${item.alert ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}
          >
            <span className="text-xs font-bold text-slate-500">{item.label}</span>
            <span className={`mt-0.5 text-sm font-bold ${item.alert ? 'text-amber-900' : 'text-slate-950'}`}>{item.text}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Settings whose name or description matches the search, still editable, grouped by section. */
function SearchResults({ query, data, smsUsage }) {
  const groups = SETTING_SECTIONS
    .map((section) => ({ ...section, settings: data.settings.filter((s) => s.group === section.value && matches(s, query)) }))
    .filter((group) => group.settings.length)

  if (!groups.length) {
    return (
      <Card>
        <p className="text-sm text-slate-600">No settings match “{query}”. Try a word like “maintenance”, “SMS” or “reminder”.</p>
      </Card>
    )
  }

  return groups.map((group) => (
    <SettingsGroup
      key={`search-${group.value}-${query}`}
      group={group.value}
      title={data.groups[group.value]}
      settings={group.settings}
      canEdit={data.can_edit}
      smsUsage={smsUsage}
    />
  ))
}

// ── System status ──────────────────────────────────────────────────────

function StatusPanel({ status, canEdit }) {
  const [smsOpen, setSmsOpen] = useState(false)
  const run = (fn) => ({
    mutationFn: fn,
    onSuccess: (data) => toast.success(data.message, { duration: 7000 }),
    onError: (error) => toast.error(error?.response?.data?.errors?.phone?.[0] ?? error?.response?.data?.message ?? 'The test could not run.', { duration: 7000 }),
  })
  const testEmail = useMutation(run(adminSystemSettingsService.testEmail))
  const testAi = useMutation(run(adminSystemSettingsService.testAi))

  if (status.isLoading) return <LoadingSkeleton variant="card" rows={5} />
  if (status.isError) return <ErrorState onRetry={() => status.refetch()} />

  const { checks, overall, checked_at: checkedAt } = status.data
  const overallText = {
    ok: 'Everything is working.',
    warn: 'Working, with some things to check.',
    error: 'Something important is not working.',
  }[overall]

  const testButton = (check) => {
    if (!canEdit || !check.test) return null
    if (check.test === 'email') return <Button size="sm" variant="outline" icon={Send} loading={testEmail.isPending} onClick={() => testEmail.mutate()}>Send me a test email</Button>
    if (check.test === 'ai') return <Button size="sm" variant="outline" icon={Send} loading={testAi.isPending} onClick={() => testAi.mutate()}>Test the AI</Button>
    if (check.test === 'sms') return <Button size="sm" variant="outline" icon={Send} onClick={() => setSmsOpen(true)}>Send a test SMS</Button>
    return null
  }

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {createElement(STATUS_META[overall].icon, { className: `h-8 w-8 ${STATUS_META[overall].className}`, 'aria-hidden': true })}
            <div>
              <p className="text-lg font-bold text-slate-950">{overallText}</p>
              <p className="text-xs text-slate-500">Checked {formatWhen(checkedAt)}</p>
            </div>
          </div>
          <Button size="sm" variant="ghost" icon={RefreshCw} loading={status.isFetching} onClick={() => status.refetch()}>Check again</Button>
        </div>
      </Card>

      <ul className="space-y-3" aria-label="Service checks">
        {checks.map((check) => {
          const meta = STATUS_META[check.status]
          const details = Object.entries(check.details ?? {}).filter(([, value]) => value !== null && value !== '')
          return (
            <li key={check.id} className={`rounded-2xl border p-4 ${meta.ring}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                {createElement(meta.icon, { className: `mt-0.5 h-5 w-5 shrink-0 ${meta.className}`, 'aria-label': meta.label })}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-950">{check.label}</p>
                  <p className="mt-0.5 text-sm text-slate-700">{check.summary}</p>
                  {check.fix && <p className="mt-1 text-xs text-slate-600"><strong>How to fix:</strong> {check.fix}</p>}
                  {details.length > 0 && (
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      {details.map(([key, value]) => (
                        <div key={key} className="flex gap-1">
                          <dt>{key}:</dt>
                          <dd className="font-semibold text-slate-700">{/^\d{4}-\d{2}-\d{2}T/.test(String(value)) ? formatWhen(value) : String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
                <div className="shrink-0">{testButton(check)}</div>
              </div>
            </li>
          )
        })}
      </ul>

      <TestSmsDialog open={smsOpen} onOpenChange={setSmsOpen} />
    </>
  )
}

function TestSmsDialog({ open, onOpenChange }) {
  const [phone, setPhone] = useState('')
  const send = useMutation({
    mutationFn: () => adminSystemSettingsService.testSms(phone.trim()),
    onSuccess: (data) => { toast.success(data.message, { duration: 7000 }); onOpenChange(false) },
    onError: (error) => toast.error(error?.response?.data?.errors?.phone?.[0] ?? error?.response?.data?.message ?? 'The test SMS could not be sent.', { duration: 7000 }),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Send a test SMS</DialogTitle>
          <DialogDescription>A short test message goes to this number. When SMS is live it uses one UniSMS credit.</DialogDescription>
        </DialogHeader>
        <label className="block">
          <span className={labelClass}>Mobile number</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="09171234567" aria-label="Mobile number" className={inputClass} />
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={send.isPending}>Cancel</Button>
          <Button variant="navy" icon={Send} loading={send.isPending} disabled={phone.trim().length < 11} onClick={() => send.mutate()}>Send test</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Editable groups ────────────────────────────────────────────────────

function SettingsGroup({ group, title, settings, canEdit, smsUsage }) {
  const queryClient = useQueryClient()
  const initial = Object.fromEntries(settings.map((s) => [s.key, s.value]))
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [confirmMaintenance, setConfirmMaintenance] = useState(false)

  // Switches save on their own; only text, numbers and day lists wait for Save.
  const typed = settings.filter((s) => s.type !== 'bool')
  const changed = typed.filter((s) => JSON.stringify(form[s.key]) !== JSON.stringify(initial[s.key]))
  useUnsavedChanges(`settings:${group}`, changed.length, `${title} settings`)
  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
    if (errors[`values.${key}`]) setErrors((current) => ({ ...current, [`values.${key}`]: undefined }))
  }

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-system-settings'] })
    queryClient.invalidateQueries({ queryKey: ['admin-system-status'] })
    queryClient.invalidateQueries({ queryKey: ['system-status'] })
  }
  const showErrors = (error) => {
    if (error?.response?.data?.errors) setErrors(Object.fromEntries(Object.entries(error.response.data.errors).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])))
    toast.error(error?.response?.data?.message ?? 'Could not save the settings.')
  }

  const save = useMutation({
    mutationFn: () => adminSystemSettingsService.save(Object.fromEntries(changed.map((s) => [s.key, form[s.key]]))),
    onSuccess: (data) => { toast.success(data.message); refresh() },
    onError: showErrors,
  })

  const reset = useMutation({
    mutationFn: (key) => adminSystemSettingsService.reset(key),
    onSuccess: (data, key) => {
      setForm((current) => ({ ...current, [key]: data.value }))
      setErrors((current) => ({ ...current, [`values.${key}`]: undefined }))
      toast.success(data.message)
      refresh()
    },
    onError: (error) => toast.error(error?.response?.data?.message ?? 'Could not reset the setting.'),
  })

  const flip = useMutation({
    mutationFn: ({ key, value }) => adminSystemSettingsService.save({ [key]: value }),
    onSuccess: (_, { key, value }) => {
      const label = settings.find((s) => s.key === key)?.label ?? 'Setting'
      toast.success(`${label}: ${value ? 'on' : 'off'}.`)
      refresh()
    },
    onError: (error, { key, value }) => {
      setForm((current) => ({ ...current, [key]: !value })) // put the switch back
      showErrors(error)
    },
  })

  const toggle = (setting, value) => {
    if (setting.key === 'maintenance.enabled' && value) {
      setConfirmMaintenance(true)
      return
    }
    set(setting.key, value)
    flip.mutate({ key: setting.key, value })
  }

  const renderSetting = (setting) => (
    <SettingField
      key={setting.key}
      setting={setting}
      value={form[setting.key]}
      onChange={(value) => (setting.type === 'bool' ? toggle(setting, value) : set(setting.key, value))}
      error={errors[`values.${setting.key}`]}
      disabled={!canEdit || (setting.key.startsWith('sms.types.') && !form['sms.enabled'])}
      extra={setting.key === 'sms.monthly_cap' && smsUsage ? `Sent so far this month: ${smsUsage['Sent this month'] ?? 0}.` : null}
      // Offered when the saved value differs from the default; unsaved edits are discarded instead.
      onReset={canEdit && !isDefault(setting, setting.value) && JSON.stringify(form[setting.key]) === JSON.stringify(initial[setting.key])
        ? () => reset.mutate(setting.key)
        : null}
      resetting={reset.isPending && reset.variables === setting.key}
    />
  )

  const smsTypeKeys = settings.filter((s) => s.key.startsWith('sms.types.'))

  return (
    <Card>
      <h2 className="text-lg font-bold text-slate-950">{title}</h2>
      {GROUP_INTROS[group] && <p className="mt-1 text-sm text-slate-600">{GROUP_INTROS[group]}</p>}
      {canEdit && <p className="mt-1 text-xs text-slate-500">Switches apply as soon as you flip them.</p>}
      <div className="mt-2 divide-y divide-slate-100">
        {group === 'sms' ? (
          <>
            {settings.filter((s) => s.key === 'sms.enabled').map(renderSetting)}
            <div className="py-4">
              <p className={labelClass}>Which messages may be sent</p>
              <div className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">{smsTypeKeys.map(renderSetting)}</div>
            </div>
            {settings.filter((s) => s.key === 'sms.monthly_cap').map(renderSetting)}
          </>
        ) : (
          settings.map(renderSetting)
        )}
      </div>

      {canEdit && typed.length > 0 && (
        <UnsavedChangesBar count={changed.length}>
          <div className="flex flex-wrap gap-2">
            {changed.length > 0 && <Button variant="ghost" size="sm" icon={Undo2} onClick={() => { setForm((current) => ({ ...current, ...Object.fromEntries(typed.map((s) => [s.key, initial[s.key]])) })); setErrors({}) }}>Discard</Button>}
            <Button variant="navy" icon={Save} loading={save.isPending} disabled={changed.length === 0} onClick={() => save.mutate()}>Save</Button>
          </div>
        </UnsavedChangesBar>
      )}

      <Dialog open={confirmMaintenance} onOpenChange={setConfirmMaintenance}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Turn on maintenance mode?</DialogTitle>
            <DialogDescription>
              Job seekers, employers and visitors will only see this message until you turn it off. PESO staff can keep working.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">{form['maintenance.message']}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmMaintenance(false)}>Cancel</Button>
            <Button
              variant="navy"
              loading={flip.isPending}
              onClick={() => {
                set('maintenance.enabled', true)
                flip.mutate({ key: 'maintenance.enabled', value: true }, { onSettled: () => setConfirmMaintenance(false) })
              }}
            >
              Turn on maintenance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function SettingField({ setting, value, onChange, error, disabled, extra, onReset, resetting }) {
  const meta = setting.updated_at ? `Changed ${formatWhen(setting.updated_at)}${setting.updated_by ? ` by ${setting.updated_by}` : ''}` : null
  const id = `setting-${setting.key.replace(/\W/g, '-')}`
  const resetLink = onReset ? (
    <button
      type="button"
      onClick={onReset}
      disabled={resetting}
      className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-brand-navy hover:underline disabled:opacity-50"
      aria-label={`Reset ${setting.label} to its default (${describeDefault(setting)})`}
    >
      <RotateCcw className="h-3 w-3" aria-hidden="true" /> Reset to default ({describeDefault(setting)})
    </button>
  ) : null

  if (setting.type === 'bool') {
    return (
      <div className="flex items-start justify-between gap-4 py-4">
        <div className="min-w-0">
          <p id={`${id}-label`} className="text-sm font-bold text-slate-950">{setting.label}</p>
          <p className="mt-0.5 text-xs text-slate-600">{setting.help}</p>
          {meta && <p className="mt-1 text-[11px] text-slate-400">{meta}</p>}
          {resetLink}
          {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(value)}
          aria-labelledby={`${id}-label`}
          disabled={disabled}
          onClick={() => onChange(!value)}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${value ? 'bg-slate-700' : 'bg-slate-300'}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${value ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      </div>
    )
  }

  return (
    <div className="py-4">
      <label htmlFor={id} className="text-sm font-bold text-slate-950">{setting.label}</label>
      <p className="mt-0.5 text-xs text-slate-600">{setting.help}</p>
      {setting.type === 'text' && (
        <>
          <textarea id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value.slice(0, setting.max))} disabled={disabled} rows={2} className={inputClass} />
          <p className="mt-1 text-right text-xs tabular-nums text-slate-400">{(value ?? '').length}/{setting.max}</p>
        </>
      )}
      {setting.type === 'int' && (
        <input id={id} type="number" inputMode="numeric" min={setting.min} max={setting.max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} disabled={disabled} className={`${inputClass} max-w-[10rem]`} />
      )}
      {setting.type === 'int_list' && <DayListEditor id={id} setting={setting} value={value ?? []} onChange={onChange} disabled={disabled} />}
      {extra && <p className="mt-1 text-xs font-semibold text-slate-600">{extra}</p>}
      {meta && <p className="mt-1 text-[11px] text-slate-400">{meta}</p>}
      {resetLink}
      {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  )
}

/** Reminder days as removable chips, each read out in words ("3 days before"). */
function DayListEditor({ id, setting, value, onChange, disabled }) {
  const [draft, setDraft] = useState('')
  const number = Number(draft)
  const valid = draft !== '' && Number.isInteger(number) && number >= setting.min && number <= setting.max && !value.includes(number)
  const full = value.length >= setting.max_items

  const add = () => {
    if (!valid || full) return
    onChange([...value, number].sort((a, b) => b - a))
    setDraft('')
  }

  return (
    <div className="mt-2">
      <ul className="flex flex-wrap gap-2" aria-label={`${setting.label} days`}>
        {value.length === 0 && <li className="text-xs text-slate-500">No reminders.</li>}
        {value.map((day) => (
          <li key={day} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5 text-xs font-bold text-slate-800">
            {describeOffset(setting.key, day)}
            {!disabled && (
              <button type="button" onClick={() => onChange(value.filter((d) => d !== day))} aria-label={`Remove ${describeOffset(setting.key, day)}`} className="rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-red-600">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!disabled && !full && (
        <div className="mt-2 flex items-center gap-2">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={setting.min}
            max={setting.max}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
            placeholder="Days"
            aria-label={`Add a day to ${setting.label}`}
            className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-navy focus:outline-none"
          />
          <Button size="sm" variant="outline" icon={Plus} disabled={!valid} onClick={add}>Add</Button>
          {draft !== '' && valid && <span className="text-xs text-slate-500">= {describeOffset(setting.key, number)}</span>}
        </div>
      )}
      <p className="mt-1 text-[11px] text-slate-400">Up to {setting.max_items} reminders, from {describeOffset(setting.key, setting.max)} to {describeOffset(setting.key, setting.min)}.</p>
    </div>
  )
}
