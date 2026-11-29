import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, Download, CheckCircle2, XCircle, FileSpreadsheet, CalendarX,
} from 'lucide-react'
import { Card, CardHeader, Button, Badge, AlertBox } from '@/components/ui'
import { ConfirmModal, PageHeader } from '@/pages/admin/_components'
import DataTable from '@/pages/admin/_components/DataTable'
import toast from '@/lib/toast'
import { formatLongDate } from '@/utils/formatLongDate'
import PreviewReportButton from '@/components/reports/PreviewReportButton'
import {
  listAdminPlacementReports,
  getAdminPlacementReport,
  approvePlacementReport,
  rejectPlacementReport,
  exportPlacementReport,
  exportPlacementReportPdf,
  downloadBlob,
} from '@/services/placementReportService'

const MotionDiv = motion.div
const MotionRow = motion.tr

const STATUS_TONE = { pending_review: 'review', approved: 'approved', rejected: 'rejected' }
const STATUS_LABEL = { pending_review: 'Pending review', approved: 'Approved', rejected: 'Rejected' }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const FIELD_LABELS = {
  first_name: 'First Name', middle_name: 'Middle Name', last_name: 'Last Name', gender: 'Gender',
  civil_status: 'Civil Status', age: 'Age', birth_date: 'Birth Date', date_hired: 'Date Hired',
  position: 'Position', department: 'Department', address: 'Address',
  educational_attainment: 'Educational Attainment', assigned_company: 'Assigned Company',
}
// Shown as "November 3, 2026", the same as the CSV and PDF exports.
const DATE_FIELDS = ['birth_date', 'date_hired']



