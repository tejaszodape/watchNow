import { authApi, getBaseUrl } from './api';
import type { Cinema, Movie, Screen, SeatConfigRow, Show, ShowPriceTier } from '../types/cinema';

const getHeaders = (schema?: string) => {
  const token = authApi.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (schema) {
    headers['X-Schema-Name'] = schema;
  }
  return headers;
};

const handleRes = async <T>(res: Response): Promise<T> => {
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('watchnow:unauthorized'));
    }
    const errorMsg =
      data.detail ||
      data.message ||
      data.error ||
      (Array.isArray(data.non_field_errors) && data.non_field_errors.join(' ')) ||
      `HTTP Error ${res.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
};

export const cinemaApi = {
  // ==========================================
  // SUPER ADMIN CINEMA MANAGEMENT
  // ==========================================
  async getAllCinemas(): Promise<Cinema[]> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/cinemas/`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await handleRes<any>(res);
    return Array.isArray(data) ? data : data.value || data.results || [];
  },

  async approveCinema(id: string | number): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/cinemas/${id}/approve/`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleRes(res);
  },

  async rejectCinema(id: string | number): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/cinemas/${id}/reject/`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleRes(res);
  },

  async deleteCinema(id: string | number): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/cinemas/${id}/`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (res.status === 204) return { success: true };
    return handleRes(res);
  },

  // ==========================================
  // TENANT ADMIN: MOVIES MANAGEMENT
  // ==========================================
  async getMovies(schema = 'inox'): Promise<Movie[]> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/movies/`, {
      method: 'GET',
      headers: getHeaders(schema),
    });
    const data = await handleRes<any>(res);
    return Array.isArray(data) ? data : data.value || data.results || [];
  },

  async createMovie(payload: FormData | Omit<Movie, 'id'>, schema = 'inox'): Promise<Movie> {
    const base = getBaseUrl();
    const token = authApi.getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (schema) {
      headers['X-Schema-Name'] = schema;
    }

    const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${base}/api/movies/`, {
      method: 'POST',
      headers,
      body: isFormData ? payload : JSON.stringify(payload),
    });
    return handleRes<Movie>(res);
  },

  async activateMovie(id: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/movies/${id}/`, {
      method: 'PATCH',
      headers: getHeaders(schema),
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    return handleRes(res);
  },

  async updateMovie(
    id: string | number,
    payload: FormData | Partial<Movie>,
    schema = 'inox'
  ): Promise<Movie> {
    const base = getBaseUrl();
    const token = authApi.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (schema) headers['X-Schema-Name'] = schema;

    const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${base}/api/movies/${id}/`, {
      method: 'PATCH',
      headers,
      body: isFormData ? payload : JSON.stringify(payload),
    });
    return handleRes<Movie>(res);
  },

  async deleteMovie(id: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/movies/${id}/`, {
      method: 'DELETE',
      headers: getHeaders(schema),
    });
    if (res.status === 204 || res.status === 200) return { success: true };
    return handleRes(res);
  },

  // ==========================================
  // TENANT ADMIN: SCREENS MANAGEMENT
  // ==========================================
  async getScreens(schema = 'inox'): Promise<Screen[]> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/screens/`, {
      method: 'GET',
      headers: getHeaders(schema),
    });
    const data = await handleRes<any>(res);
    return Array.isArray(data) ? data : data.value || data.results || [];
  },

  async createScreen(
    payload: { name: string; total_seats: number },
    schema = 'inox'
  ): Promise<Screen> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/screens/`, {
      method: 'POST',
      headers: getHeaders(schema),
      body: JSON.stringify(payload),
    });
    return handleRes<Screen>(res);
  },

  async configureScreenLayout(
    screenId: string | number,
    rows: SeatConfigRow[],
    schema = 'inox'
  ): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/screens/${screenId}/configure-layout/`, {
      method: 'POST',
      headers: getHeaders(schema),
      body: JSON.stringify({ rows }),
    });
    return handleRes(res);
  },

  async deleteScreen(screenId: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/screens/${screenId}/`, {
      method: 'DELETE',
      headers: getHeaders(schema),
    });
    if (res.status === 204) return { success: true };
    return handleRes(res);
  },

  // ==========================================
  // TENANT ADMIN: SHOWS & PRICING MANAGEMENT
  // ==========================================
  async getShows(schema = 'inox'): Promise<Show[]> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/`, {
      method: 'GET',
      headers: getHeaders(schema),
    });
    const data = await handleRes<any>(res);
    return Array.isArray(data) ? data : data.results || data.value || [];
  },

  async createShow(
    payload: {
      movie: number | string;
      screen: number | string;
      show_date: string;
      start_time: string;
      end_time: string;
    },
    schema = 'inox'
  ): Promise<Show> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/`, {
      method: 'POST',
      headers: getHeaders(schema),
      body: JSON.stringify(payload),
    });
    return handleRes<Show>(res);
  },

  async deleteShow(showId: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/${showId}/`, {
      method: 'DELETE',
      headers: getHeaders(schema),
    });
    if (res.status === 204) return { success: true };
    return handleRes(res);
  },

  async setShowPrices(
    showId: string | number,
    prices: ShowPriceTier[],
    schema = 'inox'
  ): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/${showId}/prices/`, {
      method: 'PUT',
      headers: getHeaders(schema),
      body: JSON.stringify({ prices }),
    });
    return handleRes(res);
  },

  async getShowSeats(showId: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/${showId}/seats/`, {
      method: 'GET',
      headers: getHeaders(schema),
    });
    return handleRes(res);
  },

  async getScreenSeats(screenId: string | number, schema = 'inox'): Promise<any> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/shows/screens/${screenId}/seats/`, {
      method: 'GET',
      headers: getHeaders(schema),
    });
    return handleRes(res);
  },
};
