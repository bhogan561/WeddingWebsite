const messages = {
  INVALID_INVITATION: 'We couldn’t find a matching invitation. Please check your first and last name or contact Maya and Benjamin for assistance.',
  SESSION_EXPIRED: 'Your invitation session has expired. Please verify your invitation again to continue.',
  RSVP_CLOSED: 'Online RSVPs are currently closed. Please contact Maya and Benjamin if you need assistance.',
  NETWORK: 'We couldn’t reach the RSVP service. Please check your connection and try again.',
  TIMEOUT: 'The RSVP service took too long to reply. Your response may not have been saved. Please try again.',
  SAVE_FAILED: 'We couldn’t confirm that your RSVP was saved. Your answers are still here. Please try again.',
  RATE_LIMITED: 'There have been too many attempts. Please wait a little while before trying again.',
  NOT_CONFIGURED: 'Online RSVPs aren’t available just yet. Please check back soon.',
  INVALID_RESPONSE: 'The RSVP service returned an unexpected response. Please try again later.',
  SERVER_ERROR: 'The RSVP service is temporarily unavailable. Please try again in a little while.',
  INVALID_REQUEST: 'The RSVP service could not accept these details. Please review your answers and try again.',
};

export class ApiError extends Error {
  constructor(code) {
    super(messages[code] ?? messages.SERVER_ERROR);
    this.name = 'ApiError';
    this.code = Object.hasOwn(messages, code) ? code : 'SERVER_ERROR';
  }
}
