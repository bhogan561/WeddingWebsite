# Frontend API contract · version 1

**Version 1 frontend contract for the separately maintained Google Apps Script backend.** The deployed endpoint is configured in `public/js/config.js`. Manual anonymous POST, redirect, CORS, localhost browser fetch and JSON parsing checks have passed. Combined lookup response compatibility still needs approved integration testing; the health response alone does not verify every RSVP operation. This repository contains frontend code and browser-only fictional mocks. Do not copy private guest data or real tokens into this public document. The deployed backend is temporarily incompatible with the renamed RSVP Phone spreadsheet header and the `contactPhone` contract; it will be updated independently. Live submission compatibility is not yet verified.

## Centralized transport and integration gate

The public HTTPS `/exec` endpoint is centralized in `public/js/config.js`. It is an address, not a secret. All operations use **POST to the same URL**, with `Content-Type: text/plain;charset=UTF-8` and a JSON-serialized body. No custom authorization headers, cookies, query credentials or tokens in URLs are used. `credentials: "omit"`, `mode: "cors"`, `redirect: "follow"`, `cache: "no-store"`, and `referrerPolicy: "no-referrer"` are explicit. A 15-second configurable timeout covers the request and reading its response body.

The transport uses a CORS-safelisted content type to avoid a preflight. It **does not bypass CORS**: the browser must still receive a readable cross-origin response. Google documents that Content Service redirects its response to a one-time URL on `script.googleusercontent.com`; clients must follow redirects. The static site's content security policy allows connections to `script.google.com` and `script.googleusercontent.com` for this reason. Recheck it if the agreed endpoint changes.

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

No session token, guest information or submission is needed. Health success confirms service availability, not authenticated RSVP response compatibility or whether submissions are compatible and enabled. Automated tests do not call the real health endpoint; see the manual live-preview instructions in the README.

## 1. Find an invitation in one request

Request:

```json
{
  "version": 1,
  "action": "verifyInvitation",
  "firstName": "Avery",
  "lastName": "Willow"
}
```

Success envelope:

```json
{
  "ok": true,
  "data": {
    "sessionToken": "fictional-opaque-session-token",
    "expiresAt": "2028-03-01T15:30:00Z",
    "invitation": {
      "invitationId": "fictional-opaque-invitation-id",
      "rsvpOpen": true,
      "rsvpDeadline": null,
      "contactPhone": "",
      "attendees": [
        {
          "id": "fictional-seat-1",
          "displayName": "Avery Willow",
          "requiresName": false,
          "response": null
        }
      ]
    }
  }
}
```

The backend matches normalized first and last names and returns the entire authorized invitation. Incorrect or nonexistent names, ambiguous names matching multiple invitations, and guests without an assigned invitation all return `INVALID_INVITATION`. The UI asks guests to check their first and last name or contact Maya and Benjamin for assistance. Name-only lookup is not strong identity verification. There is no autocomplete, searchable guest directory, or client-side guest list in production.

`createApiClient.verifyInvitation` validates a nonempty session token and a future timezone-qualified `expiresAt`, then validates the nested `invitation` using the same validator as an explicit refresh. Only after the complete response passes validation does it keep the token privately in memory and return the invitation to the app. A failed or malformed verification clears any previous session and retains no new session. The token is never returned to application state.

Initial lookup and re-verification after session expiry each make exactly **one API POST**: `verifyInvitation`. There is no immediate `getInvitation` call. This removes one sequential API round trip from the previous two-request lookup, measured at approximately 9.54 seconds in the browser. The revised live duration remains to be measured; Apps Script transport redirects remain unchanged.

## 2. Invitation details and optional explicit refresh

The `invitation` object above has the same shape as the `data` returned by `getInvitation`. That endpoint remains available through the centralized client for a future explicit invitation refresh; the normal lookup and expired-session recovery flows do not call it.

```json
{
  "version": 1,
  "action": "getInvitation",
  "sessionToken": "fictional-opaque-session-token"
}
```

- `invitationId` is a required stable, globally unique opaque identifier. The spreadsheet's **Invitation ID** is an internal backend grouping identifier. Guests never supply or see grouping identifiers. The frontend uses the returned ID only to restore a current in-memory draft to the same reverified invitation.
- `attendees` contains the entire authorized invitation membership. Every record is exactly one seat. IDs must be unique nonempty strings, and display names nonempty strings. The frontend accepts 1–50 records as a defensive response-shape limit.
- `requiresName` is a required boolean set by the backend. Named attendees keep their backend display name. An unnamed seat displays a generic label, such as “Your guest”; the backend does not disclose a previously supplied actual guest name. No attendee-creation or meal-selection operation exists.
- A missing or `null` `response` means no response yet. Both attendance options remain unselected. An existing response uses `accept` or `decline`, for example `"response": { "attendance": "accept" }`; attendance prepopulates.
- **Privacy:** previous phone numbers, dietary restrictions and actual unnamed guest names are intentionally undisclosed. `contactPhone` may be empty, null or absent; saved `guestName` and `dietaryRestrictions` may be missing/null. Fresh lookups initialize these personal fields empty. The UI explains that guests editing an RSVP must reenter their phone number and any applicable guest names and dietary restrictions. Leaving dietary restrictions blank replaces previously supplied dietary information on submission. An attending unnamed guest still requires a full name.
- The app does not recover undisclosed details from browser storage or another endpoint. Only answers entered during the current page session survive review/back navigation and matched-invitation session recovery. Reloading or starting another invitation discards them.
- `rsvpOpen` is required and authoritative. `false` disables submission with “Online RSVPs are currently closed. Please contact Maya and Benjamin if you need assistance.” Closure does not imply that a deadline passed. A non-null `rsvpDeadline` must be a timezone-qualified instant and is informational. The frontend deadline setting stays `null`; `rsvpOpen: true` is honored even with a past deadline to support the backend administrative override. Save-time `RSVP_CLOSED` also disables submission.

