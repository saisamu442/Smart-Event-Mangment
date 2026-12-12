import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-zinc-950 text-zinc-400 border-t border-zinc-800 mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="font-display text-2xl font-semibold text-white">EventEase</span>
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
              A centralized smart event management and venue booking platform. Discover curated
              spaces, verify live slot availability, customize catering and decor services, and
              receive transparent itemized estimates.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-zinc-200">
              Explore
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/venues" className="hover:text-amber-400 transition-colors">
                  All Venues
                </Link>
              </li>
              <li>
                <Link to="/venues?eventType=Wedding" className="hover:text-amber-400 transition-colors">
                  Wedding Spaces
                </Link>
              </li>
              <li>
                <Link
                  to="/venues?eventType=Corporate%20Event"
                  className="hover:text-amber-400 transition-colors"
                >
                  Corporate & Summits
                </Link>
              </li>
              <li>
                <Link to="/bookings" className="hover:text-amber-400 transition-colors">
                  Booking History
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-zinc-200">
              Platform
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/login" className="hover:text-amber-400 transition-colors">
                  Customer Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-amber-400 transition-colors">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/login?role=admin" className="hover:text-amber-400 transition-colors">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-zinc-800/80 pt-8 text-xs text-zinc-500 sm:flex-row">
          <p>© {new Date().getFullYear()} EventEase Smart Event Management System.</p>
          <p>Built with React.js & Tailwind CSS • MongoDB & Express.js Ready Architecture</p>
        </div>
      </div>
    </footer>
  );
}
