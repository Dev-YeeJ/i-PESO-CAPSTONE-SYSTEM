import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PreviewReportButton from '../PreviewReportButton'
import ReportPreviewDialog from '../ReportPreviewDialog'

const pdf = () => new Blob(['%PDF-1.4'], { type: 'application/pdf' })
const csv = (text) => new Blob([text], { type: 'text/csv' })

describe('ReportPreviewDialog', () => {
  let saved
  beforeEach(() => {
    saved = []
    URL.createObjectURL = vi.fn(() => 'blob:r')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() { saved.push(this.download) })
  })
  afterEach(() => vi.restoreAllMocks())

  const open = (load, filename = 'report.pdf') => render(
    <ReportPreviewDialog open title="SPRS report" filename={filename} load={load} onClose={() => {}} />,
  )

  it('shows a PDF report in a viewer', async () => {
    open(vi.fn().mockResolvedValue(pdf()))
    expect(await screen.findByTitle('SPRS report preview')).toHaveAttribute('src', 'blob:r')
  })

  it('shows a CSV report as a table, capped at 200 rows', async () => {
    const rows = Array.from({ length: 250 }, (_, index) => `Person ${index + 1},${index}`)
    open(vi.fn().mockResolvedValue(csv(['Name,Age', ...rows].join('\n'))), 'report.csv')

    expect(await screen.findByRole('columnheader', { name: 'Name' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(201) // header + 200
    expect(screen.getByText('Showing 200 of 250 rows')).toBeInTheDocument()
  })

  it('says when the report could not be prepared, and tries again on request', async () => {
    const user = userEvent.setup()
    const load = vi.fn().mockRejectedValueOnce(new Error('500')).mockResolvedValue(pdf())
    open(load)

    expect(await screen.findByText("We couldn't prepare this report.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByTitle('SPRS report preview')).toBeInTheDocument()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('offers the download when the file type cannot be previewed', async () => {
    open(vi.fn().mockResolvedValue(new Blob(['zip'], { type: 'application/zip' })), 'charts.zip')

    expect(await screen.findByText("Preview isn't available for this file type.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled()
  })

  it('downloads the very file being previewed, without fetching it again', async () => {
    const user = userEvent.setup()
    const load = vi.fn().mockResolvedValue(pdf())
    open(load, 'sprs-7.pdf')
    await screen.findByTitle('SPRS report preview')

    await user.click(screen.getByRole('button', { name: 'Download' }))

    expect(saved).toEqual(['sprs-7.pdf'])
    expect(load).toHaveBeenCalledTimes(1)
  })
})

describe('PreviewReportButton', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:r')
    URL.revokeObjectURL = vi.fn()
  })

  it('shows the report it was given most recently, not a stale one', async () => {
    const user = userEvent.setup()
    const first = vi.fn().mockResolvedValue(csv('Report\nFirst'))
    const second = vi.fn().mockResolvedValue(csv('Report\nSecond'))
    const { rerender } = render(<PreviewReportButton title="Employers" filename="a.csv" load={first} />)

    await user.click(screen.getByRole('button', { name: 'Preview' }))
    expect(await screen.findByText('First')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument())

    rerender(<PreviewReportButton title="Employers" filename="a.csv" load={second} />)
    await user.click(screen.getByRole('button', { name: 'Preview' }))

    expect(await screen.findByText('Second')).toBeInTheDocument()
    expect(screen.queryByText('First')).not.toBeInTheDocument()
  })
})
