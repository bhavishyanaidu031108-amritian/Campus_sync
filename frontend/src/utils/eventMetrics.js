/**
 * Derive real seat counts, availability, and occupancy strictly from
 * GET /events and GET /registrations payloads.
 */
export function buildEventMetrics(events = [], registrations = []) {
  const countByEvent = new Map();
  const regsByEvent = new Map();

  for (const reg of registrations) {
    if (!reg?.event_id) continue;
    countByEvent.set(reg.event_id, (countByEvent.get(reg.event_id) || 0) + 1);
    const list = regsByEvent.get(reg.event_id);
    if (list) list.push(reg);
    else regsByEvent.set(reg.event_id, [reg]);
  }

  const enrichedEvents = events.map((event) => {
    const status = (event.status || '').trim().toLowerCase();
    const isOpen = status === 'open';
    const capacity = typeof event.capacity === 'number' ? event.capacity : null;
    const registeredCount = countByEvent.get(event.id) || 0;
    const seatsRemaining =
      capacity !== null ? Math.max(0, capacity - registeredCount) : null;
    const isFull = capacity !== null && registeredCount >= capacity;
    const fillPercent =
      capacity !== null && capacity > 0
        ? Math.min(100, Math.round((registeredCount / capacity) * 100))
        : 0;

    return {
      ...event,
      normalizedStatus: status || 'unknown',
      isOpen,
      isFull,
      registeredCount,
      seatsRemaining,
      fillPercent,
      eventRegistrations: regsByEvent.get(event.id) || [],
    };
  });

  const totalEvents = enrichedEvents.length;
  const openEvents = enrichedEvents.filter((e) => e.isOpen).length;
  const closedEvents = enrichedEvents.filter((e) => !e.isOpen).length;
  const fullEvents = enrichedEvents.filter((e) => e.isOpen && e.isFull).length;
  const availableEvents = enrichedEvents.filter((e) => e.isOpen && !e.isFull).length;
  const totalCapacity = enrichedEvents.reduce((sum, e) => sum + (e.capacity || 0), 0);
  const totalRegistrations = registrations.length;
  const overallFillRate =
    totalCapacity > 0 ? Math.min(100, Math.round((totalRegistrations / totalCapacity) * 100)) : 0;

  const uniqueOrganizers = [...new Set(events.map((e) => e.organizer_id).filter(Boolean))];
  const uniqueStudents = [...new Set(registrations.map((r) => r.user_id).filter(Boolean))];

  return {
    enrichedEvents,
    countByEvent,
    regsByEvent,
    summary: {
      totalEvents,
      openEvents,
      closedEvents,
      fullEvents,
      availableEvents,
      totalCapacity,
      totalRegistrations,
      overallFillRate,
      uniqueOrganizersCount: uniqueOrganizers.length,
      uniqueStudentsCount: uniqueStudents.length,
    },
    uniqueOrganizers,
    uniqueStudents,
  };
}
