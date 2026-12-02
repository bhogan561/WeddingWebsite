import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLookup, validateAttendees, validateEmail } from '../../public/js/validation.js';

test('lookup requires only first and last names with bounded lengths', () => {
  assert.deepEqual(validateLookup({ firstName: 'Avery', lastName: 'Willow' }), {});
  assert.ok(validateLookup({ firstName: 'Avery', lastName: 'x'.repeat(121) }).lastName);
  assert.ok(validateLookup({ firstName: 'Avery' }).lastName);
});
test('names allow accents, apostrophes and hyphens and reject empty values', () => {
  assert.deepEqual(validateLookup({ firstName: 'Élodie', lastName: 'D’Artagnan-Smith' }), {});
  assert.ok(validateLookup({ firstName: ' ', lastName: '' }).firstName);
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
