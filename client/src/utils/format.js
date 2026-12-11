const UNITS = [
  { limit: 60, divisor: 1, unit: 's' },
  { limit: 3600, divisor: 60, unit: 'min' },
  { limit: 86400, divisor: 3600, unit: 'h' },
  { limit: Infinity, divisor: 86400, unit: 'd' },
];

// "2026-12-11T10:00:00Z" -> "3 h ago"
export function timeAgo(dateString, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - new Date(dateString).getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const { divisor, unit } = UNITS.find(({ limit }) => seconds < limit);
  return `${Math.floor(seconds / divisor)} ${unit} ago`;
}

export function formatDateTime(dateString) {
  return new Date(dateString).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatTime(date) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// 12_600_000 -> "3 h 30 min"
export function formatDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${mins} min`;
  return `${mins} min`;
}

// One timeline entry -> the sentence shown after the person's name.
export function describeActivity({ type, from, to, message }) {
  switch (type) {
    case 'created':
      return 'reported this incident';
    case 'status_changed':
      return `changed status from ${from} to ${to}`;
    case 'severity_changed':
      return `changed severity from ${from} to ${to}`;
    case 'assigned':
      if (to === 'Unassigned') return `unassigned ${from}`;
      if (from === 'Unassigned') return `assigned this to ${to}`;
      return `reassigned this from ${from} to ${to}`;
    case 'edited':
      return message.charAt(0).toLowerCase() + message.slice(1);
    case 'comment':
      return 'commented';
    default:
      return 'made a change';
  }
}
