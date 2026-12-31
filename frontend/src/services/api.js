const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
export const API_BASE_URL = RAW_BASE_URL.trim().replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', url = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.url = url;
  }
}

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError(
      'VITE_API_BASE_URL is not configured. Set it in frontend/.env or Vercel environment variables.',
      { status: 0, code: 'MISSING_CONFIG', url: path }
    );
  }

  const url = `${API_BASE_URL}${path}`;
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 25000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal || controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    let payload = null;
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = text ? { message: text } : null;
    }

    if (!response.ok) {
      const serverMessage = payload?.message || payload?.error;
      let friendlyMessage = serverMessage || `Request failed with status ${response.status}.`;
      if (response.status >= 500 && (!serverMessage || serverMessage === 'An internal server error occurred')) {
        friendlyMessage =
          'The backend server returned an internal error (HTTP 500). If deployed on Render, verify SUPABASE_URL and SUPABASE_KEY environment variables and check Render logs.';
      }
      throw new ApiError(friendlyMessage, {
        status: response.status,
        code: response.status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR',
        url,
      });
    }

    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError(
        'The server took too long to respond. Render free-tier services can take up to 50 seconds to wake up after inactivity.',
        { status: 0, code: 'TIMEOUT', url }
      );
    }
    throw new ApiError(
      'Unable to reach the Campus Sync API. Check your internet connection, CORS settings, or whether the backend server is running.',
      { status: 0, code: 'NETWORK_ERROR', url }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const campusApi = {
  getHealth: () => request('/', { timeoutMs: 45000 }),
  getEvents: () => request('/events', { timeoutMs: 30000 }),
  getEventById: (eventId) => request(`/event/${encodeURIComponent(eventId)}`),
  addEvent: (eventData) => request('/add-event', { method: 'POST', body: eventData }),
  registerEvent: (userId, eventId) =>
    request('/register-event', {
      method: 'POST',
      body: { user_id: userId, event_id: eventId },
    }),
  getRegistrations: () => request('/registrations', { timeoutMs: 30000 }),
  getStudentRegistrations: (userId) =>
    request(`/student-registrations/${encodeURIComponent(userId)}`),
};

export const API_CAPABILITIES = [
  { method: 'GET', path: '/', label: 'Backend health & Supabase status', supported: true },
  { method: 'GET', path: '/events', label: 'List all events', supported: true },
  { method: 'GET', path: '/event/<event_id>', label: 'Get single event details', supported: true },
  { method: 'POST', path: '/add-event', label: 'Create a new event', supported: true },
  { method: 'POST', path: '/register-event', label: 'Register a student for an event', supported: true },
  { method: 'GET', path: '/registrations', label: 'List all registrations', supported: true },
  { method: 'GET', path: '/student-registrations/<user_id>', label: 'List registrations for one student', supported: true },
  { method: 'GET', path: '/users', label: 'User directory (names/emails/roles)', supported: false },
  { method: 'PATCH', path: '/event/<event_id>', label: 'Edit or close an event', supported: false },
  { method: 'DELETE', path: '/event/<event_id>', label: 'Delete an event', supported: false },
  { method: 'DELETE', path: '/registrations/<id>', label: 'Cancel a student registration', supported: false },
];
