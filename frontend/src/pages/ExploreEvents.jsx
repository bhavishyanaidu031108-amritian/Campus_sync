import { useEffect, useMemo, useState } from 'react';
import { Search, CalendarX2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useRole } from '../context/RoleContext';
import { useToast } from '../context/ToastContext';
import { campusApi } from '../services/api';
import { Card } from '../components/ui/Card';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { EventListSkeleton } from '../components/ui/Skeleton';
import { EventCard } from '../components/events/EventCard';
import { isValidUuid } from '../utils/format';

const STATUS_FILTERS = [
  { id: 'all', label: 'All events' },
  { id: 'available', label: 'Open with seats' },
  { id: 'open', label: 'All open' },
  { id: 'full', label: 'Full' },
  { id: 'closed', label: 'Closed' },
];

export function ExploreEvents() {
  const {
    enrichedEvents,
    registrations,
    loading,
    refreshing,
    eventsError,
    refresh,
  } = useData();
  const { studentId, openIdentityModal } = useRole();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('demand');
  const [studentRegIds, setStudentRegIds] = useState(new Set());
  const [registeringEventId, setRegisteringEventId] = useState(null);

  useEffect(() => {
    if (!isValidUuid(studentId)) {
      setStudentRegIds(new Set());
      return;
    }
    const matching = registrations
      .filter((r) => r.user_id === studentId)
      .map((r) => r.event_id);
    setStudentRegIds(new Set(matching));
  }, [studentId, registrations]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();

    return enrichedEvents
      .filter((event) => {
        if (statusFilter === 'available' && !(event.isOpen && !event.isFull)) return false;
        if (statusFilter === 'open' && !event.isOpen) return false;
        if (statusFilter === 'full' && !(event.isOpen && event.isFull)) return false;
        if (statusFilter === 'closed' && event.isOpen) return false;

        if (!q) return true;
        return (
          (event.title || '').toLowerCase().includes(q) ||
          (event.id || '').toLowerCase().includes(q) ||
          (event.organizer_id || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
        if (sortBy === 'seats') return (b.seatsRemaining ?? -1) - (a.seatsRemaining ?? -1);
        if (sortBy === 'capacity') return (b.capacity ?? 0) - (a.capacity ?? 0);
        return b.registeredCount - a.registeredCount;
      });
  }, [enrichedEvents, query, statusFilter, sortBy]);

  const handleRegister = async (event) => {
    if (!isValidUuid(studentId)) {
      toast.info('Please set your Student User ID before registering.', 'Student ID needed');
      openIdentityModal();
      return;
    }

    setRegisteringEventId(event.id);
    try {
      await campusApi.registerEvent(studentId, event.id);
      toast.success(`Registered for "${event.title}".`, 'Registration confirmed');
      await refresh();
    } catch (err) {
      toast.error(err?.message || 'Unable to complete registration.');
    } finally {
      setRegisteringEventId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-slate-900">Explore Campus Events</h2>
        <p className="text-xs text-slate-500">
          Search events by title, organizer UUID, or status. Category filtering is not
          available because the current database schema has no category column.
        </p>
      </div>

      {eventsError && (
        <ErrorBanner
          title="Unable to load events from backend"
          error={eventsError}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {/* Search & filter bar */}
      <Card padding={false} className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by event name or UUID…"
              aria-label="Search events"
              className="h-9 w-full rounded-md border border-[#cbd2dc] bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#e2e5eb] bg-slate-100/70 p-0.5">
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setStatusFilter(filter.id)}
                    className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-[#1b365d] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort events"
              className="h-9 rounded-md border border-[#cbd2dc] bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#2556a8] focus:outline-none"
            >
              <option value="demand">Sort: Most registered</option>
              <option value="seats">Sort: Most seats left</option>
              <option value="capacity">Sort: Highest capacity</option>
              <option value="title">Sort: Title (A–Z)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Result count */}
      {!loading && !eventsError && (
        <p className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-800">{filteredEvents.length}</span>{' '}
          of {enrichedEvents.length} events
        </p>
      )}

      {/* Event grid */}
      {loading ? (
        <Card padding={false}>
          <EventListSkeleton rows={6} />
        </Card>
      ) : filteredEvents.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarX2}
            title="No matching events"
            description="Try adjusting your search query or status filter."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered={studentRegIds.has(event.id)}
              registering={registeringEventId === event.id}
              onRegister={handleRegister}
            />
          ))}
        </div>
      )}
    </div>
  );
}
