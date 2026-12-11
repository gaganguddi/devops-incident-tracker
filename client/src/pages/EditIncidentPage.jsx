import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { incidentApi } from '../api/client';
import IncidentForm from '../components/IncidentForm';
import { EmptyState, ErrorBanner, Spinner } from '../components/Feedback';
import { formatDateTime } from '../utils/format';

export default function EditIncidentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    incidentApi
      .get(id, controller.signal)
      .then((result) => setIncident(result.data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      });
    return () => controller.abort();
  }, [id]);

  async function updateIncident(values) {
    await incidentApi.update(id, values);
    navigate(`/incidents/${id}`);
  }

  function renderContent() {
    if (error?.status === 404 || error?.status === 400) {
      return (
        <EmptyState title="This incident does not exist. It may have been deleted.">
          <Link to="/" className="btn">Back to incidents</Link>
        </EmptyState>
      );
    }
    if (error) return <ErrorBanner message={error.message} />;
    if (!incident) return <Spinner label="Loading incident…" />;

    const { title, service, severity, description, status } = incident;
    return (
      <>
        <p className="page-subtitle">Reported {formatDateTime(incident.createdAt)}</p>
        <IncidentForm
          initialValues={{ title, service, severity, description, status, assignee: incident.assignee?._id ?? '' }}
          currentStatus={status}
          submitLabel="Save changes"
          cancelTo={`/incidents/${id}`}
          onSubmit={updateIncident}
        />
      </>
    );
  }

  return (
    <div className="stack narrow">
      <Link to={`/incidents/${id}`} className="back-link">← Back to incident</Link>
      <h1 className="page-title">Edit incident</h1>
      {renderContent()}
    </div>
  );
}
