import React, { useState } from 'react';
import { authApi } from '../services/api';
import type { AuthUser } from '../types/auth';
import { WatchNowLogo } from './WatchNowLogo';
import { InteractiveAvatar, type AvatarState } from './InteractiveAvatar';
import { useToast } from '../context/ToastContext';

type ViewMode = 'sign_in' | 'register_user' | 'register_cinema';

interface AuthPageProps {
  onSuccess: (user: AuthUser) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  const toast = useToast();
  const [view, setView] = useState<ViewMode>('sign_in');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Interactive Avatar state (matches Yeti character from user reference)
  const [avatarState, setAvatarState] = useState<AvatarState>('idle');
  const [avatarInputLength, setAvatarInputLength] = useState<number>(0);

  // Form states
  const [signInUsername, setSignInUsername] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [cinemaData, setCinemaData] = useState({
    username: '',
    email: '',
    password: '',
    name: '',
    domain: '',
    address: '',
    city: '',
    contact_email: '',
    contact_phone: '',
  });

  const clearNotices = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const switchView = (nextView: ViewMode, preserveNotices = false) => {
    if (!preserveNotices) {
      clearNotices();
    }
    setView(nextView);
    setAvatarState('idle');
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Avatar Interaction Handlers
  const handleTextInputFocus = (val: string) => {
    setAvatarState('focus_input');
    setAvatarInputLength(val.length);
  };

  const handleTextInputChange = (val: string, setter: (v: string) => void) => {
    setter(val);
    setAvatarState('focus_input');
    setAvatarInputLength(val.length);
  };

  const handlePasswordFocus = () => {
    setAvatarState(showPassword ? 'peeking' : 'cover_eyes');
  };

  const handlePasswordToggle = () => {
    const nextShow = !showPassword;
    setShowPassword(nextShow);
    setAvatarState(nextShow ? 'peeking' : 'cover_eyes');
  };

  const handleInputBlur = () => {
    // Only reset to idle if not currently peeking / covering
    setAvatarState('idle');
  };

  // 1. Submit Sign In
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotices();

    if (!signInUsername || !signInPassword) {
      const msg = 'Please provide both username and password.';
      setErrorMessage(msg);
      toast.warning(msg, 'Required Fields');
      setAvatarState('error');
      return;
    }

    setLoading(true);
    setAvatarState('idle');

    try {
      const response = await authApi.login({
        username: signInUsername,
        password: signInPassword,
      });

      const user: AuthUser = response.user || {
        username: response.username || signInUsername,
        email: response.email,
        role: response.role || (signInUsername.includes('admin') ? 'ADMIN' : signInUsername.includes('manager') ? 'CINEMA_MANAGER' : 'CUSTOMER'),
        domain: (response.domain as string) || (response.schema as string),
      };

      const welcomeMsg = `Welcome back, ${user.username}! Entering WatchNow…`;
      setSuccessMessage(welcomeMsg);
      toast.success(welcomeMsg, 'Sign In Successful');
      setAvatarState('success');
      setTimeout(() => onSuccess(user), 600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      let displayError = 'Invalid credentials. Please verify your details.';
      if (
        msg.toLowerCase().includes('approve') ||
        msg.toLowerCase().includes('inactive') ||
        msg.toLowerCase().includes('pending') ||
        msg.toLowerCase().includes('not active')
      ) {
        displayError = 'Theater registered successfully! Please wait until admin approves.';
        toast.info(displayError, 'Pending Approval');
      } else {
        displayError = msg || displayError;
        toast.error(displayError, 'Sign In Failed');
      }
      setErrorMessage(displayError);
      setAvatarState('error');
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Moviegoer Registration
  const handleRegisterUser = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotices();

    if (!regUsername || !regEmail || !regPassword) {
      const msg = 'All registration fields are required.';
      setErrorMessage(msg);
      toast.warning(msg, 'Required Fields');
      setAvatarState('error');
      return;
    }

    setLoading(true);
    try {
      await authApi.registerUser({
        username: regUsername,
        email: regEmail,
        password: regPassword,
      });

      const successMsg = 'Your viewer account is ready! Please sign in.';
      setSuccessMessage(successMsg);
      toast.success(successMsg, 'Account Created');
      setAvatarState('success');
      setSignInUsername(regUsername);
      setSignInPassword(regPassword);
      setTimeout(() => switchView('sign_in'), 1200);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Unable to create account. Please try again.';
      setErrorMessage(errText);
      toast.error(errText, 'Registration Failed');
      setAvatarState('error');
    } finally {
      setLoading(false);
    }
  };

  // 3. Submit Cinema Registration
  const handleRegisterCinema = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotices();

    if (
      !cinemaData.username ||
      !cinemaData.email ||
      !cinemaData.password ||
      !cinemaData.name ||
      !cinemaData.domain ||
      !cinemaData.city
    ) {
      const msg = 'Please provide all mandatory venue and manager credentials.';
      setErrorMessage(msg);
      toast.warning(msg, 'Required Fields');
      setAvatarState('error');
      return;
    }

    setLoading(true);
    try {
      await authApi.registerCinema(cinemaData);
      const successMsg = 'Theater registered successfully! Please wait until admin approves.';
      setSuccessMessage(successMsg);
      toast.success(successMsg, 'Theater Registered');
      setAvatarState('success');
      setSignInUsername(cinemaData.username);
      setSignInPassword(cinemaData.password);
      setTimeout(() => switchView('sign_in', true), 3200);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Cinema registration could not be completed.';
      setErrorMessage(errText);
      toast.error(errText, 'Cinema Registration Failed');
      setAvatarState('error');
    } finally {
      setLoading(false);
    }
  };

  // Slider Index for CSS Translate: 0 = Sign In, 1 = New Viewer, 2 = Cinema
  const slideIndex = view === 'sign_in' ? 0 : view === 'register_user' ? 1 : 2;

  return (
    <>
      <div className="film-grain" />
      <div className="projector-beam" />

      <main className="cinema-layout-split">
        {/* LEFT COLUMN: Visual & Editorial Showcase */}
        <aside className="showcase-pane">
          <header className="showcase-header">
            <WatchNowLogo size={28} />
            <span className="showcase-edition">
              <span className="live-pulse-dot" />
              VOL. XXIV • 35MM CINEMA NETWORK
            </span>
          </header>

          {/* Hero Photograph with 35mm Sprocket Top Strip */}
          <div className="poster-hero-frame">
            <div className="sprocket-film-strip-top">
              <span className="film-code">35MM • KODAK 5219 • FRAME 04</span>
              <div className="sprocket-dots-row">
                <span className="sprocket-hole" />
                <span className="sprocket-hole" />
                <span className="sprocket-hole" />
                <span className="sprocket-hole" />
              </div>
            </div>

            <img
              src="/cinema-hero.jpg"
              alt="Classic cinema theater auditorium with projector beam"
              className="poster-hero-img"
            />
            <div className="poster-gradient-mask" />
            <div className="poster-caption-overlay">
              <p className="poster-quote">
                “The cinema has no boundary; it is a ribbon of dreams.”
              </p>
              <span className="poster-citation">Orson Welles • Retrospective Programme</span>
            </div>
          </div>

          {/* Bottom Film Specifications Strip */}
          <footer className="showcase-footer">
            <div className="spec-strip">
              <span className="spec-pill">35MM ARCHIVE</span>
              <span className="spec-dot">•</span>
              <span className="spec-pill">DOLBY ATMOS</span>
              <span className="spec-dot">•</span>
              <span className="spec-pill">70MM FORMAT</span>
            </div>
            <span className="showcase-edition">MULTITENANT THEATER PLATFORM</span>
          </footer>
        </aside>

        {/* RIGHT COLUMN: Interactive Form Canvas with Slider Track */}
        <section className="interactive-pane">
          {/* Top Segmented Tab Switcher */}
          <nav className="cinema-segmented-tabs" aria-label="Authentication mode">
            <button
              type="button"
              className={`tab-pill-btn ${view === 'sign_in' ? 'active' : ''}`}
              onClick={() => switchView('sign_in')}
            >
              <span className="tab-indicator-dot" />
              Sign In
            </button>
            <button
              type="button"
              className={`tab-pill-btn ${view === 'register_user' ? 'active' : ''}`}
              onClick={() => switchView('register_user')}
            >
              <span className="tab-indicator-dot" />
              New Viewer
            </button>
            <button
              type="button"
              className={`tab-pill-btn ${view === 'register_cinema' ? 'active' : ''}`}
              onClick={() => switchView('register_cinema')}
            >
              <span className="tab-indicator-dot" />
              Exhibitor Portal
            </button>
          </nav>

          {/* Interactive Yeti Mascot Avatar (Reacts to cursor, typing, & password blindfold) */}
          <div className="avatar-stage-center">
            <div className="avatar-halo-glow" />
            <InteractiveAvatar
              state={avatarState}
              inputLength={avatarInputLength}
              size={120}
            />
          </div>

          {/* Feedback messages */}
          {errorMessage && (
            <div className="editorial-alert editorial-error" role="alert">
              <span className="alert-badge-icon">⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="editorial-alert editorial-success" role="status">
              <span className="alert-badge-icon">✨</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Horizontal Slider Viewport */}
          <div className="auth-slider-viewport">
            <div
              className="auth-slider-track"
              style={{
                transform: `translateX(-${slideIndex * 33.333333}%)`,
              }}
            >
              {/* SLIDE 1: SIGN IN */}
              <div className="auth-slide">
                <p className="human-salutation">{getGreeting()}.</p>
                <h1 className="editorial-title">Sign in</h1>
                <p className="editorial-tagline">Access your reservations, bookings, and cinema screenings.</p>

                <form onSubmit={handleSignIn} className="quiet-form">
                  <div className="field-block">
                    <label htmlFor="signin-username">Username or Email</label>
                    <div className="input-container">
                      <input
                        id="signin-username"
                        type="text"
                        placeholder="email@domain.com"
                        value={signInUsername}
                        onChange={(e) => handleTextInputChange(e.target.value, setSignInUsername)}
                        onFocus={() => handleTextInputFocus(signInUsername)}
                        onBlur={handleInputBlur}
                        autoComplete="username"
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <div className="field-block">
                    <div className="field-label-row">
                      <label htmlFor="signin-password">Password</label>
                      <button
                        type="button"
                        className="text-toggle-btn"
                        onClick={handlePasswordToggle}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div className="input-container">
                      <input
                        id="signin-password"
                        type={showPassword ? 'text' : 'password'}
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        onFocus={handlePasswordFocus}
                        onBlur={handleInputBlur}
                        autoComplete="current-password"
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className="editorial-submit">
                    {loading ? (
                      <>
                        <span className="film-ticker-dot" />
                        <span>Verifying screening access…</span>
                      </>
                    ) : (
                      'Log in'
                    )}
                  </button>
                </form>

                <footer className="form-footnotes">
                  <p className="footnote-line">
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchView('register_user')}
                      className="text-action"
                    >
                      Register here
                    </button>
                  </p>
                  <p className="footnote-line">
                    Cinema exhibitor?{' '}
                    <button
                      type="button"
                      onClick={() => switchView('register_cinema')}
                      className="text-action accent"
                    >
                      Register your theater
                    </button>
                  </p>
                </footer>
              </div>

              {/* SLIDE 2: REGISTER VIEWER */}
              <div className="auth-slide">
                <h1 className="editorial-title">New viewer pass</h1>
                <p className="editorial-tagline">Create your personal pass for tickets and reservations.</p>

                <form onSubmit={handleRegisterUser} className="quiet-form">
                  <div className="field-block">
                    <label htmlFor="reg-username">Username</label>
                    <div className="input-container">
                      <input
                        id="reg-username"
                        type="text"
                        value={regUsername}
                        onChange={(e) => handleTextInputChange(e.target.value, setRegUsername)}
                        onFocus={() => handleTextInputFocus(regUsername)}
                        onBlur={handleInputBlur}
                        autoComplete="username"
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <div className="field-block">
                    <label htmlFor="reg-email">Email address</label>
                    <div className="input-container">
                      <input
                        id="reg-email"
                        type="email"
                        value={regEmail}
                        onChange={(e) => handleTextInputChange(e.target.value, setRegEmail)}
                        onFocus={() => handleTextInputFocus(regEmail)}
                        onBlur={handleInputBlur}
                        autoComplete="email"
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <div className="field-block">
                    <div className="field-label-row">
                      <label htmlFor="reg-password">Password</label>
                      <button
                        type="button"
                        className="text-toggle-btn"
                        onClick={handlePasswordToggle}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div className="input-container">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        onFocus={handlePasswordFocus}
                        onBlur={handleInputBlur}
                        autoComplete="new-password"
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className="editorial-submit">
                    {loading ? (
                      <>
                        <span className="film-ticker-dot" />
                        <span>Issuing viewer pass…</span>
                      </>
                    ) : (
                      'Issue viewer pass'
                    )}
                  </button>
                </form>

                <footer className="form-footnotes">
                  <p className="footnote-line">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => switchView('sign_in')}
                      className="text-action"
                    >
                      Back to log in
                    </button>
                  </p>
                </footer>
              </div>

              {/* SLIDE 3: REGISTER CINEMA (EXHIBITOR) */}
              <div className="auth-slide">
                <span className="editorial-section-tag">Exhibitor Onboarding</span>
                <h1 className="editorial-title">Register theater</h1>
                <p className="editorial-tagline">Onboard your venue and create a manager administrative pass.</p>

                <form onSubmit={handleRegisterCinema} className="quiet-form">
                  <div className="grid-2">
                    <div className="field-block">
                      <label htmlFor="cinema-name">Cinema name</label>
                      <div className="input-container">
                        <input
                          id="cinema-name"
                          type="text"
                          placeholder="e.g. INOX Cinema"
                          value={cinemaData.name}
                          onChange={(e) => setCinemaData({ ...cinemaData, name: e.target.value })}
                          onFocus={() => handleTextInputFocus(cinemaData.name)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>

                    <div className="field-block">
                      <label htmlFor="cinema-domain">Domain slug</label>
                      <div className="input-container">
                        <input
                          id="cinema-domain"
                          type="text"
                          placeholder="e.g. inox"
                          value={cinemaData.domain}
                          onChange={(e) =>
                            setCinemaData({
                              ...cinemaData,
                              domain: e.target.value.toLowerCase().trim(),
                            })
                          }
                          onFocus={() => handleTextInputFocus(cinemaData.domain)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>
                  </div>

                  <div className="grid-2">
                    <div className="field-block">
                      <label htmlFor="cinema-city">City</label>
                      <div className="input-container">
                        <input
                          id="cinema-city"
                          type="text"
                          placeholder="e.g. Pune"
                          value={cinemaData.city}
                          onChange={(e) => setCinemaData({ ...cinemaData, city: e.target.value })}
                          onFocus={() => handleTextInputFocus(cinemaData.city)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>

                    <div className="field-block">
                      <label htmlFor="cinema-address">Address</label>
                      <div className="input-container">
                        <input
                          id="cinema-address"
                          type="text"
                          placeholder="e.g. FC Road"
                          value={cinemaData.address}
                          onChange={(e) => setCinemaData({ ...cinemaData, address: e.target.value })}
                          onFocus={() => handleTextInputFocus(cinemaData.address)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>
                  </div>

                  <div className="grid-2">
                    <div className="field-block">
                      <label htmlFor="cinema-contact-email">Contact email</label>
                      <div className="input-container">
                        <input
                          id="cinema-contact-email"
                          type="email"
                          placeholder="contact@inox.example.com"
                          value={cinemaData.contact_email}
                          onChange={(e) =>
                            setCinemaData({ ...cinemaData, contact_email: e.target.value })
                          }
                          onFocus={() => handleTextInputFocus(cinemaData.contact_email)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>

                    <div className="field-block">
                      <label htmlFor="cinema-contact-phone">Contact phone</label>
                      <div className="input-container">
                        <input
                          id="cinema-contact-phone"
                          type="tel"
                          placeholder="8888888888"
                          value={cinemaData.contact_phone}
                          onChange={(e) =>
                            setCinemaData({ ...cinemaData, contact_phone: e.target.value })
                          }
                          onFocus={() => handleTextInputFocus(cinemaData.contact_phone)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>
                  </div>

                  <div className="section-spacing">
                    <span className="editorial-section-tag">Manager Credentials</span>
                  </div>

                  <div className="grid-2">
                    <div className="field-block">
                      <label htmlFor="cinema-manager-user">Manager username</label>
                      <div className="input-container">
                        <input
                          id="cinema-manager-user"
                          type="text"
                          placeholder="inoxmanager"
                          value={cinemaData.username}
                          onChange={(e) =>
                            setCinemaData({ ...cinemaData, username: e.target.value })
                          }
                          onFocus={() => handleTextInputFocus(cinemaData.username)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>

                    <div className="field-block">
                      <label htmlFor="cinema-manager-email">Manager email</label>
                      <div className="input-container">
                        <input
                          id="cinema-manager-email"
                          type="email"
                          placeholder="inox.admin@example.com"
                          value={cinemaData.email}
                          onChange={(e) =>
                            setCinemaData({ ...cinemaData, email: e.target.value })
                          }
                          onFocus={() => handleTextInputFocus(cinemaData.email)}
                          onBlur={handleInputBlur}
                          required
                        />
                        <span className="focus-line" />
                      </div>
                    </div>
                  </div>

                  <div className="field-block">
                    <div className="field-label-row">
                      <label htmlFor="cinema-manager-pwd">Manager password</label>
                      <button
                        type="button"
                        className="text-toggle-btn"
                        onClick={handlePasswordToggle}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div className="input-container">
                      <input
                        id="cinema-manager-pwd"
                        type={showPassword ? 'text' : 'password'}
                        value={cinemaData.password}
                        onChange={(e) =>
                          setCinemaData({ ...cinemaData, password: e.target.value })
                        }
                        onFocus={handlePasswordFocus}
                        onBlur={handleInputBlur}
                        required
                      />
                      <span className="focus-line" />
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className="editorial-submit">
                    {loading ? (
                      <>
                        <span className="film-ticker-dot" />
                        <span>Onboarding venue…</span>
                      </>
                    ) : (
                      'Enroll theater & manager'
                    )}
                  </button>
                </form>

                <footer className="form-footnotes">
                  <p className="footnote-line">
                    Already enrolled?{' '}
                    <button
                      type="button"
                      onClick={() => switchView('sign_in')}
                      className="text-action"
                    >
                      Back to log in
                    </button>
                  </p>
                </footer>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
};
