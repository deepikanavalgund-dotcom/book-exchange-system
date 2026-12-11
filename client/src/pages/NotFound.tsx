import { Link } from 'react-router-dom';
export default function NotFound() {
  return <div className="grid min-h-[60vh] place-items-center px-4 text-center"><div><div className="gradient-text font-display text-8xl font-extrabold">404</div><h1 className="mt-2 text-2xl font-bold">This page wandered off the shelf</h1><p className="mt-2 text-slate-500">The page you are looking for does not exist.</p><Link to="/" className="btn-primary mt-6">Back to home</Link></div></div>;
}
