import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { campusApi } from '../../services/api';
import { useRole } from '../../context/RoleContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { isValidUuid, shortId } from '../../utils/format';

export function CreateEventModal({ open, onClose, onCreated }) {
  const { organizerId, setOrganizerId } = useRole();
  const { uniqueOrganizers, refresh } = useData();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [capacity, setCapacity] = useState('30');
  const [status, setStatus] = useState('open');
  const [orgId, setOrgId] = useState(organizerId);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setCapacity('30');
      setStatus('open');
      setOrgId(organizerId || uniqueOrganizers[0] || '');
      setError('');
    }
  }, [open, organizerId, uniqueOrganizers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    const cleanOrgId = orgId.trim();
    const parsedCapacity = Number(capacity);

    if (!cleanTitle) {
      setError('Event title is required.');
      return;
    }
    if (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0 || parsedCapacity > 2147483647) {
      setError('Capacity must be a positive whole number.');
      return;
    }
    if (!['open', 'closed'].includes(status)) {
      setError('Status must be either open or closed.');
      return;
    }
    if (!isValidUuid(cleanOrgId)) {
      setError('Organizer ID must be a valid UUID.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await campusApi.addEvent({
        title: cleanTitle,
        capacity: parsedCapacity,
        status,
        organizer_id: cleanOrgId,
      });
      setOrganizerId(cleanOrgId);
      toast.success(`"${cleanTitle}" is now live.`, 'Event created');
      await refresh();
      onCreated?.(response?.event);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to create event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create New Event"
      description="Calls POST /add-event on the Flask backend. Fields match the Supabase events schema."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="event-title" className="block text-xs font-semibold text-slate-800">
            Event Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="event-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Web Engineering Seminar"
            className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-capacity" className="block text-xs font-semibold text-slate-800">
              Capacity <span className="text-rose-600">*</span>
            </label>
            <input
              id="event-capacity"
              type="number"
              min="1"
              max="2147483647"
              step="1"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-[#2556a8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-status" className="block text-xs font-semibold text-slate-800">
              Status <span className="text-rose-600">*</span>
            </label>
            <select
              id="event-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 text-sm text-slate-900 focus:border-[#2556a8] focus:outline-none"
            >
              <option value="open">open</option>
              <option value="closed">closed</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="event-organizer" className="block text-xs font-semibold text-slate-800">
            Organizer ID (UUID) <span className="text-rose-600">*</span>
          </label>
          <input
            id="event-organizer"
            type="text"
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            placeholder="Existing users.id UUID"
            className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
          />
          {uniqueOrganizers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {uniqueOrganizers.slice(0, 5).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOrgId(id)}
                  className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                    orgId === id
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

        <p className="text-[11px] leading-relaxed text-slate-500">
          Note: Description, date/time, venue, and category are not columns in the current
          Supabase <code className="rounded bg-slate-100 px-1 py-0.5">events</code> table.
        </p>

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Create Event
          </Button>
        </div>
      </form>
    </Modal>
  );
}
