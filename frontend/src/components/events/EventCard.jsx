import { Link } from 'react-router-dom';
import { ArrowRight, Users, User } from 'lucide-react';
import { EventStatusBadge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { Button } from '../ui/Button';
import { shortId } from '../../utils/format';

export function EventCard({
  event,
  isRegistered = false,
  onRegister,
  registering = false,
  showRegisterButton = true,
}) {
  const tone = !event.isOpen ? 'closed' : event.isFull ? 'full' : 'open';
  const canRegister = event.isOpen && !event.isFull && !isRegistered;

  return (
    <div className="surface-card-interactive flex flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <Link
            to={`/events/${event.id}`}
            className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900 hover:text-[#2556a8]"
          >
            {event.title || 'Untitled event'}
          </Link>
          <EventStatusBadge event={event} />
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500">
          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>Organizer</span>
          <span className="font-mono text-[11px] text-slate-600">
            {shortId(event.organizer_id, 13)}
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              <span className="tabular-nums font-medium text-slate-800">
                {event.registeredCount}
              </span>
              <span>/</span>
              <span className="tabular-nums">{event.capacity ?? '—'}</span>
              <span>registered</span>
            </span>
            <span className="tabular-nums text-[11px] font-medium text-slate-500">
              {event.seatsRemaining === null
                ? 'No limit'
                : event.seatsRemaining === 0
                  ? 'No seats left'
                  : `${event.seatsRemaining} left`}
            </span>
          </div>
          <ProgressBar value={event.fillPercent} tone={tone} />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
        <Link
          to={`/events/${event.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1b365d]"
        >
          <span>View details</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>

        {showRegisterButton && (
          <Button
            size="sm"
            variant={isRegistered ? 'secondary' : canRegister ? 'primary' : 'secondary'}
            disabled={!canRegister}
            loading={registering}
            onClick={() => onRegister?.(event)}
          >
            {isRegistered
              ? 'Registered'
              : !event.isOpen
                ? 'Closed'
                : event.isFull
                  ? 'Full'
                  : 'Register'}
          </Button>
        )}
      </div>
    </div>
  );
}
