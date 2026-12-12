import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LOCATIONS } from '../data/mockData';
import VenueCard from '../components/VenueCard';

export default function LandingPage() {
  const { events, venues } = useApp();
  const navigate = useNavigate();

  const [quickSearch, setQuickSearch] = useState({
    location: '',
    eventType: '',
    guests: '',
    date: '',
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quickSearch.location) params.set('location', quickSearch.location);
    if (quickSearch.eventType) params.set('eventType', quickSearch.eventType);
    if (quickSearch.guests) params.set('guests', quickSearch.guests);
    if (quickSearch.date) params.set('date', quickSearch.date);
    navigate(`/venues?${params.toString()}`);
  };

  const featuredVenues = venues.filter((v) => v.featured).slice(0, 3);
  const activeEvents = events.filter((e) => e.isActive !== false);

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-zinc-950 text-white">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1800&q=80"
            alt="Luxury event ballroom"
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/75 via-zinc-950/65 to-zinc-950" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Event & Venue Concierge
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold tracking-tight text-white sm:text-6xl leading-[1.08]">
              Extraordinary spaces for life’s defining moments.
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg text-zinc-300 leading-relaxed">
              Discover vetted hotels, heritage resorts, choultries, and convention centres. Check
              real-time slot availability, tailor catering & decor services, and view transparent
              itemized estimates before you book.
            </p>
          </div>

          {/* Quick Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-10 rounded-2xl border border-white/15 bg-white/95 p-3 shadow-2xl backdrop-blur-md text-zinc-900"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 border border-zinc-200/80">
                <MapPin className="h-4 w-4 text-amber-700 shrink-0" />
                <div className="w-full">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Location
                  </label>
                  <select
                    value={quickSearch.location}
                    onChange={(e) => setQuickSearch({ ...quickSearch, location: e.target.value })}
                    className="w-full bg-transparent text-sm font-medium text-zinc-900 focus:outline-none"
                  >
                    <option value="">All Cities</option>
                    {LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 border border-zinc-200/80">
                <Sparkles className="h-4 w-4 text-amber-700 shrink-0" />
                <div className="w-full">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Event Type
                  </label>
                  <select
                    value={quickSearch.eventType}
                    onChange={(e) => setQuickSearch({ ...quickSearch, eventType: e.target.value })}
                    className="w-full bg-transparent text-sm font-medium text-zinc-900 focus:outline-none"
                  >
                    <option value="">Any Celebration</option>
                    {activeEvents.map((ev) => (
                      <option key={ev._id} value={ev.name}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 border border-zinc-200/80">
                <Users className="h-4 w-4 text-amber-700 shrink-0" />
                <div className="w-full">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Guests
                  </label>
                  <input
                    type="number"
                    min="10"
                    placeholder="e.g. 250"
                    value={quickSearch.guests}
                    onChange={(e) => setQuickSearch({ ...quickSearch, guests: e.target.value })}
                    className="w-full bg-transparent text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 border border-zinc-200/80">
                <Calendar className="h-4 w-4 text-amber-700 shrink-0" />
                <div className="w-full">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Event Date
                  </label>
                  <input
                    type="date"
                    value={quickSearch.date}
                    onChange={(e) => setQuickSearch({ ...quickSearch, date: e.target.value })}
                    className="w-full bg-transparent text-sm font-medium text-zinc-900 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-800 cursor-pointer"
              >
                <Search className="h-4 w-4" />
                Find Venues
              </button>
            </div>
          </form>

          {/* Trust metrics */}
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-xs font-medium text-zinc-300">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
              Zero Double-Booking Guarantee
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
              Dynamic Itemized Cost Breakdown
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
              7 Curated Venue Categories
            </span>
          </div>
        </div>
      </section>

      {/* Event Categories Section (FR2) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
              Celebrations We Power
            </span>
            <h2 className="mt-1.5 font-display text-3xl font-semibold text-zinc-950 sm:text-4xl">
              Explore by Event Category
            </h2>
          </div>
          <Link
            to="/venues"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 hover:text-amber-900"
          >
            Browse all venues
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {activeEvents.map((category) => (
            <Link
              key={category._id}
              to={`/venues?eventType=${encodeURIComponent(category.name)}`}
              className="group relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                <img
                  src={category.image}
                  alt={category.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 via-zinc-950/25 to-transparent" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                <span className="inline-block rounded-full bg-white/15 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  {category.typicalGuests} guests
                </span>
                <h3 className="mt-2 font-display text-xl font-semibold">{category.name}</h3>
                <p className="mt-1 text-xs text-zinc-200 line-clamp-1">{category.tagline}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Venues */}
      <section className="bg-white border-y border-zinc-200/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
                Handpicked Collection
              </span>
              <h2 className="mt-1.5 font-display text-3xl font-semibold text-zinc-950 sm:text-4xl">
                Featured Venues
              </h2>
            </div>
            <Link
              to="/venues"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
            >
              View All {venues.length} Venues
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredVenues.map((venue) => (
              <VenueCard key={venue._id} venue={venue} />
            ))}
          </div>
        </div>
      </section>

      {/* Smart Features Highlight (PRD Section 7) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
            Intelligent Planning
          </span>
          <h2 className="mt-1.5 font-display text-3xl font-semibold text-zinc-950 sm:text-4xl">
            Designed to eliminate event guesswork
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-zinc-950">
              Smart Suitability Ranking
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Venues are scored in real time against your event category, guest count, city, and
              target budget so the best fit rises to the top.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-zinc-950">
              Live Slot Conflict Detection
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Prevent overlapping reservations automatically across Morning, Afternoon, Evening,
              and Full-Day exclusive sessions.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-xs">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200">
              <Calendar className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-zinc-950">
              Dynamic Bill Snapshots
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Combine fixed, per-person, and hourly services with instant tax calculation and
              preserved price snapshots in your booking record.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
