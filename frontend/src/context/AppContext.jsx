import { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_BOOKINGS,
  INITIAL_EVENTS,
  INITIAL_SERVICES,
  INITIAL_USERS,
  INITIAL_VENUES,
} from '../data/mockData';
import { checkVenueAvailability } from '../utils/calculations';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  USERS: 'eventease_users_v1',
  CURRENT_USER: 'eventease_current_user_v1',
  EVENTS: 'eventease_events_v1',
  VENUES: 'eventease_venues_v1',
  SERVICES: 'eventease_services_v1',
  BOOKINGS: 'eventease_bookings_v1',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }) {
  const [users, setUsers] = useState(() => readStorage(STORAGE_KEYS.USERS, INITIAL_USERS));
  const [currentUser, setCurrentUser] = useState(() =>
    readStorage(STORAGE_KEYS.CURRENT_USER, null)
  );
  const [events, setEvents] = useState(() => readStorage(STORAGE_KEYS.EVENTS, INITIAL_EVENTS));
  const [venues, setVenues] = useState(() => readStorage(STORAGE_KEYS.VENUES, INITIAL_VENUES));
  const [services, setServices] = useState(() =>
    readStorage(STORAGE_KEYS.SERVICES, INITIAL_SERVICES)
  );
  const [bookings, setBookings] = useState(() =>
    readStorage(STORAGE_KEYS.BOOKINGS, INITIAL_BOOKINGS)
  );
  const [toast, setToast] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.VENUES, JSON.stringify(venues));
  }, [venues]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
  }, [services]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
  }, [bookings]);

  const showToast = (message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3500);
  };

  // --- Auth Actions (FR1) ---
  const login = (email, password) => {
    const found = users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
    );
    if (!found) {
      return { success: false, error: 'Invalid email or password.' };
    }
    const { password: _, ...safeUser } = found;
    setCurrentUser(safeUser);
    showToast(`Welcome back, ${safeUser.name}!`);
    return { success: true, user: safeUser };
  };

  const register = ({ name, email, password, phone }) => {
    const exists = users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (exists) {
      return { success: false, error: 'An account with this email already exists.' };
    }
    const newUser = {
      _id: `usr_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      phone: phone.trim(),
      role: 'customer',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setUsers((prev) => [...prev, newUser]);
    const { password: _, ...safeUser } = newUser;
    setCurrentUser(safeUser);
    showToast('Account created successfully!');
    return { success: true, user: safeUser };
  };

  const logout = () => {
    setCurrentUser(null);
    showToast('Signed out successfully.', 'info');
  };

  // --- Booking Actions (FR5, FR7, FR8) ---
  const createBooking = (bookingPayload) => {
    const avail = checkVenueAvailability({
      venueId: bookingPayload.venueId,
      date: bookingPayload.eventDate,
      timeSlotId: bookingPayload.timeSlotId,
      bookings,
    });

    if (!avail.available) {
      return {
        success: false,
        error: 'This venue is already booked for the selected date and time slot.',
      };
    }

    const newBooking = {
      ...bookingPayload,
      _id: `bkg_${Math.floor(1000 + Math.random() * 9000)}`,
      bookingStatus: 'Confirmed',
      paymentStatus: bookingPayload.payNow ? 'Paid' : 'Pending',
      createdAt: new Date().toISOString(),
    };

    setBookings((prev) => [newBooking, ...prev]);
    showToast('Booking confirmed! Your itemized receipt is ready.');
    return { success: true, booking: newBooking };
  };

  const updateBookingStatus = (bookingId, bookingStatus, paymentStatus) => {
    setBookings((prev) =>
      prev.map((b) =>
        b._id === bookingId
          ? {
              ...b,
              ...(bookingStatus ? { bookingStatus } : {}),
              ...(paymentStatus ? { paymentStatus } : {}),
            }
          : b
      )
    );
    showToast(`Booking ${bookingId} updated.`);
  };

  // --- Admin CRUD: Venues (FR3) ---
  const saveVenue = (venueData) => {
    if (venueData._id) {
      setVenues((prev) => prev.map((v) => (v._id === venueData._id ? venueData : v)));
      showToast('Venue updated successfully.');
    } else {
      const created = {
        ...venueData,
        _id: `ven_${Date.now()}`,
        rating: venueData.rating || 4.8,
        reviewCount: venueData.reviewCount || 12,
      };
      setVenues((prev) => [created, ...prev]);
      showToast('New venue added.');
    }
  };

  const deleteVenue = (venueId) => {
    setVenues((prev) => prev.filter((v) => v._id !== venueId));
    showToast('Venue removed.', 'info');
  };

  // --- Admin CRUD: Events (FR2) ---
  const saveEventCategory = (eventData) => {
    if (eventData._id) {
      setEvents((prev) => prev.map((e) => (e._id === eventData._id ? eventData : e)));
      showToast('Event category updated.');
    } else {
      const created = {
        ...eventData,
        _id: `evt_${Date.now()}`,
        slug: eventData.name.toLowerCase().replace(/\s+/g, '-'),
        isActive: true,
      };
      setEvents((prev) => [...prev, created]);
      showToast('Event category added.');
    }
  };

  const deleteEventCategory = (eventId) => {
    setEvents((prev) => prev.filter((e) => e._id !== eventId));
    showToast('Event category removed.', 'info');
  };

  // --- Admin CRUD: Services (FR6) ---
  const saveService = (serviceData) => {
    if (serviceData._id) {
      setServices((prev) => prev.map((s) => (s._id === serviceData._id ? serviceData : s)));
      showToast('Service updated.');
    } else {
      const created = {
        ...serviceData,
        _id: `srv_${Date.now()}`,
        isActive: true,
      };
      setServices((prev) => [...prev, created]);
      showToast('Service added.');
    }
  };

  const deleteService = (serviceId) => {
    setServices((prev) => prev.filter((s) => s._id !== serviceId));
    showToast('Service removed.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        users,
        currentUser,
        events,
        venues,
        services,
        bookings,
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
