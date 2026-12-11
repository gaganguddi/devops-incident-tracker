// Must match server/src/constants/incident.js
export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved'];

export const STATUS_TRANSITIONS = {
  Open: ['In Progress', 'Resolved'],
  'In Progress': ['Open', 'Resolved'],
  Resolved: ['Open'],
};

// The one-click "next step" button shown for each status in the list.
export const NEXT_ACTION = {
  Open: { label: 'Start work', to: 'In Progress', className: 'btn-start' },
  'In Progress': { label: 'Resolve', to: 'Resolved', className: 'btn-resolve' },
  Resolved: { label: 'Reopen', to: 'Open', className: 'btn-reopen' },
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently updated' },
];

export const PAGE_SIZE = 10;
