import { ApiError } from './errors.js';

// A text/plain JSON POST avoids a CORS preflight. Readable CORS responses must
// still be verified with the actual Apps Script deployment; see docs/API.md.
export function createTransport({ endpoint, timeoutMs, fetchImpl = globalThis.fetch }) {
  return async function request(action, payload = {}) {
    if (!endpoint) throw new ApiError('NOT_CONFIGURED');
    let url;
    try { url = new URL(endpoint); } catch { throw new ApiError('NOT_CONFIGURED'); }
    if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) throw new ApiError('NOT_CONFIGURED');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url.href, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        redirect: 'follow',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ version: 1, action, ...payload }),
        signal: controller.signal,
      });
      if (!response.ok) throw new ApiError(response.status === 429 ? 'RATE_LIMITED' : 'SERVER_ERROR');
      let envelope;
      try { envelope = await response.json(); } catch (error) {
        if (controller.signal.aborted) throw error;
        throw new ApiError('INVALID_RESPONSE');
      }
      if (envelope?.ok === false && typeof envelope.error?.code === 'string') throw new ApiError(envelope.error.code);
      if (envelope?.ok !== true || !envelope.data || typeof envelope.data !== 'object') throw new ApiError('INVALID_RESPONSE');
      return envelope.data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK');
    } finally {
      clearTimeout(timer);
    }
  };
}
