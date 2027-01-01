import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Layout } from './components/Layout';
import { PageLoader } from './components/LoadingSkeleton';
import { SmoothScroll } from './components/SmoothScroll';
import { AuthProvider } from './context/AuthContext';
import { HomePage } from './pages/HomePage';

const RoomsPage = lazy(() =>
  import('./pages/RoomsPage').then((m) => ({ default: m.RoomsPage })),
);
const RoomDetailPage = lazy(() =>
  import('./pages/RoomDetailPage').then((m) => ({ default: m.RoomDetailPage })),
);
const BookPage = lazy(() =>
  import('./pages/BookPage').then((m) => ({ default: m.BookPage })),
);
const ConfirmationPage = lazy(() =>
  import('./pages/ConfirmationPage').then((m) => ({ default: m.ConfirmationPage })),
);
const BookingsPage = lazy(() =>
  import('./pages/BookingsPage').then((m) => ({ default: m.BookingsPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const StaffLoginPage = lazy(() =>
  import('./pages/StaffLoginPage').then((m) => ({ default: m.StaffLoginPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

function LazyRoute({ children }: { children: JSX.Element }) {
  return <Suspense fallback={<PageLoader label="Loading page" />}>{children}</Suspense>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <SmoothScroll>
            <Routes>
              {/* Standalone full-viewport authentication experiences */}
              <Route path="/login" element={<LazyRoute><LoginPage /></LazyRoute>} />
              <Route path="/staff/login" element={<LazyRoute><StaffLoginPage /></LazyRoute>} />

              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/rooms" element={<LazyRoute><RoomsPage /></LazyRoute>} />
                <Route path="/rooms/:id" element={<LazyRoute><RoomDetailPage /></LazyRoute>} />
                <Route path="/book" element={<LazyRoute><BookPage /></LazyRoute>} />
                <Route
                  path="/confirmation/:referenceCode"
                  element={<LazyRoute><ConfirmationPage /></LazyRoute>}
                />
                <Route path="/bookings" element={<LazyRoute><BookingsPage /></LazyRoute>} />
                <Route path="/profile" element={<LazyRoute><ProfilePage /></LazyRoute>} />
                <Route path="/admin" element={<LazyRoute><AdminPage /></LazyRoute>} />
                <Route path="*" element={<LazyRoute><NotFoundPage /></LazyRoute>} />
              </Route>
            </Routes>
          </SmoothScroll>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
