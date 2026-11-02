import React, { useState } from 'react';
import { WatchNowLogo } from '../WatchNowLogo';
import { InteractiveAvatar } from '../InteractiveAvatar';
import type { AuthUser } from '../../types/auth';

interface TopNavbarProps {
  user: AuthUser;
  onLogout: () => void;
  contextTitle?: string;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ user, onLogout, contextTitle }) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const isAdmin =
    user.is_superuser || user.username === 'admin' || user.role?.toUpperCase().includes('ADMIN');
  const isCinemaManager =
    user.role?.toUpperCase().includes('CINEMA') || user.username?.includes('manager');

  const roleBadge = isAdmin
    ? 'PLATFORM ADMIN'
    : isCinemaManager
    ? `EXHIBITOR • ${user.domain?.toUpperCase() || 'INOX'}`
    : 'VERIFIED VIEWER';

  return (
    <header className="console-nav">
      <div className="nav-left">
        <WatchNowLogo size={24} />
        <span className="nav-divider">/</span>
        <span className="nav-context-tag">
          {contextTitle || (isAdmin ? 'Admin Console' : 'Exhibitor Portal')}
        </span>
      </div>

      <div className="nav-right">
        <span className="role-pill-badge">{roleBadge}</span>

        {/* Profile Dropdown with Gojo Mini Avatar */}
        <div className="profile-menu-container">
          <button
            type="button"
            className="profile-trigger-btn"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            title="Account details"
          >
            <div className="mini-gojo-avatar">
              <InteractiveAvatar state="idle" size={32} />
            </div>
            <span className="profile-user-name">{user.username}</span>
          </button>

          {showProfileMenu && (
            <div className="profile-dropdown-card">
              <div className="dropdown-user-info">
                <span className="dropdown-role">{roleBadge}</span>
                <p className="dropdown-name">{user.username}</p>
                <p className="dropdown-email">{user.email || 'Authenticated Session'}</p>
                {user.tenant_schema && (
                  <p className="dropdown-schema">
                    Schema: <code>{user.tenant_schema}</code>
                  </p>
                )}
              </div>
              <div className="dropdown-divider" />
              <button onClick={onLogout} className="dropdown-signout-btn">
                Sign Out
              </button>
            </div>
          )}
        </div>

        {/* Direct Sign Out Button */}
        <button onClick={onLogout} className="nav-signout-btn">
          Sign Out
        </button>
      </div>
    </header>
  );
};
