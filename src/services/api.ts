import type {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterCinemaPayload,
  RegisterUserPayload,
} from '../types/auth';

// Use empty string default in dev so requests route through Vite dev server proxy to avoid CORS blocks
export const getBaseUrl = (): string => {
  try {
    const custom = localStorage.getItem('watchnow_custom_api_url');
    if (custom && (custom.includes('192.168.') || custom.includes('8002') || custom.includes(':8000') || custom.includes(':8001'))) {
      localStorage.removeItem('watchnow_custom_api_url');
    } else if (custom) {
      return custom.replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }

  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return String(envUrl).replace(/\/+$/, '');
  
  // Empty string routes requests to current origin (e.g. http://localhost:5173/api/...)
  // which Vite proxy forwards to http://192.168.1.120:8002 without browser CORS restrictions
  return '';
};

export const setCustomBaseUrl = (url: string) => {
  if (!url) {
    localStorage.removeItem('watchnow_custom_api_url');
  } else {
    localStorage.setItem('watchnow_custom_api_url', url.replace(/\/+$/, ''));
  }
};

const handleResponse = async <T>(res: Response): Promise<T> => {
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('watchnow:unauthorized'));
    }
    let errorMessage = `HTTP Error ${res.status}`;
    if (data.detail && typeof data.detail === 'string') {
      errorMessage = data.detail;
    } else if (data.message && typeof data.message === 'string') {
      errorMessage = data.message;
    } else if (data.error && typeof data.error === 'string') {
      errorMessage = data.error;
    } else if (data.non_field_errors && Array.isArray(data.non_field_errors)) {
      errorMessage = data.non_field_errors.join(' ');
    } else if (typeof data === 'object') {
      const fieldErrors = Object.entries(data)
        .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
        .join(' | ');
      if (fieldErrors) errorMessage = fieldErrors;
    }
    throw new Error(errorMessage);
  }

  return data as unknown as T;
};

export const authApi = {
  // 1. User Registration: POST /api/auth/register/
  async registerUser(payload: RegisterUserPayload): Promise<AuthResponse> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/auth/register/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<AuthResponse>(res);
  },

  // 2. Login (User / Admin / Cinema Manager): POST /api/auth/login/
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/auth/login/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await handleResponse<AuthResponse>(res);

    // Save token if received
    const token = data.token || data.access;
    if (token) {
      localStorage.setItem('watchnow_token', token);
      if (data.refresh) localStorage.setItem('watchnow_refresh_token', data.refresh);
    }

    // Determine user role and schema from backend
    let user: AuthUser = {
      username: payload.username,
      role: payload.username === 'admin' ? 'SUPER_ADMIN' : 'CUSTOMER',
    };

    if (token) {
      try {
        const meRes = await fetch(`${base}/api/auth/me/`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          user = {
            ...user,
            id: meData.id,
            username: meData.username || user.username,
            email: meData.email,
            role: meData.role || user.role,
          };
        }
      } catch {
        // me endpoint fallback
      }

      // If user is a tenant admin / cinema manager, fetch their assigned cinema to retrieve the schema
      if (
        user.role === 'TENANT_ADMIN' ||
        user.role?.includes('CINEMA') ||
        user.username.includes('manager')
      ) {
        try {
          const cinemaRes = await fetch(`${base}/api/cinemas/`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });
          if (cinemaRes.ok) {
            const cinemaData = await cinemaRes.json();
            const list = Array.isArray(cinemaData)
              ? cinemaData
              : cinemaData.results || cinemaData.value || [];
            if (list.length > 0) {
              const myCinema = list[0];
              user.tenant_schema = myCinema.schema_name || myCinema.domain || 'inox';
              user.domain = myCinema.domain;
              user.cinema_name = myCinema.name;
              user.cinema_id = myCinema.id;
            }
          }
        } catch {
          user.tenant_schema = 'inox';
        }
      }
    }

    localStorage.setItem('watchnow_user', JSON.stringify(user));
    data.user = user;
    return data;
  },

  // 3. Register Cinema (Tenant Onboarding): POST /api/cinemas/register/
  async registerCinema(payload: RegisterCinemaPayload): Promise<AuthResponse> {
    const base = getBaseUrl();
    const res = await fetch(`${base}/api/cinemas/register/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<AuthResponse>(res);
  },

  // 4. Get Current User info: GET /api/auth/me/
  async getMe(): Promise<AuthUser> {
    const base = getBaseUrl();
    const token = localStorage.getItem('watchnow_token');
    const res = await fetch(`${base}/api/auth/me/`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    return handleResponse<AuthUser>(res);
  },

  logout() {
    localStorage.removeItem('watchnow_token');
    localStorage.removeItem('watchnow_refresh_token');
    localStorage.removeItem('watchnow_user');
  },

  getCurrentUser(): AuthUser | null {
    try {
      const stored = localStorage.getItem('watchnow_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  },

  getToken(): string | null {
    return localStorage.getItem('watchnow_token');
  },
};
