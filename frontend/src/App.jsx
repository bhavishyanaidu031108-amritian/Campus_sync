import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { RoleProvider } from './context/RoleContext';
import { DataProvider } from './context/DataContext';
import { AppLayout } from './components/layout/AppLayout';
import { StudentDashboard } from './pages/StudentDashboard';
import { ExploreEvents } from './pages/ExploreEvents';
import { EventDetails } from './pages/EventDetails';
import { MyRegistrations } from './pages/MyRegistrations';
import { OrganizerDashboard } from './pages/OrganizerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';

export default function App() {
  return (
    <ToastProvider>
      <RoleProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<StudentDashboard />} />
                <Route path="/events" element={<ExploreEvents />} />
                <Route path="/events/:eventId" element={<EventDetails />} />
                <Route path="/registrations" element={<MyRegistrations />} />
                <Route path="/organizer" element={<OrganizerDashboard />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </RoleProvider>
    </ToastProvider>
  );
}
