import { ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Home, LayoutDashboard, Library, Gift, BookMarked, Repeat, BookText, Timer, CalendarCheck, User as UserIcon, Bell, Menu, X, Sun, Moon, LogOut, Users, Inbox, BarChart3, Shield, ShieldCheck, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { Avatar } from './ui';
import { cx } from '../lib/utils';

export const Logo = ({ light }: { light?: boolean }) => (
  <Link to="/" className="flex items-center gap-2.5 font-display text-lg font-extrabold">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-royal-500 to-navy-700 text-white shadow-glow"><BookOpen className="h-5 w-5" /></span>
    <span className={light ? 'text-white' : 'text-navy-900 dark:text-white'}>Open<span className="text-royal-500">Shelf</span></span>
  </Link>
);

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return <button onClick={toggle} className="btn-ghost btn-sm !rounded-full !p-2" aria-label="Toggle dark mode">{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>;
}

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  return <AnimatePresence mode="wait"><motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>{children}</motion.div></AnimatePresence>;
}

/* ---------------- Public (marketing) layout ---------------- */
export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [['/', 'Home'], ['/library', 'Library'], ['/about', 'About'], ['/contact', 'Contact']];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/80 backdrop-blur-lg dark:border-white/10 dark:bg-navy-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">{links.map(([to, l]) => <NavLink key={to} to={to} end className={({ isActive }) => cx('nav-link !py-2', isActive && 'nav-link-active')}>{l}</NavLink>)}</nav>
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            {user ? <Link to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} className="btn-primary btn-sm">Go to dashboard</Link> : <><Link to="/login" className="btn-ghost btn-sm">Sign in</Link><Link to="/register" className="btn-primary btn-sm">Join community</Link></>}
          </div>
          <button className="btn-ghost !p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
        {open && <div className="space-y-1 border-t border-slate-200/60 p-4 md:hidden dark:border-white/10" onClick={() => setOpen(false)}>
          {links.map(([to, l]) => <NavLink key={to} to={to} className="nav-link">{l}</NavLink>)}
          {user ? <Link to="/dashboard" className="btn-primary w-full">Dashboard</Link> : <div className="grid grid-cols-2 gap-2 pt-2"><Link to="/login" className="btn-secondary">Sign in</Link><Link to="/register" className="btn-primary">Join</Link></div>}
          <div className="pt-2"><ThemeToggle /></div>
        </div>}
      </header>
      <main className="flex-1"><PageTransition><Outlet /></PageTransition></main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2"><Logo light /><p className="mt-4 max-w-sm text-sm text-slate-400">A community-run digital public library where members borrow, donate, exchange and read books, and build better study habits together.</p></div>
        <div><h4 className="mb-3 text-sm font-bold text-white">Explore</h4><ul className="space-y-2 text-sm"><li><Link to="/library" className="hover:text-white">Digital Library</Link></li><li><Link to="/donate" className="hover:text-white">Donate a Book</Link></li><li><Link to="/exchange" className="hover:text-white">Book Exchange</Link></li><li><Link to="/focus" className="hover:text-white">Focus Room</Link></li><li><Link to="/admin/login" className="hover:text-white">Staff portal</Link></li></ul></div>
        <div><h4 className="mb-3 text-sm font-bold text-white">Contact</h4><ul className="space-y-2 text-sm text-slate-400"><li>12 Reading Lane, Community Centre</li><li>hello@openshelf.example</li><li>Mon–Sat · 9:00–18:00</li><li><Link to="/about" className="hover:text-white">About us</Link> · <Link to="/contact" className="hover:text-white">Contact us</Link></li></ul></div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-500">© {new Date().getFullYear()} OpenShelf Digital Public Library. Read. Share. Learn. Grow Together.</div>
    </footer>
  );
}

/* ---------------- Dashboard shells ---------------- */
type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean };

