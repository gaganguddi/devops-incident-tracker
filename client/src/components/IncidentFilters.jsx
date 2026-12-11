import { SEVERITIES, SORT_OPTIONS, STATUSES } from '../constants';

export default function IncidentFilters({ search, status, severity, assignee, sort, onSearchChange, onFilterChange }) {
  const select = (name, label, value, options) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="input" value={value} onChange={(event) => onFilterChange(name, event.target.value)}>
        {options.map(({ value: optionValue, label: optionLabel }) => (
          <option key={optionValue} value={optionValue}>{optionLabel}</option>
        ))}
      </select>
    </label>
  );
  const toOptions = (values) => values.map((value) => ({ value, label: value }));

  return (
    <section className="filters card" aria-label="Filters">
      <label className="field field-grow">
        <span className="field-label">Search</span>
        <input
          type="search"
          className="input"
          placeholder="Title, service or assignee…"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
      {select('status', 'Status', status, [{ value: '', label: 'All statuses' }, ...toOptions(STATUSES)])}
      {select('severity', 'Severity', severity, [{ value: '', label: 'All severities' }, ...toOptions(SEVERITIES)])}
      {select('assignee', 'Assignee', assignee, [
        { value: '', label: 'Everyone' },
        { value: 'me', label: 'Assigned to me' },
        { value: 'unassigned', label: 'Unassigned' },
      ])}
      {select('sort', 'Sort', sort, SORT_OPTIONS)}
    </section>
  );
}
