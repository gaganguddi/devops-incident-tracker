import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { incidentApi } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { NEXT_ACTION } from '../constants';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import { EmptyState, ErrorBanner, Spinner } from '../components/Feedback';
import Timeline from '../components/Timeline';
import { formatDateTime, formatDuration, timeAgo } from '../utils/format';
import { canDeleteIncident } from '../utils/permissions';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [incident, setIncident] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load the incident and its timeline together.
  const load = useCallback(
    async (signal) => {
      try {
        const [incidentResult, activityResult] = await Promise.all([
          incidentApi.get(id, signal),
          incidentApi.activity(id, signal),
        ]);
        setIncident(incidentResult.data);
        setActivity(activityResult.data);
        setLoadError(null);
      } catch (error) {
        if (error.name !== 'AbortError') setLoadError(error);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Runs a change (status, comment), then reloads. Returns true if it worked.
  async function runAction(action) {
    setBusy(true);
    setActionError('');
    try {
      await action();
      await load();
      return true;
    } catch (error) {
      setActionError(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deleteIncident() {
    if (!window.confirm(`Delete "${incident.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await incidentApi.remove(id);
      navigate('/', { state: { notice: `Incident "${incident.title}" deleted.` } });
    } catch (error) {
      setActionError(error.message);
      setBusy(false);
    }
  }

  if (loadError?.status === 404 || loadError?.status === 400) {
    return (
      <EmptyState title="This incident does not exist. It may have been deleted.">
        <Link to="/" className="btn">Back to incidents</Link>
      </EmptyState>
    );
  }
  if (loadError) return <ErrorBanner message={loadError.message} onRetry={() => load()} />;
  if (!incident) return <Spinner label="Loading incident…" />;

  const next = NEXT_ACTION[incident.status];
  const openFor = incident.resolvedAt
    ? `Resolved in ${formatDuration(new Date(incident.resolvedAt) - new Date(incident.createdAt))}`
    : `Open for ${formatDuration(Date.now() - new Date(incident.createdAt))}`;

  return (
    <div className="stack">
      <Link to="/" className="back-link">← Back to incidents</Link>

      <div className="detail-header">
        <div className="detail-heading">
          <div className="badge-row">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            <span className="muted">{openFor}</span>
          </div>
          <h1 className="page-title">{incident.title}</h1>
          <p className="page-subtitle">
            <code className="service-tag">{incident.service}</code> · Reported by {incident.reportedBy?.name ?? 'unknown'}{' '}
            <span title={formatDateTime(incident.createdAt)}>{timeAgo(incident.createdAt)}</span>
          </p>
        </div>
        <div className="detail-actions">
          <button
            type="button"
            className={`btn ${next.className}`}
            disabled={busy}
            onClick={() => runAction(() => incidentApi.update(id, { status: next.to }))}
          >
            {next.label}
          </button>
          <Link to={`/incidents/${id}/edit`} className="btn">Edit</Link>
          {canDeleteIncident(user, incident) && (
            <button type="button" className="btn btn-danger" disabled={busy} onClick={deleteIncident}>Delete</button>
          )}
        </div>
      </div>

      <ErrorBanner message={actionError} />

      <div className="detail-grid">
        <div className="stack">
          <section className="card section">
            <h2 className="section-title">Description</h2>
            <p className="description">{incident.description || <span className="muted">No description.</span>}</p>
          </section>
          <Timeline
            entries={activity}
            busy={busy}
            onComment={(message) => runAction(() => incidentApi.comment(id, message))}
          />
        </div>

        <aside className="card section details-panel" aria-label="Details">
          <h2 className="section-title">Details</h2>
          <dl className="details">
            <dt>Assignee</dt>
            <dd>{incident.assignee?.name ?? <span className="muted">Unassigned</span>}</dd>
            <dt>Reported by</dt>
            <dd>{incident.reportedBy?.name ?? '—'}</dd>
            <dt>Service</dt>
            <dd>{incident.service}</dd>
            <dt>Created</dt>
            <dd>{formatDateTime(incident.createdAt)}</dd>
            <dt>Last updated</dt>
            <dd>{formatDateTime(incident.updatedAt)}</dd>
            <dt>Resolved</dt>
            <dd>{incident.resolvedAt ? formatDateTime(incident.resolvedAt) : <span className="muted">Not yet</span>}</dd>
          </dl>
        </aside>
      </div>
    </div>
  );
}
