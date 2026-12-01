// All settings here are public. Never put guest data, PINs or secrets in this file.
export const config = Object.freeze({
  couple: 'Maya & Benjamin',
  fullNames: 'Maya Marangoni & Benjamin Hogan',
  weddingDate: '2028-05-06',
  weddingDateLabel: 'May 6, 2028',
  mainWebsiteUrl: 'https://hogan2028.com',
  rsvpWebsiteUrl: 'https://rsvp.hogan2028.com',
  apiEndpoint: 'https://script.google.com/macros/s/AKfycbzT-07eFJNE16NLxjFN9bo-OsqQWFD-cO6RRScKc97Kp1nQNRMzaC3ns1PTpbFIyvr1oA/exec',
  requestTimeoutMs: 15000,
  // Leave unset. The backend decides whether RSVPs are open, including admin overrides.
  rsvpDeadline: null,
});
