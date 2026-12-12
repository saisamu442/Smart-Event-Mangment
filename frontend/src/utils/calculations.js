import { TIME_SLOTS } from '../data/mockData';

export const TAX_RATE = 0.18; // 18% GST

export function formatCurrency(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Checks if a venue has an overlapping non-cancelled booking for a date + time slot.
 * Full-day bookings conflict with all partial slots and vice versa.
 */
export function checkVenueAvailability({
  venueId,
  date,
  timeSlotId,
  bookings = [],
  excludeBookingId = null,
}) {
  if (!venueId || !date || !timeSlotId) {
    return { available: true, conflictingBooking: null };
  }

  const activeBookings = bookings.filter(
    (b) =>
      b.venueId === venueId &&
      b.eventDate === date &&
      b.bookingStatus !== 'Cancelled' &&
      b._id !== excludeBookingId
  );

  const conflict = activeBookings.find((b) => {
    if (b.timeSlotId === timeSlotId) return true;
    if (b.timeSlotId === 'fullday' || timeSlotId === 'fullday') return true;
    return false;
  });

  return {
    available: !conflict,
    conflictingBooking: conflict || null,
  };
}

/**
 * Computes itemized bill summary (FR7: Bill Generation & Section 7: Budget Estimation).
 */
export function calculateBill({
  venue,
  timeSlotId = 'evening',
  guestCount = 100,
  selectedServices = [],
}) {
  if (!venue) {
    return {
      venueCharge: 0,
      serviceSnapshots: [],
      servicesSubtotal: 0,
      subtotal: 0,
      taxRate: TAX_RATE,
      taxAmount: 0,
      grandTotal: 0,
    };
  }

  const slot = TIME_SLOTS.find((s) => s.id === timeSlotId) || TIME_SLOTS[2];
  const venueCharge = Math.round(venue.basePrice * slot.multiplier);
  const effectiveGuests = Math.max(1, Number(guestCount) || 1);
  const slotHours = Math.ceil(slot.hours);

  const serviceSnapshots = selectedServices.map((srv) => {
    let quantity = 1;
    if (srv.pricingType === 'per-person') {
      quantity = effectiveGuests;
    } else if (srv.pricingType === 'hourly') {
      quantity = slotHours;
    }
    const total = Math.round(srv.price * quantity);
    return {
      serviceId: srv._id,
      name: srv.name,
      category: srv.category,
      pricingType: srv.pricingType,
      unitPrice: srv.price,
      quantity,
      total,
    };
  });

  const servicesSubtotal = serviceSnapshots.reduce((sum, s) => sum + s.total, 0);
  const subtotal = venueCharge + servicesSubtotal;
  const taxAmount = Math.round(subtotal * TAX_RATE);
  const grandTotal = subtotal + taxAmount;

  return {
    venueCharge,
    serviceSnapshots,
    servicesSubtotal,
    subtotal,
    taxRate: TAX_RATE,
    taxAmount,
    grandTotal,
  };
}

/**
 * PRD Section 7: Smart Features — Venue Recommendation & Suitability Ranking.
 * Scores a venue (0-100) based on location, venueType, eventType, guestCount, budget, and availability.
 */
export function computeVenueSuitability({ venue, filters, bookings }) {
  let score = 0;
  let maxScore = 0;
  const reasons = [];

  if (filters.eventType) {
    maxScore += 30;
    if (venue.supportedEventTypes.includes(filters.eventType)) {
      score += 30;
      reasons.push(`Ideal for ${filters.eventType}`);
    }
  }

  if (filters.location) {
    maxScore += 20;
    if (venue.location.toLowerCase() === filters.location.toLowerCase()) {
      score += 20;
      reasons.push(`Located in ${venue.location}`);
    }
  }

  if (filters.venueType) {
    maxScore += 15;
    if (venue.type === filters.venueType) {
      score += 15;
      reasons.push(`${venue.type}`);
    }
  }

  if (filters.guests) {
    const guests = Number(filters.guests);
    maxScore += 20;
    if (guests >= venue.minCapacity && guests <= venue.maxCapacity) {
      score += 20;
      reasons.push(`Fits ${guests} guests`);
    } else if (guests < venue.minCapacity && guests >= venue.minCapacity * 0.7) {
      score += 10;
    }
  }

  if (filters.maxBudget) {
    const budget = Number(filters.maxBudget);
    maxScore += 15;
    if (venue.basePrice <= budget) {
      score += 15;
      reasons.push('Within budget');
    } else if (venue.basePrice <= budget * 1.15) {
      score += 7;
    }
  }

  let isAvailable = true;
  if (filters.date && filters.timeSlot) {
    maxScore += 20;
    const avail = checkVenueAvailability({
      venueId: venue._id,
      date: filters.date,
      timeSlotId: filters.timeSlot,
      bookings,
    });
    isAvailable = avail.available;
    if (avail.available) {
      score += 20;
      reasons.push('Available on selected date');
    }
  }

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : Math.round(venue.rating * 20);
  return {
    score: percentage,
    isAvailable,
    reasons,
  };
}
