# Proposed frontend API contract · version 1

**Version 1 frontend contract for the separately maintained Google Apps Script backend.** The deployed endpoint is configured in `public/js/config.js`. Manual anonymous POST, redirect, CORS, localhost browser fetch and JSON parsing checks have passed. Authenticated response compatibility still needs approved integration testing; the health response alone does not verify every RSVP operation. This repository contains frontend code and browser-only fictional mocks. Do not copy private guest data or real tokens into this public document. Backend RSVP submissions and confirmation emails are currently intentionally disabled.

## Transport proposal and integration gate

The public HTTPS `/exec` endpoint is centralized in `public/js/config.js`. It is an address, not a secret. All operations use **POST to the same URL**, with `Content-Type: text/plain;charset=UTF-8` and a JSON-serialized body. No custom authorization headers, cookies, query credentials or tokens in URLs are used. `credentials: "omit"`, `mode: "cors"`, `redirect: "follow"`, `cache: "no-store"`, and `referrerPolicy: "no-referrer"` are explicit. A 15-second configurable timeout covers the request and reading its response body.

This proposal uses a CORS-safelisted content type to avoid a preflight. It **does not bypass CORS**: the browser must still receive a readable cross-origin response. Google documents that Content Service redirects its response to a one-time URL on `script.googleusercontent.com`; clients must follow redirects. The static site's content security policy allows connections to `script.google.com` and `script.googleusercontent.com` for this reason. Recheck it if the agreed endpoint changes.

Before release, test the actual Apps Script deployment from the intended RSVP origin in Chrome, Safari/iOS and Firefox, including redirects, anonymous/Google-signed-out access, error responses and timeout recovery. Confirm deployment permissions are appropriate for guests without Google sign-in. If the deployment cannot return readable responses, the contract/hosting approach must be coordinated separately before release. No proxy or backend is included in this frontend scope. Never use `mode: "no-cors"` (opaque responses cannot confirm a save), JSONP, or a GET query containing secrets. Do not claim success just because a request was sent.

Primary references:

