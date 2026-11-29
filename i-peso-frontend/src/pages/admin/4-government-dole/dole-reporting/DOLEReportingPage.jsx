import { createElement, useEffect, useState } from 'react'
import { FileText, AlertTriangle, CalendarDays, CheckCircle2, Printer, Save, X, Loader2, Edit, FileDown } from 'lucide-react'
import PlacementComplianceGrid from './components/PlacementComplianceGrid'
import { summarizeCompliance, usePlacementComplianceGrid } from './components/complianceGrid'
import { Card, Button } from '@/components/ui'
import PageHeader from '@/pages/admin/_components/PageHeader'
import DataTable from '@/pages/admin/_components/DataTable'
import { adminService } from '@/services/adminService'
import toast from '@/lib/toast'
import PreviewReportButton from '@/components/reports/PreviewReportButton'
import { useNavigate } from 'react-router-dom'

const SIGNATORY_ROLES = [
  ['prepared_by', 'Prepared by', 'SLEO/PESO Coordinator'],
  ['checked_by', 'Checked by', 'CGADH1/PESO Manager'],
  ['approved_by', 'Approved by', 'City Mayor'],
]

const defaultPositions = {
  prepared_by: 'SLEO/PESO Coordinator',
  checked_by: 'CGADH1/PESO Manager',
  approved_by: 'City Mayor'
}

const emptySignatories = () => ({
  prepared_by: { name: '', position: defaultPositions.prepared_by },
  checked_by: { name: 'Mr. Virgilio C. Pasion', position: defaultPositions.checked_by },
  approved_by: { name: 'Julio RAMMY Parayno III', position: defaultPositions.approved_by },
})

