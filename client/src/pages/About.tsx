import { Heart, Users, BookOpen, Globe2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function About() {
  const values = [[BookOpen, 'Access for everyone', 'Knowledge should not depend on what you can afford. Every member can borrow, read and learn for free.'], [Heart, 'Generosity circulates', 'Donations and exchanges keep books moving from shelves where they sit idle to hands that need them.'], [Users, 'Learning together', 'Focus rooms and shared goals make studying a community habit rather than a lonely grind.'], [Globe2, 'Open and transparent', 'Digital titles are offered only where the library holds distribution rights, and every admin action is audited.']] as const;
  return (
    <div>
      <section className="bg-gradient-to-br from-navy-900 to-royal-700 px-4 py-20 text-center text-white"><div className="mx-auto max-w-3xl"><h1 className="font-display text-4xl font-extrabold !text-white sm:text-5xl">About OpenShelf</h1><p className="mt-4 text-lg text-slate-200">A digital public library and book exchange built by and for the community, bringing a neighbourhood lending library together with modern study tools.</p></div></section>
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-extrabold">Our mission</h2>
        <p className="mt-4 text-slate-600 dark:text-slate-300">We help students and community members discover books, donate what they have finished, exchange with neighbours, read supported titles online and improve their study habits. Staff manage the collection, approve requests and keep inventory accurate, so you always know what is on the shelf.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">{values.map(([I, t, d]) => <div key={t} className="card p-6"><div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-royal-50 text-royal-600 dark:bg-royal-500/15"><I className="h-5 w-5" /></div><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{d}</p></div>)}</div>
        <div className="mt-12 text-center"><Link to="/register" className="btn-primary">Join our community</Link></div>
      </section>
    </div>
  );
}
