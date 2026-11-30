import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { useAuthStore } from '@/stores/authStore'
import PositionsPage from '../PositionsPage'

const service = vi.hoisted(() => ({
  staffService: { getPositions: vi.fn(), createPosition: vi.fn(), updatePosition: vi.fn(), deletePosition: vi.fn() },
}))
vi.mock('@/services/staffService', () => service)

const positions = [
  { value: 'peso_office_manager', label: 'PESO Office Manager', title: 'PESO Office Manager', default_role: 'administrator', reports_to: null, is_system: true, staff_count: 1 },
  { value: 'administrative_aide', label: 'Administrative Aide', title: 'Administrative Aide', default_role: 'administrative-aide', reports_to: 'peso_office_manager', is_system: true, staff_count: 3 },
  { value: 'job_placement_officer', label: 'Job Placement Officer', title: 'Job Placement Officer I', default_role: 'administrative-aide', reports_to: 'peso_office_manager', is_system: false, staff_count: 0 },
  { value: 'labor_inspector', label: 'Labor Inspector', title: 'Labor Inspector', default_role: 'administrative-aide', reports_to: 'peso_office_manager', is_system: false, staff_count: 2 },
]
const roles = [{ slug: 'administrator', name: 'System Administrator' }, { slug: 'administrative-aide', name: 'Administrative Aide' }, { slug: 'ojt-intern', name: 'OJT Intern' }]

// A row's name starts with its position (other rows may mention it as their role).
const row = (name) => screen.getByRole('row', { name: new RegExp(`^${name}`) })

function renderPage({ admin = true } = {}) {
  useAuthStore.setState({ user: { is_system_administrator: admin, access: { configuration: admin ? 'manage' : 'view' } } })
  service.staffService.getPositions.mockResolvedValue({ data: positions, roles })
  return renderWithProviders(<PositionsPage />)
}

describe('PositionsPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists every position with its access role and how many staff hold it', async () => {
    renderPage()

    expect(await screen.findByRole('row', { name: /Job Placement Officer/ })).toBeInTheDocument()
    expect(within(row('Administrative Aide')).getByText('3')).toBeInTheDocument()
    expect(within(row('Administrative Aide')).getByText('Built-in')).toBeInTheDocument()
    expect(within(row('PESO Office Manager')).getByText('System Administrator')).toBeInTheDocument()
  })

  it('adds a position', async () => {
    service.staffService.createPosition.mockResolvedValue({ message: 'Position added.' })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Add position' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Position name/), 'Employment Facilitator')
    await user.type(within(dialog).getByLabelText(/Full title/), 'Employment Facilitator II')
    await user.selectOptions(within(dialog).getByLabelText(/Default access role/), 'ojt-intern')
    await user.click(within(dialog).getByRole('button', { name: 'Add position' }))

    await waitFor(() => expect(service.staffService.createPosition).toHaveBeenCalledWith({
      label: 'Employment Facilitator', title: 'Employment Facilitator II', default_role: 'ojt-intern', reports_to: 'peso_office_manager',
    }))
    // The system administrator role is only for the Office Manager, so it isn't offered.
    expect(within(dialog).queryByRole('option', { name: 'System Administrator' })).not.toBeInTheDocument()
  })

  it('renames a position', async () => {
    service.staffService.updatePosition.mockResolvedValue({ message: 'Position updated.' })
    const user = userEvent.setup()
    renderPage()

    await user.click(within(await screen.findByRole('row', { name: /Job Placement Officer/ })).getByRole('button', { name: /Edit/ }))
    const name = within(screen.getByRole('dialog')).getByLabelText(/Position name/)
    await user.clear(name)
    await user.type(name, 'Employment Officer')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(service.staffService.updatePosition).toHaveBeenCalledWith('job_placement_officer', expect.objectContaining({ label: 'Employment Officer' })))
  })

  it('removes an unused added position, but not a built-in one or one staff still hold', async () => {
    service.staffService.deletePosition.mockResolvedValue({ message: 'Position removed.' })
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('row', { name: /Job Placement Officer/ })
    expect(within(row('Administrative Aide')).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(within(row('Labor Inspector')).getByRole('button', { name: /Remove/ })).toBeDisabled()

    await user.click(within(row('Job Placement Officer')).getByRole('button', { name: /Remove/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove position' }))

    await waitFor(() => expect(service.staffService.deletePosition).toHaveBeenCalledWith('job_placement_officer'))
  })

  it('lets other staff look but not change positions', async () => {
    renderPage({ admin: false })

    await screen.findByRole('row', { name: /Job Placement Officer/ })
    expect(screen.queryByRole('button', { name: 'Add position' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Only the system administrator can change them/)).toBeInTheDocument()
  })
})
