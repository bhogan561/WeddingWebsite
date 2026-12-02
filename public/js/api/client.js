import { ApiError } from './errors.js';
import { createTransport } from './transport.js';

function isInstant(value) {
  return typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}

function validInvitation(data) {
  return data && typeof data.invitationId === 'string' && data.invitationId.length > 0 &&
    typeof data.rsvpOpen === 'boolean' && (data.rsvpDeadline === null || isInstant(data.rsvpDeadline)) &&
    (data.confirmationEmail == null || typeof data.confirmationEmail === 'string') &&
    Array.isArray(data.attendees) && data.attendees.length > 0 && data.attendees.length <= 50 &&
    new Set(data.attendees.map(a => a?.id)).size === data.attendees.length &&
    data.attendees.every(a => a && typeof a.id === 'string' && a.id.length > 0 &&
      typeof a.displayName === 'string' && a.displayName.trim() && typeof a.requiresName === 'boolean' &&
      (a.response == null || (['accept', 'decline'].includes(a.response.attendance) &&
        (a.response.guestName == null || typeof a.response.guestName === 'string') &&
        (a.response.dietaryRestrictions == null || typeof a.response.dietaryRestrictions === 'string'))));
}

export function createApiClient(request, now = () => Date.now()) {
  let session = null;
  let submitting = false;
  function clearSession() { session = null; }
  function token() {
    if (!session || now() >= Date.parse(session.expiresAt)) {
      clearSession();
      throw new ApiError('SESSION_EXPIRED');
    }
    return session.token;
  }
  async function authorized(action, payload) {
    try { return await request(action, { ...payload, sessionToken: token() }); }
    catch (error) { if (error.code === 'SESSION_EXPIRED') clearSession(); throw error; }
  }
  return {
    clearSession,
    async verifyInvitation(credentials) {
      clearSession();
      const { firstName, lastName } = credentials;
      const data = await request('verifyInvitation', { firstName, lastName });
      if (!data || typeof data.sessionToken !== 'string' || !data.sessionToken.trim() || !isInstant(data.expiresAt) || Date.parse(data.expiresAt) <= now() || !validInvitation(data.invitation)) {
        throw new ApiError('INVALID_RESPONSE');
      }
      session = { token: data.sessionToken, expiresAt: data.expiresAt };
      return data.invitation;
    },
    async getInvitation() {
      const data = await authorized('getInvitation');
      if (!validInvitation(data)) throw new ApiError('INVALID_RESPONSE');
      return data;
    },
    async submitRsvp(payload) {
      if (submitting) throw new ApiError('INVALID_REQUEST');
      submitting = true;
      try {
        const data = await authorized('submitRsvp', payload);
        if (data.saved !== true || !isInstant(data.savedAt) || typeof data.receiptId !== 'string' || !data.receiptId) throw new ApiError('SAVE_FAILED');
        return data;
      } finally { submitting = false; }
    },
  };
}

export function mockAllowed(hostname, developmentMarker) {
  return developmentMarker === true && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}

export async function createApi(settings, { hostname, developmentMarker = false } = {}) {
  if (mockAllowed(hostname, developmentMarker)) {
    // This directory is served only by the loopback development server and is
    // absent from the allowlisted production build. No query/storage switches.
    const { createMockRequest } = await import('/__dev/mock-api.js');
    return createApiClient(createMockRequest());
  }
  return createApiClient(createTransport({ endpoint: settings.apiEndpoint, timeoutMs: settings.requestTimeoutMs }));
}
