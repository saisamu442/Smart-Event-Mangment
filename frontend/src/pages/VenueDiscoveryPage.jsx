import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LOCATIONS, TIME_SLOTS, VENUE_TYPES } from '../data/mockData';
import { computeVenueSuitability, formatCurrency } from '../utils/calculations';
import VenueCard from '../components/VenueCard';

export default function VenueDiscoveryPage() {
  const { venues, events, bookings } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    query: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    venueType: searchParams.get('venueType') || '',
    eventType: searchParams.get('eventType') || '',
    guests: searchParams.get('guests') || '',
    maxBudget: searchParams.get('maxBudget') || '',
    date: searchParams.get('date') || '',
    timeSlot: searchParams.get('timeSlot') || 'evening',
    onlyAvailable: false,
  });

  const [sortBy, setSortBy] = useState('suitability');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const hasActiveCriteria = Boolean(
    filters.location ||
      filters.venueType ||
      filters.eventType ||
      filters.guests ||
      filters.maxBudget ||
      filters.date
  );

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      query: '',
      location: '',
      venueType: '',
      eventType: '',
      guests: '',
      maxBudget: '',
      date: '',
      timeSlot: 'evening',
      onlyAvailable: false,
    });
    setSearchParams({});
  };

  const processedVenues = useMemo(() => {
    const withSuitability = venues.map((venue) => ({
      venue,
      suitability: computeVenueSuitability({ venue, filters, bookings }),
    }));

    const filtered = withSuitability.filter(({ venue, suitability }) => {
      if (filters.query) {
        const q = filters.query.toLowerCase();
        const match =
          venue.name.toLowerCase().includes(q) ||
          venue.location.toLowerCase().includes(q) ||
          venue.address.toLowerCase().includes(q) ||
          venue.type.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filters.location && venue.location !== filters.location) return false;
      if (filters.venueType && venue.type !== filters.venueType) return false;
      if (filters.eventType && !venue.supportedEventTypes.includes(filters.eventType)) return false;
      if (filters.guests) {
        const g = Number(filters.guests);
        if (g > venue.maxCapacity) return false;
      }
      if (filters.maxBudget) {
        const b = Number(filters.maxBudget);
        if (venue.basePrice > b) return false;
      }
      if (filters.onlyAvailable && filters.date && !suitability.isAvailable) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'price-asc') return a.venue.basePrice - b.venue.basePrice;
      if (sortBy === 'price-desc') return b.venue.basePrice - a.venue.basePrice;
      if (sortBy === 'rating') return b.venue.rating - a.venue.rating;
      return b.suitability.score - a.suitability.score;
    });

    return filtered;
  }, [venues, filters, bookings, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 w-full">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
            Venue Discovery
          </span>
          <h1 className="mt-1 font-display text-3xl font-semibold text-zinc-950 sm:text-4xl">
            Find Your Ideal Venue
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Filter by city, venue type, guest capacity, budget, and live date availability.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="lg:hidden inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 focus:border-amber-600 focus:outline-none"
          >
            <option value="suitability">Sort: Smart Suitability</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="price-asc">Sort: Price Low to High</option>
            <option value="price-desc">Sort: Price High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Filter Sidebar */}
        <aside
          className={`lg:col-span-3 space-y-5 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2 font-semibold text-zinc-900 text-sm">
                <Filter className="h-4 w-4 text-amber-700" />
                Refine Search
              </div>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            {/* Keyword */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Search Name or Area
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="e.g. Oberoi, Jaipur..."
                  value={filters.query}
                  onChange={(e) => updateFilter('query', e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Location</label>
              <select
                value={filters.location}
                onChange={(e) => updateFilter('location', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              >
                <option value="">All Locations</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Event Type */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Event Category
              </label>
              <select
                value={filters.eventType}
                onChange={(e) => updateFilter('eventType', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              >
                <option value="">All Event Types</option>
                {events.map((ev) => (
                  <option key={ev._id} value={ev.name}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Venue Type */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Venue Type
              </label>
              <select
                value={filters.venueType}
                onChange={(e) => updateFilter('venueType', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              >
                <option value="">All Venue Types</option>
                {VENUE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>

            {/* Guest Capacity */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Expected Guests
              </label>
              <input
                type="number"
                min="10"
                placeholder="e.g. 300"
                value={filters.guests}
                onChange={(e) => updateFilter('guests', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Max Budget */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-zinc-700">Max Venue Budget</label>
                <span className="text-xs font-semibold text-amber-800">
                  {filters.maxBudget ? formatCurrency(Number(filters.maxBudget)) : 'Any'}
                </span>
              </div>
              <input
                type="range"
                min="75000"
                max="300000"
                step="15000"
                value={filters.maxBudget || 300000}
                onChange={(e) =>
                  updateFilter('maxBudget', e.target.value === '300000' ? '' : e.target.value)
                }
                className="w-full accent-amber-700"
              />
              <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                <span>₹75k</span>
                <span>₹3L+</span>
              </div>
            </div>

            {/* Live Availability Filter */}
            <div className="border-t border-zinc-100 pt-4 space-y-3">
              <label className="block text-xs font-semibold text-zinc-700">
                Check Availability
              </label>
              <input
                type="date"
                value={filters.date}
                onChange={(e) => updateFilter('date', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              />
              <select
                value={filters.timeSlot}
                onChange={(e) => updateFilter('timeSlot', e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label}
                  </option>
                ))}
              </select>
              {filters.date && (
                <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.onlyAvailable}
                    onChange={(e) => updateFilter('onlyAvailable', e.target.checked)}
                    className="rounded border-zinc-300 text-amber-700 focus:ring-amber-600"
                  />
                  Show available venues only
                </label>
              )}
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-zinc-600">
              Showing <span className="font-semibold text-zinc-950">{processedVenues.length}</span>{' '}
              {processedVenues.length === 1 ? 'venue' : 'venues'}
            </p>
          </div>

          {processedVenues.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <p className="font-display text-xl font-semibold text-zinc-900">
                No venues match your current filters
              </p>
              <p className="mt-2 text-sm text-zinc-500">
                Try increasing your budget range, adjusting guest capacity, or clearing filters.
              </p>
              <button
                onClick={resetFilters}
                className="mt-5 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {processedVenues.map(({ venue, suitability }) => (
                <VenueCard
                  key={venue._id}
                  venue={venue}
                  suitability={hasActiveCriteria ? suitability : null}
                  showAvailabilityBadge={Boolean(filters.date)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
