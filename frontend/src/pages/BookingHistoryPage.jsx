import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard,
  MapPin,
  Plus,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/calculations';
import BillSummary from '../components/BillSummary';

export default function BookingHistoryPage() {
  const { currentUser, bookings, updateBookingStatus } = useApp();
  const [expandedId, setExpandedId] = useState(null);
  const [filterStatus, setFilterStatus] = useState('All');

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-zinc-950">Sign In Required</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Please sign in to view your EventEase booking history and receipts.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-full bg-zinc-950 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const userBookings = bookings.filter((b) =>
    currentUser.role === 'admin' ? true : b.userId === currentUser._id
  );

  const visibleBookings =
    filterStatus === 'All'
      ? userBookings
      : userBookings.filter((b) => b.bookingStatus === filterStatus);

  const statusBadge = (status) => {
    if (status === 'Confirmed')
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Pending')
      return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-rose-50 text-rose-700 border-rose-200';
  };

  const paymentBadge = (status) => {
    if (status === 'Paid') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Refunded') return 'bg-zinc-100 text-zinc-600 border-zinc-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 w-full">
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-700">
            Reservations & Receipts
          </span>
          <h1 className="mt-1 font-display text-3xl font-semibold text-zinc-950">
            My Booking History
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Track upcoming celebrations, payment statuses, and preserved itemized bill snapshots.
          </p>
        </div>

        <Link
          to="/venues"
          className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 transition"
        >
          <Plus className="h-4 w-4" />
          New Booking
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {['All', 'Confirmed', 'Pending', 'Cancelled'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilterStatus(tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              filterStatus === tab
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Bookings List */}
      <div className="mt-6 space-y-4">
        {visibleBookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <p className="font-display text-xl font-semibold text-zinc-900">No bookings found</p>
            <p className="mt-1.5 text-sm text-zinc-500">
              Explore our curated venues to plan your next celebration.
            </p>
            <Link
              to="/venues"
              className="mt-5 inline-block rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Discover Venues
            </Link>
          </div>
        ) : (
          visibleBookings.map((booking) => {
            const isExpanded = expandedId === booking._id;
            return (
              <div
                key={booking._id}
                className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs transition hover:border-zinc-300"
              >
                <div className="p-5 sm:p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-zinc-400">
                        #{booking._id}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(
                          booking.bookingStatus
                        )}`}
                      >
                        {booking.bookingStatus}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paymentBadge(
                          booking.paymentStatus
                        )}`}
                      >
                        Payment: {booking.paymentStatus}
                      </span>
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                        {booking.eventType}
                      </span>
                    </div>

                    <h3 className="font-display text-xl font-semibold text-zinc-950">
                      <Link
                        to={`/venues/${booking.venueId}`}
                        className="hover:text-amber-800 transition-colors"
                      >
                        {booking.venueName}
                      </Link>
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-amber-700" />
                        {booking.venueLocation}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-amber-700" />
                        {booking.eventDate} • {booking.timeSlotLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-amber-700" />
                        {booking.guestCount} guests
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 md:flex-col md:items-end">
                    <div className="text-left md:text-right">
                      <span className="text-[11px] text-zinc-400 block">Total Amount</span>
                      <span className="text-xl font-bold text-zinc-950">
                        {formatCurrency(booking.billBreakdown.grandTotal)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {booking.paymentStatus === 'Pending' &&
                        booking.bookingStatus !== 'Cancelled' && (
                          <button
                            onClick={() => updateBookingStatus(booking._id, 'Confirmed', 'Paid')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay Now
                          </button>
                        )}
                      {booking.bookingStatus !== 'Cancelled' && (
                        <button
                          onClick={() =>
                            updateBookingStatus(
                              booking._id,
                              'Cancelled',
                              booking.paymentStatus === 'Paid' ? 'Refunded' : 'Pending'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : booking._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                      >
                        {isExpanded ? 'Hide Bill' : 'View Bill'}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-zinc-100 bg-zinc-50/70 p-5 sm:p-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div className="space-y-3 text-sm">
                      <h4 className="font-semibold text-zinc-900">Reservation Details</h4>
                      <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-2 text-xs text-zinc-600">
                        <p>
                          <span className="font-semibold text-zinc-800">Booked By:</span>{' '}
                          {booking.customerName} ({booking.customerEmail})
                        </p>
                        <p>
                          <span className="font-semibold text-zinc-800">Created On:</span>{' '}
                          {new Date(booking.createdAt).toLocaleDateString('en-IN', {
                            dateStyle: 'medium',
                          })}
                        </p>
                        <p>
                          <span className="font-semibold text-zinc-800">Notes:</span>{' '}
                          {booking.notes || 'No special notes provided.'}
                        </p>
                      </div>
                    </div>

                    <BillSummary
                      bill={{
                        ...booking.billBreakdown,
                        serviceSnapshots: booking.serviceSnapshots,
                      }}
                      timeSlotLabel={booking.timeSlotLabel}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
