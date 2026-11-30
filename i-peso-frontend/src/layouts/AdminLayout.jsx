import { useState } from 'react'
import UnsavedChangesGuard from '@/components/common/UnsavedChangesGuard'
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronLeft, ChevronRight, KeyRound, LogOut, Menu, ShieldOff, X } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { adminService } from '@/services/adminService'
import { adminSafetyReportService } from '@/services/safetyReportService'
import IPesoLogo from '@/components/branding/IPesoLogo'
import SignOutConfirmDialog from '@/components/common/SignOutConfirmDialog'
import { canOpen, canOpenPath, moduleForPath } from '@/utils/adminAccess'
import ShellSearch from '@/components/shell/ShellSearch'

const navGroups = [
  // ========== CATEGORY 1: OVERVIEW ==========
  {
    name: 'OVERVIEW',
    items: [
      {
        to: '/admin/dashboard',
        module: moduleForPath('/admin/dashboard'),
        label: 'Dashboard',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>,
      },
    ]
  },

  // ========== CATEGORY 2: CONSTITUENT CRM ==========
  {
    name: 'CONSTITUENT CRM',
    items: [
      {
        to: '/admin/verification-queue',
        module: moduleForPath('/admin/verification-queue'),
        label: 'Verification queue',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
      },
      {
        to: '/admin/job-seekers',
        module: moduleForPath('/admin/job-seekers'),
        label: 'Job seekers',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>,
      },
      {
        to: '/admin/employers',
        module: moduleForPath('/admin/employers'),
        label: 'Employers',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
      },
      {
        to: '/admin/safety-reports',
        module: moduleForPath('/admin/safety-reports'),
        label: 'Safety reports',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.28a1 1 0 01.948.684l.544 1.632a1 1 0 00.948.684H19a2 2 0 012 2v6a2 2 0 01-2 2h-6.28a1 1 0 01-.948-.684l-.544-1.632A1 1 0 009.28 15H3z" /></svg>,
      },
      {
        to: '/admin/reviews',
        module: moduleForPath('/admin/reviews'),
        label: 'Reviews',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.5a.56.56 0 011.04 0l2.13 5.11a.56.56 0 00.47.34l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.47-.34l2.13-5.11z" /></svg>,
      },
    ]
  },

  // ========== CATEGORY 3: EMPLOYMENT HUB ==========
  {
    name: 'EMPLOYMENT HUB',
    items: [
      {
        to: '/admin/job-postings',
        module: moduleForPath('/admin/job-postings'),
        label: 'Job postings',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>,
      },
    ]
  },

  // ========== CATEGORY 4: GOVERNMENT & DOLE ==========
  {
    name: 'GOVERNMENT & DOLE',
    items: [
      {
        to: '/admin/government-programs',
        module: moduleForPath('/admin/government-programs'),
        label: 'Government programs',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
      },
      {
        to: '/admin/job-fairs',
        module: moduleForPath('/admin/job-fairs'),
        label: 'Job fairs',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
      },
      {
        to: '/admin/dole-reporting',
        module: moduleForPath('/admin/dole-reporting'),
        label: 'DOLE reporting',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
      },
      {
        to: '/admin/placement-report',
        module: moduleForPath('/admin/placement-report'),
        label: 'Placement reports',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
      },
    ]
  },

  // ========== CATEGORY 5: SYSTEM & REPORTS ==========
  {
    name: 'SYSTEM & REPORTS',
    items: [
      {
        to: '/admin/labor-analytics',
        module: moduleForPath('/admin/labor-analytics'),
        label: 'Labor analytics',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>,
      },
      {
        to: '/admin/location-data-quality',
        module: moduleForPath('/admin/location-data-quality'),
        label: 'Location data',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      },
      {
        to: '/admin/sms-notifications',
        module: moduleForPath('/admin/sms-notifications'),
        label: 'SMS',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>,
      },
      {
        to: '/admin/sms-templates',
        module: moduleForPath('/admin/sms-templates'),
        label: 'SMS templates',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v3H4V5zM4 12h16M4 16h10M4 20h7" /></svg>,
      },
      {
        to: '/admin/activity-logs',
        module: moduleForPath('/admin/activity-logs'),
        label: 'Activity logs',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
      },
    ]
  },

  // ========== CATEGORY 6: CONFIGURATION ==========
  {
    name: 'CONFIGURATION',
    items: [
      {
        to: '/admin/staff',
        module: moduleForPath('/admin/staff'),
        label: 'Staff and OJT',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.856-1.487M15 10a3 3 0 11-6 0 3 3 0 016 0zM15 20H9m6 0h6v-2a9 9 0 00-9-9H6a9 9 0 00-9 9v2h6" /></svg>,
      },
      {
        to: '/admin/positions',
        module: moduleForPath('/admin/positions'),
        label: 'Positions',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>,
      },
      {
        to: '/admin/role-permissions',
        module: moduleForPath('/admin/role-permissions'),
        label: 'Duties and responsibilities',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>,
      },
      {
        to: '/admin/content-modules',
        module: moduleForPath('/admin/content-modules'),
        label: 'Content modules',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
      },
      {
        to: '/admin/settings',
        module: moduleForPath('/admin/settings'),
        label: 'System settings',
        icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      },
    ]
  },
]

