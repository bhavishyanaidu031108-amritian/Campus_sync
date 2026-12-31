import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Ticket,
  UserRound,
  Users,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useRole } from '../context/RoleContext';
import { useToast } from '../context/ToastContext';
import { campusApi } from '../services/api';
import { Card, CardHeader } from '../components/ui/Card';
import { MetricStat } from '../components/ui/MetricStat';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EmptyState } from '../components/ui/EmptyState';
import { EventListSkeleton } from '../components/ui/Skeleton';
import { EventCard } from '../components/events/EventCard';
import { formatTimestamp, isValidUuid, shortId } from '../utils/format';

export function StudentDashboard() {
  const {
    enrichedEvents,
    registrations,
    summary,
    loading,
    refreshing,
    eventsError,
    registrationsError,
    refresh,
  } = useData();
  const { studentId, openIdentityModal } = useRole();
  const toast = useToast();

  const [studentRegs, setStudentRegs] = useState([]);
  const [studentRegsLoading, setStudentRegsLoading] = useState(false);
  const [registeringEventId, setRegisteringEventId] = useState(null);

  useEffect(() => {
    let active = true;
    if (!isValidUuid(studentId)) {
      setStudentRegs([]);
      return undefined;
    }

    setStudentRegsLoading(true);
    campusApi
      .getStudentRegistrations(studentId)
      .then((res) => {
        if (!active) return;
        setStudentRegs(Array.isArray(res?.registrations) ? res.registrations : []);
      })
      .catch(() => {
        if (!active) return;
        setStudentRegs([]);
      })
      .finally(() => {
        if (active) setStudentRegsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [studentId, registrations]);

  const registeredEventIds = useMemo(
    () => new Set(studentRegs.map((r) => r.event_id)),
    [studentRegs]
  );

  // Featured open events with seats available, ordered by participation activity
  const featuredEvents = useMemo(
    () =>
      enrichedEvents
        .filter((e) => e.isOpen && !e.isFull)
        .sort((a, b) => b.registeredCount - a.registeredCount)
        .slice(0, 3),
    [enrichedEvents]
  );

  // Latest registrations across campus (real created_at timestamps from backend)
  const recentRegistrations = useMemo(() => {
    const eventMap = new Map(enrichedEvents.map((e) => [e.id, e]));
    return [...registrations]
      .filter((r) => r.created_at)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 5)
      .map((r) => ({ ...r, eventTitle: eventMap.get(r.event_id)?.title || shortId(r.event_id) }));
  }, [registrations, enrichedEvents]);

  // Open events list (most recently returned by API — no invented dates)
  const recentEvents = useMemo(
    () => [...enrichedEvents].slice(0, 5),
    [enrichedEvents]
  );

  const handleRegister = async (event) => {
    if (!isValidUuid(studentId)) {
      toast.info('Set your Student User ID first to register for events.', 'Student ID needed');
      openIdentityModal();
      return;
    }

    setRegisteringEventId(event.id);
    try {
      await campusApi.registerEvent(studentId, event.id);
      toast.success(`Registered for "${event.title}".`, 'Registration confirmed');
      await refresh();
    } catch (err) {
      toast.error(err?.message || 'Registration failed.');
    } finally {
      setRegisteringEventId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="surface-card flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Welcome to Campus Sync
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Browse campus events, check live seat availability, and manage your registrations.
          </p>
          {studentId ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <UserRound className="h-3.5 w-3.5 text-slate-400" />
              <span>Active Student ID:</span>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                {shortId(studentId, 13)}
              </code>
              <button
                type="button"
                onClick={openIdentityModal}
                className="ml-1 cursor-pointer font-medium text-[#2556a8] hover:underline"
              >
                Change
              </button>
            </p>
          ) : (
            <p className="mt-2 text-xs text-amber-800">
              No Student ID selected yet.{' '}
              <button
                type="button"
                onClick={openIdentityModal}
                className="cursor-pointer font-semibold underline"
              >
                Set your UUID
              </button>{' '}
              to register for events and view your personal registrations.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link to="/events">
            <Button variant="primary">
              <Compass className="h-4 w-4" />
              Explore Events
            </Button>
          </Link>
          <Link to="/registrations">
            <Button variant="secondary">
              <Ticket className="h-4 w-4" />
              My Registrations
            </Button>
          </Link>
        </div>
      </div>

      {/* API Errors */}
      {(eventsError || registrationsError) && (
        <ErrorBanner
          title="Unable to load live campus data"
          error={eventsError || registrationsError}
          onRetry={refresh}
          retrying={refreshing}
        />
      )}

      {/* Key metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricStat
          label="Available Events"
          value={loading ? '—' : summary.availableEvents}
          hint="Open with seats remaining"
          icon={Calendar}
        />
        <MetricStat
          label="Total Events"
          value={loading ? '—' : summary.totalEvents}
          hint={`${summary.openEvents} open · ${summary.closedEvents} closed`}
          icon={Compass}
        />
        <MetricStat
          label="My Registrations"
          value={!studentId ? '—' : studentRegsLoading ? '…' : studentRegs.length}
          hint={studentId ? `For ${shortId(studentId, 8)}` : 'Set Student ID to view'}
          icon={CheckCircle2}
        />
        <MetricStat
          label="Seat Occupancy"
          value={loading ? '—' : `${summary.overallFillRate}%`}
          hint={`${summary.totalRegistrations} / ${summary.totalCapacity} total seats`}
          icon={Users}
        />
      </div>

      {/* Featured Open Events */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Featured Open Events
            </h3>
            <p className="text-xs text-slate-500">
              Open events currently accepting registrations, ranked by active sign-ups
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#2556a8] hover:underline"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <Card padding={false}>
            <EventListSkeleton rows={3} />
          </Card>
        ) : featuredEvents.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isRegistered={registeredEventIds.has(event.id)}
                registering={registeringEventId === event.id}
                onRegister={handleRegister}
              />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={Calendar}
              title={eventsError ? 'Events unavailable' : 'No open events with seats left'}
              description={
                eventsError
                  ? 'Fix the backend connection above and click Retry.'
                  : 'All events are currently closed or at full capacity.'
              }
            />
          </Card>
        )}
      </section>

      {/* Bottom 2-column section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Events Catalog Snapshot */}
        <Card padding={false}>
          <CardHeader
            title="Event Catalog Snapshot"
            description="Event dates and venues are not stored in the current schema"
            action={
              <Link
                to="/events"
                className="text-xs font-medium text-[#2556a8] hover:underline"
              >
                Browse all
              </Link>
            }
          />
          {loading ? (
            <EventListSkeleton rows={4} />
          ) : recentEvents.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No events found"
              description="Once organizers publish events, they will appear here."
            />
          ) : (
            <ul className="divide-y divide-[#e2e5eb]">
              {recentEvents.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/events/${event.id}`}
                      className="block truncate text-sm font-medium text-slate-900 hover:text-[#2556a8]"
                    >
                      {event.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {event.registeredCount} / {event.capacity ?? '—'} seats ·{' '}
                      <span className="capitalize">{event.normalizedStatus}</span>
                    </p>
                  </div>
                  <Link
                    to={`/events/${event.id}`}
                    className="shrink-0 text-xs font-medium text-slate-600 hover:text-[#1b365d]"
                  >
                    Details
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Recent Campus Registrations */}
        <Card padding={false}>
          <CardHeader
            title="Recent Registration Activity"
            description="Latest sign-ups ordered by Supabase created_at timestamp"
          />
          {loading ? (
            <EventListSkeleton rows={4} />
          ) : recentRegistrations.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No registrations recorded yet"
              description="Recent student registrations will appear here."
            />
          ) : (
            <ul className="divide-y divide-[#e2e5eb]">
              {recentRegistrations.map((reg) => (
                <li
                  key={reg.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/events/${reg.event_id}`}
                      className="block truncate text-sm font-medium text-slate-900 hover:text-[#2556a8]"
                    >
                      {reg.eventTitle}
                    </Link>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Student {shortId(reg.user_id, 10)}
                    </p>
                  </div>
                  <span className="shrink-0 text-right text-[11px] text-slate-500">
                    {formatTimestamp(reg.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
