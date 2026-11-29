import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DownloadNSRPButton from '../DownloadNSRPButton'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/api', () => ({ default: api }))

describe('DownloadNSRPButton', () => {
  beforeEach(() => {
    api.get.mockReset().mockResolvedValue({ data: new Blob(['%PDF'], { type: 'application/pdf' }), headers: {} })
    URL.createObjectURL = vi.fn(() => 'blob:nsrp')
    URL.revokeObjectURL = vi.fn()
  })

  it('previews the NSRP form before downloading it', async () => {
    const user = userEvent.setup()
    render(<DownloadNSRPButton seekerId={7} lastName="Santos" firstName="Maria" />)

    await user.click(screen.getByRole('button', { name: 'Preview' }))

    expect(await screen.findByTitle('NSRP form preview')).toHaveAttribute('src', 'blob:nsrp')
    expect(api.get).toHaveBeenCalledWith('/admin/job-seekers/7/export-nsrp-pdf', expect.objectContaining({ responseType: 'blob' }))
    expect(screen.getByText('Preview of NSRP_Jobseeker_Santos_Maria.pdf')).toBeInTheDocument()
  })
})
