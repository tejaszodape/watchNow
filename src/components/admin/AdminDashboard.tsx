import React, { useEffect, useState } from 'react';
import { cinemaApi } from '../../services/cinemaApi';
import type { Cinema } from '../../types/cinema';
import type { AuthUser } from '../../types/auth';
import { TopNavbar } from '../common/TopNavbar';
import { useToast } from '../../context/ToastContext';

interface AdminDashboardProps {
  user: AuthUser;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onLogout }) => {
  const toast = useToast();
  const [cinemas, setCinemas] = useState<Cinema[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [operatingId, setOperatingId] = useState<string | number | null>(null);

  // Load Cinemas from Backend
  const fetchCinemas = async () => {
    setLoading(true);
    try {
      const data = await cinemaApi.getAllCinemas();
      setCinemas(Array.isArray(data) ? data : []);
    } catch {
      // In case server is offline, fallback demo cinemas
      setCinemas([
        {
          id: 1,
          name: 'INOX Cinema',
          domain: 'inox',
          address: 'FC Road, Shivaji Nagar',
          city: 'Pune',
          contact_email: 'contact@inox.example.com',
          contact_phone: '8888888888',
          status: 'PENDING',
          created_at: '2026-10-24',
        },
        {
          id: 2,
          name: 'PVR Icon Pavilion',
          domain: 'pvr',
          address: 'Senapati Bapat Road',
          city: 'Pune',
          contact_email: 'admin@pvr.example.com',
          contact_phone: '9999999999',
          status: 'APPROVED',
          created_at: '2026-10-20',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCinemas();
  }, []);

  const handleApprove = async (id: string | number, name: string) => {
    setOperatingId(id);
    setActionNotice(null);
    try {
      await cinemaApi.approveCinema(id);
      setCinemas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'APPROVED', is_approved: true } : c))
      );
      const msg = `Cinema "${name}" approved successfully! Tenant schema initialized.`;
      setActionNotice({ type: 'success', text: msg });
      toast.success(msg, 'Cinema Approved');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `Failed to approve cinema "${name}".`;
      setActionNotice({ type: 'error', text: msg });
      toast.error(msg, 'Approval Failed');
    } finally {
      setOperatingId(null);
    }
  };

  const handleReject = async (id: string | number, name: string) => {
    setOperatingId(id);
    setActionNotice(null);
    try {
      await cinemaApi.rejectCinema(id);
      setCinemas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'REJECTED' } : c))
      );
      const msg = `Cinema request for "${name}" rejected.`;
      setActionNotice({ type: 'success', text: msg });
      toast.warning(msg, 'Registration Rejected');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `Failed to reject cinema "${name}".`;
      setActionNotice({ type: 'error', text: msg });
      toast.error(msg, 'Rejection Failed');
    } finally {
      setOperatingId(null);
    }
  };

  const handleDelete = async (id: string | number, name: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete cinema "${name}"?`)) return;
    setOperatingId(id);
    setActionNotice(null);
    try {
      await cinemaApi.deleteCinema(id);
      setCinemas((prev) => prev.filter((c) => c.id !== id));
      const msg = `Cinema "${name}" has been permanently deleted.`;
      setActionNotice({ type: 'success', text: msg });
      toast.info(msg, 'Cinema Deleted');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `Failed to delete cinema "${name}".`;
      setActionNotice({ type: 'error', text: msg });
      toast.error(msg, 'Delete Failed');
    } finally {
      setOperatingId(null);
    }
  };

  // Filter calculations
  const pendingCount = cinemas.filter((c) => c.status === 'PENDING').length;
  const approvedCount = cinemas.filter((c) => c.status === 'APPROVED' || c.status === 'ACTIVE').length;
  const rejectedCount = cinemas.filter((c) => c.status === 'REJECTED').length;

  const filteredCinemas = cinemas.filter((c) => {
    const matchesFilter =
      filter === 'ALL' ||
      (filter === 'PENDING' && c.status === 'PENDING') ||
      (filter === 'APPROVED' && (c.status === 'APPROVED' || c.status === 'ACTIVE')) ||
      (filter === 'REJECTED' && c.status === 'REJECTED');

    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.domain.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  return (
    <div className="console-wrapper">
      <TopNavbar user={user} onLogout={onLogout} contextTitle="Super Admin Console" />

      <main className="console-body">
        {/* Masthead Header */}
        <section className="console-masthead">
          <div className="masthead-title-col">
            <span className="editorial-section-tag">Platform Administration</span>
            <h1 className="editorial-title">Cinema Approvals & Network</h1>
            <p className="editorial-tagline">
              Review exhibitor onboarding requests, approve tenant schemas, and manage partner theaters.
            </p>
          </div>

          <div className="stats-row">
            <div className="stat-box">
              <span className="stat-num">{cinemas.length}</span>
              <span className="stat-label">Total Theaters</span>
            </div>
            <div className="stat-box highlight">
              <span className="stat-num">{pendingCount}</span>
              <span className="stat-label">Pending Requests</span>
            </div>
            <div className="stat-box">
              <span className="stat-num">{approvedCount}</span>
              <span className="stat-label">Active Venues</span>
            </div>
          </div>
        </section>

        {/* Notices */}
        {actionNotice && (
          <div className={`editorial-${actionNotice.type}`}>
            {actionNotice.text}
          </div>
        )}

        {/* Controls: Filter Pills & Search */}
        <div className="console-controls-bar">
          <div className="filter-pill-group">
            <button
              className={`filter-pill ${filter === 'PENDING' ? 'active' : ''}`}
              onClick={() => setFilter('PENDING')}
            >
              Pending Requests ({pendingCount})
            </button>
            <button
              className={`filter-pill ${filter === 'APPROVED' ? 'active' : ''}`}
              onClick={() => setFilter('APPROVED')}
            >
              Approved ({approvedCount})
            </button>
            <button
              className={`filter-pill ${filter === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              All Cinemas ({cinemas.length})
            </button>
            <button
              className={`filter-pill ${filter === 'REJECTED' ? 'active' : ''}`}
              onClick={() => setFilter('REJECTED')}
            >
              Rejected ({rejectedCount})
            </button>
          </div>

          <div className="search-box">
            <input
              type="text"
              placeholder="Search by name, city, or domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Cinema List */}
        {loading ? (
          <div className="empty-state-box">
            <span className="film-ticker-dot" /> Loading cinema venues…
          </div>
        ) : filteredCinemas.length === 0 ? (
          <div className="empty-state-box">
            <p className="empty-title">No cinema requests found</p>
            <p className="empty-desc">
              {filter === 'PENDING'
                ? 'All pending cinema exhibitor applications have been processed.'
                : 'No theaters match your current filter criteria.'}
            </p>
          </div>
        ) : (
          <div className="cinema-cards-grid">
            {filteredCinemas.map((cinema) => {
              const isOperating = operatingId === cinema.id;
              const isPending = cinema.status === 'PENDING';
              const isApproved = cinema.status === 'APPROVED' || cinema.status === 'ACTIVE';

              return (
                <div key={cinema.id} className="cinema-entry-card">
                  <div className="card-top-header">
                    <div className="cinema-brand-col">
                      <h3 className="cinema-venue-name">{cinema.name}</h3>
                      <span className="cinema-domain-slug">
                        Domain: <code>{cinema.domain}</code>
                      </span>
                    </div>

                    <span
                      className={`status-badge ${
                        isApproved ? 'badge-approved' : isPending ? 'badge-pending' : 'badge-rejected'
                      }`}
                    >
                      {cinema.status || 'PENDING'}
                    </span>
                  </div>

                  <div className="cinema-details-specs">
                    <div className="spec-row">
                      <span className="spec-title">Location:</span>
                      <span className="spec-detail">{cinema.address}, {cinema.city}</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-title">Official Email:</span>
                      <span className="spec-detail">{cinema.contact_email}</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-title">Phone:</span>
                      <span className="spec-detail">{cinema.contact_phone}</span>
                    </div>
                  </div>

                  <div className="card-actions-bar">
                    {isPending && (
                      <>
                        <button
                          onClick={() => handleApprove(cinema.id, cinema.name)}
                          disabled={isOperating}
                          className="btn-approve"
                        >
                          {isOperating ? 'Processing…' : 'Approve Venue'}
                        </button>
                        <button
                          onClick={() => handleReject(cinema.id, cinema.name)}
                          disabled={isOperating}
                          className="btn-reject"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {isApproved && (
                      <span className="verified-stamp">✓ Verified & Live on Network</span>
                    )}

                    <button
                      onClick={() => handleDelete(cinema.id, cinema.name)}
                      disabled={isOperating}
                      className="btn-delete-quiet"
                      title="Delete Cinema"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
