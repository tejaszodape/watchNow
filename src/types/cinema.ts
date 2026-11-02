export interface Cinema {
  id: number | string;
  name: string;
  domain: string;
  address: string;
  city: string;
  contact_email: string;
  contact_phone: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ACTIVE' | string;
  is_approved?: boolean;
  is_active?: boolean;
  created_at?: string;
}

export interface Movie {
  id: number | string;
  title: string;
  description: string;
  duration: number; // in minutes
  language: string;
  genre: string;
  release_date: string;
  poster?: string | null;
  cinema?: number | string;
  cinema_name?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | string;
}

export interface SeatConfigRow {
  label: string;
  seat_count: number;
  seat_type: 'NORMAL' | 'GOLD' | 'PREMIUM' | 'RECLINER';
}

export interface Screen {
  id: number | string;
  name: string;
  total_seats: number;
  rows?: SeatConfigRow[];
}

export interface ShowPriceTier {
  seat_type: 'NORMAL' | 'GOLD' | 'PREMIUM' | 'RECLINER';
  price: string | number;
}

export interface Show {
  id: number | string;
  movie: number | string;
  screen: number | string;
  movie_title?: string;
  screen_name?: string;
  show_date: string;
  start_time: string;
  end_time: string;
  prices?: ShowPriceTier[];
}
