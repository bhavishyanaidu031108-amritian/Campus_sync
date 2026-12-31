import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Search, Ticket } from 'lucide-react';
import { campusApi } from '../services/api';
import { useData } from '../context/DataContext';
import { useRole } from '../context/RoleContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, EventStatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { EventListSkeleton } from '../components/ui/Skeleton';
import { formatTimestamp, isValidUuid, shortId } from '../utils/format';

export function MyRegistrations() {
  const { enrichedEvents, uniqueStudents } = useData();
  const { studentId, setStudentId } = useRole();

  const [inputId, setInputId] = useState(studentId);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedForId, setLoadedForId] = useState('');

  useEffect(() => {
    setInputId(studentId);
  }, [studentId]);

  const loadForStudent = useCallback(async (id) => {
    const clean = (id || '').trim();
    if (!clean) {
      setRegistrations([]);
      setLoadedForId('');
      setError(null);
      return;
    }
    if (!isValidUuid(clean)) {
      setError('Please enter a valid UUID for the Student User ID.');
      setRegistrations([]);
      setLoadedForId('');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await campusApi.getStudentRegistrations(clean);
      setRegistrations(Array.isArray(res?.registrations) ? res.registrations : []);
      setLoadedForId(clean);
    } catch (err) {
      setError(err);
      setRegistrations([]);
      setLoadedForId('');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isValidUuid(studentId)) {
      loadForStudent(studentId);
    }
  }, [studentId, loadForStudent]);

  const joined = useMemo(() => {
    const eventMap = new Map(enrichedEvents.map((e) => [e.id, e]));
    return [...registrations]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .map((reg) => ({
        ...reg,
        event: eventMap.get(reg.event_id) || null,
      }));
  }, [registrations, enrichedEvents]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = inputId.trim();
    if (!isValidUuid(clean)) {
      setError('Please enter a valid UUID.');
      return;
    }
    setStudentId(clean);
    loadForStudent(clean);
  };

  return (
    <div className="space-y-6">
      {/* Lookup card */}
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">My Registrations</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Fetches live records via{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                GET /student-registrations/&lt;user_id&gt;
              </code>
              .
            </p>

            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={inputId}
                  onChange={(e) => {
                    setInputId(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter Student User ID (UUID)"
                  aria-label="Student User ID"
                  className="h-9 w-full rounded-md border border-[#cbd2dc] bg-white pl-9 pr-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
                />
              </div>
              <Button type="submit" variant="primary" loading={loading}>
                Load Registrations
              </Button>
            </form>

            {uniqueStudents.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Quick select:</span>
                {uniqueStudents.slice(0, 5).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setInputId(id);
                      setStudentId(id);
                      loadForStudent(id);
                    }}
                    className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      loadedForId === id
                        ? 'border-[#1b365d] bg-[#eef2f8] text-[#1b365d]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {shortId(id, 4, 4)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {error && (
        <ErrorBanner
          title="Could not load student registrations"
          error={error}
          onRetry={isValidUuid(inputId) ? () => loadForStudent(inputId) : undefined}
        />
      )}

      {/* Cancel capability notice */}
      <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-800">Cancellation not supported yet:</strong>{' '}
          The current Flask backend does not provide a{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5">DELETE</code> endpoint to cancel
          a registration. Cancellation controls are intentionally omitted rather than faked.
        </p>
      </div>

      {/* Results table */}
      <Card padding={false}>
        <CardHeader
          title={
            loadedForId
              ? `Registrations for ${shortId(loadedForId, 13)} (${joined.length})`
              : 'Registered Events'
          }
          description="Joined with event title, capacity, and current status from GET /events"
          action={
            <Link to="/events">
              <Button variant="secondary" size="sm">
                Browse Events
              </Button>
            </Link>
          }
        />

        {loading ? (
          <EventListSkeleton rows={4} />
        ) : !loadedForId ? (
          <EmptyState
            icon={Ticket}
            title="Select a Student User ID"
            description="Enter an existing student UUID above or pick one from the quick-select list to load registrations."
          />
        ) : joined.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="No registrations found"
            description="This student has not registered for any campus events yet."
            action={
              <Link to="/events">
                <Button variant="primary" size="sm">
                  Explore Events
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e5eb] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Event Status</th>
                  <th className="px-5 py-3">Registration Status</th>
                  <th className="px-5 py-3">Registered On</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e5eb]">
                {joined.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/events/${row.event_id}`}
                        className="font-medium text-slate-900 hover:text-[#2556a8]"
                      >
                        {row.event?.title || `Event ${shortId(row.event_id, 10)}`}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        Reg ID: {shortId(row.id, 10)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      {row.event ? (
                        <EventStatusBadge event={row.event} />
                      ) : (
                        <Badge variant="neutral">Unknown</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="brand">Confirmed</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatTimestamp(row.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-3">
                        <Link
                          to={`/events/${row.event_id}`}
                          className="inline-flex items-center gap-1 font-medium text-[#2556a8] hover:underline"
                        >
                          View
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          disabled
                          title="Cancellation endpoint is not yet implemented on the Flask backend"
                          className="cursor-not-allowed text-[11px] text-slate-400"
                        >
                          Cancel (N/A)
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
    </div>
  );
}
