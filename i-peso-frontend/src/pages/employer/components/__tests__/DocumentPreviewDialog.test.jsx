import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DocumentPreviewDialog from '../DocumentPreviewDialog'
import DocumentUploadZone from '../DocumentUploadZone'

const service = vi.hoisted(() => ({ viewDocument: vi.fn(), uploadDocument: vi.fn(), deleteDocument: vi.fn() }))
vi.mock('@/services/employerService', () => service)

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

describe('DocumentPreviewDialog', () => {
  beforeEach(() => {
    service.viewDocument.mockReset()
    URL.createObjectURL = vi.fn(() => 'blob:doc')
    URL.revokeObjectURL = vi.fn()
  })

  it('shows a PDF in a viewer with a link to open it in a new tab', async () => {
    service.viewDocument.mockResolvedValue(pdf())
    render(<DocumentPreviewDialog open documentType="mayors_permit" label="Mayor's Permit" fileName="permit.pdf" onClose={() => {}} />)

    expect(await screen.findByTitle("Mayor's Permit preview")).toHaveAttribute('src', 'blob:doc')
    expect(screen.getByRole('link', { name: /Open in new tab/ })).toHaveAttribute('href', 'blob:doc')
    expect(screen.getByText('permit.pdf')).toBeInTheDocument()
    expect(service.viewDocument).toHaveBeenCalledWith('mayors_permit')
  })

  it('shows an image as an image', async () => {
    service.viewDocument.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    render(<DocumentPreviewDialog open documentType="mayors_permit" label="Mayor's Permit" fileName="permit.png" onClose={() => {}} />)

    expect(await screen.findByRole('img', { name: "Mayor's Permit" })).toHaveAttribute('src', 'blob:doc')
  })

  it('says so when the file cannot be opened', async () => {
    service.viewDocument.mockRejectedValue(new Error('404'))
    render(<DocumentPreviewDialog open documentType="mayors_permit" label="Mayor's Permit" fileName="permit.pdf" onClose={() => {}} />)

    expect(await screen.findByText("We couldn't open this file.")).toBeInTheDocument()
    expect(screen.queryByTitle("Mayor's Permit preview")).not.toBeInTheDocument()
  })

  it('releases the file when closed', async () => {
    service.viewDocument.mockResolvedValue(pdf())
    const { rerender } = render(<DocumentPreviewDialog open documentType="mayors_permit" label="Mayor's Permit" fileName="permit.pdf" onClose={() => {}} />)
    await screen.findByTitle("Mayor's Permit preview")

    rerender(<DocumentPreviewDialog open={false} documentType="mayors_permit" label="Mayor's Permit" fileName="permit.pdf" onClose={() => {}} />)

    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:doc'))
  })
})

describe('DocumentUploadZone View button', () => {
  beforeEach(() => {
    service.viewDocument.mockReset().mockResolvedValue(pdf())
    URL.createObjectURL = vi.fn(() => 'blob:doc')
    URL.revokeObjectURL = vi.fn()
  })

  it('opens the uploaded file from the card', async () => {
    const user = userEvent.setup()
    render(<DocumentUploadZone documentType="mayors_permit" isUploaded fileMeta={{ original_filename: 'permit.pdf' }} onUpload={vi.fn()} onUndo={vi.fn()} loading={false} />)

    await user.click(screen.getByRole('button', { name: "View Mayor's Permit" }))

    expect(await screen.findByTitle("Mayor's Permit preview")).toBeInTheDocument()
    expect(service.viewDocument).toHaveBeenCalledWith('mayors_permit')
  })
})
