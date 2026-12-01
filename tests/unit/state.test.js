import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, loadInvitation, rsvpPayload, prepareSubmission } from '../../public/js/state.js';

test('existing answers prepopulate; new attendees have no default response', () => {
  const state = createState();
  loadInvitation(state, { invitationId: 'fictional-invitation', rsvpOpen: true, rsvpDeadline: null, confirmationEmail: 'sage@example.test', attendees: [
    { id: 'a', displayName: 'Sage', requiresName: false, response: { attendance: 'accept', dietaryRestrictions: 'Vegetarian' } },
    { id: 'b', displayName: 'Guest', requiresName: true },
  ] });
  assert.equal(state.attendees[0].dietaryRestrictions, 'Vegetarian');
  assert.equal(state.attendees[1].attendance, '');
  assert.equal(state.email, 'sage@example.test');
  assert.equal('pin' in state, false);
  assert.equal('sessionToken' in state, false);
});
test('re-verification restores drafts only for the same invitation and authorized seats', () => {
  const invitation = { invitationId: 'invitation-a', rsvpOpen: true, rsvpDeadline: null, attendees: [{ id: 'seat-1', displayName: 'Avery', requiresName: false }] };
  const state = createState();
  loadInvitation(state, invitation);
  state.attendees[0].attendance = 'accept';
  state.attendees[0].dietaryRestrictions = 'No sesame';
  state.email = 'avery@example.test';
  const firstRequest = prepareSubmission(state);
  loadInvitation(state, invitation, { preserveDraft: true });
  assert.equal(state.attendees[0].dietaryRestrictions, 'No sesame');
  assert.equal(state.email, 'avery@example.test');
  assert.equal(prepareSubmission(state).requestId, firstRequest.requestId);
  loadInvitation(state, { ...invitation, invitationId: 'invitation-b' }, { preserveDraft: true });
  assert.equal(state.attendees[0].attendance, '');
  assert.equal(state.attendees[0].dietaryRestrictions, '');
  assert.equal(state.email, '');
  assert.equal(state.submission, null);
});
test('declines omit stale guest names and dietary information without erasing corrections', () => {
  const state = createState();
  state.email = ' a@example.test ';
  state.attendees = [{ id: 'a', displayName: 'Guest', requiresName: true, attendance: 'decline', guestName: 'Avery Willow', dietaryRestrictions: 'Peanuts' }];
  assert.deepEqual(rsvpPayload(state), { confirmationEmail: 'a@example.test', attendees: [{ attendeeId: 'a', attendance: 'decline', guestName: null, dietaryRestrictions: '' }] });
  assert.equal(state.attendees[0].guestName, 'Avery Willow');
});
test('identical submission retries reuse a request ID; edits get a new ID', () => {
  const state = createState();
  let counter = 0;
  const id = () => String(++counter);
  assert.equal(prepareSubmission(state, id).requestId, '1');
  assert.equal(prepareSubmission(state, id).requestId, '1');
  state.email = 'changed@example.test';
  assert.equal(prepareSubmission(state, id).requestId, '2');
});
