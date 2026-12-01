import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLookup, validateAttendees, validateEmail, deadlinePassed } from '../../public/js/validation.js';

test('PINs stay four-character strings, including leading zeros', () => {
  const credentials = { firstName: 'Wren', lastName: 'Ash', pin: '0042' };
  assert.deepEqual(validateLookup(credentials), {});
  for (const pin of [42, '42', ' 0042', '12a4', '', '１２３４']) assert.ok(validateLookup({ ...credentials, pin }).pin);
});
test('names allow accents, apostrophes and hyphens and reject empty values', () => {
  assert.deepEqual(validateLookup({ firstName: 'Élodie', lastName: 'D’Artagnan-Smith', pin: '1234' }), {});
  assert.ok(validateLookup({ firstName: ' ', lastName: '', pin: '1234' }).firstName);
});
test('unanswered attendees and accepting unnamed guests require answers', () => {
  const guest = { displayName: 'Your guest', attendance: '', requiresName: true, guestName: '', dietaryRestrictions: '' };
  assert.ok(validateAttendees([guest])['attendance-0']);
  assert.ok(validateAttendees([{ ...guest, attendance: 'accept' }])['guestName-0']);
  assert.deepEqual(validateAttendees([{ ...guest, attendance: 'decline' }]), {});
  assert.deepEqual(validateAttendees([{ ...guest, attendance: 'accept', guestName: 'Avery Willow' }]), {});
});
test('dietary limits apply only when accepting and email must be valid', () => {
  const guest = { displayName: 'Avery', attendance: 'accept', requiresName: false, guestName: '', dietaryRestrictions: 'x'.repeat(1001) };
  assert.ok(validateAttendees([guest])['dietary-0']);
  assert.deepEqual(validateAttendees([{ ...guest, attendance: 'decline' }]), {});
  for (const email of ['', 'hello', 'a@b', 'a b@example.test']) assert.ok(validateEmail(email).email);
  assert.deepEqual(validateEmail(' sage@example.test '), {});
});
test('deadline boundary is inclusive and an unset deadline stays open', () => {
  const deadline = '2028-04-01T23:59:59-04:00';
  assert.equal(deadlinePassed(deadline, Date.parse(deadline) - 1), false);
  assert.equal(deadlinePassed(deadline, Date.parse(deadline)), true);
  assert.equal(deadlinePassed(null), false);
});