const AdminLayout = () => {
  const user      = useAuthStore((s) => s.user)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)

  // Drives the "Employer Verification" sidebar badge — pulled from the same
  // summary the verification queue's own stat cards use, so the nav never
  // shows "pending" when the queue is actually empty.
  const { data: employerSummary } = useQuery({
    queryKey: ['admin', 'employerSummary'],
    queryFn: adminService.getEmployerSummary,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  })
  const pendingEmployerCount = employerSummary?.pending ?? 0

  // "Reports & Safety" badge: new reports nobody has started reviewing yet.
  const { data: safetySummary } = useQuery({
    queryKey: ['admin', 'safetyReportSummary'],
    queryFn: adminSafetyReportService.summary,
    enabled: canOpen(user, 'constituent_crm'),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  })
  const newSafetyReports = safetySummary?.submitted ?? 0

  const initials = user?.name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() ?? 'AD'
  const location = useLocation()

  // Only what this account's role can open; a category with nothing left is dropped.
  const visibleGroups = navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => canOpen(user, item.module)) }))
    .filter((group) => group.items.length > 0)
  const accountLabel = user?.position_label ?? user?.admin_role?.name ?? 'Administrator Account'
  const titleCase = (name) => name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace('Dole', 'DOLE').replace('Crm', 'CRM').replace(' & ', ' and ')
  const searchGroups = visibleGroups.map((group) => ({ heading: titleCase(group.name), items: group.items }))
  const activeItem = visibleGroups.flatMap((group) => group.items.map((item) => ({ ...item, group: titleCase(group.name) })))
    .filter((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0]

  const sidebar = (
    <>
        <div className={`flex h-[72px] items-center border-b border-white/10 ${collapsed ? 'justify-center px-4' : 'gap-3 px-5'}`}>
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white"><IPesoLogo className="h-full w-full" /></div>
          {!collapsed && (
            <div className="leading-tight">
              <p className="text-base font-bold tracking-tight text-white">i-PESO</p>
              <p className="text-xs text-white/60">PESO Staff</p>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Administration">
          {visibleGroups.map((group) => (
            <div key={group.name}>
              {!collapsed && (
                <p className="portal-sidebar-eyebrow px-3 pb-1.5">
                  {titleCase(group.name)}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map(({ to, label, icon }) => {
                  const badgeCount = to === '/admin/verification-queue' ? pendingEmployerCount : to === '/admin/safety-reports' ? newSafetyReports : 0

                  return (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === '/admin/dashboard'}
                      title={collapsed ? label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `min-h-10 px-3 py-2 ${
                          isActive
                            ? 'portal-sidebar-link-active'
                            : 'portal-sidebar-link'
                        } ${collapsed ? 'justify-center' : 'gap-3'}`
                      }
                    >
                      <span className="flex-shrink-0">{icon}</span>
                      {!collapsed && label}
                      {badgeCount > 0 && !collapsed && (
                        <span className="portal-sidebar-badge" aria-label={`${badgeCount} waiting`}>
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className={`mb-2 flex items-center ${collapsed ? 'justify-center' : 'gap-3 px-2 py-2'}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-gold text-xs font-black text-brand-navy">{initials}</span>
            {!collapsed && <div className="min-w-0"><p className="truncate text-sm font-bold text-white">{user?.name}</p><p className="truncate text-xs text-blue-200">{accountLabel}</p></div>}
          </div>
          <Link
            to="/admin/set-password"
            title={collapsed ? 'Change password' : undefined}
            onClick={() => setMobileOpen(false)}
            className={`portal-sidebar-action flex ${collapsed ? 'justify-center' : 'gap-3 px-3'}`}
          >
            <KeyRound className="h-4 w-4" />{!collapsed && 'Change password'}
          </Link>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={`portal-sidebar-action hidden md:flex ${collapsed ? 'justify-center' : 'gap-3 px-3'}`}
          >
            <ChevronLeft className={`h-5 w-5 transition ${collapsed ? 'rotate-180' : ''}`} />{!collapsed && 'Collapse sidebar'}
          </button>
          <button onClick={() => { setMobileOpen(false); setSignOutOpen(true) }} className={`flex w-full items-center rounded-lg py-2.5 text-sm font-semibold text-red-200 hover:bg-red-500/10 hover:text-red-100 ${collapsed ? 'justify-center' : 'gap-3 px-3'}`}>
            <LogOut className="h-4 w-4" />{!collapsed && 'Sign out'}
          </button>
        </div>
    </>
  )

  return (
    <div className="portal-shell flex min-h-screen bg-brand-canvas">

      <aside className={`portal-sidebar sticky top-0 hidden h-screen flex-col transition-all duration-200 md:flex ${collapsed ? 'w-20' : 'w-[280px]'}`}>
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
          <aside className="portal-sidebar relative flex h-full w-[280px] flex-col shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">

        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => { setCollapsed(false); setMobileOpen(true) }} className="rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden" aria-label="Open navigation">
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <nav className="flex min-w-0 items-center gap-2 text-sm text-slate-500" aria-label="Breadcrumb">
              <span className="hidden sm:inline">{activeItem?.group ?? 'PESO Administration'}</span>
              {activeItem && <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:block" aria-hidden="true" />}
              {activeItem && <span className="truncate font-semibold text-slate-900" aria-current="page">{activeItem.label}</span>}
            </nav>
          </div>

          <div className="flex flex-1 justify-end md:justify-center">
            <ShellSearch groups={searchGroups} recordPortal="admin" placeholder="Search seekers, employers, job postings, pages…" />
          </div>

          <div className="flex items-center gap-3 rounded-xl p-1.5 lg:pr-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8f0fc] text-xs font-bold text-brand-navy">{initials}</span>
            <span className="hidden text-left leading-tight lg:block">
              <span className="block max-w-44 truncate text-sm font-semibold text-slate-900">{user?.name}</span>
              <span className="block max-w-44 truncate text-xs text-slate-500">{accountLabel}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-slate-300 lg:block" aria-hidden="true" />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {canOpenPath(user, location.pathname) ? <Outlet /> : <NoAccess />}
          <UnsavedChangesGuard />
        </main>
      </div>
      <SignOutConfirmDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </div>
  )
}

// Shown when someone opens a page their role doesn't include (e.g. from an old
// link) — the API would refuse the data anyway.
function NoAccess() {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <ShieldOff className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-lg font-bold text-slate-950">You don't have access to this page</h1>
      <p className="mt-2 text-sm text-slate-500">
        Your role doesn't include this section. If you need it for your work, ask the PESO system administrator.
      </p>
      <Link to="/admin/dashboard" className="mt-6 inline-flex rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0f2d56]">
        Back to dashboard
      </Link>
    </div>
  )
}

export default AdminLayout

