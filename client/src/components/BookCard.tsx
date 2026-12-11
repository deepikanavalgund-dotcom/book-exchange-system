import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BookOpen } from 'lucide-react';
import { assetUrl } from '../lib/api';
import { cx } from '../lib/utils';

export interface Book { id: string; title: string; author: string; isbn?: string | null; description: string; coverUrl?: string | null; category: { id: string; name: string; slug: string }; availableCopies: number; totalCopies: number; borrowCount: number; hasEbook?: boolean; ebookId?: string | null; publishedYear?: number | null; pages?: number | null; publisher?: string | null; language?: string; authorBio?: string | null; createdAt: string }

const HUES = [250, 215, 170, 280, 195, 320];
/** Cover with graceful fallback to a generated gradient (covers from Open Library may be missing). */
export function BookCover({ book, className = '' }: { book: Pick<Book, 'title' | 'author' | 'coverUrl'>; className?: string }) {
  const [failed, setFailed] = useState(false);
  const hue = HUES[(book.title.length + book.author.length) % HUES.length];
  if (book.coverUrl && !failed) return <img src={assetUrl(book.coverUrl)} alt={`Cover of ${book.title}`} loading="lazy" onError={() => setFailed(true)} onLoad={(e) => { if ((e.target as HTMLImageElement).naturalWidth < 20) setFailed(true); }} className={cx('h-full w-full object-cover', className)} />;
  return (
    <div className={cx('flex h-full w-full flex-col justify-between p-4 text-white', className)} style={{ background: `linear-gradient(145deg, hsl(${hue} 70% 45%), hsl(${(hue + 40) % 360} 60% 22%))` }}>
      <BookOpen className="h-5 w-5 opacity-70" />
      <div><div className="line-clamp-4 font-display text-base font-bold leading-tight">{book.title}</div><div className="mt-1 line-clamp-1 text-[11px] opacity-80">{book.author}</div></div>
    </div>
  );
}

export function BookCard({ book, index = 0 }: { book: Book; index?: number }) {
  const ok = book.availableCopies > 0;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 10) * 0.03 }}>
      <Link to={`/library/${book.id}`} className="card card-hover group block overflow-hidden">
        <div className="relative aspect-[3/4] overflow-hidden bg-lavender-100 dark:bg-navy-800">
          <div className="h-full w-full transition duration-300 group-hover:scale-105"><BookCover book={book} /></div>
          <span className={cx('badge absolute left-2 top-2 shadow-sm', ok ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-white')}>{ok ? `${book.availableCopies} available` : 'Unavailable'}</span>
          {book.hasEbook && <span className="badge absolute right-2 top-2 bg-turq-400 text-navy-900">E-book</span>}
        </div>
        <div className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-royal-600 dark:text-royal-300">{book.category?.name}</div>
          <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug">{book.title}</h3>
          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{book.author}</p>
        </div>
      </Link>
    </motion.div>
  );
}
