import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Info,
  User,
  Users,
} from 'lucide-react';
import { campusApi } from '../services/api';
import { useData } from '../context/DataContext';
import { useRole } from '../context/RoleContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, EventStatusBadge } from '../components/ui/Badge';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Skeleton } from '../components/ui/Skeleton';
import { formatTimestamp, isValidUuid, shortId } from '../utils/format';

export function EventDetails() {
  const { eventId } = useParams();
  const { registrations, uniqueStudents, refresh } = useData();
  const { studentId, setStudentId } = useRole();
  const toast = useToast();

  const [eventData, setEventData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [draftUserId, setDraftUserId] = useState(studentId);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState(null);

  useEffect(() => {
    setDraftUserId(studentId);
  }, [studentId]);

  const fetchEvent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await campusApi.getEventById(eventId);
      setEventData(res?.event || null);
    } catch (err) {
      setError(err);
      setEventData(null);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchEvent();
  }, [fetchEvent]);

  const eventRegistrations = useMemo(
    () =>
      registrations
        .filter((r) => r.event_id === eventId)
        .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)),
    [registrations, eventId]
  );

  const activeStudent = (draftUserId || '').trim();
  const isAlreadyRegistered = useMemo(
    () => isValidUuid(activeStudent) && eventRegistrations.some((r) => r.user_id === activeStudent),
    [activeStudent, eventRegistrations]
  );

  const enriched = useMemo(() => {
    if (!eventData) return null;
    const status = (eventData.status || '').trim().toLowerCase();
    const isOpen = status === 'open';
    const capacity = typeof eventData.capacity === 'number' ? eventData.capacity : null;
    const registeredCount = eventRegistrations.length;
    const seatsRemaining = capacity !== null ? Math.max(0, capacity - registeredCount) : null;
    const isFull = capacity !== null && registeredCount >= capacity;
    const fillPercent =
      capacity !== null && capacity > 0
        ? Math.min(100, Math.round((registeredCount / capacity) * 100))
        : 0;

    return {
      ...eventData,
      isOpen,
      isFull,
      registeredCount,
      seatsRemaining,
      fillPercent,
    };
  }, [eventData, eventRegistrations]);

  const handleCopy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.info(`${label} copied to clipboard.`, 'Copied');
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setSubmitMessage(null);

    if (!isValidUuid(activeStudent)) {
      setSubmitMessage({
        type: 'error',
        text: 'Enter a valid Student User ID (UUID) to register.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await campusApi.registerEvent(activeStudent, eventId);
      setStudentId(activeStudent);
      setSubmitMessage({
        type: 'success',
        text: 'Registration confirmed! Your seat has been recorded in Supabase.',
      });
      toast.success('Successfully registered for this event.', 'Registered');
      await Promise.all([refresh(), fetchEvent()]);
    } catch (err) {
      setSubmitMessage({
        type: 'error',
        text: err?.message || 'Registration failed.',
      });
      toast.error(err?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1b365d]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Explore Events
        </Link>
      </div>

      {loading && (
        <Card className="space-y-4">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </Card>
      )}

      {!loading && error && (
        <ErrorBanner
          title="Could not load event details"
          error={error}
          onRetry={fetchEvent}
        />
      )}

      {!loading && enriched && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main details */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <EventStatusBadge event={enriched} />
                    <Badge variant="neutral">Capacity: {enriched.capacity ?? '—'}</Badge>
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                    {enriched.title}
                  </h2>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Event ID
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="truncate rounded bg-slate-100 px-2 py-1 text-xs text-slate-800">
                      {enriched.id}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(enriched.id, 'Event ID')}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Copy Event ID"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Organizer ID
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="truncate rounded bg-slate-100 px-2 py-1 text-xs text-slate-800">
                      {enriched.organizer_id}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(enriched.organizer_id, 'Organizer ID')}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Copy Organizer ID"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Seat occupancy */}
              <div className="mt-6 rounded-md border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Users className="h-4 w-4 text-slate-500" />
                    Seat Occupancy
                  </span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {enriched.registeredCount} / {enriched.capacity ?? '—'} ({enriched.fillPercent}%)
                  </span>
                </div>
                <ProgressBar
                  value={enriched.fillPercent}
                  tone={!enriched.isOpen ? 'closed' : enriched.isFull ? 'full' : 'open'}
                  height="h-2"
                />
                <p className="mt-2 text-xs text-slate-600">
                  {enriched.seatsRemaining === null
                    ? 'Capacity is not specified.'
                    : enriched.seatsRemaining === 0
                      ? 'This event has reached full capacity.'
                      : `${enriched.seatsRemaining} seat${enriched.seatsRemaining === 1 ? '' : 's'} remaining.`}
                </p>
              </div>

              {/* Honest missing fields notice */}
              <div className="mt-5 flex items-start gap-2.5 rounded-md border border-slate-200 bg-white px-3.5 py-3 text-xs text-slate-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="font-medium text-slate-800">Additional event details</p>
                  <p className="mt-0.5 leading-relaxed">
                    Description, date/time, venue, organizer name/email, and category are
                    not stored in the current Supabase{' '}
                    <code className="rounded bg-slate-100 px-1 py-0.5">events</code> table
                    and are intentionally not invented.
                  </p>
                </div>
              </div>
            </Card>

            {/* Recent sign-ups table */}
            <Card padding={false}>
              <CardHeader
                title={`Registrations (${eventRegistrations.length})`}
                description="Live records from GET /registrations filtered for this event"
              />
              {eventRegistrations.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  No students have registered for this event yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e2e5eb] bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5">Student ID</th>
                        <th className="px-5 py-2.5">Registration ID</th>
                        <th className="px-5 py-2.5">Registered At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2e5eb]">
                      {eventRegistrations.slice(0, 15).map((reg) => (
                        <tr key={reg.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-mono text-[11px] text-slate-700">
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
                  {eventRegistrations.length > 15 && (
                    <p className="border-t border-[#e2e5eb] px-5 py-2.5 text-[11px] text-slate-500">
                      Showing 15 most recent of {eventRegistrations.length} registrations.
                    </p>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Registration sidebar card */}
          <div>
            <Card className="sticky top-24">
              <h3 className="text-sm font-semibold text-slate-900">
                Register for this event
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Validates user existence, open status, duplicates, and capacity on the Flask
                backend.
              </p>

              <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="reg-user-id"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Student User ID (UUID)
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="reg-user-id"
                      type="text"
                      value={draftUserId}
                      onChange={(e) => {
                        setDraftUserId(e.target.value);
                        setSubmitMessage(null);
                      }}
                      placeholder="Enter existing users.id UUID"
                      className="h-9 w-full rounded-md border border-[#cbd2dc] bg-white pl-8 pr-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
                    />
                  </div>
                  {uniqueStudents.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {uniqueStudents.slice(0, 4).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setDraftUserId(id);
                            setSubmitMessage(null);
                          }}
                          className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 hover:bg-slate-100"
                        >
                          {shortId(id, 4, 4)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {isAlreadyRegistered && (
                  <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>This student is already registered for this event.</span>
                  </div>
                )}

                {submitMessage && (
                  <div
                    role="status"
                    className={`rounded-md border px-3 py-2 text-xs ${
                      submitMessage.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {submitMessage.text}
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  loading={submitting}
                  disabled={!enriched.isOpen || enriched.isFull || isAlreadyRegistered}
                >
                  {isAlreadyRegistered
                    ? 'Already Registered'
                    : !enriched.isOpen
                      ? 'Registration Closed'
                      : enriched.isFull
                        ? 'Event Full'
                        : 'Confirm Registration'}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
