export default function StatsCards({ stats, onShowMine }) {
  const cards = [
    { label: 'Total incidents', value: stats?.total },
    { label: 'Open', value: stats?.byStatus.Open, tone: 'open' },
    { label: 'In progress', value: stats?.byStatus['In Progress'], tone: 'progress' },
    { label: 'Resolved', value: stats?.byStatus.Resolved, tone: 'resolved' },
    { label: 'Active critical', value: stats?.activeCritical, tone: 'critical' },
    { label: 'Assigned to me', value: stats?.assignedToMe, tone: 'mine', onClick: onShowMine },
    {
      label: 'Avg. time to resolve',
      value: stats && (stats.avgResolutionHours == null ? '—' : `${stats.avgResolutionHours} h`),
    },
  ];

  return (
    <section className="stats" aria-label="Summary">
      {cards.map(({ label, value, tone, onClick }) => {
        const content = (
          <>
            <span className="stat-label">{label}</span>
            <span className="stat-value">{value ?? '–'}</span>
          </>
        );
        const className = `stat-card ${tone ? `stat-${tone}` : ''}`;
        return onClick ? (
          <button key={label} type="button" className={`${className} stat-button`} onClick={onClick}
            title="Show incidents assigned to me">
            {content}
          </button>
        ) : (
          <div key={label} className={className}>{content}</div>
        );
      })}
    </section>
  );
}