- [Google Apps Script Content Service and redirects](https://developers.google.com/apps-script/guides/content)
- [Google Apps Script web apps and `e.postData.contents`](https://developers.google.com/apps-script/guides/web)
- [Fetch standard: CORS-safelisted request headers](https://fetch.spec.whatwg.org/#cors-safelisted-request-header)

## Envelope

Every body begins with `version: 1` and an `action`. All examples are fictional. Response bodies must be JSON, with either:

```json
{ "ok": true, "data": {} }
```

or:

```json
{ "ok": false, "error": { "code": "INVALID_INVITATION" } }
```

Apps Script application errors may use HTTP 200 with `ok: false`; the client inspects the envelope before treating it as success. For non-2xx HTTP responses the initial transport maps 429 to `RATE_LIMITED` and other statuses to `SERVER_ERROR`. Authentication/deadline/application failures should use the error envelope so the UI can respond precisely. Never include guest lists, stack traces, credential details or spreadsheet data in error messages. Unknown error codes map to a generic message; backend-provided free text is not rendered.

Date/time values are ISO 8601 instants **with an explicit timezone**, such as `2028-04-01T23:59:59-04:00` or `2028-04-02T03:59:59Z`. The date examples here are illustrative and do not set the wedding's RSVP deadline. `null` is the explicit unset deadline value during development. Tokens and record IDs are opaque case-sensitive strings.

## Health check (read-only)

The deployed backend supports an anonymous, non-mutating check using the same transport:

```json
{ "version": 1, "action": "health" }
```

Expected response:

```json
{ "ok": true, "data": { "service": "wedding-rsvp", "version": 1 } }
```

No PIN, session token, guest information or submission is needed. Health success confirms service availability, not authenticated RSVP response compatibility or whether submissions/emails are enabled. Automated tests do not call the real health endpoint; see the manual live-preview instructions in the README.

## 1. Verify invitation

Request:

```json
{
  "version": 1,
  "action": "verifyInvitation",
  "firstName": "Wren",
  "lastName": "Ash",
  "pin": "0042"
}
```

Success `data`:

```json
{
  "sessionToken": "fictional-opaque-session-token",
  "expiresAt": "2028-03-01T15:30:00Z"
}
```

The PIN is a four-digit **string** throughout; never convert it to a number. The backend defines name normalization, matches invitation credentials, rate-limits attempts, returns a generic `INVALID_INVITATION` for mismatches, and issues an unguessable, expiring token scoped only to that invitation. Do not ship a guest lookup table or authentication secret to the browser. The UI clears the PIN after initiating verification and retains the token only inside the API client's memory. The proposed client rejects missing, malformed, or already-expired session metadata.

## 2. Retrieve authorized attendees and existing responses

Request:

```json
{
  "version": 1,
  "action": "getInvitation",
  "sessionToken": "fictional-opaque-session-token"
}
```

Success `data`:

```json
{
  "invitationId": "fictional-invitation-1",
  "rsvpOpen": true,
  "rsvpDeadline": null,
  "confirmationEmail": "wren@example.test",
  "attendees": [
    {
      "id": "fictional-seat-1",
      "displayName": "Wren Ash",
      "requiresName": false,
      "response": {
        "attendance": "accept",
        "guestName": null,
        "dietaryRestrictions": "Vegetarian"
      }
    },
    {
      "id": "fictional-seat-2",
      "displayName": "Your guest",
      "requiresName": true,
      "response": null
    }
  ]
}
```

- `invitationId` is a required stable, globally unique opaque invitation identifier. It is returned only after authorization and lets the frontend restore an expired session's draft only to the same reverified invitation.
- `attendees` is the entire authorized invitation membership. Every record is exactly one seat. IDs must be unique nonempty strings, and display names nonempty strings. The initial frontend accepts 1–50 records as a defensive response-shape limit; coordinate if a different bound is needed.
- `requiresName` is a required boolean set by the backend, not a client-created plus-one permission. Named attendees keep their backend display name. No attendee-creation or meal-selection operation exists.
- A missing or `null` `response` means no response yet. The UI leaves both attendance options unselected. Existing responses must use `accept` or `decline` and prepopulate the form.
- `guestName` is the actual full name of an unnamed accepting guest. `dietaryRestrictions` is optional free text. Missing/null text in an existing response becomes an empty field.
- `confirmationEmail` may be empty/null when no response exists; otherwise prepopulate it.
- `rsvpOpen` is required and authoritative. `false` disables submission. A non-null `rsvpDeadline` must be a timezone-qualified instant and is informational for the frontend. The public frontend deadline setting remains `null`; the frontend must honor `rsvpOpen: true` even with a past deadline, allowing the backend's administrative override. The backend enforces its current deadline/override policy on every save and may return `RSVP_CLOSED` if that decision changes after lookup.

## 3. Submit the complete invitation response

Request:

```json
{
  "version": 1,
  "action": "submitRsvp",
  "sessionToken": "fictional-opaque-session-token",
  "requestId": "fictional-unique-uuid",
  "confirmationEmail": "wren@example.test",
  "attendees": [
    {
      "attendeeId": "fictional-seat-1",
      "attendance": "accept",
      "guestName": null,
      "dietaryRestrictions": "Vegetarian"
    },
    {
      "attendeeId": "fictional-seat-2",
      "attendance": "decline",
      "guestName": null,
      "dietaryRestrictions": ""
    }
  ]
}
```

Success `data`, **only after all responses have been durably saved**:

```json
{
  "saved": true,
  "savedAt": "2028-03-01T15:05:00Z",
  "receiptId": "fictional-save-receipt"
}
```

The UI requires `saved: true`, a valid `savedAt` instant and nonempty receipt before showing success. It does not claim that email was delivered. Confirmation-email delivery semantics and any messaging must be coordinated separately.

The backend must:

1. Authenticate the token and enforce expiry and the RSVP deadline again at save time.
2. Require exactly the invitation's authorized attendee IDs once each: reject additions, omissions, duplicates and other invitations' IDs.
3. Require `accept` or `decline` for every attendee. Require a guest name only for a `requiresName` attendee accepting. Never trust client-provided display names or authorization flags.
4. Validate email and text lengths. Proposed frontend limits are 120 characters for names, 1,000 for dietary details, and 254 for email; frontend validation is not a security boundary. Normalize/safely store content, including protection against spreadsheet formula injection in the separately maintained backend.
5. Apply the complete invitation change consistently. Do not acknowledge partial writes as saved. Existing responses may be replaced by authorized guests until closure. Define concurrency handling for simultaneous family sessions; this draft proposes last successful complete save wins, to be confirmed.
6. Deduplicate a retried `requestId`, scoped to the invitation, and return the original successful receipt for an identical request. Reject reuse with a different payload. A browser timeout does not prove that the write failed. The frontend keeps the ID while retrying an unchanged payload; edits get a new UUID. Idempotency retention and atomicity must be implemented and agreed separately.

The frontend sends `guestName: null` for named or declining attendees, and empty dietary details for declines. Corrections are preserved locally while navigating. It never persists tokens, PINs or guest data to localStorage/sessionStorage, and it does not auto-retry saves.

## Error codes

| Code | Client behavior |
| --- | --- |
| `INVALID_INVITATION` | Generic name/PIN mismatch; allow retry |
| `SESSION_EXPIRED` | Clear API session; require verification; restore drafts only after matching invitation ID and authorized seat IDs |
| `RSVP_CLOSED` | Explain closure; disable submissions and modifications |
| `RATE_LIMITED` | Ask guest to wait before retrying |
| `INVALID_REQUEST` | Ask guest to review answers |
| `SAVE_FAILED` | Keep answers on review; permit retry; no success confirmation |
| `SERVER_ERROR` | Generic temporary-service message |

Local transport errors are `NETWORK`, `TIMEOUT`, `NOT_CONFIGURED`, and `INVALID_RESPONSE`. Browsers generally do not distinguish CORS rejection from other fetch failures; the guest sees a connection message while integration diagnostics must be performed separately. `TIMEOUT` or lost responses leave the save outcome uncertain. Backend rejection errors must mean the request did not save; the frontend never infers a save from an error.

## Outstanding coordination

Transport availability from localhost is manually confirmed. Validate authenticated verification/invitation shapes against this contract using approved test invitations, including `expiresAt`, stable `invitationId`, authorized attendee records, `rsvpOpen` and nullable/timezone-qualified `rsvpDeadline`. Unknown backend error codes currently become a generic service error; coordinate any additional disabled-submission code before release. Confirm token lifetime, name matching, backend deadline/override behavior, field limits, idempotency retention, concurrent updates, rate limits, email behavior and consistent save acknowledgements. Do not exercise real saves while backend submissions/emails are intentionally disabled. Repeat origin-specific browser checks before deployment. No production spreadsheet access is needed to develop this frontend.
