// Adapters to normalize MongoDB/Express API documents into the frontend UI shape
// and serialize UI forms back into backend API payloads.

const VENUE_CATEGORY_TO_LABEL = {
  hotel: 'Hotel',
  resort: 'Resort',
  choultry: 'Choultry',
  marriage_hall: 'Marriage Hall',
  convention_centre: 'Convention Centre',
  banquet_hall: 'Banquet Hall',
  outdoor_space: 'Outdoor Event Space',
};

const LABEL_TO_VENUE_CATEGORY = Object.fromEntries(
  Object.entries(VENUE_CATEGORY_TO_LABEL).map(([k, v]) => [v, k])
);

const SERVICE_CATEGORY_TO_LABEL = {
  catering: 'Catering',
  decoration: 'Decoration',
  photography: 'Photography',
  videography: 'Videography',
  entertainment: 'Entertainment',
  lighting: 'Lighting',
  event_planning: 'Event Planning',
  other: 'Other',
};

const LABEL_TO_SERVICE_CATEGORY = Object.fromEntries(
  Object.entries(SERVICE_CATEGORY_TO_LABEL).map(([k, v]) => [v, k])
);

const SLOT_LABELS = {
  morning: 'Morning Session (08:00 AM – 01:00 PM)',
  afternoon: 'Afternoon Session (01:30 PM – 06:00 PM)',
  evening: 'Evening Gala (06:30 PM – 11:30 PM)',
  full_day: 'Full Day Exclusive (08:00 AM – 11:30 PM)',
};

function capitalize(str = '') {
  return str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : '';
}

const EVENT_IMAGE_BY_SLUG = {
  wedding: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
  'birthday-party': 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80',
  'corporate-event': 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80',
  engagement: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=80',
  anniversary: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80',
  reunion: 'https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=80',
  'baby-shower': 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80',
  'custom-event': 'https://images.unsplash.com/photo-1505236858219-8359eb29e329?auto=format&fit=crop&w=900&q=80',
};

export function normalizeEvent(ev) {
  const min = ev.defaultGuestRange?.min ?? 25;
  const max = ev.defaultGuestRange?.max ?? 500;
  return {
    ...ev,
    tagline: ev.description || `${capitalize(ev.categoryType)} celebration`,
    image:
      ev.imageUrl ||
      EVENT_IMAGE_BY_SLUG[ev.slug] ||
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
    typicalGuests: `${min} – ${max}`,
  };
}

export function normalizeVenue(v, eventsList = []) {
  const images = (v.images || []).map((img) => (typeof img === 'string' ? img : img.url)).filter(Boolean);
  if (images.length === 0) {
    images.push(
      'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80'
    );
  }

  const supportedEventTypes = (v.supportedEventTypes || []).map((et) => {
    if (typeof et === 'object' && et?.name) return et.name;
    const found = eventsList.find((e) => e._id === et);
    return found ? found.name : String(et);
  });

  const city = v.location?.city || 'Bengaluru';
  const fullAddress = [v.location?.address, v.location?.city, v.location?.state]
    .filter(Boolean)
    .join(', ');

  return {
    _id: v._id,
    name: v.name,
    slug: v.slug,
    type: VENUE_CATEGORY_TO_LABEL[v.category] || v.category,
    rawCategory: v.category,
    location: city,
    address: fullAddress || city,
    rawLocation: v.location,
    minCapacity: v.capacity?.minGuests ?? 50,
    maxCapacity: v.capacity?.maxGuests ?? 500,
    basePrice: v.pricing?.basePrice ?? 0,
    rawPricing: v.pricing,
    rating: typeof v.rating === 'object' ? v.rating.average ?? 4.8 : v.rating ?? 4.8,
    reviewCount: typeof v.rating === 'object' ? v.rating.count ?? 24 : v.reviewCount ?? 24,
    description: v.description || '',
    facilities: v.facilities || [],
    supportedEventTypes,
    rawSupportedEventIds: (v.supportedEventTypes || []).map((et) =>
      typeof et === 'object' ? et._id : et
    ),
    images,
    featured: Boolean(v.isFeatured ?? v.featured ?? true),
    isActive: v.isActive !== false,
  };
}

