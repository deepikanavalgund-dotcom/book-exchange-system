import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PublicLayout, UserLayout, AdminLayout } from './components/Layouts';
import { ProtectedRoute } from './components/ProtectedRoute';

const L = (f: () => Promise<any>) => lazy(f);
const Landing = L(() => import('./pages/Landing'));
const About = L(() => import('./pages/About'));
const Contact = L(() => import('./pages/Contact'));
const NotFound = L(() => import('./pages/NotFound'));
const Login = L(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Register = L(() => import('./pages/Auth').then((m) => ({ default: m.Register })));
const AdminLogin = L(() => import('./pages/Auth').then((m) => ({ default: m.AdminLogin })));
const Forgot = L(() => import('./pages/Auth').then((m) => ({ default: m.ForgotPassword })));
const Reset = L(() => import('./pages/Auth').then((m) => ({ default: m.ResetPassword })));
const Verify = L(() => import('./pages/Auth').then((m) => ({ default: m.VerifyEmail })));
const Dashboard = L(() => import('./pages/Dashboard'));
const Library = L(() => import('./pages/Library'));
const BookDetails = L(() => import('./pages/BookDetails'));
const Donate = L(() => import('./pages/Donate'));
const Borrowed = L(() => import('./pages/Borrowed'));
const Exchange = L(() => import('./pages/Exchange'));
const Ebooks = L(() => import('./pages/Ebooks'));
const EbookReader = L(() => import('./pages/EbookReader'));
const FocusRoom = L(() => import('./pages/FocusRoom'));
const Tracker = L(() => import('./pages/Tracker'));
const Profile = L(() => import('./pages/Profile'));
const Notifications = L(() => import('./pages/Notifications'));
const AdminOverview = L(() => import('./pages/admin/Overview'));
const AdminRequests = L(() => import('./pages/admin/Requests'));
const AdminBooks = L(() => import('./pages/admin/Books'));
const AdminUsers = L(() => import('./pages/admin/Users'));
const AdminAnalytics = L(() => import('./pages/admin/Analytics'));
const AdminNotifications = L(() => import('./pages/admin/NotificationCenter'));
const AdminAudit = L(() => import('./pages/admin/Audit'));

const Fallback = () => <div className="mx-auto max-w-5xl space-y-4 p-6"><div className="skeleton h-10 w-1/3" /><div className="skeleton h-40" /><div className="skeleton h-40" /></div>;

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        {/* Public */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Auth pages (own full-page layout) */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password" element={<Reset />} />
        <Route path="/verify-email" element={<Verify />} />
        {/* Member area */}
        <Route element={<ProtectedRoute />}>
          <Route element={<UserLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/library" element={<Library />} />
            <Route path="/library/:id" element={<BookDetails />} />
            <Route path="/donate" element={<Donate />} />
            <Route path="/borrowed" element={<Borrowed />} />
            <Route path="/exchange" element={<Exchange />} />
            <Route path="/ebooks" element={<Ebooks />} />
            <Route path="/ebooks/:id" element={<EbookReader />} />
            <Route path="/focus" element={<FocusRoom />} />
            <Route path="/tracker" element={<Tracker />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
          </Route>
        </Route>
        {/* Admin area: guarded here for UX, enforced again by the API on every call */}
        <Route element={<ProtectedRoute admin />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminOverview />} />
            <Route path="/admin/requests" element={<AdminRequests />} />
            <Route path="/admin/books" element={<AdminBooks />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
            <Route path="/admin/notifications" element={<AdminNotifications />} />
            <Route path="/admin/audit" element={<AdminAudit />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
