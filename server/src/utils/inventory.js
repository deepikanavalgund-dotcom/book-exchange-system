import { prisma } from '../db.js';
import { notifyMany } from './notify.js';

/**
 * Recompute denormalised counters from the copies table (single source of truth).
 * Returns { prevAvailable, available } so callers can detect 0 -> n transitions.
 */
export async function syncCounts(tx, bookId) {
  const book = await tx.book.findUnique({ where: { id: bookId }, select: { availableCopies: true } });
  const groups = await tx.bookCopy.groupBy({ by: ['status'], where: { bookId }, _count: true });
  const c = Object.fromEntries(groups.map((g) => [g.status, g._count]));
  const available = c.AVAILABLE || 0;
  const total = available + (c.BORROWED || 0) + (c.MAINTENANCE || 0);
  await tx.book.update({ where: { id: bookId }, data: { totalCopies: total, availableCopies: available } });
  return { prevAvailable: book?.availableCopies ?? 0, available };
}

/** Tell wishlisters when a book comes back into stock. Call AFTER the transaction commits. */
export async function notifyIfRestocked(bookId, { prevAvailable, available }) {
  if (prevAvailable > 0 || available <= 0) return;
  const [book, wishers] = await Promise.all([
    prisma.book.findUnique({ where: { id: bookId }, select: { title: true } }),
    prisma.wishlist.findMany({ where: { bookId }, select: { userId: true } }),
  ]);
  await notifyMany(wishers.map((w) => w.userId), {
    type: 'BOOK_AVAILABLE', title: 'Book available', message: `"${book.title}" from your wishlist is now available to borrow.`, link: `/library/${bookId}`,
  });
}

export function newBarcode() {
  return 'DPL-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
}
