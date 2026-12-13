import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../services/api';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Sparkles,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TIME_SLOTS } from '../data/mockData';
import { calculateBill, checkVenueAvailability, formatCurrency } from '../utils/calculations';
import BillSummary from '../components/BillSummary';

export default function VenueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { venues, services, bookings, currentUser, createBooking } = useApp();

  const venue = venues.find((v) => v._id === id);

  const [activeImage, setActiveImage] = useState(0);
  const [eventType, setEventType] = useState(venue?.supportedEventTypes?.[0] || 'Wedding');
  const [eventDate, setEventDate] = useState('2026-12-28');
  const [timeSlotId, setTimeSlotId] = useState('evening');
  const [guestCount, setGuestCount] = useState(
    venue ? Math.min(250, Math.max(venue.minCapacity, 150)) : 150
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [notes, setNotes] = useState('');
  const [payNow, setPayNow] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [liveAvailability, setLiveAvailability] = useState(null);

  const selectedSlot = TIME_SLOTS.find((s) => s.id === timeSlotId) || TIME_SLOTS[2];

  useEffect(() => {
    let active = true;
    async function checkLive() {
      if (!venue?._id || !eventDate || !timeSlotId) return;
      try {
        const backendSlot = timeSlotId === 'fullday' ? 'full_day' : timeSlotId;
        const res = await apiRequest(
          `/venues/${venue._id}/availability?date=${eventDate}&timeSlot=${backendSlot}`
        );
        if (active && res.data) {
          const slotCheck = res.data.requestedSlotCheck || res.data.requestedSlot || res.data;
          setLiveAvailability({
            available: Boolean(slotCheck?.available),
            conflictingBooking: slotCheck?.conflicts?.[0] || null,
            reason: slotCheck?.reason || null,
          });
        }
      } catch {
        if (active) setLiveAvailability(null);
      }
    }
    checkLive();
    return () => {
      active = false;
    };
  }, [venue?._id, eventDate, timeSlotId]);

  const availability = useMemo(() => {
    if (liveAvailability !== null) return liveAvailability;
    if (!venue) return { available: false, conflictingBooking: null };
    return checkVenueAvailability({
      venueId: venue._id,
      date: eventDate,
      timeSlotId,
      bookings,
    });
  }, [liveAvailability, venue, eventDate, timeSlotId, bookings]);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s._id)),
    [services, selectedServiceIds]
  );

  const bill = useMemo(
    () =>
      calculateBill({
        venue,
        timeSlotId,
        guestCount,
        selectedServices,
      }),
    [venue, timeSlotId, guestCount, selectedServices]
  );

  if (!venue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-zinc-950">Venue Not Found</h1>
        <p className="mt-2 text-sm text-zinc-600">
          The venue you are looking for does not exist or may have been removed.
        </p>
        <Link
          to="/venues"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Venues
        </Link>
      </div>
    );
  }

  const toggleService = (serviceId) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const capacityWarning =
    guestCount < venue.minCapacity || guestCount > venue.maxCapacity
      ? `Recommended capacity for this venue is ${venue.minCapacity} – ${venue.maxCapacity} guests.`
      : '';

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser) {
      navigate('/login', { state: { from: `/venues/${venue._id}` } });
      return;
    }

    if (!eventDate) {
      setErrorMsg('Please select an event date.');
      return;
    }

    if (guestCount > venue.maxCapacity) {
      setErrorMsg(`Guest count exceeds maximum venue capacity (${venue.maxCapacity}).`);
      return;
    }

    if (!availability.available) {
      setErrorMsg('This venue is already booked for the selected date and time slot.');
      return;
    }

    const result = await createBooking({
      userId: currentUser._id,
      customerName: currentUser.name,
      customerEmail: currentUser.email,
      venueId: venue._id,
      venueName: venue.name,
      venueLocation: venue.location,
      eventType,
      eventDate,
      timeSlotId,
      timeSlotLabel: `${selectedSlot.label} (${selectedSlot.time})`,
      guestCount: Number(guestCount),
      notes,
      serviceSnapshots: bill.serviceSnapshots,
      billBreakdown: {
        venueCharge: bill.venueCharge,
        servicesSubtotal: bill.servicesSubtotal,
        subtotal: bill.subtotal,
        taxRate: bill.taxRate,
        taxAmount: bill.taxAmount,
        grandTotal: bill.grandTotal,
      },
      payNow,
    });

    if (!result.success) {
      setErrorMsg(result.error);
      return;
    }

    navigate('/bookings');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 w-full">
      {/* Breadcrumb */}
      <Link
        to="/venues"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Venue Discovery
      </Link>

      {/* Title & Meta */}
      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
              {venue.type}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600">
              <MapPin className="h-3.5 w-3.5 text-amber-700" />
              {venue.address}
            </span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold text-zinc-950 sm:text-4xl">
            {venue.name}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 shadow-2xs">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span className="text-sm font-bold text-zinc-900">{venue.rating}</span>
            <span className="text-xs text-zinc-500">({venue.reviewCount} reviews)</span>
          </div>
          <div className="text-right">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">
              Base Venue Rate
            </span>
            <span className="text-xl font-bold text-zinc-950">
              {formatCurrency(venue.basePrice)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Gallery, Details, Services */}
        <div className="lg:col-span-7 space-y-8">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
              <img
                src={venue.images[activeImage] || venue.images[0]}
                alt={venue.name}
                className="h-full w-full object-cover"
              />
            </div>
            {venue.images.length > 1 && (
              <div className="grid grid-cols-3 gap-3">
                {venue.images.map((img, idx) => (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`aspect-[16/10] overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                      activeImage === idx
                        ? 'border-amber-600 ring-2 ring-amber-600/20'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`${venue.name} ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Overview & Facilities */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-zinc-950">About This Venue</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">{venue.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 border-y border-zinc-100 py-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-zinc-500 block">Guest Capacity</span>
                <span className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                  <Users className="h-4 w-4 text-amber-700" />
                  {venue.minCapacity} – {venue.maxCapacity}
                </span>
              </div>
              <div>
                <span className="text-xs text-zinc-500 block">Venue Category</span>
                <span className="mt-0.5 text-sm font-semibold text-zinc-900 block">{venue.type}</span>
              </div>
              <div>
                <span className="text-xs text-zinc-500 block">City</span>
                <span className="mt-0.5 text-sm font-semibold text-zinc-900 block">
                  {venue.location}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Included Facilities</h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {venue.facilities.map((fac) => (
                  <div
                    key={fac}
                    className="flex items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 border border-zinc-200/60"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    {fac}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Supported Event Types</h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {venue.supportedEventTypes.map((type) => (
                  <span
                    key={type}
                    className="rounded-full border border-amber-200 bg-amber-50/70 px-3 py-1 text-xs font-medium text-amber-900"
                  >
                    {type}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Additional Services Selection (FR6) */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-zinc-950">
                  Customize Additional Services
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Select catering, decor, photography, entertainment, and planning packages.
                </p>
              </div>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
                {selectedServiceIds.length} selected
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {services
                .filter((s) => s.isActive !== false)
                .map((srv) => {
                  const isSelected = selectedServiceIds.includes(srv._id);
                  return (
                    <button
                      key={srv._id}
                      type="button"
                      onClick={() => toggleService(srv._id)}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-amber-600 bg-amber-50/50 ring-1 ring-amber-600/30'
                          : 'border-zinc-200 bg-white hover:border-zinc-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                            {srv.category}
                          </span>
                          <div
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              isSelected
                                ? 'border-amber-600 bg-amber-600 text-white'
                                : 'border-zinc-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-zinc-950">{srv.name}</h4>
                        <p className="mt-1 text-xs text-zinc-500 line-clamp-2">{srv.description}</p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-baseline justify-between">
                        <span className="text-sm font-bold text-zinc-900">
                          {formatCurrency(srv.price)}
                        </span>
                        <span className="text-[11px] font-medium text-zinc-500">
                          {srv.pricingType === 'per-person'
                            ? 'per guest'
                            : srv.pricingType === 'hourly'
                            ? 'per hour'
                            : 'flat fee'}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right Column: Booking Form + Dynamic Bill Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="sticky top-24 space-y-6">
            <form
              onSubmit={handleConfirmBooking}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
                <h2 className="font-display text-xl font-semibold text-zinc-950">
                  Book This Venue
                </h2>
                <Sparkles className="h-4.5 w-4.5 text-amber-600" />
              </div>

              {/* Event Category */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Event Type
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium focus:border-amber-600 focus:bg-white focus:outline-none"
                >
                  {venue.supportedEventTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                  {!venue.supportedEventTypes.includes('Custom Event') && (
                    <option value="Custom Event">Custom Event</option>
                  )}
                </select>
              </div>

              {/* Date & Guests */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    <Calendar className="inline h-3.5 w-3.5 mr-1 text-amber-700" />
                    Event Date
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-medium focus:border-amber-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    <Users className="inline h-3.5 w-3.5 mr-1 text-amber-700" />
                    Guest Count
                  </label>
                  <input
                    type="number"
                    min="10"
                    max={venue.maxCapacity + 100}
                    required
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-medium focus:border-amber-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {capacityWarning && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>{capacityWarning}</span>
                </div>
              )}

              {/* Time Slot */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  <Clock className="inline h-3.5 w-3.5 mr-1 text-amber-700" />
                  Time Slot
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {TIME_SLOTS.map((slot) => (
                    <label
                      key={slot.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs cursor-pointer transition ${
                        timeSlotId === slot.id
                          ? 'border-amber-600 bg-amber-50/50 text-zinc-950 font-semibold'
                          : 'border-zinc-200 bg-zinc-50/60 text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="timeSlot"
                          value={slot.id}
                          checked={timeSlotId === slot.id}
                          onChange={() => setTimeSlotId(slot.id)}
                          className="accent-amber-700"
                        />
                        <div>
                          <span className="block">{slot.label}</span>
                          <span className="text-[11px] font-normal text-zinc-500">{slot.time}</span>
                        </div>
                      </div>
                      <span className="font-semibold text-zinc-900">
                        {formatCurrency(Math.round(venue.basePrice * slot.multiplier))}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Live Availability Indicator (FR5 & Section 7) */}
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  availability.available
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/80 text-rose-900'
                }`}
              >
                {availability.available ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <div>
                      <p className="font-semibold">Slot Available</p>
                      <p className="text-emerald-700">
                        {venue.name} is open on {eventDate} for {selectedSlot.label}.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        {availability.reason ? 'Slot Unavailable' : 'Overlapping Booking Detected'}
                      </p>
                      <p className="text-rose-700">
                        {availability.reason
                          ? availability.reason
                          : `Already reserved${
                              availability.conflictingBooking?.eventType
                                ? ` for ${availability.conflictingBooking.eventType}`
                                : ''
                            }${
                              availability.conflictingBooking?.bookingReference
                                ? ` (Ref: ${availability.conflictingBooking.bookingReference})`
                                : ''
                            }. Choose another date or session.`}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Special Requirements (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Theme colors, stage layout, dietary notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm focus:border-amber-600 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Payment Preference */}
              <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3.5 py-2.5 border border-zinc-200/80">
                <span className="text-xs font-medium text-zinc-700">Payment Mode</span>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={payNow}
                      onChange={() => setPayNow(true)}
                      className="accent-amber-700"
                    />
                    Pay Now (Instant)
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={!payNow}
                      onChange={() => setPayNow(false)}
                      className="accent-amber-700"
                    />
                    Pay Later
                  </label>
                </div>
              </div>

              {errorMsg && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 border border-rose-200">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={!availability.available}
                className="w-full rounded-xl bg-zinc-950 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 cursor-pointer"
              >
                {currentUser
                  ? `Confirm Booking • ${formatCurrency(bill.grandTotal)}`
                  : 'Sign In to Confirm Booking'}
              </button>
            </form>

            {/* Dynamic Bill Summary (FR7) */}
            <BillSummary
              bill={bill}
              timeSlotLabel={`${selectedSlot.label} (${selectedSlot.time})`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