export default function DOLEReportingPage() {
  const navigate = useNavigate()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)

  // Generate modal state
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [signatories, setSignatories] = useState(emptySignatories())
  const [issuesConcerns, setIssuesConcerns] = useState('')
  const [exportingId, setExportingId] = useState(null)

  // Editable report state — the report currently open in the preview/editor,
  // plus its editable copy. Rows/other-accomplishments/issues/signatories are
  // all editable here regardless of whether the system computed them, so a
  // preparer can fill in the blanks (LMI, Career Guidance, AIR-TIP, and the
  // local/overseas sub-splits the system can't derive) before submitting.
  const [generatedReport, setGeneratedReport] = useState(null)
  const [generatedReportId, setGeneratedReportId] = useState(null)
  const [editableRows, setEditableRows] = useState([])
  const [originalRows, setOriginalRows] = useState([])
  const [previewLguName, setPreviewLguName] = useState('Urdaneta City')
  const [previewProvince, setPreviewProvince] = useState('Pangasinan')
  const [previewOther, setPreviewOther] = useState({ ftja_total: '', ftja_with_attachment: '' })
  const [previewIssuesConcerns, setPreviewIssuesConcerns] = useState('')
  const [previewSignatories, setPreviewSignatories] = useState(emptySignatories())
  const [isSaving, setIsSaving] = useState(false)

  const [complianceYear, setComplianceYear] = useState(new Date().getFullYear())
  const complianceQuery = usePlacementComplianceGrid(complianceYear)
  const compliance = summarizeCompliance(complianceQuery.data)

  const fetchReports = async () => {
    try {
      const data = await adminService.getReports({ per_page: 15, report_category: 'sprs' })
      setReports(data.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [])

  // Whenever a report is loaded into the preview (freshly generated, or
  // opened from history), seed the editable copies from it.
  useEffect(() => {
    if (!generatedReport) return
    setEditableRows(JSON.parse(JSON.stringify(generatedReport.rows || [])))
    setOriginalRows(JSON.parse(JSON.stringify(generatedReport.rows || [])))
    setPreviewLguName(generatedReport.lgu_name || 'Urdaneta City')
    setPreviewProvince(generatedReport.province || 'Pangasinan')
    setPreviewOther({
      ftja_total: generatedReport.other_accomplishments?.ftja_total ?? '',
      ftja_with_attachment: generatedReport.other_accomplishments?.ftja_with_attachment ?? '',
    })
    setPreviewIssuesConcerns(generatedReport.issues_concerns || '')
    const sig = generatedReport.signatories || {}
    setPreviewSignatories({
      prepared_by: { name: sig.prepared_by?.name || '', position: defaultPositions.prepared_by },
      checked_by: { name: sig.checked_by?.name || 'Mr. Virgilio C. Pasion', position: defaultPositions.checked_by },
      approved_by: { name: sig.approved_by?.name || 'Julio RAMMY Parayno III', position: defaultPositions.approved_by },
    })
  }, [generatedReport])

  const handleGenerate = async (e) => {
    e.preventDefault()
    setIsGenerating(true)
    try {
      const res = await adminService.generateSPRS(selectedMonth, selectedYear, { signatories, issues_concerns: issuesConcerns })
      toast.success(res.message)
      setGeneratedReport(res.data)
      setGeneratedReportId(res.report?.report_id ?? null)
      setShowGenerateModal(false)
      fetchReports() // refresh history
    } catch (err) {
      toast.error('Failed to generate SPRS report')
      console.error(err)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleExportPdf = async (reportOrId) => {
    const rId = reportOrId?.report_id || reportOrId
    setExportingId(rId)
    try {
      const blob = await adminService.exportSprsPdf(rId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `sprs-${rId}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error('Failed to export SPRS PDF')
      console.error(err)
    } finally {
      setExportingId(null)
    }
  }

  const openReport = (row) => {
    setGeneratedReport(row.data_summary)
    setGeneratedReportId(row.report_id)
  }

  const closePreview = () => {
    setGeneratedReport(null)
    setGeneratedReportId(null)
  }

  const setSigner = (role, field, value) => setSignatories((s) => ({ ...s, [role]: { ...s[role], [field]: value } }))
  const setPreviewSigner = (role, field, value) => setPreviewSignatories((s) => ({ ...s, [role]: { ...s[role], [field]: value } }))

  const updateRow = (key, field, value) => {
    setEditableRows((rows) => rows.map((r) => {
      if (r.key !== key) return r
      const originalRow = originalRows.find(orig => orig.key === key)
      const minVal = (r.auto && originalRow) ? Number(originalRow[field] || 0) : 0
      
      let parsedValue = value === '' ? 0 : Number(value)
      if (parsedValue < minVal) {
        parsedValue = minVal
      }

      const updated = { ...r, [field]: parsedValue }
      if (['prev_total', 'curr_total'].includes(field)) {
        updated.cum_total = (Number(updated.prev_total) || 0) + (Number(updated.curr_total) || 0)
      }
      if (['prev_female', 'curr_female'].includes(field)) {
        updated.cum_female = (Number(updated.prev_female) || 0) + (Number(updated.curr_female) || 0)
      }
      return updated
    }))
  }

  const handleSaveSprs = async () => {
    if (!generatedReportId) {
      toast.error('This report has no ID to save against — try regenerating it.')
      return
    }
    setIsSaving(true)
    try {
      const res = await adminService.updateSprs(generatedReportId, {
        rows: editableRows,
        lgu_name: previewLguName,
        province: previewProvince,
        other_accomplishments: {
          ftja_total: previewOther.ftja_total === '' ? null : Number(previewOther.ftja_total),
          ftja_with_attachment: previewOther.ftja_with_attachment === '' ? null : Number(previewOther.ftja_with_attachment),
        },
        issues_concerns: previewIssuesConcerns,
        signatories: previewSignatories,
      })
      toast.success('SPRS report saved')
      setGeneratedReport(res.data)
      fetchReports()
    } catch (err) {
      toast.error('Failed to save SPRS report')
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }


  const columns = [
    { key: 'month', label: 'Report Period', render: (val, row) => new Date(row.coverage_start || row.report_date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) },
    { key: 'category', label: 'Category', render: (val, row) => row.report_category?.toUpperCase() || 'SPRS' },
    {
      key: 'status',
      label: 'Status',
      render: (value, row) => (
        <span className={`px-2 py-1 text-xs font-bold rounded-full ${
          row.status === 'submitted'
            ? 'bg-emerald-100 text-emerald-800'
            : 'bg-amber-100 text-amber-800'
        }`}>
          {row.status || 'Draft'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (val, row) => (
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleExportPdf(row)}
            disabled={exportingId === row.report_id}
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-sm font-bold disabled:opacity-50"
          >
            {exportingId === row.report_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            View PDF
          </button>
          <PreviewReportButton size="sm" variant="ghost" title="SPRS report" filename={`sprs-${row.report_id}.pdf`} load={() => adminService.exportSprsPdf(row.report_id)} />
          <button
            onClick={() => openReport(row)}
            className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-900 text-sm font-bold"
          >
            <Edit className="h-4 w-4" /> Edit Data
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="portal-page relative">
      {/* Hide the main UI when printing! */}
      <div className="print:hidden">
        <PageHeader
          title="DOLE Reporting (SPRS)"
          subtitle="Generate Statistical Performance Reports and manage official DOLE submissions."
          eyebrow="Government & DOLE"
          actions={[
            { label: 'Establishment Report / RO1-JF Form 3', onClick: () => navigate('/admin/establishment-report'), variant: 'outline' },
            { label: 'Generate New SPRS', onClick: () => setShowGenerateModal(true), variant: 'primary' },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard icon={FileText} label="SPRS reports" value={reports.length} detail="Generated so far" tone="navy" />
          <SummaryCard icon={CalendarDays} label="Submitted to DOLE" value={reports.filter(r => r.status === 'submitted').length} detail="Officially filed" tone="green" />
          <SummaryCard
            icon={CheckCircle2}
            label="Employer on-time rate"
            value={complianceQuery.isLoading ? '…' : compliance.rate === null ? '–' : `${compliance.rate}%`}
            detail={compliance.required ? `${compliance.onTime} of ${compliance.required} placement reports on time, ${complianceYear}` : `No placement reports due yet in ${complianceYear}`}
            tone="blue"
          />
          <SummaryCard
            icon={AlertTriangle}
            label="Overdue placement reports"
            value={complianceQuery.isLoading ? '…' : compliance.overdue}
            detail="Past the deadline with nothing submitted"
            tone="amber"
          />
        </div>

        <PlacementComplianceGrid year={complianceYear} onYearChange={setComplianceYear} />
        <Card padding="none" className="mt-6">
          <div className="p-5 sm:p-6 flex items-center justify-between border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-950">SPRS history</h2>
              <p className="text-sm text-slate-500">View and track past statistical reports.</p>
            </div>
          </div>

          <DataTable
            columns={columns}
            data={reports}
            loading={loading}
            emptyMessage="No reports found. Generate your first SPRS to begin tracking compliance."
          />
        </Card>
      </div>

      {/* GENERATE MODAL */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 print:hidden p-4 sm:p-0">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Generate SPRS Report</h3>
                <p className="text-sm text-slate-500 mt-1">Select the reporting period to extract data.</p>
              </div>
              <button onClick={() => setShowGenerateModal(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-2 hover:bg-slate-100 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto grow">
              <form id="generate-sprs-form" onSubmit={handleGenerate} className="space-y-6">
                
                {/* Primary Data */}
                <div className="grid grid-cols-2 gap-5 p-5 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Reporting Month</label>
                    <select
                      className="w-full rounded-md border border-slate-300 p-2.5 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    >
                      {Array.from({length: 12}, (_, i) => i + 1).map(m => (
                        <option key={m} value={m}>{new Date(0, m - 1).toLocaleString('default', { month: 'long' })}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Reporting Year</label>
                    <input
                      type="number"
                      className="w-full rounded-md border border-slate-300 p-2.5 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      min="2020"
                      max="2100"
                    />
                  </div>
                </div>

                {/* Optional Configuration */}
                <div className="space-y-5 border-t border-slate-100 pt-5">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 mb-3">Signatories <span className="text-slate-400 font-normal">(Optional)</span></h4>
                    <div className="space-y-3">
                      {['prepared_by', 'checked_by', 'approved_by'].map((role) => {
                        const labels = { prepared_by: 'Prepared by', checked_by: 'Checked by', approved_by: 'Approved by' }
                        const label = labels[role]
                        return (
                          <div key={role} className="flex gap-2">
                            <input
                              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                              placeholder={`${label} — name`}
                              value={signatories[role].name}
                              onChange={(e) => setSigner(role, 'name', e.target.value)}
                            />
                            <input
                              className="w-1/3 rounded-md border border-slate-300 px-3 py-2 text-sm bg-slate-50 text-slate-500 cursor-not-allowed"
                              value={defaultPositions[role]}
                              disabled
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-slate-900 mb-2">
                      Issues / Concerns <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      className="w-full rounded-md border border-slate-300 p-3 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                      rows={3}
                      placeholder="Note anything DOLE needs to see for this reporting month..."
                      value={issuesConcerns}
                      onChange={(e) => setIssuesConcerns(e.target.value)}
                    />
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <Button variant="secondary" onClick={() => setShowGenerateModal(false)} className="flex-1">
                  Cancel
                </Button>
                <Button form="generate-sprs-form" type="submit" disabled={isGenerating} className="flex-1 font-bold">
                  {isGenerating ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Extracting...</>
                  ) : (
                    'Generate SPRS'
                  )}
                </Button>
              </div>
              <p className="mt-4 text-[11px] text-center text-slate-500 leading-tight max-w-[85%] mx-auto">
                After generation, you will be able to review the document and manually encode missing metrics before finalizing.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PRINT / EDIT PREVIEW OVERLAY */}
      {generatedReport && (
        <div className="fixed inset-0 z-50 bg-slate-100 overflow-y-auto print:absolute print:inset-0 print:bg-white print:overflow-visible">

          <div className="max-w-5xl mx-auto my-8 print:my-0">
            {/* Top Toolbar (Hidden on Print) */}
            <div className="flex items-center justify-between bg-white rounded-t-2xl border-b border-slate-200 p-4 print:hidden">
              <div>
                <h3 className="text-lg font-bold text-slate-900">SPRS Editor</h3>
                <p className="text-xs text-slate-500">Blue cells are system-computed. White cells are blank until you fill them in. Every cell is editable.</p>
              </div>
              <div className="flex items-center gap-3">
                <Button variant="secondary" onClick={closePreview}>
                  Close
                </Button>
                <Button variant="secondary" onClick={handleSaveSprs} disabled={isSaving} className="gap-2">
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Changes
                </Button>
                <PreviewReportButton title="SPRS report" filename={`sprs-${generatedReportId}.pdf`} load={() => adminService.exportSprsPdf(generatedReportId)} />
                <Button onClick={() => handleExportPdf(generatedReportId)} disabled={exportingId === generatedReportId} className="gap-2">
                  {exportingId === generatedReportId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Download PDF
                </Button>
              </div>
            </div>

            {/* The Actual Report Form */}
            <div className="bg-white p-6 sm:p-10 print:p-0 shadow-lg rounded-b-2xl print:shadow-none print:rounded-none">

              <div className="text-center mb-4 border-b-2 border-black pb-3">
                <p className="text-right text-xs font-bold">SPRS Form 2018</p>
                <h1 className="text-lg font-bold">Department of Labor and Employment</h1>
                <p className="text-sm">Regional Office No. 1 &middot; San Fernando City, La Union</p>
                <h2 className="text-base font-bold mt-2">Statistical Performance Reporting System (SPRS)</h2>
                <p className="text-sm font-semibold">PESO Monthly Operations Statistical Report (PESO OpS)</p>
              </div>

              <div className="flex flex-wrap justify-between gap-3 text-sm mb-4">
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5">
                    <span className="font-bold">LGU/PESO:</span>
                    <input
                      className="rounded border border-transparent px-1.5 py-0.5 text-sm bg-slate-50 text-slate-700 cursor-not-allowed"
                      value={previewLguName}
                      readOnly
                    />
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="font-bold">Province:</span>
                    <input
                      className="rounded border border-transparent px-1.5 py-0.5 text-sm bg-slate-50 text-slate-700 cursor-not-allowed"
                      value={previewProvince}
                      readOnly
                    />
                  </p>
                </div>
                <div className="text-right">
                  <p><span className="font-bold">Reference Month/Year:</span> {generatedReport.period}</p>
                </div>
              </div>

              <div className="mb-6 overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse border border-black text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th rowSpan={2} className="border border-black p-2 text-left w-[32%]">Programs / Success Indicators</th>
                      <th rowSpan={2} className="border border-black p-2 w-[8%]">Whole Year Target</th>
                      <th colSpan={2} className="border border-black p-2">Previous Reporting Month</th>
                      <th colSpan={2} className="border border-black p-2">Current Reporting Month</th>
                      <th colSpan={2} className="border border-black p-2">Cumulative (Jan&ndash;current)</th>
                    </tr>
                    <tr className="bg-slate-100">
                      <th className="border border-black p-1.5 w-[8%]">Total</th>
                      <th className="border border-black p-1.5 w-[8%]">Female</th>
                      <th className="border border-black p-1.5 w-[8%]">Total</th>
                      <th className="border border-black p-1.5 w-[8%]">Female</th>
                      <th className="border border-black p-1.5 w-[8%]">Total</th>
                      <th className="border border-black p-1.5 w-[8%]">Female</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editableRows.length === 0 && (
                      <tr>
                        <td colSpan={8} className="border border-black p-3 text-center text-slate-500">
                          This report was generated before the full-form layout was added. Regenerate it to see every indicator line.
                        </td>
                      </tr>
                    )}
                    {editableRows.map((row) => {
                      if (row.section) {
                        return (
                          <tr key={row.key} className="bg-slate-200">
                            <td colSpan={8} className="border border-black p-1.5 font-bold">{row.label}</td>
                          </tr>
                        )
                      }
                      
                      const originalRow = originalRows.find(orig => orig.key === row.key)
                      const getMin = (field) => (row.auto && originalRow) ? Number(originalRow[field] || 0) : 0
                      
                      return (
                        <tr key={row.key}>
                          <td className="border border-black p-1.5" style={{ paddingLeft: `${8 + (row.indent || 0) * 14}px` }}>{row.label}</td>
                          <NumCell value={row.target} min={0} onChange={(v) => updateRow(row.key, 'target', v)} />
                          <NumCell value={row.prev_total} min={getMin('prev_total')} onChange={(v) => updateRow(row.key, 'prev_total', v)} auto={row.auto} />
                          <NumCell value={row.prev_female} min={getMin('prev_female')} onChange={(v) => updateRow(row.key, 'prev_female', v)} auto={row.auto} />
                          <NumCell value={row.curr_total} min={getMin('curr_total')} onChange={(v) => updateRow(row.key, 'curr_total', v)} auto={row.auto} />
                          <NumCell value={row.curr_female} min={getMin('curr_female')} onChange={(v) => updateRow(row.key, 'curr_female', v)} auto={row.auto} />
                          <NumCell value={row.cum_total} min={getMin('cum_total')} onChange={(v) => updateRow(row.key, 'cum_total', v)} auto={row.auto} />
                          <NumCell value={row.cum_female} min={getMin('cum_female')} onChange={(v) => updateRow(row.key, 'cum_female', v)} auto={row.auto} />
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mb-6">
                <p className="font-bold border-b border-black text-sm mb-2">Other Accomplishments</p>
                <table className="w-full text-sm border-collapse border border-black">
                  <tbody>
                    <tr>
                      <td className="border border-black p-2 w-2/3">
                        First Time Jobseeker Act (RA 11261)
                        <span className="block text-xs text-slate-500 font-normal">(Attachment Included)</span>
                      </td>
                      <td className="border border-black p-1.5 text-center w-1/6">
                        <input
                          type="number"
                          value={previewOther.ftja_total}
                          min="0"
                          onChange={(e) => setPreviewOther((o) => ({ ...o, ftja_total: Math.max(0, e.target.value) }))}
                          placeholder="—"
                          className="w-full bg-[#e8f0fc] px-1.5 py-1 text-center text-sm outline-none"
                        />
                      </td>
                      <td className="border border-black p-1.5 text-center w-1/6">
                        <label className="block text-[10px] text-slate-500">Attachment Included</label>
                        <input
                          type="number"
                          value={previewOther.ftja_with_attachment}
                          min="0"
                          onChange={(e) => setPreviewOther((o) => ({ ...o, ftja_with_attachment: Math.max(0, e.target.value) }))}
                          placeholder="—"
                          className="w-full bg-[#e8f0fc] px-1.5 py-1 text-center text-sm outline-none"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mb-6">
                <p className="font-bold border-b border-black text-sm mb-2">Issues / Concerns</p>
                <textarea
                  className="w-full border border-black p-2 text-sm"
                  rows={3}
                  placeholder="Indicate issues and/or concerns encountered by the PESO in the delivery/provision of services, particularly those needing immediate action."
                  value={previewIssuesConcerns}
                  onChange={(e) => setPreviewIssuesConcerns(e.target.value)}
                />
              </div>

              <div className="mt-12 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
                {SIGNATORY_ROLES.map(([role, label, defaultPosition]) => (
                  <div key={role} className="text-center">
                    <p className="text-xs text-slate-500 mb-1">{label}:</p>
                    <input
                      className="w-full border-b border-black text-center font-bold py-1 outline-none focus:bg-amber-50"
                      placeholder="Name"
                      value={previewSignatories[role].name}
                      onChange={(e) => setPreviewSigner(role, 'name', e.target.value)}
                    />
                    <input
                      className="w-full text-center text-xs text-slate-500 mt-1 outline-none bg-transparent cursor-not-allowed"
                      placeholder={defaultPosition}
                      value={previewSignatories[role].position}
                      readOnly
                    />
                  </div>
                ))}
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  )
}

function NumCell({ value, onChange, auto = false, min = 0 }) {
  const handleChange = (e) => {
    let val = e.target.value
    if (val !== '' && Number(val) < min) {
      val = min // enforce minimum value
    }
    onChange(val)
  }

  return (
    <td className={`border border-black p-0 text-center ${auto ? 'bg-[#e8f0fc]' : 'bg-white'}`}>
      <input
        type="number"
        value={value ?? 0}
        min={min}
        onChange={handleChange}
        placeholder="0"
        className="w-full min-w-[52px] bg-transparent px-1.5 py-1.5 text-center text-xs outline-none focus:bg-amber-50"
      />
    </td>
  )
}

function SummaryCard({ icon, label, value, detail, tone }) {
  const tones = {
    navy: 'bg-slate-100 text-brand-navy',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-[#e8f0fc] text-brand-navy',
  }

  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <span className={`rounded-xl p-2.5 ${tones[tone]}`}>
          {createElement(icon, { className: 'h-5 w-5' })}
        </span>
      </div>
    </Card>
  )
}
