import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const STORAGE_KEYS = {
  role: 'campus_sync_role',
  studentId: 'campus_sync_student_id',
  organizerId: 'campus_sync_organizer_id',
};

export const ROLES = [
  { id: 'student', label: 'Student', defaultPath: '/' },
  { id: 'organizer', label: 'Organizer', defaultPath: '/organizer' },
  { id: 'admin', label: 'Admin', defaultPath: '/admin' },
];

const RoleContext = createContext(null);

function readStorage(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Ignore storage errors (private browsing / disabled storage)
  }
}

export function RoleProvider({ children }) {
  const [role, setRoleState] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.role, 'student');
    return ROLES.some((r) => r.id === saved) ? saved : 'student';
  });
  const [studentId, setStudentIdState] = useState(() =>
    readStorage(STORAGE_KEYS.studentId, '')
  );
  const [organizerId, setOrganizerIdState] = useState(() =>
    readStorage(STORAGE_KEYS.organizerId, '')
  );
  const [identityModalOpen, setIdentityModalOpen] = useState(false);

  const setRole = useCallback((nextRole) => {
    if (!ROLES.some((r) => r.id === nextRole)) return;
    setRoleState(nextRole);
    writeStorage(STORAGE_KEYS.role, nextRole);
  }, []);

  const setStudentId = useCallback((nextId) => {
    const cleaned = (nextId || '').trim();
    setStudentIdState(cleaned);
    writeStorage(STORAGE_KEYS.studentId, cleaned);
  }, []);

  const setOrganizerId = useCallback((nextId) => {
    const cleaned = (nextId || '').trim();
    setOrganizerIdState(cleaned);
    writeStorage(STORAGE_KEYS.organizerId, cleaned);
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole,
      studentId,
      setStudentId,
      organizerId,
      setOrganizerId,
      identityModalOpen,
      openIdentityModal: () => setIdentityModalOpen(true),
      closeIdentityModal: () => setIdentityModalOpen(false),
    }),
    [role, setRole, studentId, setStudentId, organizerId, setOrganizerId, identityModalOpen]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
