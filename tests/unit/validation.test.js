import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLookup, validateAttendees, validatePhone, normalizePhone, formatPhone } from '../../public/js/validation.js';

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
test('dietary limits apply only when accepting', () => {
  const guest = { displayName: 'Avery', attendance: 'accept', requiresName: false, guestName: '', dietaryRestrictions: 'x'.repeat(1001) };
  assert.ok(validateAttendees([guest])['dietary-0']);
  assert.deepEqual(validateAttendees([{ ...guest, attendance: 'decline' }]), {});
});

test('US phone formats normalize to a ten-digit string and display consistently', () => {
  for (const value of ['6315550123', '(631) 555-0123', '631-555-0123', '631 555 0123', '+1 631 555 0123', '+16315550123', '+1 (631) 555-0123', '1-631-555-0123', '631.555.0123', ' 6315550123 ']) {
    assert.deepEqual(validatePhone(value), {});
    assert.equal(normalizePhone(value), '6315550123');
    assert.equal(typeof normalizePhone(value), 'string');
    assert.equal(formatPhone(value), '(631) 555-0123');
  }
});

test('missing, incomplete, alphabetic and malformed phone numbers are rejected without repairing them', () => {
  for (const value of [undefined, null, 6315550123, '', ' ', '631', '5550123', '631555012', '63155501234', '26315550123', '+44 631 555 0123', '+1 631 555 012', '631555012345', '631-CALL-NOW', '6315550123abc', 'abc6315550123', '(631 555-0123', '631) 555-0123', '++1 631 555 0123', '631/555/0123', '6315550123 ext 1']) {
    assert.ok(validatePhone(value).phone);
    assert.equal(normalizePhone(value), null);
    assert.equal(formatPhone(value), value);
  }
});
