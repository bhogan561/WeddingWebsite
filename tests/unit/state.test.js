import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, loadInvitation, rsvpPayload, prepareSubmission } from '../../public/js/state.js';

test('existing attendance prepopulates; undisclosed personal details stay empty', () => {
  const state = createState();
  loadInvitation(state, { invitationId: 'fictional-invitation', rsvpOpen: true, rsvpDeadline: null, attendees: [
    { id: 'a', displayName: 'Sage', requiresName: false, response: { attendance: 'accept' } },
    { id: 'b', displayName: 'Guest', requiresName: true },
    { id: 'c', displayName: 'Your guest', requiresName: true, response: { attendance: 'accept' } },
  ] });
  assert.equal(state.attendees[0].attendance, 'accept');
  assert.equal(state.attendees[0].dietaryRestrictions, '');
  assert.equal(state.attendees[1].attendance, '');
  assert.equal(state.attendees[2].guestName, '');
  assert.equal(state.phone, '');
  assert.equal(state.hasExistingResponse, true);
  assert.equal('sessionToken' in state, false);
});
test('re-verification restores drafts only for the same invitation and authorized seats', () => {
  const invitation = { invitationId: 'invitation-a', rsvpOpen: true, rsvpDeadline: null, attendees: [{ id: 'seat-1', displayName: 'Avery', requiresName: false }] };
  const state = createState();
  loadInvitation(state, invitation);
  state.attendees[0].attendance = 'accept';
  state.attendees[0].dietaryRestrictions = 'No sesame';
  state.phone = '6315550123';
  const firstRequest = prepareSubmission(state);
  loadInvitation(state, invitation, { preserveDraft: true });
  assert.equal(state.attendees[0].dietaryRestrictions, 'No sesame');
  assert.equal(state.phone, '6315550123');
  assert.equal(prepareSubmission(state).requestId, firstRequest.requestId);
  loadInvitation(state, { ...invitation, invitationId: 'invitation-b' }, { preserveDraft: true });
  assert.equal(state.attendees[0].attendance, '');
  assert.equal(state.attendees[0].dietaryRestrictions, '');
  assert.equal(state.phone, '');
  assert.equal(state.submission, null);
});

test('re-verification never restores drafts to changed seats or permissions', () => {
  for (const changed of [{ id: 'different', requiresName: true }, { id: 'seat', requiresName: false }]) {
    const state = createState();
    const invitation = { invitationId: 'fictional-same', rsvpOpen: true, rsvpDeadline: null, attendees: [{ id: 'seat', displayName: 'Your guest', requiresName: true }] };
    loadInvitation(state, invitation);
    state.attendees[0].guestName = 'Avery Willow';
    state.phone = '6315550123';
    loadInvitation(state, { ...invitation, attendees: [{ ...invitation.attendees[0], ...changed }] }, { preserveDraft: true });
    assert.equal(state.attendees[0].guestName, '');
    assert.equal(state.phone, '');
  }
});
test('declines omit stale guest names and dietary information without erasing corrections', () => {
  const state = createState();
  state.phone = ' 6315550123 ';
  state.attendees = [{ id: 'a', displayName: 'Guest', requiresName: true, attendance: 'decline', guestName: 'Avery Willow', dietaryRestrictions: 'Peanuts' }];
  assert.deepEqual(rsvpPayload(state), { contactPhone: '6315550123', attendees: [{ attendeeId: 'a', attendance: 'decline', guestName: null, dietaryRestrictions: '' }] });
  assert.equal(state.attendees[0].guestName, 'Avery Willow');
});
test('identical submission retries reuse a request ID; edits get a new ID', () => {
  const state = createState();
  state.phone = '6315550123';
  let counter = 0;
  const id = () => String(++counter);
  assert.equal(prepareSubmission(state, id).requestId, '1');
  assert.equal(prepareSubmission(state, id).requestId, '1');
  state.phone = '6315550124';
  assert.equal(prepareSubmission(state, id).requestId, '2');
});

test('equivalent phone formats share a normalized submission fingerprint and request ID', () => {
  const state = createState();
  state.phone = '6315550123';
  let counter = 0;
  const newId = () => String(++counter);
  const original = prepareSubmission(state, newId);
  const fingerprint = state.submission.fingerprint;
  for (const phone of ['(631) 555-0123', '631-555-0123', '631 555 0123', '+1 631 555 0123']) {
    state.phone = phone;
    assert.deepEqual(prepareSubmission(state, newId), original);
    assert.equal(state.submission.fingerprint, fingerprint);
    assert.equal(rsvpPayload(state).contactPhone, '6315550123');
  }
  state.phone = '6315550124';
  assert.notEqual(prepareSubmission(state, newId).requestId, original.requestId);
});

test('fresh lookups never prepopulate a phone and discard the previous invitation draft', () => {
  for (const contactPhone of [undefined, null, '', '6315550123']) {
    const state = createState();
    const invitation = { invitationId: 'fictional-existing', rsvpOpen: true, rsvpDeadline: null, contactPhone, attendees: [
      { id: 'fictional-seat', displayName: 'Avery Willow', requiresName: false, response: { attendance: 'decline' } },
    ] };
    loadInvitation(state, invitation);
    state.phone = '(631) 555-0124';
    loadInvitation(state, invitation);
    assert.equal(state.phone, '');
    assert.equal(state.attendees[0].attendance, 'decline');
  }
});

test('blank dietary fields explicitly replace previously saved dietary information', () => {
  const state = createState();
  loadInvitation(state, { invitationId: 'fictional-existing', rsvpOpen: true, rsvpDeadline: null, contactPhone: '', attendees: [
    { id: 'fictional-seat', displayName: 'Avery Willow', requiresName: false, response: { attendance: 'accept' } },
  ] });
  state.phone = '6315550123';
  assert.deepEqual(rsvpPayload(state), {
    contactPhone: '6315550123',
    attendees: [{ attendeeId: 'fictional-seat', attendance: 'accept', guestName: null, dietaryRestrictions: '' }],
  });
});
