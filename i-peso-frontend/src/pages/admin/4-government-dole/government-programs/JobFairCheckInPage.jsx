import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Html5Qrcode } from 'html5-qrcode'
import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Clock3, Search, XCircle, Eye, FileText, FileSpreadsheet, SwitchCamera, UserPlus, RefreshCw, Users } from 'lucide-react'
import { useReportPreview } from '@/hooks/useReportPreview'
import toast from '@/lib/toast'
import { AlertBox, Badge, Button, Card } from '@/components/ui'
import PageHeader from '@/pages/admin/_components/PageHeader'
import { adminService } from '@/services/adminService'
import { useAuthStore } from '@/stores/authStore'
import { canManage } from '@/utils/adminAccess'

const QR_ELEMENT_ID = 'job-fair-qr-reader'
const emptyWalkIn = { guest_name: '', guest_mobile_number: '', guest_email: '', guest_educ_attainment: '', guest_preferred_job: '' }
const MotionDiv = motion.div

function formatTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDateTime(iso) {
  if (!iso) return 'Not yet registered'
  return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function AttendeeCard({ attendee }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-lg font-bold text-slate-950">{attendee.name || 'Unnamed seeker'}</p>
        <p className="text-sm text-slate-600">{attendee.mobile_number || 'No mobile number on file'} {attendee.email ? `· ${attendee.email}` : ''}</p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
        {attendee.educ_attainment && <span className="rounded-full bg-slate-100 px-2.5 py-1">{attendee.educ_attainment}</span>}
        {attendee.employment_status && <span className="rounded-full bg-slate-100 px-2.5 py-1">{attendee.employment_status}</span>}
        {attendee.preferred_job && <span className="rounded-full bg-slate-100 px-2.5 py-1">Prefers: {attendee.preferred_job}</span>}
        {attendee.is_guest && <span className="rounded-full bg-[#e8f0fc] px-2.5 py-1 text-brand-navy">Walk-in</span>}
      </div>
      {attendee.skills?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {attendee.skills.slice(0, 6).map((skill) => (
            <span key={skill} className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">{skill}</span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function JobFairCheckInPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const canAct = canManage(user, 'government_dole')
  const lockedRef = useRef(false)
  const checkInRef = useRef(() => {})
  const [cameraError, setCameraError] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [result, setResult] = useState(null)
  const [counts, setCounts] = useState({ attendance: 0, rsvps: 0 })
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [walkIn, setWalkIn] = useState(emptyWalkIn)
  const [encoding, setEncoding] = useState(false)
  const [facingMode, setFacingMode] = useState('environment')
  const [roster, setRoster] = useState([])
  const [rosterFilter, setRosterFilter] = useState('all')
  const [rosterSearch, setRosterSearch] = useState('')
  const [rosterLoading, setRosterLoading] = useState(true)
  const [showManualRecord, setShowManualRecord] = useState(false)

  const refreshCounts = useCallback(async () => {
    try {
      const fair = await adminService.getJobFairDetail(id)
      setCounts({ attendance: fair?.metrics?.attendance ?? 0, rsvps: fair?.metrics?.seekers_rsvped ?? 0 })
    } catch {
      // Non-critical — scanning still works even if the counter can't refresh.
    }
  }, [id])

  const refreshRoster = useCallback(async () => {
    setRosterLoading(true)
    try {
      const { data } = await adminService.searchJobFairAttendees(id, rosterSearch.trim())
      setRoster(data ?? [])
    } catch {
      setRoster([])
    } finally {
      setRosterLoading(false)
    }
  }, [id, rosterSearch])

  useEffect(() => { refreshCounts() }, [refreshCounts])
  useEffect(() => {
    const timeout = setTimeout(refreshRoster, 250)
    return () => clearTimeout(timeout)
  }, [refreshRoster])

  // Other staff may be checking people in from a different phone at the same
  // time — poll so the counter reflects the whole desk, not just this device.
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') refreshCounts()
    }, 8000)
    return () => clearInterval(interval)
  }, [refreshCounts])

  const checkIn = useCallback(async (payload) => {
    if (!canAct || lockedRef.current) return
    lockedRef.current = true
    setLookupError('')
    try {
      const data = await adminService.checkInJobFairAttendee(id, payload)
      setResult({ kind: data.status, attendee: data.attendee })
      refreshCounts()
      refreshRoster()
    } catch (e) {
      if (e.response?.status === 404) {
        setResult({ kind: 'not_found' })
        lockedRef.current = false
      } else {
        setLookupError(e.response?.data?.message ?? 'Registration failed.')
        lockedRef.current = false
      }
    }
  }, [canAct, id, refreshCounts, refreshRoster])

  useEffect(() => { checkInRef.current = checkIn }, [checkIn])

  const scanNext = () => {
    setResult(null)
    setLookupError('')
    setSearch('')
    setSearchResults([])
    setWalkIn(emptyWalkIn)
    lockedRef.current = false
  }

  const encodeWalkIn = async (e) => {
    e.preventDefault()
    if (!canAct || encoding || !walkIn.guest_name.trim()) return
    setEncoding(true)
    setLookupError('')
    try {
      const data = await adminService.encodeJobFairWalkIn(id, walkIn)
      setResult({ kind: data.status, attendee: data.attendee })
      refreshCounts()
      refreshRoster()
    } catch (e2) {
      setLookupError(Object.values(e2.response?.data?.errors ?? {}).flat().join(' ') || e2.response?.data?.message || 'Could not encode this registration.')
    } finally {
      setEncoding(false)
    }
  }

  const visibleRoster = roster.filter((attendee) => (
    rosterFilter === 'all'
      || (rosterFilter === 'checked_in' && attendee.is_attended)
      || (rosterFilter === 'pre_registered' && !attendee.is_attended)
  ))

  useEffect(() => {
    if (!canAct) return undefined

    const scanner = new Html5Qrcode(QR_ELEMENT_ID)
    scanner.start(
      { facingMode },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText) => {
        if (lockedRef.current) return
        checkInRef.current({ qr_code_uuid: decodedText })
      },
      () => {}, // per-frame decode misses are normal while framing the QR — ignore
    ).catch(() => {
      setCameraError('Could not access the camera. Allow camera permission for this site, or use manual search below.')
    })

    return () => {
      scanner.stop().then(() => scanner.clear()).catch(() => {})
    }
  }, [canAct, facingMode])

  useEffect(() => {
    if (!search.trim()) {
      setSearchResults([])
      return
    }
    const timeout = setTimeout(async () => {
      setSearching(true)
      try {
        const { data } = await adminService.searchJobFairAttendees(id, search.trim())
        setSearchResults(data)
      } catch {
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(timeout)
  }, [search, id])

  const { openPreview, previewDialog } = useReportPreview()

  const blobDownload = async (work, filename) => {
    try {
      const blob = await work()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = filename; link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e.response?.data?.message ?? 'Download failed.')
    }
  }

  if (!canAct) {
    return (
      <div className="portal-page">
        <PageHeader title="Attendance desk" eyebrow="Government & DOLE" actions={[{ label: 'Back to event', onClick: () => navigate(`/admin/job-fairs/${id}`), variant: 'secondary' }]} />
        <Card className="mt-6">
          <p className="text-sm font-bold text-slate-900">Full access is required to record attendance.</p>
          <p className="mt-1 text-sm text-slate-600">Your role can view event details but cannot check in attendees or add walk-ins.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="portal-page">
      {previewDialog}
      <PageHeader
        title="Scan Attendance"
        subtitle="Scan a seeker's digital pass to verify pre-registration and mark attendance."
        eyebrow="Info Desk"
        actions={[
          { label: 'Preview PDF', icon: Eye, variant: 'outline', onClick: () => openPreview({ title: 'Attendance (PDF)', filename: `job-fair-attendance-${id}.pdf`, load: () => adminService.downloadJobFairAttendancePdf(id) }) },
          { label: 'PDF', icon: FileText, variant: 'outline', onClick: () => blobDownload(() => adminService.downloadJobFairAttendancePdf(id), `job-fair-attendance-${id}.pdf`) },
          { label: 'Preview CSV', icon: Eye, variant: 'outline', onClick: () => openPreview({ title: 'Attendance (CSV)', filename: `job-fair-attendance-${id}.csv`, load: () => adminService.downloadJobFairAttendanceExcel(id) }) },
          { label: 'CSV', icon: FileSpreadsheet, variant: 'outline', onClick: () => blobDownload(() => adminService.downloadJobFairAttendanceExcel(id), `job-fair-attendance-${id}.csv`) },
          { label: 'Back to event', onClick: () => navigate(`/admin/job-fairs/${id}`), variant: 'secondary' }
        ]}
      />

      <section className="grid grid-cols-2 gap-3">
        <Card padding="sm">
          <p className="text-2xl font-bold text-slate-950">{counts.attendance}</p>
          <p className="text-xs font-bold text-slate-500">Registered</p>
        </Card>
        <Card padding="sm">
          <p className="text-2xl font-bold text-slate-950">{counts.rsvps}</p>
          <p className="text-xs font-bold text-slate-500">Pre-registered</p>
        </Card>
      </section>

      <Card className="border-[#c4d9f7] bg-[#e8f0fc]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-2.5 text-brand-navy shadow-sm"><Users className="h-5 w-5" /></span>
            <div>
              <p className="font-bold text-slate-950">Attendance desk</p>
              <p className="text-sm text-slate-600">Live roster of everyone pre-registered for this event.</p>
            </div>
          </div>
          <Button variant="outline" icon={UserPlus} onClick={() => setShowManualRecord((open) => !open)}>
            {showManualRecord ? 'Close manual record' : 'Add manual record'}
          </Button>
        </div>
        {showManualRecord && (
          <form onSubmit={encodeWalkIn} className="mt-4 grid gap-2 border-t border-[#c4d9f7] pt-4 sm:grid-cols-2">
            <input required value={walkIn.guest_name} onChange={(e) => setWalkIn((w) => ({ ...w, guest_name: e.target.value }))} placeholder="Full name *" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
            <input value={walkIn.guest_mobile_number} onChange={(e) => setWalkIn((w) => ({ ...w, guest_mobile_number: e.target.value }))} placeholder="Mobile number" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
            <input value={walkIn.guest_email} onChange={(e) => setWalkIn((w) => ({ ...w, guest_email: e.target.value }))} placeholder="Email address" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
            <input value={walkIn.guest_preferred_job} onChange={(e) => setWalkIn((w) => ({ ...w, guest_preferred_job: e.target.value }))} placeholder="Preferred job" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
            <input value={walkIn.guest_educ_attainment} onChange={(e) => setWalkIn((w) => ({ ...w, guest_educ_attainment: e.target.value }))} placeholder="Educational attainment" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
            <Button type="submit" disabled={encoding || !walkIn.guest_name.trim()} icon={UserPlus}>{encoding ? 'Saving...' : 'Save and register'}</Button>
          </form>
        )}
      </Card>

      {lookupError && <AlertBox variant="danger" title="Registration failed">{lookupError}</AlertBox>}

      <AnimatePresence mode="wait">
        {!result && (
          <MotionDiv
            key="scanner"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
          >
            <Card padding="none" className="relative overflow-hidden border-2 border-brand-navy/30 shadow-lg shadow-blue-900/5">
              {!cameraError && (
                <MotionDiv
                  animate={{ opacity: [0.2, 0.6, 0.2], boxShadow: ['inset 0 0 0 2px rgba(96,165,250,0)', 'inset 0 0 0 4px rgba(96,165,250,0.5)', 'inset 0 0 0 2px rgba(96,165,250,0)'] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0 z-10 pointer-events-none rounded-xl"
                />
              )}
              <div id={QR_ELEMENT_ID} className="w-full overflow-hidden rounded-xl bg-slate-950 min-h-[300px]" />
              {!cameraError && (
                <div className="absolute bottom-4 right-4 z-20">
                  <Button variant="secondary" size="sm" icon={SwitchCamera} onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))} className="shadow-lg">
                    Flip Camera
                  </Button>
                </div>
              )}
              {cameraError && <div className="p-4 bg-white"><AlertBox variant="warning" title="Camera unavailable">{cameraError}</AlertBox></div>}
            </Card>
          </MotionDiv>
        )}

        {result?.kind === 'checked_in' && (
          <MotionDiv
            key="checked_in"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          >
            <Card className="border-emerald-200 shadow-xl shadow-emerald-900/5">
              <Badge variant="approved" className="mb-3 border-emerald-300">Registered just now</Badge>
              <AttendeeCard attendee={result.attendee} />
              <Button className="mt-6 w-full shadow-md" onClick={scanNext}>Scan next</Button>
            </Card>
          </MotionDiv>
        )}

        {result?.kind === 'already_checked_in' && (
          <MotionDiv
            key="already_checked_in"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          >
            <Card className="border-amber-200 shadow-xl shadow-amber-900/5">
              <Badge variant="pending" className="mb-3 border-amber-300">
                Already registered {result.attendee?.scanned_at ? `at ${formatTime(result.attendee.scanned_at)}` : ''}
              </Badge>
              <AttendeeCard attendee={result.attendee} />
              <Button className="mt-6 w-full shadow-md" onClick={scanNext}>Scan next</Button>
            </Card>
          </MotionDiv>
        )}

        {result?.kind === 'not_found' && (
          <MotionDiv
            key="not_found"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="space-y-4"
          >
            <Card className="border-red-200 shadow-xl shadow-red-900/5">
              <Badge variant="rejected" className="mb-3 border-red-300">Not registered for this job fair</Badge>
              <p className="text-sm text-slate-600">Search by name or mobile number instead — the seeker may have RSVP'd under a different phone, or a QR read may have failed.</p>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or mobile number"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10"
              />
            </div>
            {searching && <p className="mt-2 text-xs text-slate-400">Searching…</p>}
            {searchResults.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {searchResults.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => checkIn({ attendee_id: row.id })}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                    >
                      <span>
                        <span className="font-bold text-slate-900">{row.name}</span>
                        <span className="ml-2 text-slate-500">{row.mobile_number}</span>
                        {row.is_guest && <span className="ml-2 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">walk-in</span>}
                      </span>
                      {row.is_attended
                        ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        : <Clock3 className="h-4 w-4 shrink-0 text-slate-300" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="outline" className="mt-4 w-full" onClick={scanNext}>
              <XCircle className="h-4 w-4" /> Cancel and rescan
            </Button>
          </Card>

          <Card>
            <p className="text-xs font-bold text-slate-400">Still can't find them? Encode a walk-in</p>
            <p className="mt-1 text-sm text-slate-500">For a seeker with no i-peso account — only the physical/Google Form pre-registration.</p>
            <form onSubmit={encodeWalkIn} className="mt-3 space-y-2">
              <input
                required
                value={walkIn.guest_name}
                onChange={(e) => setWalkIn((w) => ({ ...w, guest_name: e.target.value }))}
                placeholder="Full name"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10"
              />
              <input
                value={walkIn.guest_mobile_number}
                onChange={(e) => setWalkIn((w) => ({ ...w, guest_mobile_number: e.target.value }))}
                placeholder="Mobile number"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10"
              />
              <input
                value={walkIn.guest_educ_attainment}
                onChange={(e) => setWalkIn((w) => ({ ...w, guest_educ_attainment: e.target.value }))}
                placeholder="Educational attainment"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10"
              />
              <input
                value={walkIn.guest_preferred_job}
                onChange={(e) => setWalkIn((w) => ({ ...w, guest_preferred_job: e.target.value }))}
                placeholder="Preferred job"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10"
              />
              <Button type="submit" disabled={encoding || !walkIn.guest_name.trim()} className="w-full shadow-md mt-4">
                {encoding ? 'Registering…' : 'Register'}
              </Button>
            </form>
          </Card>
          </MotionDiv>
        )}
      </AnimatePresence>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Registration roster</h2>
              <p className="text-sm text-slate-500">Select a pre-registered person here when a QR code is unavailable.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ['all', `All (${roster.length})`],
                ['pre_registered', `Waiting (${roster.filter((row) => !row.is_attended).length})`],
                ['checked_in', `Registered (${roster.filter((row) => row.is_attended).length})`],
              ].map(([value, label]) => (
                <button key={value} type="button" onClick={() => setRosterFilter(value)} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${rosterFilter === value ? 'bg-brand-navy text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {label}
                </button>
              ))}
              <button type="button" title="Refresh roster" onClick={refreshRoster} className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"><RefreshCw className={`h-4 w-4 ${rosterLoading ? 'animate-spin' : ''}`} /></button>
            </div>
          </div>
          <div className="relative mt-3 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={rosterSearch} onChange={(e) => setRosterSearch(e.target.value)} placeholder="Find by name or mobile number" className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/10" />
          </div>
        </div>
        {rosterLoading ? <p className="p-6 text-sm text-slate-500">Loading registration roster...</p> : visibleRoster.length === 0 ? <p className="p-6 text-sm text-slate-500">No attendees match this view.</p> : (
          <div className="divide-y divide-slate-100">
            {visibleRoster.map((attendee) => (
              <div key={attendee.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-950">{attendee.name || 'Unnamed attendee'}</p>
                    <Badge variant={attendee.is_attended ? 'approved' : 'pending'}>{attendee.is_attended ? 'Registered' : 'Pre-registered'}</Badge>
                    {attendee.is_guest && <Badge variant="info">Walk-in</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{attendee.mobile_number || 'No mobile number'}{attendee.email ? `, ${attendee.email}` : ''}</p>
                  <p className="mt-1 text-xs text-slate-400">{attendee.is_attended ? `Registered ${formatDateTime(attendee.scanned_at)}` : 'Waiting at registration'}</p>
                </div>
                {!attendee.is_attended && <Button size="sm" onClick={() => checkIn({ attendee_id: attendee.id })}>Register</Button>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
