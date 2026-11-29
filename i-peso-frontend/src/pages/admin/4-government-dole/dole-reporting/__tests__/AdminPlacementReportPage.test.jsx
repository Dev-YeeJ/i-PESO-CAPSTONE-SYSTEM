import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import AdminPlacementReportPage from '../AdminPlacementReportPage'

const service = vi.hoisted(() => ({
  listAdminPlacementReports: vi.fn(),
  getAdminPlacementReport: vi.fn(),
  approvePlacementReport: vi.fn(),
  rejectPlacementReport: vi.fn(),
  exportPlacementReport: vi.fn(),
  exportPlacementReportPdf: vi.fn(),
  downloadBlob: vi.fn(),
}))
vi.mock('@/services/placementReportService', () => service)

const report = { id: 9, company_name: 'Rice Mill Corp.', original_filename: 'march.xlsx', coverage_month: 3, coverage_year: 2026, record_count: 1, status: 'pending_review', submitted_at: '2026-04-02' }

async function openReport() {
  const user = userEvent.setup()
  service.listAdminPlacementReports.mockResolvedValue({ data: [report] })
  service.getAdminPlacementReport.mockResolvedValue({
    data: report,
    records: [{ first_name: 'Ana', last_name: 'Santos', birth_date: '2000-10-03', date_hired: '2026-03-10T00:00:00.000000Z', position: 'Encoder' }],
  })
  renderWithProviders(<AdminPlacementReportPage />)
  await user.click(await screen.findByText('Rice Mill Corp.'))
  await screen.findByText('Placement report review')
  return user
}

describe('AdminPlacementReportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:r')
    URL.revokeObjectURL = vi.fn()
  })

  it('shows Birth Date and Date Hired as formal dates', async () => {
    await openReport()

    expect(screen.getByText('October 3, 2000')).toBeInTheDocument()
    expect(screen.getByText('March 10, 2026')).toBeInTheDocument()
  })

  it('previews the CSV export before downloading it', async () => {
    service.exportPlacementReport.mockResolvedValue(new Blob(['First Name,Last Name\nAna,Santos'], { type: 'text/csv' }))
    const user = await openReport()

    await user.click(screen.getByRole('button', { name: 'Preview CSV' }))

    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByRole('cell', { name: 'Santos' })).toBeInTheDocument()
    expect(service.exportPlacementReport).toHaveBeenCalledWith(9)
    expect(service.downloadBlob).not.toHaveBeenCalled()
  })

  it('previews the PDF export before downloading it', async () => {
    service.exportPlacementReportPdf.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
    const user = await openReport()

    await user.click(screen.getByRole('button', { name: 'Preview PDF' }))

    expect(await screen.findByTitle(/preview$/)).toHaveAttribute('src', 'blob:r')
    expect(service.exportPlacementReportPdf).toHaveBeenCalledWith(9)
  })
})
