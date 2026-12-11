import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { incidentApi } from '../api/client';
import { PAGE_SIZE } from '../constants';
import { useDebounce } from '../hooks/useDebounce';
import StatsCards from '../components/StatsCards';
import IncidentFilters from '../components/IncidentFilters';
import IncidentTable from '../components/IncidentTable';
import Pagination from '../components/Pagination';
import { EmptyState, ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { RefreshIcon } from '../components/Icons';
import { formatTime } from '../utils/format';

const DEFAULT_FILTERS = { status: '', severity: '', assignee: '', sort: 'newest' };
const AUTO_REFRESH_MS = 30_000;

export default function IncidentsPage() {
  const location = useLocation();
  const navigate = useNavigate();

  // A message passed from other pages, e.g. "Incident reported."
  const [notice] = useState(location.state?.notice ?? '');

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const search = useDebounce(searchInput.trim());
  const [page, setPage] = useState(1);

  const [list, setList] = useState(null); // { data, pagination }
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0); // bump to reload list + stats
  const backgroundRefresh = useRef(false); // true for auto-refresh: reload without dimming the table

  // Remove the notice from browser history, so a page refresh does not show it again.
  useEffect(() => {
    if (location.state?.notice) navigate('.', { replace: true, state: null });
  }, [location.state, navigate]);

  // Load the incident list whenever filters, search or page change.
  useEffect(() => {
    const controller = new AbortController();
    if (!backgroundRefresh.current) setLoading(true);
    backgroundRefresh.current = false;
    setLoadError('');

    incidentApi
      .list({ ...filters, search, page, limit: PAGE_SIZE }, controller.signal)
      .then((result) => {
        // If the last item of a page was deleted, step back one page.
        if (result.data.length === 0 && page > 1) setPage(page - 1);
        else {
          setList(result);
          setLastUpdated(new Date());
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    // If the inputs change before the answer arrives, cancel the old request.
    return () => controller.abort();
  }, [filters, search, page, refreshKey]);

  // Load the dashboard numbers. They change only when data changes.
  useEffect(() => {
    const controller = new AbortController();
    incidentApi
      .stats(controller.signal)
      .then((result) => setStats(result.data))
      .catch(() => {
        /* The list shows the error; the cards just show "–". */
      });
    return () => controller.abort();
  }, [refreshKey]);

  // Auto-refresh every 30 s while the tab is visible, so new incidents appear on their own.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      backgroundRefresh.current = true;
      setRefreshKey((key) => key + 1);
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const reload = () => setRefreshKey((key) => key + 1);

  function changeFilter(name, value) {
    setFilters((previous) => ({ ...previous, [name]: value }));
    setPage(1);
  }

  function changeSearch(value) {
    setSearchInput(value);
    setPage(1);
  }

  function clearFilters() {
    setFilters(DEFAULT_FILTERS);
    setSearchInput('');
    setPage(1);
  }

  async function changeStatus(incident, nextStatus) {
    setBusyId(incident._id);
    setActionError('');
    try {
      await incidentApi.update(incident._id, { status: nextStatus });
      reload();
    } catch (error) {
      setActionError(`Could not update "${incident.title}": ${error.message}`);
    } finally {
      setBusyId(null);
    }
  }

  async function deleteIncident(incident) {
    if (!window.confirm(`Delete "${incident.title}"? This cannot be undone.`)) return;
    setBusyId(incident._id);
    setActionError('');
    try {
      await incidentApi.remove(incident._id);
      reload();
    } catch (error) {
      setActionError(`Could not delete "${incident.title}": ${error.message}`);
    } finally {
      setBusyId(null);
    }
  }

  const hasFilters = Boolean(filters.status || filters.severity || filters.assignee || search);

  function renderList() {
    if (loadError) return <ErrorBanner message={loadError} onRetry={reload} />;
    if (!list) return <Spinner label="Loading incidents…" />;
    if (list.data.length === 0) {
      return hasFilters ? (
        <EmptyState title="No incidents match your filters.">
          <button type="button" className="btn" onClick={clearFilters}>Clear filters</button>
        </EmptyState>
      ) : (
        <EmptyState title="No incidents yet. All systems normal.">
          <Link to="/incidents/new" className="btn btn-primary">Report the first incident</Link>
        </EmptyState>
      );
    }
    return (
      <div className={loading ? 'is-refreshing' : ''} aria-busy={loading}>
        <IncidentTable
          incidents={list.data}
          busyId={busyId}
          onStatusChange={changeStatus}
          onDelete={deleteIncident}
        />
        <Pagination pagination={list.pagination} onPageChange={setPage} />
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">Log, assign and track outages across your services.</p>
        </div>
        <div className="refresh-info">
          {lastUpdated && <span className="muted">Updated {formatTime(lastUpdated)} · auto-refresh 30 s</span>}
          <button type="button" className="btn btn-small" onClick={reload} aria-label="Refresh now">
            <RefreshIcon /> Refresh
          </button>
        </div>
      </div>

      <SuccessBanner message={notice} />
      <StatsCards stats={stats} onShowMine={() => changeFilter('assignee', 'me')} />
      <IncidentFilters
        search={searchInput}
        status={filters.status}
        severity={filters.severity}
        assignee={filters.assignee}
        sort={filters.sort}
        onSearchChange={changeSearch}
        onFilterChange={changeFilter}
      />
      <ErrorBanner message={actionError} />
      {renderList()}
    </div>
  );
}
