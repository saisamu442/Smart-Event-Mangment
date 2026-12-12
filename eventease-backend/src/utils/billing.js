const config = require('../config/env');

const SLOT_DEFAULT_HOURS = {
  morning: 4,
  afternoon: 4,
  evening: 5,
  full_day: 12,
};

function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/**
 * Compute venue base charge according to the venue's pricing model.
 */
function calculateVenueCharge(venue, { timeSlot = 'evening', durationHours, guestCount }) {
  const pricing = venue.pricing || {};
  const hours = Number(durationHours) || SLOT_DEFAULT_HOURS[timeSlot] || 4;
  const guests = Number(guestCount) || 1;
  const basePrice = Number(pricing.basePrice || 0);
  const perHour = Number(pricing.pricePerHour || 0);
  const perPerson = Number(pricing.pricePerPerson || 0);

  let venueCharge = 0;
  switch (pricing.pricingModel) {
    case 'per_hour':
      venueCharge = (perHour > 0 ? perHour : basePrice) * hours;
      break;
    case 'per_person':
      venueCharge = (perPerson > 0 ? perPerson : basePrice) * guests;
      break;
    case 'hybrid':
      venueCharge = basePrice + perHour * hours + perPerson * guests;
      break;
    case 'fixed':
    default:
      // full_day slot adds a transparent 1.5x multiplier if basePrice is per-slot, or keeps basePrice if hybrid
      venueCharge = timeSlot === 'full_day' ? basePrice * 1.5 : basePrice;
      break;
  }

  return roundMoney(venueCharge);
}

/**
 * Build venue snapshot + itemized service snapshots + itemized billing summary.
 * Used identically for budget estimation (FR7) and booking creation (FR5).
 */
function computeBookingBill({
  venue,
  selectedServices = [],
  requestedServiceInputs = [],
  timeSlot = 'evening',
  durationHours,
  guestCount,
  discountAmount = 0,
}) {
  const hours = Number(durationHours) || SLOT_DEFAULT_HOURS[timeSlot] || 4;
  const guests = Number(guestCount) || 1;

  const venueCharge = calculateVenueCharge(venue, { timeSlot, durationHours: hours, guestCount: guests });
  const cleaningFee = roundMoney(venue.pricing?.cleaningFee || 0);

  const inputById = new Map();
  for (const item of requestedServiceInputs) {
    const id = typeof item === 'string' ? item : String(item.serviceId || item.service || '');
    if (id) {
      inputById.set(id, typeof item === 'string' ? {} : item);
    }
  }

  const serviceSnapshots = selectedServices.map((svc) => {
    const input = inputById.get(String(svc._id)) || {};
    let quantity = 1;
    if (svc.pricingType === 'per_person') {
      quantity = Number(input.quantity) > 0 ? Number(input.quantity) : guests;
    } else if (svc.pricingType === 'hourly') {
      quantity = Number(input.hours || input.quantity) > 0 ? Number(input.hours || input.quantity) : hours;
    } else {
      quantity = Number(input.quantity) > 0 ? Number(input.quantity) : 1;
    }

    const unitPrice = roundMoney(svc.price);
    const calculatedCost = roundMoney(unitPrice * quantity);

    return {
      service: svc._id,
      name: svc.name,
      category: svc.category,
      pricingType: svc.pricingType,
      unitPrice,
      quantity,
      calculatedCost,
    };
  });

  const servicesTotal = roundMoney(
    serviceSnapshots.reduce((sum, s) => sum + s.calculatedCost, 0)
  );

  const subtotal = roundMoney(venueCharge + cleaningFee + servicesTotal);
  const safeDiscount = Math.min(roundMoney(Math.max(0, Number(discountAmount) || 0)), subtotal);
  const taxableAmount = roundMoney(subtotal - safeDiscount);
  const taxRate = config.taxRate;
  const taxAmount = roundMoney(taxableAmount * taxRate);
  const totalAmount = roundMoney(taxableAmount + taxAmount);

  const venueSnapshot = {
    name: venue.name,
    category: venue.category,
    city: venue.location?.city || '',
    pricingModel: venue.pricing?.pricingModel || 'fixed',
    basePrice: roundMoney(venue.pricing?.basePrice || 0),
    pricePerHour: roundMoney(venue.pricing?.pricePerHour || 0),
    pricePerPerson: roundMoney(venue.pricing?.pricePerPerson || 0),
    cleaningFee,
  };

  const billing = {
    venueCharge,
    cleaningFee,
    servicesTotal,
    subtotal,
    taxRate,
    taxAmount,
    discountAmount: safeDiscount,
    totalAmount,
    currency: 'INR',
  };

  return {
    durationHours: hours,
    venueSnapshot,
    services: serviceSnapshots,
    billing,
  };
}

module.exports = {
  SLOT_DEFAULT_HOURS,
  roundMoney,
  calculateVenueCharge,
  computeBookingBill,
};
