import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { campusApi } from '../services/api';
import { buildEventMetrics } from '../utils/eventMetrics';

const POLL_INTERVAL_MS = 30000;
const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(null);

  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [eventsError, setEventsError] = useState(null);
  const [registrationsError, setRegistrationsError] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const inFlightRef = useRef(false);

  const fetchAll = useCallback(async ({ silent = false } = {}) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    if (!silent) {
      setRefreshing(true);
    }

    try {
      const [healthRes, eventsRes, regsRes] = await Promise.allSettled([
        campusApi.getHealth(),
        campusApi.getEvents(),
        campusApi.getRegistrations(),
      ]);

      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
        setHealthError(null);
      } else {
        setHealthError(healthRes.reason);
      }

      if (eventsRes.status === 'fulfilled') {
        setEvents(Array.isArray(eventsRes.value?.events) ? eventsRes.value.events : []);
        setEventsError(null);
      } else {
        setEventsError(eventsRes.reason);
      }

      if (regsRes.status === 'fulfilled') {
        setRegistrations(
          Array.isArray(regsRes.value?.registrations) ? regsRes.value.registrations : []
        );
        setRegistrationsError(null);
      } else {
        setRegistrationsError(regsRes.reason);
      }

      if (eventsRes.status === 'fulfilled' || regsRes.status === 'fulfilled') {
        setLastUpdated(Date.now());
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll({ silent: false });

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAll({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchAll({ silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchAll]);

  const metrics = useMemo(
    () => buildEventMetrics(events, registrations),
    [events, registrations]
  );

  const value = useMemo(
    () => ({
      health,
      healthError,
      events,
      registrations,
      eventsError,
      registrationsError,
      loading,
      refreshing,
      lastUpdated,
      refresh: () => fetchAll({ silent: false }),
      enrichedEvents: metrics.enrichedEvents,
      summary: metrics.summary,
      uniqueOrganizers: metrics.uniqueOrganizers,
      uniqueStudents: metrics.uniqueStudents,
      countByEvent: metrics.countByEvent,
      regsByEvent: metrics.regsByEvent,
    }),
    [
      health,
      healthError,
      events,
      registrations,
      eventsError,
      registrationsError,
      loading,
      refreshing,
      lastUpdated,
      fetchAll,
      metrics,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
