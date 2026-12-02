import { fixtures } from './mock-fixtures.js';
import { ApiError } from '../js/api/errors.js';

// A browser-only simulation, not a backend. Nothing survives a page reload.
export function createMockRequest({ delayMs = 220, now = () => Date.now() } = {}) {
  const invitations = structuredClone(fixtures);
  const sessions = new Map();
  const receipts = new Map();
  const triggered = new Set();
  const normalize = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
  const details = invitation => structuredClone({
    invitationId: `fictional-${invitation.key}`,
    attendees: invitation.attendees.map(attendee => ({
      ...attendee,
      response: attendee.response ? { attendance: attendee.response.attendance } : null,
    })),
    contactPhone: '',
    rsvpOpen: invitation.key !== 'closed',
    rsvpDeadline: invitation.key === 'override' ? '2020-01-01T23:59:59Z' : null,
  });
  return async function request(action, payload = {}) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
    if (action === 'verifyInvitation') {
      const name = normalize(`${payload.firstName ?? ''} ${payload.lastName ?? ''}`);
      const matches = invitations.filter(item => normalize(`${item.firstName} ${item.lastName}`) === name ||
        item.attendees.some(attendee => !attendee.requiresName && normalize(attendee.displayName) === name));
      if (matches.length !== 1 || matches[0].assigned === false) throw new ApiError('INVALID_INVITATION');
      const invitation = matches[0];
      if (invitation.key === 'network') throw new ApiError('NETWORK');
      const sessionToken = crypto.randomUUID();
      const expiresAt = new Date(now() + 30 * 60 * 1000).toISOString();
      sessions.set(sessionToken, { invitation, expiresAt });
      return { sessionToken, expiresAt, invitation: details(invitation) };
    }
    const session = sessions.get(payload.sessionToken);
    if (!session || now() >= Date.parse(session.expiresAt)) throw new ApiError('SESSION_EXPIRED');
    const { invitation } = session;
    if (action === 'getInvitation') {
      return details(invitation);
    }
    if (action === 'submitRsvp') {
      if (['closed', 'closing'].includes(invitation.key)) throw new ApiError('RSVP_CLOSED');
      if (invitation.key === 'expired' && !triggered.has('expired')) {
        triggered.add('expired');
        sessions.delete(payload.sessionToken);
        throw new ApiError('SESSION_EXPIRED');
      }
      if (invitation.key === 'failed' && !triggered.has('failed')) { triggered.add('failed'); throw new ApiError('SAVE_FAILED'); }
      if (receipts.has(payload.requestId)) return structuredClone(receipts.get(payload.requestId));
      if (typeof payload.contactPhone !== 'string' || !/^[0-9]{10}$/.test(payload.contactPhone)) throw new ApiError('INVALID_REQUEST');
      if (!Array.isArray(payload.attendees) || payload.attendees.length !== invitation.attendees.length || new Set(payload.attendees.map(a => a.attendeeId)).size !== invitation.attendees.length || !invitation.attendees.every(a => payload.attendees.some(p => p.attendeeId === a.id && ['accept', 'decline'].includes(p.attendance) && !(a.requiresName && p.attendance === 'accept' && !p.guestName?.trim())))) throw new ApiError('INVALID_REQUEST');
      for (const attendee of invitation.attendees) {
        const answer = payload.attendees.find(p => p.attendeeId === attendee.id);
        attendee.response = { attendance: answer.attendance };
      }
      const result = { saved: true, savedAt: new Date(now()).toISOString(), receiptId: crypto.randomUUID() };
      receipts.set(payload.requestId, result);
      return structuredClone(result);
    }
    throw new ApiError('INVALID_REQUEST');
  };
}
