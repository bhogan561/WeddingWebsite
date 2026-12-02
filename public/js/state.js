import { normalizePhone } from './validation.js';

// State lasts only in this page's memory. No browser storage or URL state.
export function createState() {
  return { step: 1, busy: false, closed: false, invitationId: null, attendees: [], phone: '', hasExistingResponse: false, deadline: null, savedAt: null, submission: null };
}

export function loadInvitation(state, invitation, { preserveDraft = false } = {}) {
  const draft = state.attendees;
  const previousPhone = state.phone;
  const previousSubmission = state.submission;
  const sameInvitation = preserveDraft && state.invitationId === invitation.invitationId &&
    draft.length === invitation.attendees.length && invitation.attendees.every(a => draft.some(d => d.id === a.id && d.requiresName === a.requiresName));
  state.invitationId = invitation.invitationId;
  state.hasExistingResponse = invitation.attendees.some(attendee => attendee.response != null);
  state.attendees = invitation.attendees.map(attendee => ({
    id: attendee.id,
    displayName: attendee.displayName,
    requiresName: attendee.requiresName,
    attendance: attendee.response?.attendance ?? '',
    guestName: '',
    dietaryRestrictions: '',
  }));
  // Saved personal details are intentionally undisclosed. Only this page's
  // current draft may be restored after re-verifying the same invitation.
  state.phone = '';
  if (sameInvitation) {
    state.attendees = state.attendees.map(attendee => {
      const previous = draft.find(d => d.id === attendee.id);
      return { ...attendee, attendance: previous.attendance, guestName: previous.guestName, dietaryRestrictions: previous.dietaryRestrictions };
    });
    state.phone = previousPhone;
  }
  state.deadline = invitation.rsvpDeadline;
  state.closed = invitation.rsvpOpen === false;
  state.submission = sameInvitation ? previousSubmission : null;
}

export function rsvpPayload(state) {
  return {
    contactPhone: normalizePhone(state.phone),
    attendees: state.attendees.map(attendee => ({
      attendeeId: attendee.id,
      attendance: attendee.attendance,
      guestName: attendee.attendance === 'accept' && attendee.requiresName ? attendee.guestName.trim() : null,
      dietaryRestrictions: attendee.attendance === 'accept' ? attendee.dietaryRestrictions.trim() : '',
    })),
  };
}

// Keep the same key when retrying an identical request after an uncertain network result.
export function prepareSubmission(state, newId = () => crypto.randomUUID()) {
  const payload = rsvpPayload(state);
  const fingerprint = JSON.stringify(payload);
  if (state.submission?.fingerprint !== fingerprint) {
    state.submission = { fingerprint, requestId: newId() };
  }
  return { ...payload, requestId: state.submission.requestId };
}
