import 'dotenv/config';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const day = (offset) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - offset); return d.toISOString().slice(0, 10); };
let seedN = 42; const rnd = () => ((seedN = (seedN * 1664525 + 1013904223) % 4294967296) / 4294967296);
const barcode = (i) => `DPL-SEED-${String(i).padStart(5, '0')}`;
const cover = (isbn) => (isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false` : null);

// ---- tiny dependency-free PDF writer (Helvetica, ASCII) so the demo e-book reader has real PDFs ----
function wrap(text, n = 88) { const out = []; for (const para of text.split('\n')) { let line = ''; for (const w of para.split(' ')) { if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } out.push(line); } return out; }
const esc = (s) => s.replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, '-');
function makePdf(title, pages) {
  const objs = []; const add = (s) => { objs.push(s); return objs.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const kids = [];
  pages.forEach((p, i) => {
    let y = 780; let c = `BT /F2 18 Tf 56 ${y} Td (${esc(p.heading)}) Tj ET\n`; y -= 34;
    for (const line of wrap(p.body)) { c += `BT /F1 11 Tf 56 ${y} Td (${esc(line)}) Tj ET\n`; y -= 16; }
    c += `BT /F1 9 Tf 56 36 Td (${esc(title)}  -  page ${i + 1} of ${pages.length}) Tj ET\n`;
    const cid = add(`<< /Length ${Buffer.byteLength(c)} >>\nstream\n${c}endstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`));
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

const GUIDES = [
  { file: 'seed-study-skills.pdf', title: 'The Community Study Skills Handbook', author: 'Digital Public Library Team', category: 'Self-Development', pages: [
    { heading: 'Chapter 1: Why Focus Beats Hours', body: 'Studying for six distracted hours is usually worth less than ninety minutes of real focus. Attention is the scarce resource, not time. This handbook collects simple, evidence-informed habits that any student can adopt without special tools.\nBegin each session by writing down one specific outcome, for example "finish problems 1 to 10" rather than "study maths". A concrete target tells your brain when the work is done.' },
    { heading: 'Chapter 2: The Pomodoro Technique', body: 'Work in blocks of 25 minutes followed by a 5 minute break. After four blocks take a longer break of 15 to 30 minutes. The short deadline makes starting easy and the break protects you from fatigue.\nIn the Focus Room of this library you can change the length of every block. Beginners often do well with 25/5, while deep reading may suit 50/10.' },
    { heading: 'Chapter 3: Active Recall and Spacing', body: 'Re-reading feels productive but teaches little. Close the book and try to explain the idea from memory, then check what you missed. This effort is what builds durable memory.\nSpread revision over several days. Reviewing a topic after one day, three days and one week beats cramming the night before.' },
    { heading: 'Chapter 4: Taking Notes You Will Use', body: 'Write notes in your own words and add questions in the margin. Turn headings into questions and answer them later. Keep a running list of things you do not yet understand and bring it to a teacher, a study group or the library desk.' },
    { heading: 'Chapter 5: Building a Streak', body: 'Consistency matters more than intensity. A modest daily target that you actually meet will beat an ambitious plan you abandon. Use the Daily Study Tracker to set a goal, log sessions and watch your activity heatmap fill in.\nWhen you miss a day, simply start again the next morning. Happy studying!' },
  ] },
  { file: 'seed-cyber-hygiene.pdf', title: 'Everyday Cyber Hygiene: A Community Guide', author: 'Digital Public Library Team', category: 'Cybersecurity', pages: [
    { heading: 'Introduction', body: 'Most online harm comes from a small set of avoidable mistakes. This short guide explains habits that protect your accounts, your devices and your privacy.' },
    { heading: 'Passwords and Passphrases', body: 'Use a long, unique passphrase for every important account, such as four or five unrelated words. A password manager remembers them for you. Never reuse the password of your email account anywhere else, because email can reset every other account.' },
    { heading: 'Two-Factor Authentication', body: 'Turn on two-factor authentication wherever it is offered. An authenticator app or a hardware key is stronger than text messages. Even if a password leaks, the second factor stops most takeovers.' },
    { heading: 'Spotting Phishing', body: 'Phishing messages create urgency: your account will close, a parcel is waiting, a prize must be claimed. Check the sender address, hover over links before clicking and type the website address yourself when in doubt. Legitimate organisations will not ask for your password.' },
    { heading: 'Updates and Backups', body: 'Install system and app updates promptly because they fix known security holes. Keep a backup of important files on a separate drive or trusted cloud service, and test restoring from it once in a while.' },
  ] },
  { file: 'seed-algorithms-notes.pdf', title: 'A Gentle Introduction to Algorithms: Sample Notes', author: 'Digital Public Library Team', category: 'Computer Science', pages: [
    { heading: 'What Is an Algorithm?', body: 'An algorithm is a finite, precise sequence of steps that solves a problem. A recipe is an algorithm for cooking; a route description is an algorithm for travelling. In computing we care about two questions: is it correct, and how fast does it run as the input grows?' },
    { heading: 'Measuring Growth', body: 'Big-O notation describes how running time grows with input size n. Looking an item up in a sorted list by halving the range each time takes about log n steps. Scanning an unsorted list takes n steps. Comparing every pair of items takes n squared steps.' },
    { heading: 'Searching', body: 'Linear search checks items one by one. Binary search requires sorted data: compare with the middle item, discard half, and repeat. For one million sorted items binary search needs at most about twenty comparisons.' },
    { heading: 'Sorting', body: 'Simple sorts such as insertion sort are easy to write and fine for tiny inputs. Merge sort splits the list, sorts each half and merges the results in n log n time. Understanding these two shows how a clever idea changes growth from n squared to n log n.' },
    { heading: 'Where Next?', body: 'Practise by implementing each idea yourself, then explore graphs, recursion and dynamic programming. The library holds many excellent textbooks on these topics; borrow one and keep the habit going.' },
  ] },
];

const CATEGORIES = ['Engineering', 'Computer Science', 'Artificial Intelligence', 'Cybersecurity', 'Mathematics', 'Science', 'Literature', 'History', 'Competitive Exams', 'Fiction', 'Self-Development'];

// [title, author, isbn|null, category, year, pages, copies, description]
const BOOKS = [
  ['Clean Code', 'Robert C. Martin', '9780132350884', 'Computer Science', 2008, 464, 3, 'A handbook of agile software craftsmanship: naming, functions, formatting, error handling and refactoring techniques for writing readable, maintainable code.'],
  ['Introduction to Algorithms', 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein', '9780262046305', 'Computer Science', 2022, 1312, 2, 'The standard university textbook on algorithms, covering sorting, graph algorithms, dynamic programming and complexity with rigorous analysis.'],
  ['The Pragmatic Programmer', 'David Thomas, Andrew Hunt', '9780135957059', 'Computer Science', 2019, 352, 2, 'Practical advice for software developers on pragmatic thinking, tooling, and the craft of building adaptable software.'],
  ['Artificial Intelligence: A Modern Approach', 'Stuart Russell, Peter Norvig', '9780134610993', 'Artificial Intelligence', 2020, 1136, 2, 'The leading textbook on AI: search, knowledge representation, probabilistic reasoning, machine learning and robotics.'],
  ['Deep Learning', 'Ian Goodfellow, Yoshua Bengio, Aaron Courville', '9780262035613', 'Artificial Intelligence', 2016, 800, 1, 'A comprehensive introduction to the mathematics and practice of deep neural networks.'],
  ['Hacking: The Art of Exploitation', 'Jon Erickson', '9781593271442', 'Cybersecurity', 2008, 488, 2, 'A hands-on introduction to how vulnerabilities work, from programming and networking fundamentals to exploitation and defence.'],
  ['The Web Application Hacker\'s Handbook', 'Dafydd Stuttard, Marcus Pinto', '9781118026472', 'Cybersecurity', 2011, 912, 1, 'A practical guide to finding and exploiting security flaws in web applications, essential for defenders and testers alike.'],
  ['Linear Algebra Done Right', 'Sheldon Axler', '9783319110790', 'Mathematics', 2015, 340, 2, 'A proof-based introduction to linear algebra that focuses on vector spaces and linear maps.'],
  ['Concrete Mathematics', 'Ronald L. Graham, Donald E. Knuth, Oren Patashnik', '9780201558029', 'Mathematics', 1994, 672, 1, 'A foundation for computer science: sums, recurrences, number theory, binomial coefficients and generating functions.'],
  ['A Brief History of Time', 'Stephen Hawking', '9780553380163', 'Science', 1998, 212, 3, 'A landmark introduction to cosmology, black holes and the nature of time for general readers.'],
  ['Cosmos', 'Carl Sagan', '9780345539434', 'Science', 2013, 432, 2, 'A sweeping journey through the universe and the history of scientific discovery.'],
  ['The Selfish Gene', 'Richard Dawkins', '9780198788607', 'Science', 2016, 544, 2, 'A gene-centred view of evolution that reshaped how we think about natural selection and cooperation.'],
  ['The Design of Everyday Things', 'Donald A. Norman', '9780465050659', 'Engineering', 2013, 368, 2, 'A classic on human-centred design: why products frustrate us and how good engineering makes them intuitive.'],
  ['Pride and Prejudice', 'Jane Austen', '9780141439518', 'Literature', 2002, 480, 3, 'Elizabeth Bennet and Mr Darcy navigate class, manners and misjudgement in Austen\'s sparkling comedy of manners.'],
  ['To Kill a Mockingbird', 'Harper Lee', '9780061120084', 'Literature', 2006, 336, 3, 'A young girl in the American South witnesses her father defend a Black man falsely accused, in a story of conscience and courage.'],
  ['Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', '9780062316110', 'History', 2015, 464, 3, 'A narrative history of our species from the Cognitive Revolution to the present day.'],
  ['Guns, Germs, and Steel', 'Jared Diamond', '9780393354324', 'History', 2017, 528, 1, 'Why did some societies develop advanced technology and dominance? An ambitious look at geography, agriculture and disease.'],
  ['1984', 'George Orwell', '9780451524935', 'Fiction', 1961, 328, 4, 'A dystopian novel of surveillance, propaganda and the fragility of truth.'],
  ['The Great Gatsby', 'F. Scott Fitzgerald', '9780743273565', 'Fiction', 2004, 180, 3, 'Jay Gatsby\'s pursuit of the American Dream in Jazz Age Long Island.'],
  ['Atomic Habits', 'James Clear', '9780735211292', 'Self-Development', 2018, 320, 4, 'A practical framework for building good habits and breaking bad ones through small, consistent changes.'],
  ['Deep Work', 'Cal Newport', '9781455586691', 'Self-Development', 2016, 304, 2, 'Rules for focused success in a distracted world, with strategies for cultivating deep concentration.'],
  ['Quantitative Aptitude for Competitive Examinations', 'R. S. Aggarwal', null, 'Competitive Exams', 2022, 800, 5, 'Chapter-wise theory, solved examples and practice sets covering arithmetic, algebra and data interpretation for competitive exams.'],
  ['A Modern Approach to Verbal & Non-Verbal Reasoning', 'R. S. Aggarwal', null, 'Competitive Exams', 2021, 700, 4, 'Comprehensive reasoning practice with solved examples for bank, SSC and other entrance exams.'],
  ['Engineering Mechanics: Statics', 'J. L. Meriam, L. G. Kraige', null, 'Engineering', 2020, 560, 2, 'Core principles of statics with worked examples and design-oriented problems for engineering students.'],
];

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@library.local').toLowerCase();
  const adminPass = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!12345';
  const cats = {};
  for (const name of CATEGORIES) cats[name] = await prisma.category.upsert({ where: { slug: slug(name) }, create: { name, slug: slug(name) }, update: {} });

  const admin = await prisma.user.upsert({ where: { email: adminEmail }, update: { role: 'ADMIN' }, create: { email: adminEmail, name: 'Library In-Charge', role: 'ADMIN', emailVerified: true, passwordHash: await bcrypt.hash(adminPass, 12) } });
  const mk = (email, name, extra = {}) => prisma.user.upsert({ where: { email }, update: {}, create: { email, name, emailVerified: true, passwordHash: bcrypt.hashSync('Demo@12345', 12), ...extra } });
  const demo = await mk('demo@library.local', 'Aarav Sharma', { institution: 'City Engineering College', bio: 'Third-year CSE student who loves algorithms and sci-fi.' });
  const priya = await mk('priya@library.local', 'Priya Nair', { institution: 'Government Arts College' });
  const rahul = await mk('rahul@library.local', 'Rahul Verma', { institution: 'Community member' });

  if ((await prisma.book.count()) > 0) { console.log('Books already exist, skipping catalogue seed.'); return; }

  let n = 0; const books = {};
  for (const [title, author, isbn, cat, year, pages, copies, description] of BOOKS) {
    const b = await prisma.book.create({ data: { title, author, isbn, description, publishedYear: year, pages, categoryId: cats[cat].id, coverUrl: cover(isbn), authorBio: `${author.split(',')[0]} is the author of "${title}".`, borrowCount: Math.floor(rnd() * 40), viewCount: Math.floor(rnd() * 300) } });
    await prisma.bookCopy.createMany({ data: Array.from({ length: copies }, () => ({ bookId: b.id, barcode: barcode(++n) })) });
    await prisma.book.update({ where: { id: b.id }, data: { totalCopies: copies, availableCopies: copies } });
    books[title] = b;
  }

  // Demo e-books: original sample PDFs generated here, so rights are held by the library.
  const dir = path.resolve('uploads/ebooks'); fs.mkdirSync(dir, { recursive: true });
  for (const g of GUIDES) {
    fs.writeFileSync(path.join(dir, g.file), makePdf(g.title, g.pages));
    const b = await prisma.book.create({ data: { title: g.title, author: g.author, description: `${g.title} - an original open-access guide written for this library. Read it online in the built-in reader.`, language: 'English', pages: g.pages.length, categoryId: cats[g.category].id, borrowCount: 12, viewCount: 120 } });
    await prisma.ebook.create({ data: { bookId: b.id, filePath: g.file, pages: g.pages.length, rightsConfirmed: true, rightsNote: 'Original work created by the library team; free to read online.' } });
  }

  // Active loans / history for the demo user + sample requests
  const lend = async (user, title, dueIn, status = 'ACTIVE', borrowedAgo = 5) => {
    const book = books[title]; const copy = await prisma.bookCopy.findFirst({ where: { bookId: book.id, status: 'AVAILABLE' } });
    const reqRow = await prisma.borrowRequest.create({ data: { userId: user.id, bookId: book.id, status: 'APPROVED', days: 14 } });
    const due = new Date(Date.now() + dueIn * 86400000);
    await prisma.borrowTransaction.create({ data: { requestId: reqRow.id, userId: user.id, bookId: book.id, copyId: copy.id, borrowedAt: new Date(Date.now() - borrowedAgo * 86400000), dueDate: due, status, returnedAt: status === 'RETURNED' ? new Date(Date.now() - 86400000) : null, ...(status === 'RETURNED' ? { returnRecord: { create: { receivedById: admin.id } } } : {}) } });
    if (status !== 'RETURNED') await prisma.bookCopy.update({ where: { id: copy.id }, data: { status: 'BORROWED' } });
  };
  await lend(demo, 'Clean Code', 9); await lend(demo, 'Atomic Habits', 2, 'ACTIVE', 12); await lend(demo, 'Cosmos', -3, 'OVERDUE', 17); await lend(demo, '1984', -20, 'RETURNED', 34);
  await lend(priya, 'Deep Learning', 6);
  for (const b of Object.values(books)) { // recompute counters
    const copies = await prisma.bookCopy.findMany({ where: { bookId: b.id } });
    await prisma.book.update({ where: { id: b.id }, data: { totalCopies: copies.length, availableCopies: copies.filter((c) => c.status === 'AVAILABLE').length } });
  }
  await prisma.borrowRequest.create({ data: { userId: rahul.id, bookId: books['Sapiens: A Brief History of Humankind'].id, days: 14 } });
  await prisma.donation.createMany({ data: [
    { donorId: demo.id, title: 'Operating System Concepts', author: 'Abraham Silberschatz', categoryName: 'Computer Science', categoryId: cats['Computer Science'].id, condition: 'Good', description: 'Tenth edition, light highlighting in the first three chapters.', status: 'PENDING' },
    { donorId: priya.id, title: 'The Alchemist', author: 'Paulo Coelho', categoryName: 'Fiction', categoryId: cats['Fiction'].id, condition: 'Like New', description: 'Paperback in near-new condition, happy to donate.', status: 'PENDING' },
  ] });
  const listing = await prisma.exchangeListing.create({ data: { ownerId: priya.id, title: 'Wings of Fire', author: 'A. P. J. Abdul Kalam', category: 'Self-Development', condition: 'Good', description: 'Autobiography of the Missile Man of India. Looking for a good science book in return.', wantedInReturn: 'Any popular-science title' } });
  await prisma.exchangeListing.create({ data: { ownerId: rahul.id, title: 'Digital Fortress', author: 'Dan Brown', category: 'Fiction', condition: 'Fair', description: 'Thriller about cryptography, a few worn pages.', type: 'LIBRARY_MANAGED' } });
  await prisma.exchangeRequest.create({ data: { requesterId: rahul.id, listingId: listing.id, offeredTitle: 'The Martian', offeredAuthor: 'Andy Weir', offeredCondition: 'Good', message: 'Happy to swap! I can meet at the library on weekends.' } });
  await prisma.wishlist.createMany({ data: [{ userId: demo.id, bookId: books['Deep Learning'].id }, { userId: demo.id, bookId: books['Deep Work'].id }] });
  const ub = (await prisma.book.findFirst({ where: { title: GUIDES[0].title } })); const eb = await prisma.ebook.findFirst({ where: { bookId: ub.id } });
  await prisma.readingProgress.create({ data: { userId: demo.id, ebookId: eb.id, page: 3, totalPages: 5 } });

  // ~4 months of study history for the demo user so charts/heatmap look alive
  const subj = [];
  for (const [name, color] of [['Algorithms', '#5b3df5'], ['Mathematics', '#2dd4bf'], ['Operating Systems', '#f59e0b']]) subj.push(await prisma.studySubject.create({ data: { userId: demo.id, name, color } }));
  const sessions = []; const goals = [];
  for (let i = 0; i < 120; i++) {
    if (rnd() < 0.3 && i > 2) continue; const d = day(i); const count = 1 + Math.floor(rnd() * 5);
    for (let k = 0; k < count; k++) sessions.push({ userId: demo.id, kind: 'FOCUS', minutes: rnd() < 0.2 ? 50 : 25, subjectId: subj[Math.floor(rnd() * 3)].id, day: d, startedAt: new Date(Date.now() - i * 86400000 - k * 3600000) });
    goals.push({ userId: demo.id, day: d, goalMinutes: 120, readingGoalPages: 20, pagesRead: Math.floor(rnd() * 30) });
  }
  await prisma.studySession.createMany({ data: sessions }); await prisma.dailyStudyGoal.createMany({ data: goals });
  await prisma.studyTask.createMany({ data: [{ userId: demo.id, title: 'Solve 10 DP problems', day: day(0), subjectId: subj[0].id, minutes: 60 }, { userId: demo.id, title: 'Revise linear algebra notes', day: day(0), subjectId: subj[1].id, minutes: 45, done: true }] });
  await prisma.notification.createMany({ data: [
    { userId: demo.id, type: 'BORROW_APPROVED', title: 'Borrow request approved', message: 'Clean Code is yours for 14 days.', link: '/borrowed' },
    { userId: demo.id, type: 'OVERDUE', title: 'Book overdue', message: '"Cosmos" is overdue. Please return it soon.', link: '/borrowed' },
    { userId: admin.id, type: 'DONATION_SUBMITTED', title: 'New donation request', message: 'Aarav Sharma offered "Operating System Concepts".', link: '/admin/requests' },
  ] });
  console.log(`Seeded. Admin: ${adminEmail} / (SEED_ADMIN_PASSWORD). Demo user: demo@library.local / Demo@12345`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
