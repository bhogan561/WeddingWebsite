// All settings here are public. Never put guest data, PINs or secrets in this file.
export const config = Object.freeze({
  couple: 'Maya & Benjamin',
  fullNames: 'Maya Marangoni & Benjamin Hogan',
  weddingDate: '2028-05-06',
  weddingDateLabel: 'May 6, 2028',
  mainWebsiteUrl: 'https://hogan2028.com',
  rsvpWebsiteUrl: 'https://rsvp.hogan2028.com',
  apiEndpoint: '', // Future public HTTPS Apps Script /exec URL; leave blank until coordinated.
  requestTimeoutMs: 15000,
  // Optional ISO 8601 instant WITH timezone, once confirmed. Backend remains authoritative.
  rsvpDeadline: null,
});
