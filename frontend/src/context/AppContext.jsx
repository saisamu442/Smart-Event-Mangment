import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../services/api';
import { INITIAL_BOOKINGS, INITIAL_EVENTS, INITIAL_SERVICES, INITIAL_VENUES } from '../data/mockData';
import {
  normalizeBooking,
  normalizeEvent,
  normalizeService,
  normalizeVenue,
  serializeServicePayload,
  serializeVenuePayload,
} from '../utils/adapters';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3500);
  }, []);

  const fetchPublicCatalog = useCallback(async () => {
    const [eventsRes, venuesRes, servicesRes] = await Promise.all([
      apiRequest('/events'),
      apiRequest('/venues?limit=50'),
      apiRequest('/services?limit=50'),
    ]);

    const rawEvents = eventsRes.data?.events || eventsRes.data || [];
    const normalizedEvents = rawEvents.map(normalizeEvent);

    const rawVenues = venuesRes.data?.venues || venuesRes.data || [];
    const normalizedVenues = rawVenues.map((v) => normalizeVenue(v, normalizedEvents));

    const rawServices = servicesRes.data?.services || servicesRes.data || [];
    const normalizedServices = rawServices.map(normalizeService);

    setEvents(normalizedEvents);
    setVenues(normalizedVenues);
    setServices(normalizedServices);
    return { normalizedEvents, normalizedVenues, normalizedServices };
  }, []);

  const fetchBookingsForUser = useCallback(async (user) => {
    if (!user) {
      setBookings([]);
      return;
    }
    try {
      const endpoint = user.role === 'admin' ? '/bookings?limit=100' : '/bookings/my?limit=100';
      const res = await apiRequest(endpoint, { auth: true });
      const rawBookings = res.data?.bookings || res.data || [];
      setBookings(rawBookings.map(normalizeBooking));
    } catch {
      setBookings([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        await fetchPublicCatalog();
        const token = getToken();
        if (token) {
          try {
            const meRes = await apiRequest('/auth/me', { auth: true });
            const user = meRes.data?.user;
            if (active && user) {
              setCurrentUser(user);
              await fetchBookingsForUser(user);
            }
          } catch {
            setToken(null);
          }
        }
      } catch (err) {
        console.warn('[EventEase] Backend unreachable, falling back to local sample catalog:', err.message);
        if (active) {
          setEvents(INITIAL_EVENTS);
          setVenues(INITIAL_VENUES);
          setServices(INITIAL_SERVICES);
          setBookings(INITIAL_BOOKINGS);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [fetchPublicCatalog, fetchBookingsForUser]);

  // --- Auth Actions (FR1) ---
  const login = async (email, password) => {
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      const { user, token } = res.data;
      setToken(token);
      setCurrentUser(user);
      await fetchBookingsForUser(user);
      showToast(`Welcome back, ${user.name}!`);
      return { success: true, user };
    } catch (err) {
      return { success: false, error: err.message || 'Invalid email or password.' };
    }
  };

  const register = async ({ name, email, password, phone }) => {
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: { name, email, password, phone },
      });
      const { user, token } = res.data;
      setToken(token);
      setCurrentUser(user);
      await fetchBookingsForUser(user);
      showToast('Account created successfully!');
      return { success: true, user };
    } catch (err) {
      return { success: false, error: err.message || 'Registration failed.' };
    }
  };

  const logout = () => {
    setToken(null);
    setCurrentUser(null);
    setBookings([]);
    showToast('Signed out successfully.', 'info');
  };

  // --- Booking Actions (FR5, FR7, FR8) ---
  const createBooking = async (bookingPayload) => {
    try {
      const matchedEvent = events.find(
        (e) => e.name.toLowerCase() === String(bookingPayload.eventType).toLowerCase()
      );
      const fallbackEvent = matchedEvent || events[0];
      const backendSlot =
        bookingPayload.timeSlotId === 'fullday' ? 'full_day' : bookingPayload.timeSlotId;

      const res = await apiRequest('/bookings', {
        method: 'POST',
        auth: true,
        body: {
          venueId: bookingPayload.venueId,
          eventTypeId: fallbackEvent?._id,
          customEventName: matchedEvent ? '' : bookingPayload.eventType,
          eventDate: bookingPayload.eventDate,
          timeSlot: backendSlot,
          guestCount: Number(bookingPayload.guestCount),
          services: (bookingPayload.serviceSnapshots || []).map((s) => s.serviceId),
          notes: bookingPayload.notes || '',
        },
      });

      let createdBooking = res.data?.booking || res.data;

      if (bookingPayload.payNow && createdBooking?._id) {
        const payRes = await apiRequest('/payments', {
          method: 'POST',
          auth: true,
          body: {
            bookingId: createdBooking._id,
            paymentMethod: 'upi',
            amount: createdBooking.billing?.totalAmount || bookingPayload.billBreakdown?.grandTotal,
          },
        });
        if (payRes.data?.booking) {
          createdBooking = payRes.data.booking;
        }
      }

      await fetchBookingsForUser(currentUser);
      showToast('Booking confirmed! Your itemized receipt is ready.');
      return { success: true, booking: normalizeBooking(createdBooking) };
    } catch (err) {
      return {
        success: false,
        error: err.message || 'Failed to create booking.',
      };
    }
  };

  const updateBookingStatus = async (bookingId, bookingStatus, paymentStatus) => {
    try {
      if (bookingStatus === 'Cancelled') {
        await apiRequest(`/bookings/${bookingId}/cancel`, {
          method: 'PATCH',
          auth: true,
          body: { reason: 'Cancelled by user' },
        });
      } else if (paymentStatus === 'Paid' && bookingStatus === 'Confirmed') {
        const target = bookings.find((b) => b._id === bookingId);
        if (target && target.paymentStatus !== 'Paid') {
          await apiRequest('/payments', {
            method: 'POST',
            auth: true,
            body: {
              bookingId,
              paymentMethod: 'upi',
              amount: target.billBreakdown?.grandTotal || 0,
            },
          });
        } else {
          await apiRequest(`/bookings/${bookingId}/status`, {
            method: 'PATCH',
            auth: true,
            body: { bookingStatus: 'confirmed' },
          });
        }
      } else {
        await apiRequest(`/bookings/${bookingId}/status`, {
          method: 'PATCH',
          auth: true,
          body: {
            ...(bookingStatus ? { bookingStatus: bookingStatus.toLowerCase() } : {}),
            ...(paymentStatus ? { paymentStatus: paymentStatus.toLowerCase() } : {}),
          },
        });
      }

      await fetchBookingsForUser(currentUser);
      showToast(`Booking updated.`);
    } catch (err) {
      showToast(err.message || 'Failed to update booking.', 'info');
    }
  };

  // --- Admin CRUD: Venues (FR3) ---
  const saveVenue = async (venueData) => {
    try {
      const payload = serializeVenuePayload(venueData, events);
      if (venueData._id) {
        await apiRequest(`/venues/${venueData._id}`, {
          method: 'PUT',
          auth: true,
          body: payload,
        });
        showToast('Venue updated successfully.');
      } else {
        await apiRequest('/venues', {
          method: 'POST',
          auth: true,
          body: payload,
        });
        showToast('New venue added.');
      }
      await fetchPublicCatalog();
    } catch (err) {
      showToast(err.message || 'Failed to save venue.', 'info');
    }
  };

  const deleteVenue = async (venueId) => {
    try {
      await apiRequest(`/venues/${venueId}`, { method: 'DELETE', auth: true });
      await fetchPublicCatalog();
      showToast('Venue removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete venue.', 'info');
    }
  };

  // --- Admin CRUD: Events (FR2) ---
  const saveEventCategory = async (eventData) => {
    try {
      const payload = {
        name: eventData.name,
        description: eventData.tagline || eventData.description || '',
        categoryType: eventData.categoryType || 'social',
        imageUrl: eventData.image || eventData.imageUrl || '',
      };
      if (eventData._id) {
        await apiRequest(`/events/${eventData._id}`, {
          method: 'PUT',
          auth: true,
          body: payload,
        });
        showToast('Event category updated.');
      } else {
        await apiRequest('/events', {
          method: 'POST',
          auth: true,
          body: payload,
        });
        showToast('Event category added.');
      }
      await fetchPublicCatalog();
    } catch (err) {
      showToast(err.message || 'Failed to save event category.', 'info');
    }
  };

  const deleteEventCategory = async (eventId) => {
    try {
      await apiRequest(`/events/${eventId}`, { method: 'DELETE', auth: true });
      await fetchPublicCatalog();
      showToast('Event category removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete event category.', 'info');
    }
  };

  // --- Admin CRUD: Services (FR6) ---
  const saveService = async (serviceData) => {
    try {
      const payload = serializeServicePayload(serviceData);
      if (serviceData._id) {
        await apiRequest(`/services/${serviceData._id}`, {
          method: 'PUT',
          auth: true,
          body: payload,
        });
        showToast('Service updated.');
      } else {
        await apiRequest('/services', {
          method: 'POST',
          auth: true,
          body: payload,
        });
        showToast('Service added.');
      }
      await fetchPublicCatalog();
    } catch (err) {
      showToast(err.message || 'Failed to save service.', 'info');
    }
  };

  const deleteService = async (serviceId) => {
    try {
      await apiRequest(`/services/${serviceId}`, { method: 'DELETE', auth: true });
      await fetchPublicCatalog();
      showToast('Service removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete service.', 'info');
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        events,
        venues,
        services,
        bookings,
        loading,
        toast,
        setToast,
        showToast,
        login,
        register,
        logout,
        createBooking,
        updateBookingStatus,
        saveVenue,
        deleteVenue,
        saveEventCategory,
        deleteEventCategory,
        saveService,
        deleteService,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
