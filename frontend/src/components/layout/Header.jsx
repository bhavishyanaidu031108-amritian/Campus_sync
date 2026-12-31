import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, RefreshCw, UserRound } from 'lucide-react';
import { ROLES, useRole } from '../../context/RoleContext';
import { useData } from '../../context/DataContext';
import { formatRelativeTime, shortId } from '../../utils/format';

function getPageMeta(pathname) {
  if (pathname === '/') return { title: 'Dashboard', section: 'Student Portal' };
  if (pathname === '/events') return { title: 'Explore Events', section: 'Student Portal' };
  if (pathname.startsWith('/events/')) return { title: 'Event Details', section: 'Events' };
  if (pathname === '/registrations') return { title: 'My Registrations', section: 'Student Portal' };
  if (pathname === '/organizer') return { title: 'Organizer Dashboard', section: 'Management' };
  if (pathname === '/admin') return { title: 'Admin Overview', section: 'Management' };
  return { title: 'Campus Sync', section: 'Platform' };
}

export function Header({ onOpenMobileMenu }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { role, setRole, studentId, organizerId, openIdentityModal } = useRole();
  const { refreshing, lastUpdated, refresh } = useData();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const meta = getPageMeta(pathname);
  const activeId = role === 'organizer' ? organizerId : role === 'student' ? studentId : '';

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole.id);
    navigate(nextRole.defaultPath);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e2e5eb] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-md border border-[#e2e5eb] p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
        <div className="min-w-0">
          <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
            {meta.section}
          </p>
          <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-[15px]">
            {meta.title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Manual Refresh */}
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          title={lastUpdated ? `Last updated ${formatRelativeTime(lastUpdated)}` : 'Refresh data'}
          className="hidden h-8 items-center gap-1.5 rounded-md border border-[#e2e5eb] bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 md:inline-flex"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{lastUpdated ? formatRelativeTime(lastUpdated) : 'Refresh'}</span>
        </button>

        {/* Active Profile / UUID Button */}
        <button
          type="button"
          onClick={openIdentityModal}
          title="Set active Student or Organizer UUID (no authentication required)"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#e2e5eb] bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:px-2.5"
        >
          <UserRound className="h-3.5 w-3.5 text-slate-500" />
          <span className="hidden font-mono text-[11px] sm:inline">
            {role === 'admin'
              ? 'Admin view'
              : activeId
                ? shortId(activeId, 4, 4)
                : 'Set ID'}
          </span>
        </button>

        {/* Role Switcher (Top-right) */}
        <div
          role="group"
          aria-label="Switch interface role (demo view switcher, not authentication)"
          title="Switches the active interface view only — not authentication"
          className="inline-flex h-8 items-center rounded-md border border-[#e2e5eb] bg-slate-100/80 p-0.5"
        >
          {ROLES.map((item) => {
            const active = role === item.id;
            const mobileLabel =
              item.id === 'student' ? 'Stu' : item.id === 'organizer' ? 'Org' : 'Adm';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleRoleSwitch(item)}
                aria-pressed={active}
                aria-label={item.label}
                className={`h-7 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs ${
                  active
                    ? 'bg-white text-[#1b365d] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">{mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
