import { authApi, getBaseUrl } from './api';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ShowListing {
  id: number;
  cinema_slug: string;
  cinema_name: string;
  city: string;
  movie_id: number;
  movie_title: string;
  movie_poster: string;
  description: string;
  duration: number;
  language: string;
  genre: string;
  release_date: string;
  screen_id: number;
  screen_name: string;
  show_date: string;
  start_time: string;
  end_time: string;
  seats_available: number;
  prices: Record<string, string>; // { NORMAL: "190.00", GOLD: "250.00", ... }
}

export interface SeatInfo {
  id: number;
  screen: number;
  row: string;
  seat_number: string;
  position: number;
  seat_type: 'NORMAL' | 'GOLD' | 'PREMIUM' | 'RECLINER';
  price: number;
  status: 'AVAILABLE' | 'BOOKED' | 'HELD' | string;
  is_available: boolean;
}

export interface BookingSeat {
  seat: number;
  seat_number: string;
  seat_type: string;
  price_at_booking: string;
}

export interface Booking {
  id: string;
  booking_reference: string;
  cinema: string;
  cinema_slug: string;
  movie_title: string;
  movie_poster: string;
  show: number;
  show_date: string;
  start_time: string;
  end_time: string;
  screen_name: string;
  seats: BookingSeat[];
  total_amount: string;
  status: 'HELD' | 'CONFIRMED' | 'CANCELLED' | string;
  hold_expires_at: string;
  created_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getHeaders = (): Record<string, string> => {
  const token = authApi.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleRes = async <T>(res: Response): Promise<T> => {
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('watchnow:unauthorized'));
    }
    const d = data as Record<string, unknown>;
    const errorMsg =
      (d.detail as string) ||
      (d.message as string) ||
      (d.error as string) ||
      (Array.isArray(d.non_field_errors) ? (d.non_field_errors as string[]).join(' ') : '') ||
      `HTTP Error ${res.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
};

// ─── API ──────────────────────────────────────────────────────────────────────

export const bookingApi = {
  /**
   * GET /api/shows/?date=YYYY-MM-DD
   * Returns active shows for the given date (or all if no date given).
   */
  async getActiveShows(date?: string): Promise<ShowListing[]> {
    const base = getBaseUrl();
    const url = date
      ? `${base}/api/shows/?date=${date}`
      : `${base}/api/shows/`;
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await handleRes<{ value?: ShowListing[] } | ShowListing[]>(res);
    if (Array.isArray(data)) return data;
    const d = data as { value?: ShowListing[] };
    return d.value || [];
  },

  /**
   * GET /api/shows/{showId}/seats/?cinema_slug={slug}
   * Returns seat map for a show at a specific cinema.
   */
  async getShowSeats(showId: number, cinemaSlug: string): Promise<SeatInfo[]> {
    const base = getBaseUrl();
    const res = await fetch(
      `${base}/api/shows/${showId}/seats/?cinema_slug=${cinemaSlug}`,
      {
        method: 'GET',
        headers: getHeaders(),
      }
    );
    const data = await handleRes<{ value?: SeatInfo[] } | SeatInfo[]>(res);
    if (Array.isArray(data)) return data;
    const d = data as { value?: SeatInfo[] };
    return d.value || [];
  },

  /**
   * POST /api/bookings/holds/
   * Hold seats for a show. Returns a Booking in HELD state.
   */
  async holdSeats(payload: {
    cinema_slug: string;
    show: number;
    seats: number[];
  }): Promise<Booking> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/bookings/holds/`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleRes<Booking>(res);
  },

  /**
   * POST /api/bookings/{bookingId}/confirm/
   * Confirm a held booking. Returns the Booking in CONFIRMED state.
   */
  async confirmBooking(bookingId: string): Promise<Booking> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/bookings/${bookingId}/confirm/`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleRes<Booking>(res);
  },

  /**
   * GET /api/bookings/my/
   * Returns all bookings for the logged-in user.
   */
  async getMyBookings(): Promise<Booking[]> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/bookings/my/`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await handleRes<{ value?: Booking[] } | Booking[]>(res);
    if (Array.isArray(data)) return data;
    const d = data as { value?: Booking[] };
    return d.value || [];
  },

  /**
   * POST /api/bookings/{bookingId}/cancel/
   * Cancel a booking.
   */
  async cancelBooking(bookingId: string): Promise<Booking> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/bookings/${bookingId}/cancel/`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleRes<Booking>(res);
  },
};

