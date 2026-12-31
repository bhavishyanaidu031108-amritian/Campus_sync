import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  Info,
  Lock,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useRole } from '../context/RoleContext';
import { Card, CardHeader } from '../components/ui/Card';
import { MetricStat } from '../components/ui/MetricStat';
import { Button } from '../components/ui/Button';
import { EventStatusBadge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { EventListSkeleton } from '../components/ui/Skeleton';
import { CreateEventModal } from '../components/events/CreateEventModal';
import { exportRowsToCsv, formatTimestamp, isValidUuid, shortId } from '../utils/format';

export function OrganizerDashboard() {
  const { enrichedEvents, summary, loading, refreshing, eventsError, refresh } = useData();
  const { organizerId, openIdentityModal } = useRole();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [scope, setScope] = useState('all'); // 'all' | 'mine'
  const [query, setQuery] = useState('');

  const scopedEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedEvents
      .filter((event) => {
        if (scope === 'mine' && isValidUuid(organizerId) && event.organizer_id !== organizerId) {
          return false;
        }
        if (!q) return true;
        return (
          (event.title || '').toLowerCase().includes(q) ||
          (event.organizer_id || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.registeredCount - a.registeredCount);
  }, [enrichedEvents, scope, organizerId, query]);

  const scopedStats = useMemo(() => {
    const totalEvents = scopedEvents.length;
    const openEvents = scopedEvents.filter((e) => e.isOpen).length;
    const closedEvents = scopedEvents.filter((e) => !e.isOpen).length;
    const totalRegistrations = scopedEvents.reduce((sum, e) => sum + e.registeredCount, 0);
    return { totalEvents, openEvents, closedEvents, totalRegistrations };
  }, [scopedEvents]);

  const handleExportParticipants = (event) => {
    const rows = event.eventRegistrations.map((reg) => [
      event.title,
      reg.id,
      reg.user_id,
      reg.created_at || '',
    ]);
    const safeName = (event.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    exportRowsToCsv(
      `participants-${safeName}.csv`,
      ['Event Title', 'Registration ID', 'Student User ID', 'Registered At'],
      rows
    );
  };

  const displayStats = scope === 'mine' && isValidUuid(organizerId) ? scopedStats : summary;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Organizer Dashboard</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Create events, track live seat fill rates, and inspect registered participants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={openIdentityModal}>
            {organizerId ? `Organizer: ${shortId(organizerId, 8)}` : 'Set Organizer ID'}
          </Button>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Event
          </Button>
        </div>
      </div>

      {eventsError && (
        <ErrorBanner
          title="Unable to load organizer events"
          error={eventsError}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStat
          label="Total Events"
          value={loading ? '—' : displayStats.totalEvents}
          hint={scope === 'mine' && organizerId ? 'Matching Organizer ID' : 'Across Campus Sync'}
          icon={Calendar}
        />
        <MetricStat
          label="Open Events"
          value={loading ? '—' : displayStats.openEvents}
          hint="Currently accepting sign-ups"
          icon={CheckCircle2}
        />
        <MetricStat
          label="Closed Events"
          value={loading ? '—' : displayStats.closedEvents}
          hint="Registration closed"
          icon={Lock}
        />
        <MetricStat
          label="Total Registrations"
          value={loading ? '—' : displayStats.totalRegistrations}
          hint="Confirmed participant rows"
          icon={Users}
        />
      </div>

      {/* Backend support notice */}
      <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-800">Supported operations:</strong>{' '}
          Creating events (<code className="rounded bg-slate-100 px-1 py-0.5">POST /add-event</code>)
          and viewing participants (<code className="rounded bg-slate-100 px-1 py-0.5">GET /registrations</code>).
          Editing, closing, and deleting events require new Flask endpoints and are clearly
          marked as unavailable instead of faked.
        </p>
      </div>

      {/* Events management table */}
      <Card padding={false}>
        <CardHeader
          title="Managed Events"
          description="Click Participants to view student UUIDs and export CSV"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter events…"
                  className="h-8 w-44 rounded-md border border-[#cbd2dc] bg-white pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
                />
              </div>

              <div className="inline-flex h-8 items-center rounded-md border border-[#e2e5eb] bg-slate-100/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium ${
                    scope === 'all' ? 'bg-white text-[#1b365d] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isValidUuid(organizerId)) {
                      openIdentityModal();
                    } else {
                      setScope('mine');
                    }
                  }}
                  className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium ${
                    scope === 'mine' ? 'bg-white text-[#1b365d] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  My ID
                </button>
              </div>
            </div>
          }
        />

        {loading ? (
          <EventListSkeleton rows={5} />
        ) : scopedEvents.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No events match your filter"
            description="Create a new event or switch to showing all campus events."
            action={
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Create Event
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e5eb] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Participation</th>
                  <th className="px-5 py-3">Organizer ID</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e5eb]">
                {scopedEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/events/${event.id}`}
                        className="font-medium text-slate-900 hover:text-[#2556a8]"
                      >
                        {event.title}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {shortId(event.id, 13)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <EventStatusBadge event={event} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="tabular-nums font-medium text-slate-800">
                            {event.registeredCount} / {event.capacity ?? '—'}
                          </span>
                          <span className="tabular-nums text-slate-500">
                            {event.fillPercent}%
                          </span>
                        </div>
                        <ProgressBar
                          value={event.fillPercent}
                          tone={!event.isOpen ? 'closed' : event.isFull ? 'full' : 'open'}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-600">
                      {shortId(event.organizer_id, 13)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedEvent(event)}
                        >
                          <Users className="h-3.5 w-3.5" />
                          Participants ({event.registeredCount})
                        </Button>
                        <button
                          type="button"
                          disabled
                          title="Edit / Close / Delete endpoints are not implemented in the current Flask backend"
                          className="cursor-not-allowed rounded border border-dashed border-slate-200 px-2 py-1 text-[11px] text-slate-400"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Event Modal */}
      <CreateEventModal open={createOpen} onClose={() => setCreateOpen(false)} />

      {/* Participants Modal */}
      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent ? `Participants — ${selectedEvent.title}` : 'Participants'}
        description={
          selectedEvent
            ? `${selectedEvent.registeredCount} of ${selectedEvent.capacity ?? '—'} seats filled.`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {selectedEvent && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                User names and emails are not returned by the current backend API.
              </p>
              {selectedEvent.eventRegistrations.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleExportParticipants(selectedEvent)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              )}
            </div>

            {selectedEvent.eventRegistrations.length === 0 ? (
              <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                No students registered for this event yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-md border border-[#e2e5eb]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-[#e2e5eb] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Student User ID</th>
                      <th className="px-4 py-2.5">Registered At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e5eb]">
                    {selectedEvent.eventRegistrations.map((reg, index) => (
                      <tr key={reg.id}>
                        <td className="px-4 py-2.5 tabular-nums text-slate-500">
                          {index + 1}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-800">
                          {reg.user_id}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {formatTimestamp(reg.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
