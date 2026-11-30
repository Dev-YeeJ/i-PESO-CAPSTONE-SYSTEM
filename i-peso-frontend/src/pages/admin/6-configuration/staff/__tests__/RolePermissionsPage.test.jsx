import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils'
import { useAuthStore } from '@/stores/authStore'
import RolePermissionsPage from '../RolePermissionsPage'

vi.mock('@/services/staffService', () => ({
  staffService: { getRoles: vi.fn().mockResolvedValue({ data: [], available_modules: {}, access_levels: {} }) },
}))

describe('RolePermissionsPage', () => {
  it('is called Duties and Responsibilities', async () => {
    useAuthStore.setState({ user: { is_system_administrator: false } })
    renderWithProviders(<RolePermissionsPage />)

    expect(await screen.findByRole('heading', { name: 'Duties and Responsibilities' })).toBeInTheDocument()
    expect(screen.queryByText(/Roles & Permissions/)).not.toBeInTheDocument()
  })
})