## 3. Submit the complete invitation response

The invitation contact field and submission request now use `contactPhone`. All other actions and response structures remain unchanged, including the save acknowledgement. The API version remains **1** for every action.

Request:

```json
{
  "version": 1,
  "action": "submitRsvp",
  "sessionToken": "fictional-opaque-session-token",
  "requestId": "fictional-unique-uuid",
  "contactPhone": "6315550123",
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

Phone collection is invitation-wide and required whether attendees accept or decline. The helper text is: "In case we need to contact you regarding your RSVP or wedding arrangements." `normalizePhone` validates the entire string before removing formatting. It accepts ten US digits, paired area-code parentheses, spaces, hyphens or dots between groups, and an optional country code 1 (with or without +). Examples `6315550123`, `(631) 555-0123`, `631-555-0123`, `631 555 0123` and `+1 631 555 0123` all submit `"contactPhone": "6315550123"`. Missing values, incomplete or extra digits, letters, unsupported country codes, extensions and malformed parentheses are rejected. Phone numbers are never converted to integers.

Formatting occurs after editing (on blur or submission) or when revisiting review: valid values display as `(XXX) XXX-XXXX`; incomplete/invalid values remain unchanged for editing. The normalized number participates in the submission fingerprint, so equivalent formats reuse the same request ID. Current drafts remain in memory during navigation and are restored after expiry only when the existing invitation membership checks match. Phone numbers never enter browser storage, cookies or URL parameters. The input uses `type="tel"` and `autocomplete="tel"` for mobile entry.

Success `data`, **only after all responses have been durably saved**:

```json
{
  "saved": true,
  "savedAt": "2028-03-01T15:05:00Z",
  "receiptId": "fictional-save-receipt"
}
```

The UI requires `saved: true`, a valid `savedAt` instant and nonempty receipt before showing success. Confirmation is on-screen only after this acknowledgement; it makes no delivery promises and introduces no messaging service.

The backend must:

1. Authenticate the token and enforce expiry and the RSVP deadline again at save time.
2. Require exactly the invitation's authorized attendee IDs once each: reject additions, omissions, duplicates and other invitations' IDs.
3. Require `accept` or `decline` for every attendee. Require a guest name only for a `requiresName` attendee accepting. Never trust client-provided display names or authorization flags.
4. Require one `contactPhone` per invitation, even when every attendee declines. Validate it as a ten-digit US phone string and save it in the existing RSVP Phone column. Frontend text limits are 120 characters for names and 1,000 for dietary details; frontend validation is not a security boundary. Normalize/safely store content, including protection against spreadsheet formula injection in the separately maintained backend.
5. Apply the complete invitation change consistently. Do not acknowledge partial writes as saved. Existing responses may be replaced by authorized guests until closure. Define concurrency handling for simultaneous family sessions; this draft proposes last successful complete save wins, to be confirmed.
6. Deduplicate a retried `requestId`, scoped to the invitation, and return the original successful receipt for an identical request. Reject reuse with a different payload. A browser timeout does not prove that the write failed. The frontend keeps the ID while retrying an unchanged payload; edits get a new UUID. Idempotency retention and atomicity must be implemented and agreed separately.

The frontend sends `guestName: null` for named or declining attendees, and empty dietary details for declines. Corrections are preserved locally while navigating. It never persists tokens or guest data to localStorage/sessionStorage, and it does not auto-retry saves.

## Error codes

| Code | Client behavior |
| --- | --- |
| `INVALID_INVITATION` | Incorrect, ambiguous or unassigned name; ask guest to check their name or contact Maya and Benjamin |
| `SESSION_EXPIRED` | Clear API session; require verification; restore drafts only after matching invitation ID and authorized seat IDs |
| `RSVP_CLOSED` | Explain closure; disable submissions and modifications |
| `RATE_LIMITED` | Ask guest to wait before retrying |
| `INVALID_REQUEST` | Ask guest to review answers |
| `SAVE_FAILED` | Keep answers on review; permit retry; no success confirmation |
| `SERVER_ERROR` | Generic temporary-service message |

Local transport errors are `NETWORK`, `TIMEOUT`, `NOT_CONFIGURED`, and `INVALID_RESPONSE`. Browsers generally do not distinguish CORS rejection from other fetch failures; the guest sees a connection message while integration diagnostics must be performed separately. `TIMEOUT` or lost responses leave the save outcome uncertain. Backend rejection errors must mean the request did not save; the frontend never infers a save from an error.

## Outstanding coordination

Transport availability from localhost is manually confirmed. Validate combined verification/session/invitation shapes and one-request lookup/re-verification against this contract using approved test invitations, including `expiresAt`, stable `invitationId`, authorized attendee records, `rsvpOpen` and nullable/timezone-qualified `rsvpDeadline`. Unknown backend error codes currently become a generic service error; coordinate any additional disabled-submission code before release. Confirm privacy omissions, token lifetime, normalized name matching (including ambiguous and unassigned cases), backend deadline/override behavior, field limits, idempotency retention, concurrent updates, rate limits, normalized phone persistence and consistent save acknowledgements. The separately maintained backend must be updated for the renamed RSVP Phone column and `contactPhone` before live submission testing. Use only separately authorized dedicated fictional test invitations; do not submit real RSVPs. Repeat origin-specific browser checks before deployment. No production spreadsheet access is needed to develop this frontend.
