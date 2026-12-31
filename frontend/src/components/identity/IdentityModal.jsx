import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useRole } from '../../context/RoleContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { isValidUuid, shortId } from '../../utils/format';

export function IdentityModal() {
  const {
    identityModalOpen,
    closeIdentityModal,
    studentId,
    setStudentId,
    organizerId,
    setOrganizerId,
  } = useRole();
  const { uniqueStudents, uniqueOrganizers } = useData();
  const toast = useToast();

  const [draftStudent, setDraftStudent] = useState(studentId);
  const [draftOrganizer, setDraftOrganizer] = useState(organizerId);
  const [error, setError] = useState('');

  useEffect(() => {
    if (identityModalOpen) {
      setDraftStudent(studentId);
      setDraftOrganizer(organizerId);
      setError('');
    }
  }, [identityModalOpen, studentId, organizerId]);

  const handleSave = (e) => {
    e.preventDefault();
    const s = draftStudent.trim();
    const o = draftOrganizer.trim();

    if (s && !isValidUuid(s)) {
      setError('Student User ID must be a valid UUID (or leave blank).');
      return;
    }
    if (o && !isValidUuid(o)) {
      setError('Organizer User ID must be a valid UUID (or leave blank).');
      return;
    }

    setStudentId(s);
    setOrganizerId(o);
    toast.success('Active profile IDs saved in this browser.', 'Profile updated');
    closeIdentityModal();
  };

  return (
    <Modal
      open={identityModalOpen}
      onClose={closeIdentityModal}
      title="Active Profile IDs"
      description="Used when registering for events, viewing personal registrations, or creating events."
    >
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
          <p className="leading-relaxed">
            Campus Sync does not include login or authentication. Switching roles or
            changing these UUIDs is a convenience for testing and demonstration — not
            security enforcement. Values are saved locally in your browser.
          </p>
        </div>

        {/* Student UUID */}
        <div>
          <label
            htmlFor="identity-student-id"
            className="block text-xs font-semibold text-slate-800"
          >
            Student User ID (UUID)
          </label>
          <input
            id="identity-student-id"
            type="text"
            value={draftStudent}
            onChange={(e) => {
              setDraftStudent(e.target.value);
              setError('');
            }}
            placeholder="e.g. de000000-0000-4000-8000-000000000003"
            className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
          />
          {uniqueStudents.length > 0 && (
            <div className="mt-2">
              <p className="text-[11px] text-slate-500">
                Existing student IDs returned by the API:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {uniqueStudents.slice(0, 6).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setDraftStudent(id);
                      setError('');
                    }}
                    className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      draftStudent === id
                        ? 'border-[#1b365d] bg-[#eef2f8] text-[#1b365d]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {shortId(id, 4, 4)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Organizer UUID */}
        <div>
          <label
            htmlFor="identity-organizer-id"
            className="block text-xs font-semibold text-slate-800"
          >
            Organizer User ID (UUID)
          </label>
          <input
            id="identity-organizer-id"
            type="text"
            value={draftOrganizer}
            onChange={(e) => {
              setDraftOrganizer(e.target.value);
              setError('');
            }}
            placeholder="e.g. de000000-0000-4000-8000-000000000001"
            className="mt-1.5 h-9 w-full rounded-md border border-[#cbd2dc] bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#2556a8] focus:outline-none"
          />
          {uniqueOrganizers.length > 0 && (
            <div className="mt-2">
              <p className="text-[11px] text-slate-500">
                Existing organizer IDs returned by the API:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {uniqueOrganizers.slice(0, 6).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setDraftOrganizer(id);
                      setError('');
                    }}
                    className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      draftOrganizer === id
                        ? 'border-[#1b365d] bg-[#eef2f8] text-[#1b365d]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {shortId(id, 4, 4)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={closeIdentityModal}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save IDs
          </Button>
        </div>
      </form>
    </Modal>
  );
}