export function serializeVenuePayload(form, eventsList = []) {
  const matchedEventIds = (form.supportedEventTypes || [])
    .map((name) => eventsList.find((e) => e.name === name)?._id)
    .filter(Boolean);

  return {
    name: form.name,
    category: LABEL_TO_VENUE_CATEGORY[form.type] || 'banquet_hall',
    description: form.description,
    location: {
      address: form.address || form.location,
      city: form.location,
      state: form.rawLocation?.state || 'India',
    },
    capacity: {
      minGuests: Number(form.minCapacity),
      maxGuests: Number(form.maxCapacity),
    },
    pricing: {
      pricingModel: form.rawPricing?.pricingModel || 'fixed',
      basePrice: Number(form.basePrice),
      cleaningFee: form.rawPricing?.cleaningFee || 0,
    },
    facilities: form.facilities || ['Central AC', 'Valet Parking'],
    supportedEventTypes:
      matchedEventIds.length > 0
        ? matchedEventIds
        : eventsList.slice(0, 3).map((e) => e._id),
    images: (form.images || []).map((url, idx) => ({
      url: typeof url === 'string' ? url : url.url,
      isPrimary: idx === 0,
    })),
  };
}

export function normalizeService(s) {
  return {
    _id: s._id,
    name: s.name,
    category: SERVICE_CATEGORY_TO_LABEL[s.category] || capitalize(s.category),
    rawCategory: s.category,
    pricingType: s.pricingType === 'per_person' ? 'per-person' : s.pricingType,
    rawPricingType: s.pricingType,
    price: s.price,
    description: s.description || '',
    isActive: s.isAvailable !== false,
  };
}

export function serializeServicePayload(form) {
  return {
    name: form.name,
    category: LABEL_TO_SERVICE_CATEGORY[form.category] || form.category.toLowerCase(),
    pricingType: form.pricingType === 'per-person' ? 'per_person' : form.pricingType,
    price: Number(form.price),
    description: form.description,
  };
}

export function normalizeBooking(b) {
  const slotId = b.timeSlot === 'full_day' ? 'fullday' : b.timeSlot;
  const serviceSnapshots = (b.services || []).map((s) => ({
    serviceId: typeof s.service === 'object' ? s.service._id : s.service,
    name: s.name,
    category: SERVICE_CATEGORY_TO_LABEL[s.category] || s.category,
    pricingType: s.pricingType === 'per_person' ? 'per-person' : s.pricingType,
    unitPrice: s.unitPrice,
    quantity: s.quantity,
    total: s.calculatedCost,
  }));

  return {
    _id: b._id,
    bookingReference: b.bookingReference,
    userId: typeof b.customer === 'object' ? b.customer._id : b.customer,
    customerName: typeof b.customer === 'object' ? b.customer.name : 'Customer',
    customerEmail: typeof b.customer === 'object' ? b.customer.email : '',
    venueId: typeof b.venue === 'object' ? b.venue._id : b.venue,
    venueName: b.venueSnapshot?.name || b.venue?.name || 'Venue',
    venueLocation: b.venueSnapshot?.city || b.venue?.location?.city || '',
    eventType:
      (typeof b.eventType === 'object' ? b.eventType.name : null) ||
      b.customEventName ||
      'Event',
    eventDate: b.eventDate ? new Date(b.eventDate).toISOString().slice(0, 10) : '',
    timeSlotId: slotId,
    timeSlotLabel: SLOT_LABELS[b.timeSlot] || b.timeSlot,
    guestCount: b.guestCount,
    notes: b.notes || '',
    serviceSnapshots,
    billBreakdown: {
      venueCharge: b.billing?.venueCharge ?? 0,
      servicesSubtotal: b.billing?.servicesTotal ?? 0,
      subtotal: b.billing?.subtotal ?? 0,
      taxRate: b.billing?.taxRate ?? 0.18,
      taxAmount: b.billing?.taxAmount ?? 0,
      grandTotal: b.billing?.totalAmount ?? 0,
    },
    bookingStatus: capitalize(b.bookingStatus),
    paymentStatus: capitalize(b.paymentStatus),
    createdAt: b.createdAt,
  };
}
