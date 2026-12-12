/**
 * API Service Layer (Ready for Express.js + MongoDB + JWT integration)
 *
 * When the Express backend is connected, set VITE_API_URL in .env
 * (e.g. http://localhost:5000/api) and swap the localStorage adapters
 * with fetch/axios calls to the corresponding REST endpoints.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export function getAuthHeaders() {
  const token = localStorage.getItem('eventease_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/auth/login`,
    REGISTER: `${API_BASE_URL}/auth/register`,
    ME: `${API_BASE_URL}/auth/me`,
  },
  VENUES: `${API_BASE_URL}/venues`,
  EVENTS: `${API_BASE_URL}/events`,
  SERVICES: `${API_BASE_URL}/services`,
  BOOKINGS: `${API_BASE_URL}/bookings`,
  ANALYTICS: `${API_BASE_URL}/admin/analytics`,
};
