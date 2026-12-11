import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { NEXT_ACTION } from '../constants';
import { formatDateTime, timeAgo } from '../utils/format';
import { canDeleteIncident } from '../utils/permissions';
import { SeverityBadge, StatusBadge } from './Badge';

export default function IncidentTable({ incidents, busyId, onStatusChange, onDelete }) {
  const { user } = useAuth();

  return (
    <section className="card table-wrap" aria-label="Incident list">
      <table className="table">
        <thead>
          <tr>
            <th scope="col" style={{ width: '33%' }}>Incident</th>
            <th scope="col" style={{ width: '10%' }}>Severity</th>
            <th scope="col" style={{ width: '12%' }}>Status</th>
            <th scope="col" style={{ width: '13%' }}>Assignee</th>
            <th scope="col" style={{ width: '10%' }}>Reported</th>
            <th scope="col" style={{ width: '22%' }} className="align-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => {
            const next = NEXT_ACTION[incident.status];
            const busy = busyId === incident._id;
            const isMine = incident.assignee?._id === user._id;
            return (
              <tr key={incident._id}>
                <th scope="row" className="cell-title">
                  <Link to={`/incidents/${incident._id}`} className="incident-link">{incident.title}</Link>
                  <div className="incident-service">{incident.service}</div>
                </th>
                <td><SeverityBadge severity={incident.severity} /></td>
                <td><StatusBadge status={incident.status} /></td>
                <td className={incident.assignee ? '' : 'muted'}>
                  {incident.assignee?.name ?? 'Unassigned'}
                  {isMine && <span className="you-tag">you</span>}
                </td>
                <td className="muted" title={formatDateTime(incident.createdAt)}>{timeAgo(incident.createdAt)}</td>
                <td className="align-right">
                  <div className="row-actions">
                    <button
                      type="button"
                      className={`btn btn-small ${next.className}`}
                      disabled={busy}
                      onClick={() => onStatusChange(incident, next.to)}
                    >
                      {busy ? 'Saving…' : next.label}
                    </button>
                    <Link to={`/incidents/${incident._id}/edit`} className="btn btn-small">Edit</Link>
                    {canDeleteIncident(user, incident) && (
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        disabled={busy}
                        onClick={() => onDelete(incident)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
