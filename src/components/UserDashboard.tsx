import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { AuthUser } from '../types/auth';
import { bookingApi } from '../services/bookingApi';
import type { ShowListing, SeatInfo, Booking } from '../services/bookingApi';
import { useToast } from '../context/ToastContext';
import { WatchNowLogo } from './WatchNowLogo';
import { InteractiveAvatar } from './InteractiveAvatar';

// ─── Constants & Helpers ──────────────────────────────────────────────────────

const MAX_SEATS_ALLOWED = 10;

const SEAT_TYPE_ORDER: Record<string, number> = {
  NORMAL: 0,
  GOLD: 1,
  PREMIUM: 2,
  RECLINER: 3,
};

const SEAT_TYPE_COLOR: Record<string, string> = {
  NORMAL: 'var(--accent-terracotta)',
  GOLD: 'var(--accent-gold)',
  PREMIUM: '#a78bfa',
  RECLINER: '#34d399',
};

const SEAT_TYPE_LABEL: Record<string, string> = {
  NORMAL: 'Normal',
  GOLD: 'Gold',
  PREMIUM: 'Premium',
  RECLINER: 'Recliner',
};

/** Local date math to avoid UTC day-shift bugs on IST / non-UTC timezones */
const toISODate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** Parse YYYY-MM-DD cleanly into local Date */
const fmtDate = (d: string) => {
  if (!d) return '';
  const parts = d.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    return d;
  }
  const [y, m, day] = parts;
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const fmt12 = (t: string) => {
  if (!t) return '';
  const [hStr, mStr] = t.split(':');
  const h = parseInt(hStr, 10);
  if (isNaN(h)) return t;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || '00'} ${ampm}`;
};

const proxyPoster = (url?: string | null) => {
  if (!url) return '';
  if (url.includes('192.168.')) {
    return url.replace(/http:\/\/192\.168\.\d+\.\d+:\d+/, '');
  }
  return url;
};

const generateDateRange = (count = 7): Date[] => {
  const days: Date[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
};

// ─── Countdown Hook ───────────────────────────────────────────────────────────

function useCountdown(expiresAt: string | null, onExpire?: () => void) {
  const [timeLeft, setTimeLeft] = useState<number>(() => {
    if (!expiresAt) return 0;
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (!expiresAt) {
      return;
    }

    const calc = () => {
      const exp = new Date(expiresAt).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.floor((exp - now) / 1000));
      setTimeLeft(diff);
      if (diff === 0 && onExpire) {
        onExpire();
      }
    };

    calc();
    const timer = setInterval(calc, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, onExpire]);

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const ss = String(timeLeft % 60).padStart(2, '0');
  return { timeLeft, formatted: `${mm}:${ss}`, isUrgent: timeLeft < 60 && timeLeft > 0 };
}

// ─── Component Types ──────────────────────────────────────────────────────────

type View = 'shows' | 'seats' | 'confirm' | 'ticket' | 'my-bookings';

interface UserDashboardProps {
  user: AuthUser;
  onLogout: () => void;
}

// ─── Sub-Components ───────────────────────────────────────────────────────────

/** Top Navigation with Live Profile Dropdown & Badge */
const TopBar: React.FC<{
  user: AuthUser;
  onLogout: () => void;
  view: View;
  onViewChange: (v: View) => void;
  bookingCount: number;
}> = ({ user, onLogout, view, onViewChange, bookingCount }) => {
  const [showProfile, setShowProfile] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="ud-topbar">
      <div className="ud-topbar-inner">
        <div className="ud-topbar-brand" onClick={() => onViewChange('shows')} style={{ cursor: 'pointer' }}>
          <WatchNowLogo size={26} />
        </div>

        <nav className="ud-nav" aria-label="Main Navigation">
          <button
            type="button"
            className={`ud-nav-btn ${view === 'shows' || view === 'seats' || view === 'confirm' || view === 'ticket' ? 'ud-nav-active' : ''}`}
            onClick={() => onViewChange('shows')}
          >
            Now Showing
          </button>
          <button
            type="button"
            className={`ud-nav-btn ${view === 'my-bookings' ? 'ud-nav-active' : ''}`}
            onClick={() => onViewChange('my-bookings')}
          >
            My Bookings
            {bookingCount > 0 && <span className="ud-count-pill">{bookingCount}</span>}
          </button>
        </nav>

        <div className="ud-topbar-right" ref={dropdownRef}>
          <button
            type="button"
            className="ud-user-profile-trigger"
            onClick={() => setShowProfile((p) => !p)}
            aria-expanded={showProfile}
            title="Profile & Session"
          >
            <div className="ud-avatar-circle">
              <InteractiveAvatar state="idle" size={28} />
            </div>
            <span className="ud-username-label">{user.username}</span>
            <span className="ud-dropdown-chevron">▾</span>
          </button>

          {showProfile && (
            <div className="ud-profile-card">
              <div className="ud-profile-card-header">
                <span className="ud-profile-role-tag">VERIFIED VIEWER</span>
                <p className="ud-profile-name">{user.username}</p>
                <p className="ud-profile-email">{user.email || 'Authenticated User'}</p>
              </div>
              <div className="ud-profile-divider" />
              <div className="ud-profile-actions">
                <button
                  type="button"
                  className="ud-profile-action-item"
                  onClick={() => {
                    setShowProfile(false);
                    onViewChange('my-bookings');
                  }}
                >
                  🎟️ My Tickets
                </button>
                <button
                  type="button"
                  className="ud-profile-action-item ud-danger-action"
                  onClick={onLogout}
                >
                  🚪 Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

/** 7-Day Date Tabs Selector */
const DateTabs: React.FC<{
  selectedDate: string;
  onChange: (date: string) => void;
}> = ({ selectedDate, onChange }) => {
  const { days, todayStr } = useMemo(() => {
    return {
      days: generateDateRange(7),
      todayStr: toISODate(new Date()),
    };
  }, []);

  return (
    <div className="ud-date-tabs-wrap">
      <div className="ud-date-tabs" role="tablist" aria-label="Select show date">
        {days.map((day) => {
          const iso = toISODate(day);
          const isToday = iso === todayStr;
          const isActive = iso === selectedDate;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              key={iso}
              onClick={() => onChange(iso)}
              className={`ud-date-tab ${isActive ? 'ud-date-tab-active' : ''}`}
            >
              <span className="ud-date-tab-day">
                {isToday ? 'Today' : day.toLocaleDateString('en-IN', { weekday: 'short' })}
              </span>
              <span className="ud-date-tab-num">
                {day.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/** Loading Skeleton Cards */
const ShowsSkeletonGrid: React.FC = () => (
  <div className="ud-shows-grid">
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="ud-show-card ud-skeleton-card">
        <div className="ud-skeleton-poster" />
        <div className="ud-show-info">
          <div className="ud-skeleton-line ud-skeleton-title" />
          <div className="ud-skeleton-line" />
          <div className="ud-skeleton-line ud-skeleton-short" />
          <div className="ud-skeleton-btn" />
        </div>
      </div>
    ))}
  </div>
);

/** Single Show Card */
const ShowCard: React.FC<{ show: ShowListing; onClick: () => void }> = ({ show, onClick }) => {
  const seatsAvail = show.seats_available;
  let seatBadgeClass = 'ud-seats-avail-good';
  let seatBadgeText = `${seatsAvail} seats left`;

  if (seatsAvail <= 0) {
    seatBadgeClass = 'ud-seats-avail-empty';
    seatBadgeText = 'Sold Out';
  } else if (seatsAvail < 15) {
    seatBadgeClass = 'ud-seats-avail-critical';
    seatBadgeText = `Only ${seatsAvail} seats left!`;
  } else if (seatsAvail < 50) {
    seatBadgeClass = 'ud-seats-avail-medium';
    seatBadgeText = `${seatsAvail} seats left`;
  }

  return (
    <article className="ud-show-card" onClick={onClick}>
      <div className="ud-show-poster-wrap">
        <img
          src={proxyPoster(show.movie_poster)}
          alt={show.movie_title}
          className="ud-show-poster"
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src =
              "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='280' viewBox='0 0 200 280'%3E%3Crect width='200' height='280' fill='%231c1a17'/%3E%3Ctext x='100' y='140' text-anchor='middle' fill='%235f5a51' font-size='40'%3E🎬%3C/text%3E%3C/svg%3E";
          }}
        />
        <div className="ud-show-poster-overlay">
          <div className="ud-show-genre-pill">{show.genre || 'Feature'}</div>
        </div>
      </div>

      <div className="ud-show-info">
        <h3 className="ud-show-title">{show.movie_title}</h3>

        <div className="ud-show-meta-row">
          <span className="ud-show-meta-chip">{show.language || 'English'}</span>
          <span className="ud-show-meta-chip">{show.duration} min</span>
        </div>

        <div className="ud-show-cinema-row">
          <span className="ud-show-cinema-name">🏛 {show.cinema_name}</span>
          <span className="ud-show-city">{show.city}</span>
        </div>

        <div className="ud-show-time-row">
          <span className="ud-show-time">
            🕐 {fmt12(show.start_time)} – {fmt12(show.end_time)}
          </span>
          <span className="ud-show-screen">📺 {show.screen_name}</span>
        </div>

        <div className="ud-seats-indicator-row">
          <span className={`ud-seats-avail-pill ${seatBadgeClass}`}>
            ● {seatBadgeText}
          </span>
        </div>

        <div className="ud-price-row">
          {Object.entries(show.prices || {})
            .sort(([a], [b]) => (SEAT_TYPE_ORDER[a] ?? 9) - (SEAT_TYPE_ORDER[b] ?? 9))
            .map(([type, price]) => (
              <span
                key={type}
                className="ud-price-chip"
                style={{ borderColor: SEAT_TYPE_COLOR[type] || 'var(--rule)' }}
              >
                <span style={{ color: SEAT_TYPE_COLOR[type] || 'inherit' }}>
                  {SEAT_TYPE_LABEL[type] || type}
                </span>
                &nbsp;₹{price}
              </span>
            ))}
        </div>

        <button
          type="button"
          className="ud-book-btn"
          disabled={seatsAvail <= 0}
        >
          {seatsAvail <= 0 ? 'Sold Out' : 'Select Seats →'}
        </button>
      </div>
    </article>
  );
};

/** Interactive Cinema Seat Map */
const SeatMap: React.FC<{
  seats: SeatInfo[];
  selectedIds: number[];
  onToggle: (seatId: number) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}> = ({ seats, selectedIds, onToggle, onRefresh, isRefreshing }) => {
  const rows = useMemo(() => {
    const map = new Map<string, SeatInfo[]>();
    for (const s of seats) {
      if (!map.has(s.row)) map.set(s.row, []);
      map.get(s.row)!.push(s);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([row, rowSeats]) => ({
        row,
        seats: rowSeats.sort((a, b) => a.position - b.position),
        seatType: rowSeats[0]?.seat_type || 'NORMAL',
      }));
  }, [seats]);

  return (
    <div className="ud-seat-map">
      {/* Header bar with Refresh */}
      <div className="ud-seat-map-top">
        <span className="ud-seat-map-hint">Click seats to select (Max 10)</span>
        <button
          type="button"
          className="ud-seats-refresh-btn"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Refresh real-time availability"
        >
          <span className={`ud-refresh-icon ${isRefreshing ? 'ud-spin' : ''}`}>🔄</span>
          {isRefreshing ? 'Checking…' : 'Refresh'}
        </button>
      </div>

      {/* Curved Screen Indicator */}
      <div className="ud-screen-indicator">
        <div className="ud-screen-bar" />
        <span className="ud-screen-label">SCREEN THIS WAY</span>
      </div>

      {/* Legend */}
      <div className="ud-seat-legend">
        {Object.entries(SEAT_TYPE_COLOR).map(([type, color]) => (
          <div key={type} className="ud-legend-item">
            <div className="ud-legend-dot" style={{ backgroundColor: color }} />
            <span>{SEAT_TYPE_LABEL[type]}</span>
          </div>
        ))}
        <div className="ud-legend-item">
          <div className="ud-legend-dot ud-legend-selected" />
          <span>Selected</span>
        </div>
        <div className="ud-legend-item">
          <div className="ud-legend-dot ud-legend-held" />
          <span>On Hold</span>
        </div>
        <div className="ud-legend-item">
          <div className="ud-legend-dot ud-legend-booked" />
          <span>Booked</span>
        </div>
      </div>

      {/* Rows of Seats */}
      <div className="ud-rows-container">
        {rows.map(({ row, seats: rowSeats, seatType }) => (
          <div key={row} className="ud-seat-row">
            <div
              className="ud-row-label"
              style={{ color: SEAT_TYPE_COLOR[seatType] || 'var(--ink-secondary)' }}
            >
              {row}
            </div>

            <div className="ud-seats-in-row">
              {rowSeats.map((seat) => {
                const isSelected = selectedIds.includes(seat.id);
                const isHeld = seat.status === 'HELD';
                const isBooked = !seat.is_available && !isHeld;
                const isDisabled = isBooked || isHeld;

                let stateClass = '';
                if (isSelected) stateClass = 'ud-seat-selected';
                else if (isHeld) stateClass = 'ud-seat-held';
                else if (isBooked) stateClass = 'ud-seat-booked';

                return (
                  <button
                    key={seat.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => !isDisabled && onToggle(seat.id)}
                    className={`ud-seat-btn ${stateClass}`}
                    style={
                      isSelected
                        ? { backgroundColor: '#d6684a', borderColor: '#d6684a', color: '#fff' }
                        : !isDisabled
                        ? { borderColor: SEAT_TYPE_COLOR[seat.seat_type] || 'var(--rule)' }
                        : {}
                    }
                    title={`${seat.seat_number} · ${SEAT_TYPE_LABEL[seat.seat_type] || seat.seat_type} · ₹${seat.price}${isHeld ? ' (On Hold)' : ''}`}
                  >
                    {seat.position}
                  </button>
                );
              })}
            </div>

            <div className="ud-row-price">
              ₹{rowSeats[0]?.price}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Booking Confirmation View with Live Expiration Countdown */
const ConfirmBookingView: React.FC<{
  booking: Booking;
  isConfirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onExpired: () => void;
}> = ({ booking, isConfirming, onConfirm, onCancel, onExpired }) => {
  const { formatted, isUrgent, timeLeft } = useCountdown(booking.hold_expires_at, onExpired);

  return (
    <div className="ud-confirm-card">
      <div className="ud-confirm-header">
        <div className={`ud-countdown-badge ${isUrgent ? 'ud-countdown-urgent' : ''}`}>
          <span className="ud-countdown-icon">⏳</span>
          <span className="ud-countdown-timer">
            {timeLeft > 0 ? formatted : '00:00 (Expired)'}
          </span>
        </div>
        <h2 className="ud-confirm-title">Seats Held Temporarily</h2>
        <p className="ud-confirm-sub">
          Complete confirmation before timer expires to secure your seats.
        </p>
      </div>

      <div className="ud-confirm-details">
        <div className="ud-confirm-row">
          <span>Booking Ref</span>
          <span className="mono">{booking.booking_reference}</span>
        </div>
        <div className="ud-confirm-row">
          <span>Movie</span>
          <strong>{booking.movie_title}</strong>
        </div>
        <div className="ud-confirm-row">
          <span>Cinema</span>
          <span>{booking.cinema}</span>
        </div>
        <div className="ud-confirm-row">
          <span>Screen</span>
          <span>{booking.screen_name}</span>
        </div>
        <div className="ud-confirm-row">
          <span>Show Time</span>
          <span className="ud-accent-gold-text">
            {fmtDate(booking.show_date)} · {fmt12(booking.start_time)}
          </span>
        </div>
        <div className="ud-confirm-row">
          <span>Seats ({booking.seats.length})</span>
          <span>
            {booking.seats.map((s) => s.seat_number).join(', ')}
          </span>
        </div>
        <div className="ud-confirm-row ud-confirm-total">
          <span>Grand Total</span>
          <span className="ud-confirm-total-amt">₹{booking.total_amount}</span>
        </div>
      </div>

      <div className="ud-confirm-actions">
        <button
          type="button"
          className="ud-book-btn ud-confirm-btn"
          onClick={onConfirm}
          disabled={isConfirming || timeLeft <= 0}
        >
          {isConfirming ? 'Processing Confirmation…' : 'Confirm & Book Now ✓'}
        </button>
        <button
          type="button"
          className="ud-cancel-btn"
          onClick={onCancel}
          disabled={isConfirming}
        >
          Release Seats & Go Back
        </button>
      </div>
    </div>
  );
};

/** Verified Ticket with Barcode & Print Capability */
const BookingTicket: React.FC<{ booking: Booking; onDone: () => void }> = ({
  booking,
  onDone,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="ud-ticket-wrap">
      <div className="ud-ticket">
        <div className="ud-ticket-header">
          <div className="ud-ticket-status-icon">
            {booking.status === 'CONFIRMED' ? '✅' : '🎟️'}
          </div>
          <h2 className="ud-ticket-title">
            {booking.status === 'CONFIRMED' ? 'Ticket Confirmed!' : 'Booking Summary'}
          </h2>
          <p className="ud-ticket-ref">Ref: {booking.booking_reference}</p>
        </div>

        <div className="ud-ticket-poster-row">
          <img
            src={proxyPoster(booking.movie_poster)}
            alt={booking.movie_title}
            className="ud-ticket-poster"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src =
                "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='110' viewBox='0 0 80 110'%3E%3Crect width='80' height='110' fill='%231c1a17'/%3E%3Ctext x='40' y='55' text-anchor='middle' fill='%235f5a51' font-size='24'%3E🎬%3C/text%3E%3C/svg%3E";
            }}
          />
          <div className="ud-ticket-movie-info">
            <h3 className="ud-ticket-movie-title">{booking.movie_title}</h3>
            <p className="ud-ticket-cinema">🏛 {booking.cinema}</p>
            <p className="ud-ticket-screen">📺 {booking.screen_name}</p>
            <p className="ud-ticket-datetime">
              📅 {fmtDate(booking.show_date)} · {fmt12(booking.start_time)}
            </p>
          </div>
        </div>

        <div className="ud-ticket-seats-section">
          <h4 className="ud-ticket-section-label">Reserved Seats</h4>
          <div className="ud-ticket-seats-grid">
            {booking.seats.map((s) => (
              <div key={s.seat} className="ud-ticket-seat-chip">
                <span className="ud-ticket-seat-num">{s.seat_number}</span>
                <span className="ud-ticket-seat-type">
                  {SEAT_TYPE_LABEL[s.seat_type] || s.seat_type}
                </span>
                <span className="ud-ticket-seat-price">₹{s.price_at_booking}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Decorative Ticket Barcode */}
        <div className="ud-ticket-barcode-wrap">
          <div className="ud-ticket-barcode-bars" />
          <span className="ud-ticket-barcode-code">{booking.booking_reference}</span>
        </div>

        <div className="ud-ticket-total-row">
          <span>Amount Paid</span>
          <span className="ud-ticket-total-amount">₹{booking.total_amount}</span>
        </div>

        <div className="ud-ticket-footer no-print">
          <button type="button" className="ud-print-btn" onClick={handlePrint}>
            🖨️ Print / Save Ticket
          </button>
          <button type="button" className="ud-book-btn ud-ticket-done-btn" onClick={onDone}>
            Go to My Bookings →
          </button>
        </div>
      </div>
    </div>
  );
};

/** Production My Bookings Tab with Groups & Inline Cancellation */
const MyBookings: React.FC<{
  bookings: Booking[];
  loading: boolean;
  onCancel: (id: string) => void;
  cancelling: string | null;
}> = ({ bookings, loading, onCancel, cancelling }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const { upcoming, past } = useMemo(() => {
    const todayStr = toISODate(new Date());
    return {
      upcoming: bookings.filter((b) => b.show_date >= todayStr && b.status !== 'CANCELLED'),
      past: bookings.filter((b) => b.show_date < todayStr || b.status === 'CANCELLED'),
    };
  }, [bookings]);

  if (loading) {
    return (
      <div className="ud-loading-state">
        <div className="ud-spinner" />
        <p>Loading your booking history…</p>
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="ud-empty-state">
        <div className="ud-empty-icon">🎟️</div>
        <h3>No bookings found</h3>
        <p>You haven't booked any cinema tickets yet. Pick a show to get started!</p>
      </div>
    );
  }

  const renderCard = (b: Booking) => {
    const isExpanded = expandedId === b.id;
    const isConfirmingCancel = confirmCancelId === b.id;

    return (
      <div
        key={b.id}
        className={`ud-booking-card ${b.status === 'CANCELLED' ? 'ud-booking-cancelled' : ''}`}
      >
        <div className="ud-booking-card-left">
          <img
            src={proxyPoster(b.movie_poster)}
            alt={b.movie_title}
            className="ud-booking-poster"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src =
                "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='84' viewBox='0 0 60 84'%3E%3Crect width='60' height='84' fill='%231c1a17'/%3E%3Ctext x='30' y='42' text-anchor='middle' fill='%235f5a51' font-size='20'%3E🎬%3C/text%3E%3C/svg%3E";
            }}
          />
        </div>

        <div className="ud-booking-card-info">
          <div className="ud-booking-header-row">
            <div>
              <h3 className="ud-booking-movie-title">{b.movie_title}</h3>
              <p className="ud-booking-ref">Ref: {b.booking_reference}</p>
            </div>
            <span
              className={`ud-booking-status-badge ud-status-${b.status.toLowerCase()}`}
            >
              {b.status}
            </span>
          </div>

          <p className="ud-booking-cinema">🏛 {b.cinema} · {b.screen_name}</p>
          <p className="ud-booking-datetime">
            📅 {fmtDate(b.show_date)} · {fmt12(b.start_time)} – {fmt12(b.end_time)}
          </p>

          <div className="ud-booking-seats-row">
            {b.seats.map((s) => (
              <span key={s.seat} className="ud-booking-seat-tag">
                {s.seat_number}
              </span>
            ))}
          </div>

          {/* Expandable Breakdown Drawer */}
          {isExpanded && (
            <div className="ud-booking-expanded-panel">
              <h5 className="ud-expanded-title">Seats & Pricing Breakdown</h5>
              <div className="ud-expanded-grid">
                {b.seats.map((s) => (
                  <div key={s.seat} className="ud-expanded-item">
                    <span>{s.seat_number} ({SEAT_TYPE_LABEL[s.seat_type] || s.seat_type})</span>
                    <span>₹{s.price_at_booking}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inline Cancellation Confirmation */}
          {isConfirmingCancel && (
            <div className="ud-cancel-confirm-box">
              <p>Are you sure you want to cancel this booking? This cannot be undone.</p>
              <div className="ud-cancel-confirm-btns">
                <button
                  type="button"
                  className="ud-cancel-confirm-yes"
                  onClick={() => {
                    setConfirmCancelId(null);
                    onCancel(b.id);
                  }}
                  disabled={cancelling === b.id}
                >
                  {cancelling === b.id ? 'Cancelling…' : 'Yes, Cancel Ticket'}
                </button>
                <button
                  type="button"
                  className="ud-cancel-confirm-no"
                  onClick={() => setConfirmCancelId(null)}
                >
                  Keep Ticket
                </button>
              </div>
            </div>
          )}

          <div className="ud-booking-footer-row">
            <span className="ud-booking-total">₹{b.total_amount}</span>

            <div className="ud-booking-actions-cluster">
              <button
                type="button"
                className="ud-expand-details-btn"
                onClick={() => setExpandedId((prev) => (prev === b.id ? null : b.id))}
              >
                {isExpanded ? 'Hide Details ▲' : 'View Details ▼'}
              </button>

              {b.status === 'CONFIRMED' && !isConfirmingCancel && (
                <button
                  type="button"
                  className="ud-cancel-btn"
                  onClick={() => setConfirmCancelId(b.id)}
                  disabled={cancelling === b.id}
                >
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="ud-my-bookings-container">
      {upcoming.length > 0 && (
        <section className="ud-bookings-group">
          <h3 className="ud-bookings-group-title">Upcoming Shows ({upcoming.length})</h3>
          <div className="ud-my-bookings-list">{upcoming.map(renderCard)}</div>
        </section>
      )}

      {past.length > 0 && (
        <section className="ud-bookings-group">
          <h3 className="ud-bookings-group-title">Past & Cancelled ({past.length})</h3>
          <div className="ud-my-bookings-list">{past.map(renderCard)}</div>
        </section>
      )}
    </div>
  );
};

// ─── Main User Dashboard Container ───────────────────────────────────────────

export const UserDashboard: React.FC<UserDashboardProps> = ({ user, onLogout }) => {
  const toast = useToast();

  // Navigation
  const [view, setView] = useState<View>('shows');

  // Shows & Date State
  const [shows, setShows] = useState<ShowListing[]>([]);
  const [showsLoading, setShowsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>(() => toISODate(new Date()));

  // Seat Selection State
  const [selectedShow, setSelectedShow] = useState<ShowListing | null>(null);
  const [seats, setSeats] = useState<SeatInfo[]>([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [isRefreshingSeats, setIsRefreshingSeats] = useState(false);
  const [selectedSeatIds, setSelectedSeatIds] = useState<number[]>([]);

  // Booking State
  const [booking, setBooking] = useState<Booking | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  // My Bookings
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [myBookingsLoading, setMyBookingsLoading] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);

  // ── Fetch shows when selectedDate changes ──
  useEffect(() => {
    let isCancelled = false;
    const loadShows = async () => {
      try {
        setShowsLoading(true);
        const data = await bookingApi.getActiveShows(selectedDate);
        if (!isCancelled) setShows(data);
      } catch (err: unknown) {
        if (!isCancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load shows';
          toast.error(msg, 'Shows Error');
        }
      } finally {
        if (!isCancelled) setShowsLoading(false);
      }
    };
    loadShows();
    return () => {
      isCancelled = true;
    };
  }, [selectedDate, toast]);

  // ── Fetch user bookings on mount & whenever switching to 'my-bookings' ──
  const fetchMyBookings = useCallback(async () => {
    try {
      setMyBookingsLoading(true);
      const data = await bookingApi.getMyBookings();
      setMyBookings(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load bookings';
      toast.error(msg, 'Bookings Error');
    } finally {
      setMyBookingsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchMyBookings();
  }, [fetchMyBookings, view]);

  // ── Search filtering ──
  const filteredShows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return shows;
    return shows.filter(
      (s) =>
        s.movie_title.toLowerCase().includes(q) ||
        s.cinema_name.toLowerCase().includes(q) ||
        s.genre.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
    );
  }, [shows, searchQuery]);

  // ── Select a Show → Load Seat Map ──
  const handleSelectShow = useCallback(async (show: ShowListing) => {
    setSelectedShow(show);
    setSelectedSeatIds([]);
    setSeatsLoading(true);
    setView('seats');
    try {
      const data = await bookingApi.getShowSeats(show.id, show.cinema_slug);
      setSeats(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load seats';
      toast.error(msg, 'Seats Error');
      setView('shows');
    } finally {
      setSeatsLoading(false);
    }
  }, [toast]);

  // ── Real-time Refresh Seats ──
  const handleRefreshSeats = useCallback(async () => {
    if (!selectedShow) return;
    setIsRefreshingSeats(true);
    try {
      const data = await bookingApi.getShowSeats(selectedShow.id, selectedShow.cinema_slug);
      setSeats(data);
      // Clean up selected seats if any were taken
      setSelectedSeatIds((prev) =>
        prev.filter((id) => data.find((s) => s.id === id && s.is_available))
      );
      toast.info('Seat availability updated.', 'Seats Refreshed');
    } catch {
      toast.error('Could not refresh seat availability.');
    } finally {
      setIsRefreshingSeats(false);
    }
  }, [selectedShow, toast]);

  // ── Seat Toggle with 10-Seat Limit ──
  const handleToggleSeat = useCallback((seatId: number) => {
    setSelectedSeatIds((prev) => {
      if (prev.includes(seatId)) {
        return prev.filter((id) => id !== seatId);
      }
      if (prev.length >= MAX_SEATS_ALLOWED) {
        toast.warning(
          `You can book up to ${MAX_SEATS_ALLOWED} seats at a time.`,
          'Seat Limit Reached'
        );
        return prev;
      }
      return [...prev, seatId];
    });
  }, [toast]);

  // ── Hold Seats ──
  const handleHoldSeats = useCallback(async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setIsHolding(true);
    try {
      const held = await bookingApi.holdSeats({
        cinema_slug: selectedShow.cinema_slug,
        show: selectedShow.id,
        seats: selectedSeatIds,
      });
      setBooking(held);
      setView('confirm');
      toast.info(
        `${selectedSeatIds.length} seat(s) held for 5 minutes.`,
        'Seats Held'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to hold seats';
      toast.error(msg, 'Hold Error');
      // Refresh seat map to reflect newest state
      handleRefreshSeats();
    } finally {
      setIsHolding(false);
    }
  }, [selectedShow, selectedSeatIds, handleRefreshSeats, toast]);

  // ── Confirm Booking ──
  const handleConfirmBooking = useCallback(async () => {
    if (!booking) return;
    setIsConfirming(true);
    try {
      const confirmed = await bookingApi.confirmBooking(booking.id);
      setBooking(confirmed);
      setView('ticket');
      fetchMyBookings();
      toast.success('Your cinema ticket is confirmed! 🎉', 'Booking Confirmed');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to confirm booking';
      toast.error(msg, 'Confirmation Error');
    } finally {
      setIsConfirming(false);
    }
  }, [booking, fetchMyBookings, toast]);

  // ── Cancel from My Bookings ──
  const handleCancelBooking = useCallback(async (bookingId: string) => {
    setCancelling(bookingId);
    try {
      const cancelled = await bookingApi.cancelBooking(bookingId);
      setMyBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? cancelled : b))
      );
      toast.success('Booking cancelled successfully.', 'Cancelled');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel booking';
      toast.error(msg, 'Cancel Error');
    } finally {
      setCancelling(null);
    }
  }, [toast]);

  // ── Seat Selection Computation ──
  const selectedSeatsInfo = useMemo(
    () => seats.filter((s) => selectedSeatIds.includes(s.id)),
    [seats, selectedSeatIds]
  );
  const totalPrice = useMemo(
    () => selectedSeatsInfo.reduce((sum, s) => sum + s.price, 0),
    [selectedSeatsInfo]
  );

  return (
    <div className="ud-root">
      <TopBar
        user={user}
        onLogout={onLogout}
        view={view}
        onViewChange={(v) => {
          setView(v);
          if (v === 'shows') {
            setSelectedShow(null);
            setSelectedSeatIds([]);
            setBooking(null);
          }
        }}
        bookingCount={myBookings.filter((b) => b.status === 'CONFIRMED').length}
      />

      <main className="ud-main">
        {/* ── Shows View ── */}
        {view === 'shows' && (
          <section className="ud-section">
            <div className="ud-section-header">
              <div className="ud-header-title-row">
                <h2 className="ud-section-title">Now Showing</h2>
                {!showsLoading && (
                  <span className="ud-shows-count-badge">
                    {filteredShows.length} show{filteredShows.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <p className="ud-section-sub">
                Explore real-time schedules across all verified cinema screens
              </p>
            </div>

            <DateTabs
              selectedDate={selectedDate}
              onChange={(d) => {
                setSelectedDate(d);
                setSearchQuery('');
              }}
            />

            <div className="ud-search-bar-wrap">
              <input
                type="text"
                className="ud-search-input"
                placeholder="🔍  Search by movie title, cinema, genre, or city…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ud-search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {showsLoading ? (
              <ShowsSkeletonGrid />
            ) : filteredShows.length === 0 ? (
              <div className="ud-empty-state">
                <div className="ud-empty-icon">🎥</div>
                <h3>No shows found</h3>
                <p>
                  {searchQuery
                    ? `No titles match "${searchQuery}". Try a different keyword.`
                    : `No screenings scheduled for ${fmtDate(selectedDate)}. Pick another date above!`}
                </p>
              </div>
            ) : (
              <div className="ud-shows-grid">
                {filteredShows.map((show) => (
                  <ShowCard
                    key={`${show.id}-${show.cinema_slug}`}
                    show={show}
                    onClick={() => handleSelectShow(show)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* ── Seat Map View ── */}
        {view === 'seats' && selectedShow && (
          <section className="ud-section">
            <div className="ud-breadcrumb">
              <button
                type="button"
                className="ud-back-btn"
                onClick={() => setView('shows')}
              >
                ← Back to Shows
              </button>
            </div>

            <div className="ud-seats-layout">
              {/* Left Show Spec Card & Summary */}
              <aside className="ud-seats-sidebar">
                <div className="ud-seats-show-info">
                  <img
                    src={proxyPoster(selectedShow.movie_poster)}
                    alt={selectedShow.movie_title}
                    className="ud-seats-show-poster"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='168' viewBox='0 0 120 168'%3E%3Crect width='120' height='168' fill='%231c1a17'/%3E%3Ctext x='60' y='84' text-anchor='middle' fill='%235f5a51' font-size='36'%3E🎬%3C/text%3E%3C/svg%3E";
                    }}
                  />
                  <h3 className="ud-seats-movie-title">{selectedShow.movie_title}</h3>
                  <p className="ud-seats-cinema">🏛 {selectedShow.cinema_name}</p>
                  <p className="ud-seats-screen">📺 {selectedShow.screen_name}</p>
                  <p className="ud-seats-datetime">
                    📅 {fmtDate(selectedShow.show_date)}<br />
                    🕐 {fmt12(selectedShow.start_time)} – {fmt12(selectedShow.end_time)}
                  </p>
                  <div className="ud-seats-language-chip">
                    {selectedShow.language} · {selectedShow.duration} min
                  </div>
                </div>

                {/* Selected Seats Live Box */}
                {selectedSeatIds.length > 0 && (
                  <div className="ud-selection-summary">
                    <div className="ud-summary-header-row">
                      <h4 className="ud-summary-label">Selected Seats</h4>
                      <span className="ud-summary-count">
                        {selectedSeatIds.length}/{MAX_SEATS_ALLOWED}
                      </span>
                    </div>

                    <div className="ud-summary-seats">
                      {selectedSeatsInfo.map((s) => (
                        <div key={s.id} className="ud-summary-seat-row">
                          <span
                            className="ud-summary-seat-num"
                            style={{ color: SEAT_TYPE_COLOR[s.seat_type] }}
                          >
                            {s.seat_number}
                          </span>
                          <span className="ud-summary-seat-type">
                            {SEAT_TYPE_LABEL[s.seat_type]}
                          </span>
                          <span className="ud-summary-seat-price">₹{s.price}</span>
                        </div>
                      ))}
                    </div>

                    <div className="ud-summary-total">
                      <span>Total Amount</span>
                      <span className="ud-summary-total-amt">₹{totalPrice}</span>
                    </div>

                    <button
                      type="button"
                      className="ud-book-btn ud-hold-btn"
                      onClick={handleHoldSeats}
                      disabled={isHolding}
                    >
                      {isHolding ? 'Holding Seats…' : `Hold ${selectedSeatIds.length} Seat(s)`}
                    </button>
                  </div>
                )}
              </aside>

              {/* Right Seat Grid */}
              <div className="ud-seats-map-wrap">
                {seatsLoading ? (
                  <div className="ud-loading-state">
                    <div className="ud-spinner" />
                    <p>Generating auditorium layout…</p>
                  </div>
                ) : (
                  <SeatMap
                    seats={seats}
                    selectedIds={selectedSeatIds}
                    onToggle={handleToggleSeat}
                    onRefresh={handleRefreshSeats}
                    isRefreshing={isRefreshingSeats}
                  />
                )}
              </div>
            </div>

            {/* Mobile Sticky Action Bar */}
            {selectedSeatIds.length > 0 && (
              <div className="ud-mobile-sticky-bar">
                <div className="ud-mobile-sticky-info">
                  <span className="ud-mobile-sticky-seats">
                    {selectedSeatIds.length} Seat{selectedSeatIds.length > 1 ? 's' : ''} Selected
                  </span>
                  <span className="ud-mobile-sticky-total">₹{totalPrice}</span>
                </div>
                <button
                  type="button"
                  className="ud-book-btn ud-mobile-sticky-btn"
                  onClick={handleHoldSeats}
                  disabled={isHolding}
                >
                  {isHolding ? 'Holding…' : 'Proceed →'}
                </button>
              </div>
            )}
          </section>
        )}

        {/* ── Confirm Hold View ── */}
        {view === 'confirm' && booking && (
          <section className="ud-section ud-confirm-section">
            <div className="ud-breadcrumb">
              <button
                type="button"
                className="ud-back-btn"
                onClick={() => {
                  setView('seats');
                  setBooking(null);
                  handleRefreshSeats();
                }}
              >
                ← Back to Seats
              </button>
            </div>

            <ConfirmBookingView
              booking={booking}
              isConfirming={isConfirming}
              onConfirm={handleConfirmBooking}
              onCancel={() => {
                setBooking(null);
                setView('seats');
                handleRefreshSeats();
              }}
              onExpired={() => {
                toast.error(
                  'Seat reservation timer has expired. Please select again.',
                  'Hold Expired'
                );
                setBooking(null);
                setView('seats');
                handleRefreshSeats();
              }}
            />
          </section>
        )}

        {/* ── Ticket Summary View ── */}
        {view === 'ticket' && booking && (
          <section className="ud-section">
            <BookingTicket
              booking={booking}
              onDone={() => {
                setSelectedShow(null);
                setSelectedSeatIds([]);
                setBooking(null);
                setView('my-bookings');
              }}
            />
          </section>
        )}

        {/* ── My Bookings View ── */}
        {view === 'my-bookings' && (
          <section className="ud-section">
            <div className="ud-section-header">
              <h2 className="ud-section-title">My Bookings</h2>
              <p className="ud-section-sub">
                Your cinema tickets, digital passes, and order history
              </p>
            </div>
            <MyBookings
              bookings={myBookings}
              loading={myBookingsLoading}
              onCancel={handleCancelBooking}
              cancelling={cancelling}
            />
          </section>
        )}
      </main>
    </div>
  );
};
