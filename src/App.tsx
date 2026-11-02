import { useState, useEffect, useCallback } from 'react';
import { AuthPage } from './components/AuthPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { TenantDashboard } from './components/tenant/TenantDashboard';
import { UserDashboard } from './components/UserDashboard';
import { authApi } from './services/api';
import type { AuthUser } from './types/auth';
import { useToast } from './context/ToastContext';

function App() {
  const toast = useToast();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    return authApi.getCurrentUser();
  });

  const handleAuthSuccess = (user: AuthUser) => {
    setCurrentUser(user);
  };

  const handleLogout = useCallback((reason?: string) => {
    authApi.logout();
    setCurrentUser(null);
    if (reason) {
      toast.warning(reason, 'Session Expired');
    } else {
      toast.info('Signed out of WatchNow.', 'Signed Out');
    }
  }, [toast]);

  // Handle global 401 Unauthorized events from any API
  useEffect(() => {
    const handleUnauthorized = () => {
      handleLogout('Your session has expired. Please sign in again.');
    };
    window.addEventListener('watchnow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('watchnow:unauthorized', handleUnauthorized);
  }, [handleLogout]);

  const isCinemaManager =
    currentUser?.role?.toUpperCase() === 'TENANT_ADMIN' ||
    currentUser?.role?.toUpperCase().includes('CINEMA') ||
    currentUser?.role?.toUpperCase().includes('TENANT') ||
    currentUser?.username?.includes('manager') ||
    !!currentUser?.tenant_schema;

  const isSuperAdmin =
    !isCinemaManager &&
    (currentUser?.is_superuser ||
      currentUser?.username === 'admin' ||
      currentUser?.role?.toUpperCase() === 'SUPER_ADMIN' ||
      currentUser?.role?.toUpperCase() === 'PLATFORM_ADMIN' ||
      currentUser?.role?.toUpperCase() === 'ADMIN');

  return (
    <div className="app-root">
      {currentUser ? (
        isSuperAdmin ? (
          <AdminDashboard user={currentUser} onLogout={handleLogout} />
        ) : isCinemaManager ? (
          <TenantDashboard user={currentUser} onLogout={handleLogout} />
        ) : (
          <UserDashboard user={currentUser} onLogout={handleLogout} />
        )
      ) : (
        <AuthPage onSuccess={handleAuthSuccess} />
      )}
    </div>
  );
}

export default App;
