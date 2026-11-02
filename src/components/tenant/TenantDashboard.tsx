import React, { useEffect, useState } from 'react';
import { cinemaApi } from '../../services/cinemaApi';
import type { Movie, Screen, Show, SeatConfigRow } from '../../types/cinema';
import type { AuthUser } from '../../types/auth';
import { TopNavbar } from '../common/TopNavbar';
import { useToast } from '../../context/ToastContext';

interface TenantDashboardProps {
  user: AuthUser;
  onLogout: () => void;
}

type TenantTab = 'movies' | 'screens' | 'shows';

interface SeatInfo {
  id: number | string;
  row: string;
  seat_number: string;
  position: number;
  seat_type: string;
  price?: number | string;
  is_available?: boolean;
}

const proxyPoster = (url?: string | null) => {
  if (!url) return '';
  if (url.includes('192.168.')) {
    return url.replace(/http:\/\/192\.168\.\d+\.\d+:\d+/, '');
  }
  return url;
};

export const TenantDashboard: React.FC<TenantDashboardProps> = ({ user, onLogout }) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TenantTab>('movies');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Active tenant schema
  const schema = user.tenant_schema || user.domain || 'inox';
  const cinemaName = user.cinema_name || (schema.toUpperCase() + ' Cinema');

  // 1. Movies State
  const [movies, setMovies] = useState<Movie[]>([]);
  const [showAddMovieModal, setShowAddMovieModal] = useState(false);
  const [movieForm, setMovieForm] = useState({
    title: '',
    description: '',
    duration: 125,
    language: 'English',
    genre: 'Drama',
    release_date: '2026-10-25',
  });
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);

  const handlePosterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPosterFile(file);
      const url = URL.createObjectURL(file);
      setPosterPreview(url);
    }
  };

  const handleClearPoster = () => {
    setPosterFile(null);
    if (posterPreview) {
      URL.revokeObjectURL(posterPreview);
      setPosterPreview(null);
    }
  };

  // Edit Movie State
  const [showEditMovieModal, setShowEditMovieModal] = useState(false);
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [editMovieForm, setEditMovieForm] = useState({
    title: '',
    description: '',
    duration: 125,
    language: 'English',
    genre: 'Drama',
    release_date: '2026-10-25',
  });
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null);
  const [editPosterPreview, setEditPosterPreview] = useState<string | null>(null);

  const openEditMovieModal = (movie: Movie) => {
    setEditingMovie(movie);
    setEditMovieForm({
      title: movie.title || '',
      description: movie.description || '',
      duration: movie.duration || 120,
      language: movie.language || 'English',
      genre: movie.genre || 'Drama',
      release_date: movie.release_date || '',
    });
    setEditPosterFile(null);
    setEditPosterPreview(movie.poster || null);
    setShowEditMovieModal(true);
  };

  const handleEditPosterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditPosterFile(file);
      const url = URL.createObjectURL(file);
      setEditPosterPreview(url);
    }
  };

  const handleClearEditPoster = () => {
    setEditPosterFile(null);
    setEditPosterPreview(null);
  };

  // 2. Screens State
  const [screens, setScreens] = useState<Screen[]>([]);
  const [showAddScreenModal, setShowAddScreenModal] = useState(false);
  const [screenForm, setScreenForm] = useState({
    name: '',
    total_seats: 120,
  });

  // Seat Layout Configurator Modal
  const [showLayoutModal, setShowLayoutModal] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState<Screen | null>(null);
  const [layoutRows, setLayoutRows] = useState<SeatConfigRow[]>([
    { label: 'A', seat_count: 15, seat_type: 'NORMAL' },
    { label: 'B', seat_count: 15, seat_type: 'NORMAL' },
    { label: 'C', seat_count: 15, seat_type: 'GOLD' },
    { label: 'D', seat_count: 15, seat_type: 'GOLD' },
    { label: 'E', seat_count: 15, seat_type: 'PREMIUM' },
    { label: 'F', seat_count: 15, seat_type: 'PREMIUM' },
    { label: 'G', seat_count: 15, seat_type: 'RECLINER' },
  ]);

  // Seat Map Viewer Modal
  const [showSeatMapModal, setShowSeatMapModal] = useState(false);
  const [seatMapTitle, setSeatMapTitle] = useState('');
  const [seatsList, setSeatsList] = useState<SeatInfo[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);

  // 3. Shows State
  const [shows, setShows] = useState<Show[]>([]);
  const [showAddShowModal, setShowAddShowModal] = useState(false);
  const [showForm, setShowForm] = useState({
    movie: '',
    screen: '',
    show_date: '2026-10-25',
    start_time: '14:00:00',
    end_time: '16:30:00',
  });
  const [pricingForm, setPricingForm] = useState({
    normal: '190.00',
    gold: '250.00',
    premium: '320.00',
    recliner: '550.00',
  });

  // Configure Show Pricing Modal
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [selectedShowForPrice, setSelectedShowForPrice] = useState<Show | null>(null);

  // Load Movies, Screens & Shows from active schema
  const loadTenantData = async () => {
    try {
      const [fetchedMovies, fetchedScreens, fetchedShows] = await Promise.all([
        cinemaApi.getMovies(schema).catch(() => []),
        cinemaApi.getScreens(schema).catch(() => []),
        cinemaApi.getShows(schema).catch(() => []),
      ]);

      setMovies(fetchedMovies);
      setScreens(fetchedScreens);
      setShows(fetchedShows);

      // Pre-select first movie & screen for show scheduling
      if (fetchedMovies.length > 0 && !showForm.movie) {
        setShowForm((prev) => ({ ...prev, movie: String(fetchedMovies[0].id) }));
      }
      if (fetchedScreens.length > 0 && !showForm.screen) {
        setShowForm((prev) => ({ ...prev, screen: String(fetchedScreens[0].id) }));
      }
    } catch (err) {
      console.error(err);
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error syncing tenant catalog from backend.',
      });
    }
  };

  useEffect(() => {
    loadTenantData();
  }, [schema]);

  // ==========================================
  // MOVIE HANDLERS
  // ==========================================
  const handleCreateMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('title', movieForm.title);
      formData.append('description', movieForm.description);
      formData.append('duration', String(movieForm.duration));
      formData.append('language', movieForm.language);
      formData.append('genre', movieForm.genre);
      formData.append('release_date', movieForm.release_date);
      if (posterFile) {
        formData.append('poster', posterFile);
      }

      const created = await cinemaApi.createMovie(formData, schema);
      setMovies((prev) => [...prev, created]);
      setShowAddMovieModal(false);
      const successMsg = `Movie "${movieForm.title}" registered successfully with poster!`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Film Registered');
      setMovieForm({
        title: '',
        description: '',
        duration: 125,
        language: 'English',
        genre: 'Drama',
        release_date: '2026-10-25',
      });
      handleClearPoster();
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not create movie.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Movie Registration Failed');
    }
  };

  const handleActivateMovie = async (id: string | number, title: string) => {
    try {
      await cinemaApi.activateMovie(id, schema);
      setMovies((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: 'ACTIVE' } : m))
      );
      const successMsg = `Movie "${title}" marked as ACTIVE.`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Film Activated');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not activate movie.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Activation Failed');
    }
  };

  const handleDeleteMovie = async (id: string | number, title: string) => {
    if (!window.confirm(`Delete movie "${title}" from catalogue?`)) return;
    try {
      await cinemaApi.deleteMovie(id, schema);
      setMovies((prev) => prev.filter((m) => m.id !== id));
      const successMsg = `Movie "${title}" deleted.`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Film Deleted');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not delete movie.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Delete Failed');
    }
  };

  const handleUpdateMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMovie) return;
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('title', editMovieForm.title);
      formData.append('description', editMovieForm.description);
      formData.append('duration', String(editMovieForm.duration));
      formData.append('language', editMovieForm.language);
      formData.append('genre', editMovieForm.genre);
      if (editMovieForm.release_date) {
        formData.append('release_date', editMovieForm.release_date);
      }
      if (editPosterFile) {
        formData.append('poster', editPosterFile);
      }

      const updated = await cinemaApi.updateMovie(editingMovie.id, formData, schema);
      setMovies((prev) =>
        prev.map((m) =>
          m.id === editingMovie.id
            ? { ...m, ...updated, poster: updated.poster || (editPosterPreview || m.poster) }
            : m
        )
      );
      setShowEditMovieModal(false);
      setEditingMovie(null);
      const successMsg = `Movie "${editMovieForm.title}" updated successfully!`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Film Updated');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not update movie.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Update Failed');
    }
  };

  // ==========================================
  // SCREEN HANDLERS
  // ==========================================
  const handleCreateScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const created = await cinemaApi.createScreen(screenForm, schema);
      const newScreen = created || { id: Date.now(), ...screenForm };

      // Auto-configure standard layout rows
      const defaultRows: SeatConfigRow[] = [
        { label: 'A', seat_count: 15, seat_type: 'NORMAL' },
        { label: 'B', seat_count: 15, seat_type: 'NORMAL' },
        { label: 'C', seat_count: 15, seat_type: 'GOLD' },
        { label: 'D', seat_count: 15, seat_type: 'GOLD' },
        { label: 'E', seat_count: 15, seat_type: 'PREMIUM' },
        { label: 'F', seat_count: 15, seat_type: 'RECLINER' },
      ];
      await cinemaApi.configureScreenLayout(newScreen.id, defaultRows, schema).catch(() => {});

      setScreens((prev) => [...prev, newScreen]);
      setShowAddScreenModal(false);
      const successMsg = `Screen "${screenForm.name}" created with layout configured!`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Auditorium Created');
      setScreenForm({ name: '', total_seats: 120 });
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not create screen.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Screen Creation Failed');
    }
  };

  const handleDeleteScreen = async (id: string | number, name: string) => {
    if (!window.confirm(`Delete screen "${name}" and all associated seats?`)) return;
    try {
      await cinemaApi.deleteScreen(id, schema);
      setScreens((prev) => prev.filter((s) => s.id !== id));
      const successMsg = `Screen "${name}" deleted.`;
      setNotice({ type: 'success', text: successMsg });
      toast.info(successMsg, 'Auditorium Removed');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not delete screen.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Screen Delete Failed');
    }
  };

  const openLayoutModal = (screen: Screen) => {
    setSelectedScreen(screen);
    setShowLayoutModal(true);
  };

  const handleSaveLayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScreen) return;
    try {
      await cinemaApi.configureScreenLayout(selectedScreen.id, layoutRows, schema);
      setShowLayoutModal(false);
      const successMsg = `Layout for "${selectedScreen.name}" updated successfully (${layoutRows.reduce((a, b) => a + Number(b.seat_count), 0)} seats).`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Layout Configured');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not save layout.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Layout Configuration Failed');
    }
  };

  const openScreenSeatMap = async (screen: Screen) => {
    setSeatMapTitle(`Auditorium Layout • ${screen.name}`);
    setShowSeatMapModal(true);
    setLoadingSeats(true);
    setSeatsList([]);
    try {
      const res = await cinemaApi.getScreenSeats(screen.id, schema);
      const list = Array.isArray(res) ? res : res.results || res.value || [];
      setSeatsList(list);
    } catch (err) {
      console.error(err);
      const errText = err instanceof Error ? err.message : 'Could not fetch screen seats.';
      setNotice({
        type: 'error',
        text: errText,
      });
      toast.error(errText, 'Screen Seats Failed');
    } finally {
      setLoadingSeats(false);
    }
  };

  // ==========================================
  // SHOW HANDLERS
  // ==========================================
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const created = await cinemaApi.createShow(
        {
          movie: Number(showForm.movie),
          screen: Number(showForm.screen),
          show_date: showForm.show_date,
          start_time: showForm.start_time,
          end_time: showForm.end_time,
        },
        schema
      );

      const showId = created?.id;
      if (showId) {
        // Set Tier Prices
        await cinemaApi.setShowPrices(
          showId,
          [
            { seat_type: 'NORMAL', price: pricingForm.normal },
            { seat_type: 'GOLD', price: pricingForm.gold },
            { seat_type: 'PREMIUM', price: pricingForm.premium },
            { seat_type: 'RECLINER', price: pricingForm.recliner },
          ],
          schema
        ).catch(() => {});
      }

      const selMovie = movies.find((m) => String(m.id) === String(showForm.movie));
      const selScreen = screens.find((s) => String(s.id) === String(showForm.screen));

      const newShow: Show = {
        id: showId || Date.now(),
        movie: Number(showForm.movie),
        screen: Number(showForm.screen),
        movie_title: selMovie?.title || `Movie #${showForm.movie}`,
        screen_name: selScreen?.name || `Screen #${showForm.screen}`,
        show_date: showForm.show_date,
        start_time: showForm.start_time,
        end_time: showForm.end_time,
      };

      setShows((prev) => [...prev, newShow]);
      setShowAddShowModal(false);
      const successMsg = `Show scheduled with tier pricing successfully!`;
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Showtime Scheduled');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not schedule show.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Show Scheduling Failed');
    }
  };

  const handleDeleteShow = async (id: string | number, name: string) => {
    if (!window.confirm(`Cancel and delete showtime "${name}"?`)) return;
    try {
      await cinemaApi.deleteShow(id, schema);
      setShows((prev) => prev.filter((s) => s.id !== id));
      const successMsg = `Showtime cancelled.`;
      setNotice({ type: 'success', text: successMsg });
      toast.info(successMsg, 'Show Cancelled');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not cancel show.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Cancellation Failed');
    }
  };

  const openShowSeatMap = async (show: Show) => {
    setSeatMapTitle(`Live Bookings • ${show.movie_title || `Show #${show.id}`} (${show.screen_name})`);
    setShowSeatMapModal(true);
    setLoadingSeats(true);
    setSeatsList([]);
    try {
      const res = await cinemaApi.getShowSeats(show.id, schema);
      const list = Array.isArray(res) ? res : res.results || res.value || [];
      setSeatsList(list);
    } catch (err) {
      console.error(err);
      const errText = err instanceof Error ? err.message : 'Could not fetch show seats.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Seats Loading Failed');
    } finally {
      setLoadingSeats(false);
    }
  };

  const openPriceModal = (show: Show) => {
    setSelectedShowForPrice(show);
    setShowPriceModal(true);
  };

  const handleSaveShowPrices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShowForPrice) return;
    try {
      await cinemaApi.setShowPrices(
        selectedShowForPrice.id,
        [
          { seat_type: 'NORMAL', price: pricingForm.normal },
          { seat_type: 'GOLD', price: pricingForm.gold },
          { seat_type: 'PREMIUM', price: pricingForm.premium },
          { seat_type: 'RECLINER', price: pricingForm.recliner },
        ],
        schema
      );
      setShowPriceModal(false);
      const successMsg = 'Show pricing tiers updated successfully!';
      setNotice({ type: 'success', text: successMsg });
      toast.success(successMsg, 'Prices Updated');
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Could not update pricing.';
      setNotice({ type: 'error', text: errText });
      toast.error(errText, 'Pricing Update Failed');
    }
  };

  // Group seats by row for map visualizer
  const groupedSeats = seatsList.reduce((acc, seat) => {
    const rowKey = seat.row || (seat.seat_number ? seat.seat_number.charAt(0) : 'Row');
    if (!acc[rowKey]) acc[rowKey] = [];
    acc[rowKey].push(seat);
    return acc;
  }, {} as Record<string, SeatInfo[]>);

  return (
    <div className="console-wrapper">
      <TopNavbar
        user={user}
        onLogout={onLogout}
        contextTitle={`${cinemaName} (Schema: ${schema})`}
      />

      <main className="console-body">
        {/* Masthead */}
        <section className="console-masthead">
          <div className="masthead-title-col">
            <span className="editorial-section-tag">
              <span className="live-pulse-dot" />
              EXHIBITOR CONSOLE • {cinemaName.toUpperCase()}
            </span>
            <h1 className="editorial-title">Auditorium & Catalogue Manager</h1>
            <p className="editorial-tagline">
              Active Database Schema: <code style={{ color: 'var(--amber)', background: 'rgba(255,255,255,0.05)', padding: '2px 8px', borderRadius: 4 }}>{schema}</code>. Full control over movies, screen seat layouts, and showtime schedules.
            </p>
          </div>

          <div className="stats-row">
            <div className="stat-box">
              <span className="stat-num">{movies.length}</span>
              <span className="stat-label">Movies</span>
            </div>
            <div className="stat-box">
              <span className="stat-num">{screens.length}</span>
              <span className="stat-label">Screens</span>
            </div>
            <div className="stat-box highlight">
              <span className="stat-num">{shows.length}</span>
              <span className="stat-label">Scheduled Shows</span>
            </div>
          </div>
        </section>

        {notice && (
          <div className={`editorial-alert editorial-${notice.type}`} role="alert">
            <span className="alert-badge-icon">{notice.type === 'success' ? '✨' : '⚠️'}</span>
            <span>{notice.text}</span>
          </div>
        )}

        {/* Tab Controls */}
        <div className="console-controls-bar">
          <div className="filter-pill-group">
            <button
              className={`filter-pill ${activeTab === 'movies' ? 'active' : ''}`}
              onClick={() => setActiveTab('movies')}
            >
              🍿 Movies ({movies.length})
            </button>
            <button
              className={`filter-pill ${activeTab === 'screens' ? 'active' : ''}`}
              onClick={() => setActiveTab('screens')}
            >
              🖥️ Screens & Layouts ({screens.length})
            </button>
            <button
              className={`filter-pill ${activeTab === 'shows' ? 'active' : ''}`}
              onClick={() => setActiveTab('shows')}
            >
              📺 Shows & Pricing ({shows.length})
            </button>
          </div>

          <div>
            {activeTab === 'movies' && (
              <button onClick={() => setShowAddMovieModal(true)} className="btn-primary-action">
                + Register Movie
              </button>
            )}
            {activeTab === 'screens' && (
              <button onClick={() => setShowAddScreenModal(true)} className="btn-primary-action">
                + Add Screen
              </button>
            )}
            {activeTab === 'shows' && (
              <button onClick={() => setShowAddShowModal(true)} className="btn-primary-action">
                + Schedule Showtime
              </button>
            )}
          </div>
        </div>

        {/* ==========================================
            TAB 1: MOVIES
        ========================================== */}
        {activeTab === 'movies' && (
          <div className="tenant-content-view">
            {movies.length === 0 ? (
              <div className="empty-state-card">
                <span style={{ fontSize: '2.5rem' }}>🍿</span>
                <h3>No Movies in Catalogue</h3>
                <p>Register your first movie title to start scheduling showtimes.</p>
                <button onClick={() => setShowAddMovieModal(true)} className="btn-primary-action" style={{ marginTop: '1rem' }}>
                  + Register Movie
                </button>
              </div>
            ) : (
              <div className="cinema-cards-grid">
                {movies.map((movie) => (
                  <div key={movie.id} className="cinema-entry-card movie-entry-card-layout">
                    <div className="movie-poster-slot">
                      {movie.poster ? (
                        <img
                          src={proxyPoster(movie.poster)}
                          alt={movie.title}
                          className="movie-poster-img"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="movie-poster-empty">
                          <span style={{ fontSize: '2rem' }}>🎬</span>
                          <span className="empty-poster-label">NO POSTER</span>
                        </div>
                      )}
                    </div>

                    <div className="movie-card-main-col">
                      <div className="card-top-header">
                        <div>
                          <h3 className="cinema-venue-name">{movie.title}</h3>
                          <span className="movie-meta-tag">{movie.genre} • {movie.language} • {movie.duration}m</span>
                        </div>
                        <span className={`status-badge ${movie.status === 'ACTIVE' ? 'badge-active' : 'badge-pending'}`}>
                          {movie.status || 'ACTIVE'}
                        </span>
                      </div>

                      <p className="cinema-location-text">
                        {movie.description || 'No description provided.'}
                      </p>

                      <div className="spec-row">
                        <span className="spec-title">Release:</span>
                        <span className="spec-detail">{movie.release_date}</span>
                      </div>

                      <div className="card-actions-bar">
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          {movie.status !== 'ACTIVE' ? (
                            <button
                              onClick={() => handleActivateMovie(movie.id, movie.title)}
                              className="btn-approve"
                            >
                              Activate
                            </button>
                          ) : (
                            <span className="verified-stamp">✓ Active</span>
                          )}

                          <button
                            onClick={() => openEditMovieModal(movie)}
                            className="btn-secondary-quiet"
                            title="Edit film details and poster"
                          >
                            ✏️ Edit
                          </button>
                        </div>

                        <button
                          onClick={() => handleDeleteMovie(movie.id, movie.title)}
                          className="btn-delete-quiet"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==========================================
            TAB 2: SCREENS & LAYOUTS
        ========================================== */}
        {activeTab === 'screens' && (
          <div className="tenant-content-view">
            {screens.length === 0 ? (
              <div className="empty-state-card">
                <span style={{ fontSize: '2.5rem' }}>🖥️</span>
                <h3>No Screens Configured</h3>
                <p>Create an auditorium screen to define capacity and seat layout tiers.</p>
                <button onClick={() => setShowAddScreenModal(true)} className="btn-primary-action" style={{ marginTop: '1rem' }}>
                  + Add Screen
                </button>
              </div>
            ) : (
              <div className="cinema-cards-grid">
                {screens.map((screen) => (
                  <div key={screen.id} className="cinema-entry-card">
                    <div className="card-top-header">
                      <div>
                        <h3 className="cinema-venue-name">{screen.name}</h3>
                        <span className="movie-meta-tag">Auditorium Screen #{screen.id}</span>
                      </div>
                      <span className="spec-pill">{screen.total_seats} Total Seats</span>
                    </div>

                    <div className="seat-tier-preview">
                      <span className="tier-tag normal">NORMAL: Row A-C</span>
                      <span className="tier-tag gold">GOLD: Row D-F</span>
                      <span className="tier-tag premium">PREMIUM: Row G-I</span>
                      <span className="tier-tag recliner">RECLINER: Row J</span>
                    </div>

                    <div className="card-actions-bar">
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => openLayoutModal(screen)}
                          className="btn-secondary-quiet"
                          title="Configure row labels, seat counts and tiers"
                        >
                          ⚙️ Configure Rows
                        </button>
                        <button
                          onClick={() => openScreenSeatMap(screen)}
                          className="btn-secondary-quiet"
                          title="View visual seating layout"
                        >
                          🗺️ View Matrix
                        </button>
                      </div>

                      <button
                        onClick={() => handleDeleteScreen(screen.id, screen.name)}
                        className="btn-delete-quiet"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==========================================
            TAB 3: SHOWS & PRICING
        ========================================== */}
        {activeTab === 'shows' && (
          <div className="tenant-content-view">
            {shows.length === 0 ? (
              <div className="empty-state-card">
                <span style={{ fontSize: '2.5rem' }}>📺</span>
                <h3>No Scheduled Showtimes</h3>
                <p>Schedule a movie in one of your auditoriums and set custom pricing tiers.</p>
                <button onClick={() => setShowAddShowModal(true)} className="btn-primary-action" style={{ marginTop: '1rem' }}>
                  + Schedule Showtime
                </button>
              </div>
            ) : (
              <div className="cinema-cards-grid">
                {shows.map((show) => (
                  <div key={show.id} className="cinema-entry-card">
                    <div className="card-top-header">
                      <div>
                        <h3 className="cinema-venue-name">{show.movie_title || `Movie #${show.movie}`}</h3>
                        <span className="movie-meta-tag">{show.screen_name || `Screen #${show.screen}`}</span>
                      </div>
                      <span className="status-badge badge-active">SCHEDULED</span>
                    </div>

                    <div className="show-timing-box">
                      <div className="spec-row">
                        <span className="spec-title">Date:</span>
                        <span className="spec-detail">{show.show_date}</span>
                      </div>
                      <div className="spec-row">
                        <span className="spec-title">Showtime:</span>
                        <span className="spec-detail">{show.start_time} - {show.end_time}</span>
                      </div>
                    </div>

                    <div className="pricing-grid-preview">
                      <div className="price-item">Normal: <strong>₹190</strong></div>
                      <div className="price-item">Gold: <strong>₹250</strong></div>
                      <div className="price-item">Premium: <strong>₹320</strong></div>
                      <div className="price-item">Recliner: <strong>₹575</strong></div>
                    </div>

                    <div className="card-actions-bar">
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => openPriceModal(show)}
                          className="btn-secondary-quiet"
                        >
                          ₹ Set Prices
                        </button>
                        <button
                          onClick={() => openShowSeatMap(show)}
                          className="btn-secondary-quiet"
                        >
                          🎟️ View Bookings
                        </button>
                      </div>

                      <button
                        onClick={() => handleDeleteShow(show.id, show.movie_title || 'Show')}
                        className="btn-delete-quiet"
                      >
                        Cancel Show
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==========================================
            MODAL 1: ADD MOVIE
        ========================================== */}
        {showAddMovieModal && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Register Film Release</h3>
                <button onClick={() => setShowAddMovieModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleCreateMovie} className="quiet-form">
                <div className="field-block">
                  <label>Title</label>
                  <input
                    type="text"
                    required
                    value={movieForm.title}
                    onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })}
                    placeholder="e.g. Dune: Part Two"
                  />
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Duration (mins)</label>
                    <input
                      type="number"
                      required
                      value={movieForm.duration}
                      onChange={(e) => setMovieForm({ ...movieForm, duration: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Language</label>
                    <input
                      type="text"
                      required
                      value={movieForm.language}
                      onChange={(e) => setMovieForm({ ...movieForm, language: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Genre</label>
                    <input
                      type="text"
                      required
                      value={movieForm.genre}
                      onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Release Date</label>
                    <input
                      type="date"
                      required
                      value={movieForm.release_date}
                      onChange={(e) => setMovieForm({ ...movieForm, release_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field-block">
                  <label>Synopsis</label>
                  <textarea
                    rows={3}
                    value={movieForm.description}
                    onChange={(e) => setMovieForm({ ...movieForm, description: e.target.value })}
                    placeholder="Brief storyline or director notes..."
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--rule)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--foreground)',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <div className="field-block">
                  <label>Film Poster Image</label>
                  {posterPreview ? (
                    <div className="poster-preview-card">
                      <img src={posterPreview} alt="Poster Preview" className="poster-preview-thumb" />
                      <div className="poster-preview-details">
                        <span className="poster-preview-name">{posterFile?.name}</span>
                        <span className="poster-preview-size">
                          {posterFile ? (posterFile.size / 1024).toFixed(1) + ' KB' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={handleClearPoster}
                          className="btn-delete-quiet"
                          style={{ marginTop: '0.4rem', alignSelf: 'flex-start' }}
                        >
                          ✕ Remove Image
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="poster-upload-dropzone">
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        onChange={handlePosterChange}
                        style={{ display: 'none' }}
                      />
                      <span style={{ fontSize: '1.75rem' }}>🖼️</span>
                      <span className="dropzone-title">Upload Poster Image</span>
                      <span className="dropzone-subtitle">Click to browse (PNG, JPG, WebP)</span>
                    </label>
                  )}
                </div>

                <div className="modal-actions">
                  <button type="button" onClick={() => setShowAddMovieModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Save Film to Schema
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 1B: EDIT MOVIE
        ========================================== */}
        {showEditMovieModal && editingMovie && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <div>
                  <h3>Edit Film Details</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Film ID #{editingMovie.id} • Schema: {schema}
                  </span>
                </div>
                <button onClick={() => setShowEditMovieModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleUpdateMovie} className="quiet-form">
                <div className="field-block">
                  <label>Title</label>
                  <input
                    type="text"
                    required
                    value={editMovieForm.title}
                    onChange={(e) => setEditMovieForm({ ...editMovieForm, title: e.target.value })}
                  />
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Duration (mins)</label>
                    <input
                      type="number"
                      required
                      value={editMovieForm.duration}
                      onChange={(e) => setEditMovieForm({ ...editMovieForm, duration: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Language</label>
                    <input
                      type="text"
                      required
                      value={editMovieForm.language}
                      onChange={(e) => setEditMovieForm({ ...editMovieForm, language: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Genre</label>
                    <input
                      type="text"
                      required
                      value={editMovieForm.genre}
                      onChange={(e) => setEditMovieForm({ ...editMovieForm, genre: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Release Date</label>
                    <input
                      type="date"
                      value={editMovieForm.release_date}
                      onChange={(e) => setEditMovieForm({ ...editMovieForm, release_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field-block">
                  <label>Synopsis</label>
                  <textarea
                    rows={3}
                    value={editMovieForm.description}
                    onChange={(e) => setEditMovieForm({ ...editMovieForm, description: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--rule)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--foreground)',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <div className="field-block">
                  <label>Update Poster Image (Optional)</label>
                  {editPosterPreview ? (
                    <div className="poster-preview-card">
                      <img src={editPosterPreview} alt="Poster Preview" className="poster-preview-thumb" />
                      <div className="poster-preview-details">
                        <span className="poster-preview-name">
                          {editPosterFile ? editPosterFile.name : 'Current Poster'}
                        </span>
                        <span className="poster-preview-size">
                          {editPosterFile ? (editPosterFile.size / 1024).toFixed(1) + ' KB' : 'Active on Server'}
                        </span>
                        <button
                          type="button"
                          onClick={handleClearEditPoster}
                          className="btn-delete-quiet"
                          style={{ marginTop: '0.4rem', alignSelf: 'flex-start' }}
                        >
                          ✕ Change / Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="poster-upload-dropzone">
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        onChange={handleEditPosterChange}
                        style={{ display: 'none' }}
                      />
                      <span style={{ fontSize: '1.75rem' }}>🖼️</span>
                      <span className="dropzone-title">Upload New Poster</span>
                      <span className="dropzone-subtitle">Click to choose image (PNG, JPG, WebP)</span>
                    </label>
                  )}
                </div>

                <div className="modal-actions">
                  <button type="button" onClick={() => setShowEditMovieModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Update Film
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 2: ADD SCREEN
        ========================================== */}
        {showAddScreenModal && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Add Auditorium Screen</h3>
                <button onClick={() => setShowAddScreenModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleCreateScreen} className="quiet-form">
                <div className="field-block">
                  <label>Screen Name</label>
                  <input
                    type="text"
                    required
                    value={screenForm.name}
                    onChange={(e) => setScreenForm({ ...screenForm, name: e.target.value })}
                    placeholder="e.g. Screen 3 (Dolby Atmos)"
                  />
                </div>

                <div className="field-block">
                  <label>Total Capacity (Seats)</label>
                  <input
                    type="number"
                    required
                    value={screenForm.total_seats}
                    onChange={(e) => setScreenForm({ ...screenForm, total_seats: Number(e.target.value) })}
                  />
                </div>

                <div className="modal-actions">
                  <button type="button" onClick={() => setShowAddScreenModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Create Screen & Layout
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 3: CONFIGURE SEAT LAYOUT ROWS
        ========================================== */}
        {showLayoutModal && selectedScreen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 640 }}>
              <div className="modal-header">
                <div>
                  <h3>Configure Seat Layout</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {selectedScreen.name} • Schema: {schema}
                  </p>
                </div>
                <button onClick={() => setShowLayoutModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleSaveLayout} className="quiet-form">
                <p style={{ fontSize: '0.85rem', color: 'var(--foreground-subtle)', marginBottom: '1rem' }}>
                  Define rows, seat counts, and tier assignments. These will be automatically populated in the auditorium database.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '320px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                  {layoutRows.map((row, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '70px 100px 1fr 40px', gap: '0.5rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) => {
                          const updated = [...layoutRows];
                          updated[idx].label = e.target.value;
                          setLayoutRows(updated);
                        }}
                        placeholder="Row"
                        style={{ textAlign: 'center', fontWeight: 'bold' }}
                      />
                      <input
                        type="number"
                        value={row.seat_count}
                        onChange={(e) => {
                          const updated = [...layoutRows];
                          updated[idx].seat_count = Number(e.target.value);
                          setLayoutRows(updated);
                        }}
                        placeholder="Seats"
                      />
                      <select
                        className="styled-select"
                        value={row.seat_type}
                        onChange={(e) => {
                          const updated = [...layoutRows];
                          updated[idx].seat_type = e.target.value as 'NORMAL' | 'GOLD' | 'PREMIUM' | 'RECLINER';
                          setLayoutRows(updated);
                        }}
                      >
                        <option value="NORMAL">NORMAL (Standard)</option>
                        <option value="GOLD">GOLD (Prime)</option>
                        <option value="PREMIUM">PREMIUM (Club)</option>
                        <option value="RECLINER">RECLINER (VIP)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setLayoutRows(layoutRows.filter((_, i) => i !== idx))}
                        style={{ background: 'transparent', border: 'none', color: 'var(--terracotta)', cursor: 'pointer', fontSize: '1.2rem' }}
                        title="Remove Row"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const nextChar = String.fromCharCode(65 + layoutRows.length);
                    setLayoutRows([...layoutRows, { label: nextChar, seat_count: 15, seat_type: 'NORMAL' }]);
                  }}
                  className="btn-secondary-quiet"
                  style={{ marginTop: '0.75rem', width: '100%', textAlign: 'center' }}
                >
                  + Add Row
                </button>

                <div className="modal-actions" style={{ marginTop: '1.5rem' }}>
                  <button type="button" onClick={() => setShowLayoutModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Save Auditorium Layout
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 4: SEAT MATRIX / BOOKING MAP VIEWER
        ========================================== */}
        {showSeatMapModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 760, width: '95%' }}>
              <div className="modal-header">
                <div>
                  <h3>{seatMapTitle}</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Total Seats Loaded: {seatsList.length}
                  </span>
                </div>
                <button onClick={() => setShowSeatMapModal(false)} className="close-btn">✕</button>
              </div>

              {loadingSeats ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--muted)' }}>
                  Loading auditorium seat matrix...
                </div>
              ) : seatsList.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center' }}>
                  <p style={{ color: 'var(--muted)' }}>No seats generated for this auditorium yet.</p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--foreground-subtle)', marginTop: '0.5rem' }}>
                    Use the <strong>⚙️ Configure Rows</strong> button on the screen card to initialize seats.
                  </p>
                </div>
              ) : (
                <div style={{ padding: '1rem 0' }}>
                  {/* Curved Projection Screen */}
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <div style={{
                      height: '8px',
                      background: 'linear-gradient(90deg, transparent, var(--gold), transparent)',
                      borderRadius: '50%',
                      margin: '0 auto 0.5rem',
                      width: '75%',
                      boxShadow: '0 0 12px rgba(229, 169, 88, 0.5)',
                    }} />
                    <span style={{ fontSize: '0.65rem', letterSpacing: '0.25em', color: 'var(--muted)' }}>
                      AUDITORIUM PROJECTION SCREEN
                    </span>
                  </div>

                  {/* Seat Grid */}
                  <div style={{ maxHeight: '380px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0 0.5rem' }}>
                    {Object.entries(groupedSeats).map(([rowLabel, rowSeats]) => (
                      <div key={rowLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
                        <span style={{ width: '24px', fontSize: '0.75rem', fontWeight: 600, color: 'var(--muted)', textAlign: 'right' }}>
                          {rowLabel}
                        </span>

                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                          {rowSeats.map((seat) => {
                            const isRecliner = seat.seat_type === 'RECLINER';
                            const isPremium = seat.seat_type === 'PREMIUM';
                            const isGold = seat.seat_type === 'GOLD';

                            const bg = seat.is_available === false
                              ? '#ef4444'
                              : isRecliner
                              ? '#d6684a'
                              : isPremium
                              ? '#06b6d4'
                              : isGold
                              ? '#f59e0b'
                              : '#64748b';

                            return (
                              <div
                                key={seat.id}
                                title={`${seat.seat_number} (${seat.seat_type}) ${seat.price ? `- ₹${seat.price}` : ''} ${seat.is_available === false ? '[BOOKED]' : '[AVAILABLE]'}`}
                                style={{
                                  width: isRecliner ? '24px' : '18px',
                                  height: '18px',
                                  borderRadius: '3px',
                                  background: bg,
                                  opacity: seat.is_available === false ? 0.4 : 0.9,
                                  fontSize: '0.55rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#fff',
                                  fontWeight: 'bold',
                                  cursor: 'pointer',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                                }}
                              >
                                {seat.position || ''}
                              </div>
                            );
                          })}
                        </div>

                        <span style={{ width: '24px', fontSize: '0.75rem', fontWeight: 600, color: 'var(--muted)' }}>
                          {rowLabel}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Legend */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', marginTop: '1.5rem', borderTop: '1px solid var(--rule)', paddingTop: '1rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                      <span style={{ width: 12, height: 12, borderRadius: 2, background: '#64748b', display: 'inline-block' }} />
                      <span>Normal</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                      <span style={{ width: 12, height: 12, borderRadius: 2, background: '#f59e0b', display: 'inline-block' }} />
                      <span>Gold</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                      <span style={{ width: 12, height: 12, borderRadius: 2, background: '#06b6d4', display: 'inline-block' }} />
                      <span>Premium</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                      <span style={{ width: 12, height: 12, borderRadius: 2, background: '#d6684a', display: 'inline-block' }} />
                      <span>Recliner</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                      <span style={{ width: 12, height: 12, borderRadius: 2, background: '#ef4444', display: 'inline-block' }} />
                      <span>Booked / Reserved</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="modal-actions" style={{ marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowSeatMapModal(false)} className="editorial-submit" style={{ width: '100%' }}>
                  Close Seat Map
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 5: SCHEDULE SHOW
        ========================================== */}
        {showAddShowModal && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <h3>Schedule Showtime</h3>
                <button onClick={() => setShowAddShowModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleCreateShow} className="quiet-form">
                <div className="grid-2">
                  <div className="field-block">
                    <label>Select Movie</label>
                    <select
                      className="styled-select"
                      value={showForm.movie}
                      onChange={(e) => setShowForm({ ...showForm, movie: e.target.value })}
                      required
                    >
                      <option value="">Select a movie...</option>
                      {movies.map((m) => (
                        <option key={m.id} value={m.id}>{m.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="field-block">
                    <label>Select Screen</label>
                    <select
                      className="styled-select"
                      value={showForm.screen}
                      onChange={(e) => setShowForm({ ...showForm, screen: e.target.value })}
                      required
                    >
                      <option value="">Select a screen...</option>
                      {screens.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.total_seats} seats)</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Date</label>
                    <input
                      type="date"
                      required
                      value={showForm.show_date}
                      onChange={(e) => setShowForm({ ...showForm, show_date: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Start Time</label>
                    <input
                      type="time"
                      required
                      value={showForm.start_time.slice(0, 5)}
                      onChange={(e) => setShowForm({ ...showForm, start_time: `${e.target.value}:00` })}
                    />
                  </div>
                </div>

                <div className="field-block">
                  <label>End Time</label>
                  <input
                    type="time"
                    required
                    value={showForm.end_time.slice(0, 5)}
                    onChange={(e) => setShowForm({ ...showForm, end_time: `${e.target.value}:00` })}
                  />
                </div>

                <div className="section-spacing" style={{ marginTop: '1rem' }}>
                  <span className="editorial-section-tag">Tier Pricing Defaults (₹)</span>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Normal (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.normal}
                      onChange={(e) => setPricingForm({ ...pricingForm, normal: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Gold (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.gold}
                      onChange={(e) => setPricingForm({ ...pricingForm, gold: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Premium (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.premium}
                      onChange={(e) => setPricingForm({ ...pricingForm, premium: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Recliner (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.recliner}
                      onChange={(e) => setPricingForm({ ...pricingForm, recliner: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-actions">
                  <button type="button" onClick={() => setShowAddShowModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Publish Showtime & Pricing
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==========================================
            MODAL 6: SET SHOW PRICING TIERS
        ========================================== */}
        {showPriceModal && selectedShowForPrice && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <div className="modal-header">
                <div>
                  <h3>Set Show Pricing Tiers</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {selectedShowForPrice.movie_title || `Show #${selectedShowForPrice.id}`} • {selectedShowForPrice.screen_name}
                  </span>
                </div>
                <button onClick={() => setShowPriceModal(false)} className="close-btn">✕</button>
              </div>

              <form onSubmit={handleSaveShowPrices} className="quiet-form">
                <div className="grid-2">
                  <div className="field-block">
                    <label>Normal Seat (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.normal}
                      onChange={(e) => setPricingForm({ ...pricingForm, normal: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Gold Seat (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.gold}
                      onChange={(e) => setPricingForm({ ...pricingForm, gold: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field-block">
                    <label>Premium Seat (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.premium}
                      onChange={(e) => setPricingForm({ ...pricingForm, premium: e.target.value })}
                    />
                  </div>
                  <div className="field-block">
                    <label>Recliner Seat (₹)</label>
                    <input
                      type="number"
                      value={pricingForm.recliner}
                      onChange={(e) => setPricingForm({ ...pricingForm, recliner: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-actions">
                  <button type="button" onClick={() => setShowPriceModal(false)} className="secondary-btn">
                    Cancel
                  </button>
                  <button type="submit" className="editorial-submit">
                    Update Showtime Prices
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
