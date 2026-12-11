// "In Progress" -> "in-progress", used to pick the badge colour in CSS.
const toClassName = (value) => value.toLowerCase().replace(/\s+/g, '-');

export function SeverityBadge({ severity }) {
  return <span className={`badge sev-${toClassName(severity)}`}>{severity}</span>;
}

export function StatusBadge({ status }) {
  return <span className={`badge status-${toClassName(status)}`}>{status}</span>;
}
