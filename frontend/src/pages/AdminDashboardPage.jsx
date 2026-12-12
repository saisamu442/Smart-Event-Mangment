import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Edit3,
  IndianRupee,
  Layers,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LOCATIONS, VENUE_TYPES } from '../data/mockData';
import { formatCurrency } from '../utils/calculations';

const TABS = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'venues', label: 'Venues', icon: Building2 },
  { id: 'events', label: 'Event Categories', icon: Layers },
  { id: 'services', label: 'Services', icon: Wrench },
];

export default function AdminDashboardPage() {
  const {
    currentUser,
    venues,
    events,
    services,
    bookings,
    updateBookingStatus,
    saveVenue,
    deleteVenue,
    saveEventCategory,
    deleteEventCategory,
    saveService,
    deleteService,
  } = useApp();

  const [activeTab, setActiveTab] = useState('analytics');

  // Venue Modal State
  const [venueModal, setVenueModal] = useState(null);
  // Event Modal State
  const [eventModal, setEventModal] = useState(null);
  // Service Modal State
  const [serviceModal, setServiceModal] = useState(null);

  // Compute Analytics (FR9: Aggregation-like metrics)
  const analytics = useMemo(() => {
    const validBookings = bookings.filter((b) => b.bookingStatus !== 'Cancelled');
    const totalRevenue = validBookings.reduce(
      (sum, b) => sum + (b.billBreakdown?.grandTotal || 0),
      0
    );
    const confirmedCount = bookings.filter((b) => b.bookingStatus === 'Confirmed').length;
    const pendingCount = bookings.filter((b) => b.bookingStatus === 'Pending').length;

    // Venue-wise revenue & popularity
    const venueMap = {};
    validBookings.forEach((b) => {
      if (!venueMap[b.venueName]) {
        venueMap[b.venueName] = { name: b.venueName, bookings: 0, revenue: 0 };
      }
      venueMap[b.venueName].bookings += 1;
      venueMap[b.venueName].revenue += b.billBreakdown?.grandTotal || 0;
    });
    const venueStats = Object.values(venueMap).sort((a, b) => b.revenue - a.revenue);

    // Event category popularity
    const eventMap = {};
    validBookings.forEach((b) => {
      if (!eventMap[b.eventType]) {
        eventMap[b.eventType] = { name: b.eventType, count: 0, revenue: 0 };
      }
      eventMap[b.eventType].count += 1;
      eventMap[b.eventType].revenue += b.billBreakdown?.grandTotal || 0;
    });
    const eventStats = Object.values(eventMap).sort((a, b) => b.count - a.count);

    // Monthly bookings
    const monthMap = {};
    validBookings.forEach((b) => {
      const monthKey = b.eventDate ? b.eventDate.slice(0, 7) : '2026-12';
      if (!monthMap[monthKey]) {
        monthMap[monthKey] = { month: monthKey, count: 0, revenue: 0 };
      }
      monthMap[monthKey].count += 1;
      monthMap[monthKey].revenue += b.billBreakdown?.grandTotal || 0;
    });
    const monthlyStats = Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month));
    const maxMonthlyRevenue = Math.max(...monthlyStats.map((m) => m.revenue), 1);

    return {
      totalBookings: bookings.length,
      totalRevenue,
      confirmedCount,
      pendingCount,
      venueStats,
      eventStats,
      monthlyStats,
      maxMonthlyRevenue,
    };
  }, [bookings]);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-semibold text-zinc-950">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          This console is restricted to EventEase administrators. Sign in with the Admin Demo on
          the login page to explore CRUD management and analytics.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-full bg-zinc-950 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 w-full">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-amber-700">
            <Sparkles className="h-3.5 w-3.5" />
            Admin Operations Console
          </span>
          <h1 className="mt-1 font-display text-3xl font-semibold text-zinc-950">
            EventEase Management & Analytics
          </h1>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-zinc-200 pb-4">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                active
                  ? 'bg-zinc-950 text-white shadow-xs'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-amber-400' : 'text-zinc-500'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS (FR9) */}
      {activeTab === 'analytics' && (
        <div className="mt-8 space-y-8">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-zinc-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Revenue</span>
                <IndianRupee className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-zinc-950">
                {formatCurrency(analytics.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-emerald-700 font-medium">
                From active & confirmed bookings
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-zinc-500">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Total Bookings
                </span>
                <CalendarCheck className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-zinc-950">
                {analytics.totalBookings}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {analytics.confirmedCount} confirmed • {analytics.pendingCount} pending
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-zinc-500">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Listed Venues
                </span>
                <Building2 className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-zinc-950">{venues.length}</p>
              <p className="mt-1 text-xs text-zinc-500">Across {LOCATIONS.length} cities</p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-zinc-500">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Active Services
                </span>
                <Wrench className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-zinc-950">
                {services.length}
              </p>
              <p className="mt-1 text-xs text-zinc-500">{events.length} event categories</p>
            </div>
          </div>

          {/* Charts & Breakdowns */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Monthly Revenue & Bookings */}
            <div className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-semibold text-zinc-950">
                    Monthly Revenue & Bookings
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Aggregated booking volume by event month
                  </p>
                </div>
                <TrendingUp className="h-5 w-5 text-amber-700" />
              </div>

              <div className="mt-6 space-y-4">
                {analytics.monthlyStats.map((m) => {
                  const widthPct = Math.max(
                    10,
                    Math.round((m.revenue / analytics.maxMonthlyRevenue) * 100)
                  );
                  return (
                    <div key={m.month} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-800">{m.month}</span>
                        <span className="text-zinc-600">
                          {m.count} {m.count === 1 ? 'booking' : 'bookings'} •{' '}
                          <strong className="text-zinc-950">{formatCurrency(m.revenue)}</strong>
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Popular Event Categories */}
            <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="font-display text-xl font-semibold text-zinc-950">
                Popular Event Categories
              </h2>
              <p className="text-xs text-zinc-500">Breakdown by celebration type</p>

              <div className="mt-5 space-y-3">
                {analytics.eventStats.map((ev) => (
                  <div
                    key={ev.name}
                    className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50/70 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{ev.name}</p>
                      <p className="text-xs text-zinc-500">{ev.count} bookings</p>
                    </div>
                    <span className="text-sm font-bold text-amber-800">
                      {formatCurrency(ev.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Venue-Wise Revenue Table */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Venue-Wise Revenue & Popularity
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500">
                    <th className="py-3 pr-4">Venue Name</th>
                    <th className="py-3 px-4">Bookings</th>
                    <th className="py-3 pl-4 text-right">Total Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {analytics.venueStats.map((vs) => (
                    <tr key={vs.name} className="hover:bg-zinc-50/60">
                      <td className="py-3.5 pr-4 font-medium text-zinc-900">{vs.name}</td>
                      <td className="py-3.5 px-4 text-zinc-600">{vs.bookings}</td>
                      <td className="py-3.5 pl-4 text-right font-semibold text-zinc-950">
                        {formatCurrency(vs.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BOOKINGS MANAGEMENT */}
      {activeTab === 'bookings' && (
        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-xl font-semibold text-zinc-950">All Customer Bookings</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500">
                  <th className="py-3 pr-3">ID</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Venue & Event</th>
                  <th className="py-3 px-3">Date & Slot</th>
                  <th className="py-3 px-3">Total</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 pr-3 font-mono text-zinc-500">{b._id}</td>
                    <td className="py-3.5 px-3">
                      <p className="font-semibold text-zinc-900">{b.customerName}</p>
                      <p className="text-zinc-500">{b.customerEmail}</p>
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-semibold text-zinc-900">{b.venueName}</p>
                      <p className="text-zinc-500">
                        {b.eventType} • {b.guestCount} guests
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-zinc-700">
                      <p className="font-medium">{b.eventDate}</p>
                      <p className="text-zinc-500">{b.timeSlotId}</p>
                    </td>
                    <td className="py-3.5 px-3 font-bold text-zinc-950">
                      {formatCurrency(b.billBreakdown.grandTotal)}
                      <span className="block text-[10px] font-medium text-zinc-500">
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${
                          b.bookingStatus === 'Confirmed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : b.bookingStatus === 'Pending'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {b.bookingStatus}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 text-right space-x-1.5">
                      {b.bookingStatus !== 'Confirmed' && (
                        <button
                          onClick={() => updateBookingStatus(b._id, 'Confirmed', 'Paid')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                      )}
                      {b.bookingStatus !== 'Cancelled' && (
                        <button
                          onClick={() =>
                            updateBookingStatus(
                              b._id,
                              'Cancelled',
                              b.paymentStatus === 'Paid' ? 'Refunded' : 'Pending'
                            )
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: VENUES CRUD */}
      {activeTab === 'venues' && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Manage Venues ({venues.length})
            </h2>
            <button
              onClick={() =>
                setVenueModal({
                  name: '',
                  type: 'Banquet Hall',
                  location: 'Bengaluru',
                  address: '',
                  minCapacity: 50,
                  maxCapacity: 400,
                  basePrice: 120000,
                  description: '',
                  facilities: ['Central AC', 'Valet Parking', 'Power Backup'],
                  supportedEventTypes: ['Wedding', 'Birthday Party', 'Corporate Event'],
                  images: [
                    'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
                  ],
                  featured: false,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Venue
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {venues.map((v) => (
              <div
                key={v._id}
                className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs"
              >
                <img
                  src={v.images[0]}
                  alt={v.name}
                  className="h-24 w-28 shrink-0 rounded-xl object-cover bg-zinc-100"
                />
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-zinc-950 text-sm line-clamp-1">
                        {v.name}
                      </h3>
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 shrink-0">
                        {v.type}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {v.location} • {v.minCapacity}–{v.maxCapacity} guests
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm font-bold text-amber-800">
                      {formatCurrency(v.basePrice)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setVenueModal(v)}
                        className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                        title="Edit Venue"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteVenue(v._id)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Venue"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: EVENT CATEGORIES CRUD */}
      {activeTab === 'events' && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Event Categories ({events.length})
            </h2>
            <button
              onClick={() =>
                setEventModal({
                  name: '',
                  tagline: '',
                  description: '',
                  typicalGuests: '50 – 300',
                  image:
                    'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Event Category
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((ev) => (
              <div
                key={ev._id}
                className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs flex flex-col"
              >
                <img src={ev.image} alt={ev.name} className="h-32 w-full object-cover" />
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-semibold text-zinc-950">{ev.name}</h3>
                    <p className="mt-1 text-xs text-zinc-500 line-clamp-2">{ev.tagline}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-zinc-100 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-500">{ev.typicalGuests}</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setEventModal(ev)}
                        className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteEventCategory(ev._id)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SERVICES CRUD */}
      {activeTab === 'services' && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Additional Services ({services.length})
            </h2>
            <button
              onClick={() =>
                setServiceModal({
                  name: '',
                  category: 'Catering',
                  pricingType: 'fixed',
                  price: 25000,
                  description: '',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Service
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {services.map((srv) => (
              <div
                key={srv._id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                      {srv.category}
                    </span>
                    <span className="text-xs font-medium text-amber-800 capitalize">
                      {srv.pricingType}
                    </span>
                  </div>
                  <h3 className="mt-2 font-semibold text-zinc-950">{srv.name}</h3>
                  <p className="mt-1 text-xs text-zinc-500">{srv.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-base font-bold text-zinc-950">
                    {formatCurrency(srv.price)}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setServiceModal(srv)}
                      className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteService(srv._id)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VENUE MODAL */}
      {venueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-display text-xl font-semibold">
                {venueModal._id ? 'Edit Venue' : 'Add New Venue'}
              </h3>
              <button onClick={() => setVenueModal(null)} className="text-zinc-400 hover:text-zinc-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveVenue({
                  ...venueModal,
                  minCapacity: Number(venueModal.minCapacity),
                  maxCapacity: Number(venueModal.maxCapacity),
                  basePrice: Number(venueModal.basePrice),
                });
                setVenueModal(null);
              }}
              className="mt-4 space-y-3 text-sm"
            >
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Venue Name</label>
                <input
                  required
                  value={venueModal.name}
                  onChange={(e) => setVenueModal({ ...venueModal, name: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Type</label>
                  <select
                    value={venueModal.type}
                    onChange={(e) => setVenueModal({ ...venueModal, type: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  >
                    {VENUE_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">City</label>
                  <select
                    value={venueModal.location}
                    onChange={(e) => setVenueModal({ ...venueModal, location: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Address</label>
                <input
                  required
                  value={venueModal.address}
                  onChange={(e) => setVenueModal({ ...venueModal, address: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Min Guests</label>
                  <input
                    type="number"
                    required
                    value={venueModal.minCapacity}
                    onChange={(e) => setVenueModal({ ...venueModal, minCapacity: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Max Guests</label>
                  <input
                    type="number"
                    required
                    value={venueModal.maxCapacity}
                    onChange={(e) => setVenueModal({ ...venueModal, maxCapacity: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Base Price</label>
                  <input
                    type="number"
                    required
                    value={venueModal.basePrice}
                    onChange={(e) => setVenueModal({ ...venueModal, basePrice: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={venueModal.description}
                  onChange={(e) => setVenueModal({ ...venueModal, description: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setVenueModal(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save Venue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EVENT MODAL */}
      {eventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-display text-xl font-semibold">
                {eventModal._id ? 'Edit Event Category' : 'Add Event Category'}
              </h3>
              <button onClick={() => setEventModal(null)} className="text-zinc-400 hover:text-zinc-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveEventCategory(eventModal);
                setEventModal(null);
              }}
              className="mt-4 space-y-3 text-sm"
            >
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Category Name</label>
                <input
                  required
                  value={eventModal.name}
                  onChange={(e) => setEventModal({ ...eventModal, name: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tagline</label>
                <input
                  required
                  value={eventModal.tagline}
                  onChange={(e) => setEventModal({ ...eventModal, tagline: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Typical Guests</label>
                <input
                  required
                  value={eventModal.typicalGuests}
                  onChange={(e) => setEventModal({ ...eventModal, typicalGuests: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEventModal(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SERVICE MODAL */}
      {serviceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-display text-xl font-semibold">
                {serviceModal._id ? 'Edit Service' : 'Add Service'}
              </h3>
              <button
                onClick={() => setServiceModal(null)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveService({ ...serviceModal, price: Number(serviceModal.price) });
                setServiceModal(null);
              }}
              className="mt-4 space-y-3 text-sm"
            >
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Service Name</label>
                <input
                  required
                  value={serviceModal.name}
                  onChange={(e) => setServiceModal({ ...serviceModal, name: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Category</label>
                  <select
                    value={serviceModal.category}
                    onChange={(e) => setServiceModal({ ...serviceModal, category: e.target.value })}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  >
                    {[
                      'Catering',
                      'Decoration',
                      'Photography',
                      'Videography',
                      'Entertainment',
                      'Lighting',
                      'Event Planning',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Pricing Model
                  </label>
                  <select
                    value={serviceModal.pricingType}
                    onChange={(e) =>
                      setServiceModal({ ...serviceModal, pricingType: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                  >
                    <option value="fixed">Fixed</option>
                    <option value="per-person">Per Person</option>
                    <option value="hourly">Hourly</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  value={serviceModal.price}
                  onChange={(e) => setServiceModal({ ...serviceModal, price: e.target.value })}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  value={serviceModal.description}
                  onChange={(e) =>
                    setServiceModal({ ...serviceModal, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setServiceModal(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Save Service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
