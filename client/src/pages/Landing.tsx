import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Gift, Repeat, Timer, Search, Handshake, Library, Users, BookCheck, Sparkles, Quote } from 'lucide-react';
import { useFetch } from '../lib/hooks';
import { BookCard, Book } from '../components/BookCard';
import { CardSkeletons } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const fade = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: .5 } };

function Shelf() {
  const colors = ['#7c55f5', '#2dd4bf', '#34448f', '#c4b5fd', '#5a2bcf', '#14b8a6', '#111a45', '#9a7dfa'];
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute inset-0 -z-10 rounded-[2.5rem] bg-gradient-to-br from-royal-500/30 to-turq-400/20 blur-2xl" />
      <div className="card animate-float p-6">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-end gap-1.5 border-b-8 border-navy-700 pb-0 dark:border-navy-600" style={{ marginTop: row ? 18 : 0 }}>
            {Array.from({ length: 9 }).map((_, i) => { const h = 70 + ((i * 37 + row * 23) % 50); return <motion.div key={i} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 1, height: h, background: colors[(i + row * 3) % colors.length] }} transition={{ delay: .2 + i * .05 + row * .1 }} className="w-full rounded-t-md" />; })}
          </div>
        ))}
      </div>
      <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 5 }} className="card absolute -left-4 top-10 hidden items-center gap-2 p-3 text-xs font-semibold sm:flex"><span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-100 text-emerald-600"><BookCheck className="h-4 w-4" /></span>Borrow approved</motion.div>
      <motion.div animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 6 }} className="card absolute -right-4 bottom-10 hidden items-center gap-2 p-3 text-xs font-semibold sm:flex"><span className="grid h-8 w-8 place-items-center rounded-lg bg-royal-100 text-royal-600"><Timer className="h-4 w-4" /></span>25:00 focus</motion.div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const featured = useFetch<Book[]>('/books/featured');
  const stats = useFetch<{ members: number; books: number; borrowed: number; donated: number; exchanges: number }>('/contact/stats');
  const s = stats.data;
  const statItems = [[Users, s?.members, 'Community members'], [Library, s?.books, 'Books in catalogue'], [BookCheck, s?.borrowed, 'Loans made'], [Gift, s?.donated, 'Books donated'], [Repeat, s?.exchanges, 'Exchanges completed']] as const;
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-royal-100/70 via-lavender-50 to-transparent dark:from-royal-900/30 dark:via-transparent" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <span className="badge bg-royal-100 text-royal-700 dark:bg-royal-500/20 dark:text-royal-300"><Sparkles className="h-3.5 w-3.5" />Your community library, reimagined</span>
            <h1 className="mt-5 font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Read. Share. Learn. <span className="gradient-text">Grow Together.</span></h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-300">A digital public library where you can borrow and donate books, swap with neighbours, read e-books online and build a daily study habit in a distraction-free Focus Room.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/library" className="btn-primary !px-6 !py-3">Explore Library <ArrowRight className="h-4 w-4" /></Link>
              {!user && <Link to="/register" className="btn-secondary !px-6 !py-3">Join Our Community</Link>}
            </div>
          </motion.div>
          <Shelf />
        </div>
      </section>

      {/* Stats */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6"><div className="card grid grid-cols-2 gap-6 p-6 sm:grid-cols-3 lg:grid-cols-5">
        {statItems.map(([I, v, l]) => <div key={l} className="text-center"><I className="mx-auto mb-2 h-5 w-5 text-royal-500" /><div className="font-display text-3xl font-extrabold">{v === undefined ? '–' : v.toLocaleString()}</div><div className="text-xs text-slate-500">{l}</div></div>)}
      </div></section>

      {/* Featured */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <motion.div {...fade} className="mb-8 flex items-end justify-between"><div><h2 className="text-3xl font-extrabold">Featured books</h2><p className="mt-1 text-slate-500">Popular picks from our shelves.</p></div><Link to="/library" className="text-sm font-semibold text-royal-600">Browse all →</Link></motion.div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{featured.loading ? <CardSkeletons n={4} /> : featured.data?.slice(0, 4).map((b, i) => <BookCard key={b.id} book={b} index={i} />)}</div>
      </section>

      {/* How it works */}
      <section className="bg-white py-20 dark:bg-navy-900/50"><div className="mx-auto max-w-7xl px-4 sm:px-6">
        <motion.h2 {...fade} className="text-center text-3xl font-extrabold">How it works</motion.h2>
        <div className="mt-12 grid gap-6 md:grid-cols-4">{[[Search, '1. Discover', 'Search by title, author, category or ISBN and see live availability.'], [BookCheck, '2. Request', 'Ask to borrow. Library staff approve and you get a due date.'], [BookOpen, '3. Read & study', 'Read at home or online, then use the Focus Room to stay on track.'], [Handshake, '4. Return or share', 'Return on time, donate books you’ve finished or swap with neighbours.']].map(([I, t, d], i) => (
          <motion.div key={t as string} {...fade} transition={{ delay: i * .08 }} className="card p-6"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-royal-500 to-royal-700 text-white shadow-glow">{(() => { const C = I as any; return <C className="h-5 w-5" />; })()}</div><h3 className="font-bold">{t as string}</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{d as string}</p></motion.div>))}</div>
      </div></section>

      {/* Donation + Exchange */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-20 sm:px-6 md:grid-cols-2">
        <motion.div {...fade} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-royal-600 to-navy-800 p-8 text-white"><Gift className="h-10 w-10 text-turq-300" /><h2 className="mt-4 text-3xl font-extrabold !text-white">Give a book a second life</h2><p className="mt-3 text-slate-200">Finished a book? Submit a donation with a photo and details. Our team reviews it, and approved books join the shared catalogue for everyone.</p><Link to="/donate" className="btn mt-6 bg-white text-navy-900 hover:bg-lavender-100">Donate a Book</Link></motion.div>
        <motion.div {...fade} transition={{ delay: .1 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-turq-500 to-navy-800 p-8 text-white"><Repeat className="h-10 w-10 text-white" /><h2 className="mt-4 text-3xl font-extrabold !text-white">Swap with your neighbours</h2><p className="mt-3 text-white/90">List a book you’d trade, browse what others offer and send exchange requests. Meet up directly or let the library manage the swap.</p><Link to="/exchange" className="btn mt-6 bg-white text-navy-900 hover:bg-lavender-100">Visit Book Exchange</Link></motion.div>
      </section>

      {/* Focus room */}
      <section className="bg-navy-950 py-20 text-white"><div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
        <motion.div {...fade}><span className="badge bg-turq-400/15 text-turq-300"><Timer className="h-3.5 w-3.5" />New</span><h2 className="mt-4 text-4xl font-extrabold !text-white">Meet the Focus Room</h2><p className="mt-4 text-slate-300">A calm, distraction-free space with a Pomodoro timer, ambient sounds, daily goals and an activity heatmap. Study alongside others in the shared room and see who is focusing right now.</p><Link to={user ? '/focus' : '/register'} className="btn-primary mt-6">Start focusing</Link></motion.div>
        <motion.div {...fade} className="mx-auto grid h-64 w-64 place-items-center rounded-full border-8 border-royal-500/40 bg-navy-900 shadow-glow"><div className="text-center"><div className="font-display text-6xl font-extrabold tabular-nums">25:00</div><div className="mt-1 text-xs uppercase tracking-widest text-turq-300">Deep focus</div></div></motion.div>
      </div></section>

      {/* Testimonials: SAMPLE copy for design purposes. Replace with real, consented member feedback before launch. */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-3xl font-extrabold">What members say</h2><p className="mt-1 text-center text-xs text-slate-400">Sample feedback shown for illustration</p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">{[['Finding textbooks used to mean a long queue. Now I request online and collect.', 'Engineering student'], ['The Focus Room streak keeps me honest during exam season.', 'Competitive exam aspirant'], ['I donated three shelves of novels and swapped two for books I wanted.', 'Community member']].map(([q, a], i) => (
          <motion.figure key={a} {...fade} transition={{ delay: i * .08 }} className="card p-6"><Quote className="h-6 w-6 text-royal-300" /><blockquote className="mt-3 text-sm">{q}</blockquote><figcaption className="mt-4 text-xs font-semibold text-slate-500">— {a}</figcaption></motion.figure>))}</div>
      </section>
    </div>
  );
}