export default function AdminPlacementReportPage() {
  const [statusFilter, setStatusFilter] = useState('pending_review')
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null) // { data, records }
  const [busy, setBusy] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [exportingId, setExportingId] = useState(null)

  const fetchReports = useCallback(() => {
    setLoading(true)
    listAdminPlacementReports(statusFilter ? { status: statusFilter } : {})
      .then((res) => setReports(res.data || []))
      .catch(() => toast.error('Unable to load placement reports.'))
      .finally(() => setLoading(false))
  }, [statusFilter])

  useEffect(() => { fetchReports() }, [fetchReports])

  const openDetail = async (id) => {
    try {
      setDetail(await getAdminPlacementReport(id))
    } catch {
      toast.error('Unable to open this report.')
    }
  }



  const handleApprove = async () => {
    setBusy(true)
    try {
      const res = await approvePlacementReport(detail.data.id)
      toast.success(res.message)
      setDetail(null)
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.errors?.status?.[0] || err.response?.data?.message || 'Approval failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleReject = async (remarks) => {
    setBusy(true)
    try {
      const res = await rejectPlacementReport(detail.data.id, remarks)
      toast.success(res.message)
      setRejecting(false)
      setDetail(null)
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.errors?.review_remarks?.[0] || err.response?.data?.message || 'Rejection failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleExport = async (id) => {
    setExportingId(`${id}-csv`)
    try {
      downloadBlob(await exportPlacementReport(id), `placement-report-${id}.csv`)
      toast.success('CSV exported.')
    } catch {
      toast.error('Export failed.')
    } finally {
      setExportingId(null)
    }
  }

  const handleExportPdf = async (id) => {
    setExportingId(`${id}-pdf`)
    try {
      downloadBlob(await exportPlacementReportPdf(id), `placement-report-${id}.pdf`)
      toast.success('PDF exported.')
    } catch {
      toast.error('Export failed.')
    } finally {
      setExportingId(null)
    }
  }

  if (detail) {
    const d = detail.data
    return (
      <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
        <PageHeader
          eyebrow="DOLE Reporting"
          title="Placement report review"
          subtitle={`${d.company_name || 'Employer'}, ${d.original_filename}`}
          actions={[{ label: 'Back', icon: ArrowLeft, variant: 'ghost', onClick: () => setDetail(null) }]}
        />

        {d.is_nil_report && (
          <AlertBox variant="info" title="No hires declared">
            This employer reported that nobody was hired in this period. There are no records to review — approving it
            simply records that they complied.
          </AlertBox>
        )}


        <Card>
          <CardHeader
            title={`${d.record_count} placement record(s)`}
            subtitle={`${d.coverage_month ? `${MONTHS[d.coverage_month - 1]} ${d.coverage_year}, ` : ''}${d.selected_sheet ? `sheet “${d.selected_sheet}”, ` : ''}Status: ${STATUS_LABEL[d.status] ?? d.status}`}
            action={<Badge variant={STATUS_TONE[d.status]} icon={false}>{STATUS_LABEL[d.status] ?? d.status}</Badge>}
          />
          {d.employer_remarks && <p className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><strong>Employer note:</strong> {d.employer_remarks}</p>}


          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  {Object.values(FIELD_LABELS).map((label) => <th key={label} className="py-2 pr-3 whitespace-nowrap">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <AnimatePresence initial={false}>
                  {detail.records.map((row) => (
                    <MotionRow
                      key={row.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="transition-colors hover:bg-slate-50"
                    >
                      {Object.keys(FIELD_LABELS).map((key) => (
                        <td key={key} className="py-2 pr-3 whitespace-nowrap text-slate-700">
                          {DATE_FIELDS.includes(key) ? formatLongDate(row[key]) : (row[key] ?? '')}
                        </td>
                      ))}
                    </MotionRow>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
            {detail.records.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500">No placement records in this report.</p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <PreviewReportButton label="Preview CSV" title="Placement report (CSV)" filename={`placement-report-${d.id}.csv`} load={() => exportPlacementReport(d.id)} />
            <Button variant="outline" icon={Download} loading={exportingId === `${d.id}-csv`} onClick={() => handleExport(d.id)}>
              {exportingId === `${d.id}-csv` ? 'Exporting…' : 'Export CSV'}
            </Button>
            <PreviewReportButton label="Preview PDF" title="Placement report (PDF)" filename={`placement-report-${d.id}.pdf`} load={() => exportPlacementReportPdf(d.id)} />
            <Button variant="outline" icon={Download} loading={exportingId === `${d.id}-pdf`} onClick={() => handleExportPdf(d.id)}>
              {exportingId === `${d.id}-pdf` ? 'Exporting…' : 'Export PDF'}
            </Button>
            {d.status === 'pending_review' && (
              <>
                <Button variant="navy" icon={CheckCircle2} loading={busy} onClick={handleApprove}>Approve</Button>
                <Button variant="danger" icon={XCircle} disabled={busy} onClick={() => setRejecting(true)}>Reject</Button>
              </>
            )}
          </div>
          {d.review_remarks && <p className="mt-3 text-sm text-slate-500"><strong>Review note:</strong> {d.review_remarks}</p>}
        </Card>

        <ConfirmModal
          isOpen={rejecting}
          isDangerous
          title="Reject this placement report?"
          message="The employer will be notified and will see the reason you give below. They can correct and resubmit the report."
          confirmText="Reject report"
          requiresReason
          reasonRequired
          reasonLabel="Reason for rejection (required — the employer will see this)"
          loading={busy}
          onCancel={() => setRejecting(false)}
          onConfirm={handleReject}
        />
      </MotionDiv>
    )
  }

  const columns = [
    { key: 'company_name', label: 'Employer', render: (v) => <span className="font-semibold text-slate-800">{v || '—'}</span> },
    {
      key: 'original_filename',
      label: 'File',
      render: (v, row) => (
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          {row.is_nil_report ? <CalendarX className="h-4 w-4 text-slate-400" /> : <FileSpreadsheet className="h-4 w-4 text-slate-400" />}
          {v}
        </span>
      ),
    },
    { key: 'coverage', label: 'Coverage', render: (_v, row) => row.coverage_month ? `${MONTHS[row.coverage_month - 1]} ${row.coverage_year}` : '—' },
    { key: 'record_count', label: 'Records', render: (v, row) => row.is_nil_report ? '—' : v },
    { key: 'submitted_at', label: 'Submitted', render: (v) => v ? new Date(v).toLocaleDateString() : '—' },
    { key: 'status', label: 'Status', render: (v) => <Badge variant={STATUS_TONE[v]} icon={false}>{STATUS_LABEL[v] ?? v}</Badge> },
  ]

  return (
    <MotionDiv initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
      <PageHeader
        eyebrow="DOLE Reporting"
        title="Placement Reports"
        subtitle="Review employer-submitted monthly placement reports and track who has yet to report. Approved records feed the SPRS “job applicants placed” totals."
      />

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'pending_review', label: 'Pending Review' },
          { key: 'approved', label: 'Approved' },
          { key: 'rejected', label: 'Rejected' },
          { key: '', label: 'All' },
        ].map((tab) => (
          <button
            key={tab.key || 'all'}
            onClick={() => setStatusFilter(tab.key)}
            aria-pressed={statusFilter === tab.key}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy ${statusFilter === tab.key ? 'border-brand-navy bg-brand-navy text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-navy'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card padding="none">
        <DataTable
          columns={columns}
          data={reports}
          loading={loading}
          onRowClick={(row) => openDetail(row.id)}
          emptyMessage="No placement reports in this category."
        />
      </Card>
    </MotionDiv>
  )
}

