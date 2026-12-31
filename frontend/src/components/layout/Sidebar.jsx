import { NavLink } from 'react-router-dom';
import {
  CalendarCheck2,
  LayoutDashboard,
  Compass,
  Ticket,
  Briefcase,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useData } from '../../context/DataContext';

const STUDENT_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/events', label: 'Explore Events', icon: Compass },
  { to: '/registrations', label: 'My Registrations', icon: Ticket },
];

const MANAGEMENT_NAV = [
  { to: '/organizer', label: 'Organizer Dashboard', icon: Briefcase },
  { to: '/admin', label: 'Admin Overview', icon: ShieldCheck },
];

function NavSection({ title, items, onNavigate }) {
  return (
    <div>
      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </p>
      <nav className="space-y-0.5" aria-label={title}>
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#eef2f8] text-[#1b365d]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar({ mobileOpen, onClose }) {
  const { health, healthError, eventsError } = useData();
  const isHealthy = Boolean(health?.supabase_initialized) && !healthError && !eventsError;
  const isDegraded = Boolean(health) && !healthError && Boolean(eventsError);

  const statusLabel = isHealthy
    ? 'API & DB connected'
    : isDegraded
      ? 'API online, DB error'
      : healthError || eventsError
        ? 'API unreachable'
        : 'Checking API…';

  const statusDot = isHealthy
    ? 'bg-emerald-500'
    : isDegraded
      ? 'bg-amber-500'
      : healthError || eventsError
        ? 'bg-rose-500'
        : 'bg-slate-400';

  const content = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#e2e5eb] px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1b365d] text-white">
            <CalendarCheck2 className="h-4.5 w-4.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
              Campus Sync
            </p>
            <p className="truncate text-[11px] text-slate-500">Event Management</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <NavSection title="Student" items={STUDENT_NAV} onNavigate={onClose} />
        <NavSection title="Management" items={MANAGEMENT_NAV} onNavigate={onClose} />
      </div>

      <div className="border-t border-[#e2e5eb] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot}`} />
          <span className="truncate text-xs font-medium text-slate-700">
            {statusLabel}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Auto-refresh every 30s (tab visible)
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[#e2e5eb] lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-[#e2e5eb] shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
