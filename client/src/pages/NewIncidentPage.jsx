import { Link, useNavigate } from 'react-router-dom';
import { incidentApi } from '../api/client';
import IncidentForm from '../components/IncidentForm';

export default function NewIncidentPage() {
  const navigate = useNavigate();

  async function createIncident(values) {
    const { data } = await incidentApi.create(values);
    navigate('/', { state: { notice: `Incident "${data.title}" reported.` } });
  }

  return (
    <div className="stack narrow">
      <Link to="/" className="back-link">← Back to incidents</Link>
      <div>
        <h1 className="page-title">Report an incident</h1>
        <p className="page-subtitle">New incidents start as Open. Fields marked * are required.</p>
      </div>
      <IncidentForm submitLabel="Report incident" onSubmit={createIncident} />
    </div>
  );
}