function Shell({ items, title, badge }: { items: NavItem[]; title: string; badge?: ReactNode }) {
  const { user, logout } = useAuth();
  const { unread } = useNotifications();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const isAdmin = title === 'Admin';
  const bellTo = isAdmin ? '/admin/notifications' : '/notifications';

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-4"><Logo /></div>
      {badge && <div className="px-4 pb-2">{badge}</div>}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('nav-link', isActive && 'nav-link-active')}>{i.icon}{i.label}</NavLink>)}
      </nav>
      <div className="border-t border-slate-200/70 p-3 dark:border-white/10">
        <div className="flex items-center gap-3 rounded-xl p-2"><Avatar name={user!.name} src={user!.avatarUrl} /><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{user!.name}</div><div className="truncate text-xs text-slate-500">{user!.role === 'ADMIN' ? 'Administrator' : 'Member'}</div></div></div>
        <button className="nav-link w-full" onClick={async () => { await logout(); nav(isAdmin ? '/admin/login' : '/'); }}><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/70 bg-white dark:border-white/10 dark:bg-navy-900 lg:block">{sidebar}</aside>
      <AnimatePresence>{open && <>
        <motion.div className="fixed inset-0 z-40 bg-navy-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
        <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-navy-900 lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', damping: 28, stiffness: 300 }}>{sidebar}</motion.aside>
      </>}</AnimatePresence>
      <div className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/60 bg-lavender-50/80 px-4 backdrop-blur-lg dark:border-white/10 dark:bg-navy-950/80 sm:px-6">
        <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <div className="hidden text-sm font-semibold text-slate-500 lg:block">{isAdmin ? 'Library administration' : 'Your library'}</div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Link to={bellTo} className="btn-ghost relative !rounded-full !p-2" aria-label={`Notifications (${unread} unread)`}><Bell className="h-4 w-4" />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}</Link>
          <Link to={isAdmin ? '/admin' : '/profile'}><Avatar name={user!.name} src={user!.avatarUrl} size={32} /></Link>
        </div>
      </div>
      <main className="mx-auto max-w-7xl p-4 sm:p-6"><PageTransition><Outlet /></PageTransition></main>
    </div>
  );
}

const ic = 'h-4 w-4';
export const UserLayout = () => {
  const { user } = useAuth();
  const items: NavItem[] = [
    { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className={ic} /> },
    { to: '/library', label: 'Digital Library', icon: <Library className={ic} /> },
    { to: '/borrowed', label: 'Borrowed Books', icon: <BookMarked className={ic} /> },
    { to: '/donate', label: 'Donate a Book', icon: <Gift className={ic} /> },
    { to: '/exchange', label: 'Book Exchange', icon: <Repeat className={ic} /> },
    { to: '/ebooks', label: 'E-book Reader', icon: <BookText className={ic} /> },
    { to: '/focus', label: 'Focus Room', icon: <Timer className={ic} /> },
    { to: '/tracker', label: 'Study Tracker', icon: <CalendarCheck className={ic} /> },
    { to: '/notifications', label: 'Notifications', icon: <Bell className={ic} /> },
    { to: '/profile', label: 'Profile', icon: <UserIcon className={ic} /> },
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin dashboard', icon: <Shield className={ic} /> }] : []),
  ];
  return <Shell items={items} title="User" />;
};

export const AdminLayout = () => {
  const items: NavItem[] = [
    { to: '/admin', end: true, label: 'Overview', icon: <Home className={ic} /> },
    { to: '/admin/requests', label: 'Requests', icon: <Inbox className={ic} /> },
    { to: '/admin/books', label: 'Books & Inventory', icon: <Library className={ic} /> },
    { to: '/admin/users', label: 'Users', icon: <Users className={ic} /> },
    { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 className={ic} /> },
    { to: '/admin/notifications', label: 'Notification center', icon: <Bell className={ic} /> },
    { to: '/admin/audit', label: 'Audit log', icon: <ShieldCheck className={ic} /> },
    { to: '/dashboard', label: 'Member view', icon: <Mail className={ic} /> },
  ];
  return <Shell items={items} title="Admin" badge={<span className="badge bg-navy-900 text-turq-300 dark:bg-turq-400/15">ADMIN PORTAL</span>} />;
};
