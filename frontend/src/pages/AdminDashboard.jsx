import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  Search,
  Server,
  Users,
  XCircle,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { API_BASE_URL, API_CAPABILITIES } from '../services/api';
import { Card, CardHeader } from '../components/ui/Card';
import { MetricStat } from '../components/ui/MetricStat';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EventListSkeleton } from '../components/ui/Skeleton';
import { exportRowsToCsv, formatNumber, formatTimestamp, shortId } from '../utils/format';

export function AdminDashboard() {
  const {
    health,
    healthError,
    eventsError,
    registrationsError,
    enrichedEvents,
    registrations,
    summary,
    loading,
    refreshing,
    refresh,
  } = useData();

  const [regSearch, setRegSearch] = useState('');

  const topEvents = useMemo(
    () =>
      [...enrichedEvents]
        .sort((a, b) => b.registeredCount - a.registeredCount)
        .slice(0, 8),
    [enrichedEvents]
  );

  const filteredRegistrations = useMemo(() => {
    const eventMap = new Map(enrichedEvents.map((e) => [e.id, e.title]));
    const q = regSearch.trim().toLowerCase();
    return [...registrations]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .map((r) => ({ ...r, eventTitle: eventMap.get(r.event_id) || shortId(r.event_id, 13) }))
      .filter((r) => {
        if (!q) return true;
        return (
          r.eventTitle.toLowerCase().includes(q) ||
          (r.user_id || '').toLowerCase().includes(q) ||
          (r.id || '').toLowerCase().includes(q)
        );
      });
  }, [registrations, enrichedEvents, regSearch]);

  const handleExportAllRegs = () => {
    exportRowsToCsv(
      'campus-sync-registrations.csv',
      ['Registration ID', 'Student User ID', 'Event ID', 'Event Title', 'Created At'],
      filteredRegistrations.map((r) => [
        r.id,
        r.user_id,
        r.event_id,
        r.eventTitle,
        r.created_at || '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Admin Overview</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Platform metrics derived strictly from live Flask API responses — no fabricated
            analytics.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={refresh} loading={refreshing}>
          Refresh Snapshot
        </Button>
      </div>

      {(healthError || eventsError || registrationsError) && (
        <ErrorBanner
          title="Backend health warning"
          error={eventsError || registrationsError || healthError}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {/* System Health Card */}
      <Card>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600">
              <Server className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                API Endpoint
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-800">
                {API_BASE_URL || 'Not configured'}
              </p>
              <div className="mt-1">
                {health && !healthError ? (
                  <Badge variant="open" dot>
                    Online (GET / 200)
                  </Badge>
                ) : (
                  <Badge variant="closed" dot>
                    Unreachable
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Supabase Client
              </p>
              <p className="mt-0.5 text-xs text-slate-800">
                {health?.database || 'Status unavailable'}
              </p>
              <div className="mt-1">
                {eventsError || registrationsError ? (
                  <Badge variant="full" dot>
                    Query error (500)
                  </Badge>
                ) : health?.supabase_initialized ? (
                  <Badge variant="open" dot>
                    Initialized
                  </Badge>
                ) : (
                  <Badge variant="neutral">Unknown</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Active IDs Seen
              </p>
              <p className="mt-0.5 text-xs text-slate-800">
                {summary.uniqueOrganizersCount} organizers · {summary.uniqueStudentsCount} students
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Counted from events/registrations (no /users endpoint)
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Real KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStat
          label="Total Events"
          value={loading ? '—' : formatNumber(summary.totalEvents)}
          hint={`${summary.openEvents} open · ${summary.closedEvents} closed · ${summary.fullEvents} full`}
          icon={Calendar}
        />
        <MetricStat
          label="Total Registrations"
          value={loading ? '—' : formatNumber(summary.totalRegistrations)}
          hint="Rows returned by /registrations"
          icon={Users}
        />
        <MetricStat
          label="Total Seat Capacity"
          value={loading ? '—' : formatNumber(summary.totalCapacity)}
          hint="Sum of events.capacity"
          icon={Activity}
        />
        <MetricStat
          label="Overall Occupancy"
          value={loading ? '—' : `${summary.overallFillRate}%`}
          hint="Registrations ÷ total capacity"
          icon={CheckCircle2}
        />
      </div>

      {/* Occupancy breakdown & API capability matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card padding={false}>
          <CardHeader
            title="Event Occupancy Breakdown"
            description="Top events ranked by real registration count"
          />
          {loading ? (
            <EventListSkeleton rows={5} />
          ) : topEvents.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              No event data available.
            </p>
          ) : (
            <div className="divide-y divide-[#e2e5eb]">
              {topEvents.map((event) => (
                <div key={event.id} className="space-y-1.5 px-5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/events/${event.id}`}
                      className="truncate font-medium text-slate-800 hover:text-[#2556a8]"
                    >
                      {event.title}
                    </Link>
                    <span className="shrink-0 tabular-nums text-slate-600">
                      {event.registeredCount}/{event.capacity ?? '—'} ({event.fillPercent}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={event.fillPercent}
                    tone={!event.isOpen ? 'closed' : event.isFull ? 'full' : 'open'}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding={false}>
          <CardHeader
            title="Backend API Capability Matrix"
            description="Live Flask endpoints integrated vs. missing backend routes"
          />
          <ul className="divide-y divide-[#e2e5eb]">
            {API_CAPABILITIES.map((cap) => (
              <li
                key={`${cap.method}-${cap.path}`}
                className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate">
                    <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {cap.method}
                    </span>
                    <code className="text-[11px] text-slate-800">{cap.path}</code>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{cap.label}</p>
                </div>
                {cap.supported ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Live
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Missing
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Platform Registrations Table */}
      <Card padding={false}>
        <CardHeader
          title={`All Platform Registrations (${filteredRegistrations.length})`}
          description="Live log from GET /registrations"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder="Search event or UUID…"
                  className="h-8 w-48 rounded-md border border-[#cbd2dc] bg-white pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportAllRegs}
                disabled={filteredRegistrations.length === 0}
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </div>
          }
        />

        {loading ? (
          <EventListSkeleton rows={5} />
        ) : filteredRegistrations.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-slate-500">
            No registrations match your filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e5eb] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Event</th>
                  <th className="px-5 py-2.5">Student ID</th>
                  <th className="px-5 py-2.5">Registration ID</th>
                  <th className="px-5 py-2.5">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e5eb]">
                {filteredRegistrations.slice(0, 25).map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      <Link to={`/events/${reg.event_id}`} className="hover:text-[#2556a8]">
                        {reg.eventTitle}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-600">
                      {shortId(reg.user_id, 13)}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-500">
                      {shortId(reg.id, 13)}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {formatTimestamp(reg.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredRegistrations.length > 25 && (
              <p className="border-t border-[#e2e5eb] px-5 py-2.5 text-[11px] text-slate-500">
                Showing latest 25 of {filteredRegistrations.length} registrations. Use Export
                CSV for the full list.
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
