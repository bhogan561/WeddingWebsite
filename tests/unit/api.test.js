import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiClient, createApi, mockAllowed } from '../../public/js/api/client.js';
import { createTransport } from '../../public/js/api/transport.js';
import { ApiError } from '../../public/js/api/errors.js';

const session = { sessionToken: 'fictional-token', expiresAt: '2099-01-01T00:00:00Z' };
const invitation = { invitationId: 'fictional-invitation', rsvpOpen: true, rsvpDeadline: null, attendees: [{ id: 'a', displayName: 'Avery', requiresName: false }] };
const matches = code => error => error instanceof ApiError && error.code === code;

test('transport uses a simple POST with secrets only in the body and follows redirects', async () => {
  let sent;
  const request = createTransport({ endpoint: 'https://script.google.com/macros/s/example/exec', timeoutMs: 100,
    fetchImpl: async (url, options) => { sent = { url, options }; return Response.json({ ok: true, data: invitation }); } });
  assert.deepEqual(await request('getInvitation', { sessionToken: session.sessionToken }), invitation);
  assert.equal(sent.url.includes(session.sessionToken), false);
  assert.equal(sent.options.redirect, 'follow');
  assert.equal(sent.options.credentials, 'omit');
  assert.equal(sent.options.mode, 'cors');
  assert.equal(sent.options.headers['Content-Type'], 'text/plain;charset=UTF-8');
  assert.equal(JSON.parse(sent.options.body).sessionToken, session.sessionToken);
});
test('transport maps network, timeout, HTTP, backend and malformed responses safely', async () => {
  for (const [fetchImpl, code] of [
    [async () => { throw new TypeError('private detail'); }, 'NETWORK'],
    [async () => new Response('', { status: 429 }), 'RATE_LIMITED'],
    [async () => new Response('', { status: 500 }), 'SERVER_ERROR'],
    [async () => new Response('<html>sign in</html>'), 'INVALID_RESPONSE'],
    [async () => Response.json({ ok: false, error: { code: 'RSVP_CLOSED', message: '<script>unsafe</script>' } }), 'RSVP_CLOSED'],
    [async () => Response.json({ ok: true }), 'INVALID_RESPONSE'],
  ]) {
    const request = createTransport({ endpoint: 'https://example.test/exec', timeoutMs: 100, fetchImpl });
    await assert.rejects(request('test'), matches(code));
  }
  const request = createTransport({ endpoint: 'https://example.test/exec', timeoutMs: 5,
    fetchImpl: (_, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))) });
  await assert.rejects(request('test'), matches('TIMEOUT'));
});
test('missing or unsafe endpoint never makes a network call', async () => {
  for (const endpoint of ['', 'http://example.test', 'https://example.test?token=secret', 'https://user:password@example.test']) {
    await assert.rejects(createTransport({ endpoint, timeoutMs: 100, fetchImpl: () => assert.fail('must not fetch') })('test'), matches('NOT_CONFIGURED'));
  }
});
test('token remains internal, is attached to authorized calls, and expires', async () => {
  let now = Date.parse('2028-01-01');
  const calls = [];
  const client = createApiClient(async (action, payload) => { calls.push({ action, payload }); return action === 'verifyInvitation' ? session : invitation; }, () => now);
  await assert.rejects(client.getInvitation(), matches('SESSION_EXPIRED'));
  assert.equal(await client.verifyInvitation({ firstName: 'Avery', lastName: 'Willow', pin: '0042' }), undefined);
  await client.getInvitation();
  assert.equal(calls[1].payload.sessionToken, session.sessionToken);
  now = Date.parse(session.expiresAt);
  await assert.rejects(client.getInvitation(), matches('SESSION_EXPIRED'));
});
test('client rejects malformed authorized seats and invalid save confirmations', async () => {
  let data = { ...invitation, attendees: [...invitation.attendees, ...invitation.attendees] };
  const client = createApiClient(async action => action === 'verifyInvitation' ? session : data);
  await client.verifyInvitation({});
  await assert.rejects(client.getInvitation(), matches('INVALID_RESPONSE'));
  data = { saved: false };
  await assert.rejects(client.submitRsvp({}), matches('SAVE_FAILED'));
  data = { saved: true, savedAt: 'bad', receiptId: 'test' };
  await assert.rejects(client.submitRsvp({}), matches('SAVE_FAILED'));
});
test('backend expiry clears the session and duplicate in-flight saves are blocked', async () => {
  let release;
  let submitCalls = 0;
  const client = createApiClient(async action => {
    if (action === 'verifyInvitation') return session;
    if (action === 'getInvitation') throw new ApiError('SESSION_EXPIRED');
    submitCalls++;
    return new Promise(resolve => { release = resolve; });
  });
  await client.verifyInvitation({});
  const saving = client.submitRsvp({});
  await assert.rejects(client.submitRsvp({}), matches('INVALID_REQUEST'));
  assert.equal(submitCalls, 1);
  release({ saved: true, savedAt: '2028-01-01T00:00:00Z', receiptId: 'test' });
  await saving;
  await assert.rejects(client.getInvitation(), matches('SESSION_EXPIRED'));
  await assert.rejects(client.submitRsvp({}), matches('SESSION_EXPIRED'));
});
test('mock activation requires BOTH an exact loopback hostname and a server-only marker', async () => {
  for (const hostname of ['rsvp.hogan2028.com', 'hogan2028.com', 'localhost.example.com', '192.168.1.2', undefined]) assert.equal(mockAllowed(hostname, true), false);
  assert.equal(mockAllowed('localhost', false), false);
  assert.equal(mockAllowed('127.0.0.1', true), true);
  const client = await createApi({ apiEndpoint: '', requestTimeoutMs: 5 }, { hostname: 'rsvp.hogan2028.com', developmentMarker: true });
  await assert.rejects(client.verifyInvitation({}), matches('NOT_CONFIGURED'));
});
