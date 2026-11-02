export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterUserPayload {
  username: string;
  email: string;
  password: string;
}

export interface RegisterCinemaPayload {
  username: string;
  email: string;
  password: string;
  name: string;
  domain: string;
  address: string;
  city: string;
  contact_email: string;
  contact_phone: string;
}

export interface AuthUser {
  id?: number | string;
  username: string;
  email?: string;
  role?: string;
  is_superuser?: boolean;
  is_staff?: boolean;
  cinema_id?: number | string;
  cinema_name?: string;
  domain?: string;
  tenant_schema?: string;
}

export interface AuthResponse {
  token?: string;
  access?: string;
  refresh?: string;
  user?: AuthUser;
  username?: string;
  email?: string;
  id?: number | string;
  role?: string;
  message?: string;
  cinema?: {
    id: number | string;
    name: string;
    domain: string;
  };
  [key: string]: unknown;
}
