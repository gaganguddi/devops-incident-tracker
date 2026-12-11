// Mirrors the server rule in deleteIncident: admins, or the person who reported it.
// The server still enforces this; the UI only hides buttons that would fail.
export function canDeleteIncident(user, incident) {
  if (!user || !incident) return false;
  return user.role === 'admin' || incident.reportedBy?._id === user._id;
}
