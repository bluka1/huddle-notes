// ISO 8601 UTC without milliseconds, e.g. "2026-12-12T09:30:00Z".
function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Meeting on Dec 12, 2026, 10:15" in the server's local time.
function defaultMeetingTitle(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `Meeting on ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}, ${hh}:${mm}`;
}

module.exports = { nowIso, defaultMeetingTitle };
