import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Step3DocumentUpload from '../Step3DocumentUpload'

const service = vi.hoisted(() => ({
  getRequiredDocuments: vi.fn(),
  setCompanyType: vi.fn(),
  uploadDocument: vi.fn(),
  deleteDocument: vi.fn(),
  viewDocument: vi.fn(),
}))
vi.mock('@/services/employerService', () => service)

const BIR = 'BIR Certificate of Registration (Form 2303)'

async function renderStep() {
  service.getRequiredDocuments.mockResolvedValue({
    required_documents: ['mayors_permit', 'bir_certificate'],
    optional_documents: [],
    uploaded_documents: ['bir_certificate'],
    documents_meta: { bir_certificate: { original_filename: 'bir-old.pdf' } },
  })
  render(<Step3DocumentUpload companyType="sole_proprietorship" onComplete={vi.fn()} />)
  return screen.findByTestId('document-card-bir_certificate')
}

const pick = (card, name) => {
  const input = card.querySelector('input[type="file"]')
  fireEvent.change(input, { target: { files: [new File(['%PDF'], name, { type: 'application/pdf' })] } })
}

describe('Step3DocumentUpload', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps the file and says so when the server could not remove it', async () => {
    service.deleteDocument.mockRejectedValue({ response: { status: 500 } })
    const user = userEvent.setup()
    const card = await renderStep()

    await user.click(within(card).getByRole('button', { name: /Undo/ }))

    expect(await screen.findByText(`We couldn't remove ${BIR}. Please try again.`)).toBeInTheDocument()
    expect(within(screen.getByTestId('document-card-bir_certificate')).getByText('bir-old.pdf')).toBeInTheDocument()
  })

  it('clears the card when the file was already gone', async () => {
    service.deleteDocument.mockRejectedValue({ response: { status: 404 } })
    const user = userEvent.setup()
    const card = await renderStep()

    await user.click(within(card).getByRole('button', { name: /Undo/ }))

    expect(await within(screen.getByTestId('document-card-bir_certificate')).findByRole('button', { name: 'Click to select' })).toBeInTheDocument()
    expect(screen.queryByText(/We couldn't remove/)).not.toBeInTheDocument()
  })

  it('shows progress while a file is replaced, then the new file', async () => {
    let finish
    service.uploadDocument.mockImplementation((type, file, expiration, onProgress) => new Promise((resolve) => {
      onProgress?.(45)
      finish = () => resolve({ original_filename: 'bir-new.pdf' })
    }))
    const card = await renderStep()

    pick(card, 'bir-new.pdf')

    expect(await within(card).findByText('Uploading bir-new.pdf… 45%')).toBeInTheDocument()
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '45')

    await act(async () => finish())
    expect(await within(screen.getByTestId('document-card-bir_certificate')).findByText('bir-new.pdf')).toBeInTheDocument()
  })

  it('keeps the old file name when the replacement fails', async () => {
    service.uploadDocument.mockRejectedValue({ response: { data: { message: 'The file is too large.' } } })
    const card = await renderStep()

    pick(card, 'bir-new.pdf')

    expect(await screen.findByText('The file is too large.')).toBeInTheDocument()
    expect(within(screen.getByTestId('document-card-bir_certificate')).getByText('bir-old.pdf')).toBeInTheDocument()
    expect(screen.queryByText('bir-new.pdf')).not.toBeInTheDocument()
  })
})
