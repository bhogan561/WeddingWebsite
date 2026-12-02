# Fictional local invitations

Use only with `npm run dev` at http://127.0.0.1:4173 (localhost port 4173). **All names and responses below are fabricated public test fixtures.** No real guest data is present. Lookup requires only first and last names, ignores capitalization and surrounding whitespace, and returns the complete invitation in the single verification response. Any named member can find their invitation. Reload resets everything.

| Scenario | First name | Last name | Expected behavior |
| --- | --- | --- | --- |
| Individual | Avery | Willow | One named attendee, initially unanswered; also try `avery` / `WILLOW` |
| Named couple | Rowan or Quinn | Meadow | Rowan and Quinn, two independent responses |
| Unnamed guest | Jules | Brook | Jules plus one authorized unnamed attendee; full name required when accepting |
| Family | Morgan | Fern | Morgan, Casey, Riley and Robin, four named seats |
| Previously submitted RSVP | Sage | Clover | Both accepting; phone number, dietary details and actual guest name remain blank. Reenter applicable details to submit; blank dietary fields replace earlier information |
| Incorrect name | Nobody | Fictional | Friendly message asking guest to check their name or contact Maya and Benjamin |
| Ambiguous name | Alex | Orchard | Same generic `INVALID_INVITATION` message; multiple matching invitations are not disclosed |
| Unassigned invitation | Taylor | Pine | Same generic `INVALID_INVITATION` message; no authorized invitation |
| Expired session | Ellis | Grove | First save returns session expiry; one verification request restores the authorized current draft and permits a mock save |
| Closed RSVPs | Remy | Vale | `rsvpOpen: false` with no deadline; neutral closure message, submission disabled |
| Administrative override | Wren | Ash | `rsvpOpen: true` with a past deadline; submissions remain allowed |
| Network failure | Arden | Lake | Lookup fails with a connection message; other invitations still work |
| Failed submission | Finley | Reed | First save fails, answers remain, unchanged retry succeeds |
| Entire invitation declining | Blair | Moss | Blair and Drew can both decline; all other invitations can also decline |
| Closes during save | Sky | Elm | Lookup succeeds; save returns `RSVP_CLOSED`, never a success confirmation |

Mocks use the same client/session boundary as the deployed transport. They simulate a short delay and keep sessions, fictional attendance updates and receipts exclusively in page memory. Lookup never returns previously entered phone numbers, dietary details or actual unnamed guest names, including after a mock save. Only the current page's draft can survive review/back navigation or re-verification of the same invitation. No guest data or session token enters browser storage. These are browser modules, not a backend service or backend implementation template.

Use the reserved fictional number `6315550123`, or paste `(631) 555-0123` or `+1 631 555 0123`, on review. One phone number is required for the entire invitation, including all declines. Numbers format on blur and submit as ten-digit strings under `contactPhone`; a formatting-only change retains the retry request ID. Partial drafts are preserved during navigation, and expired-session recovery restores only the current page draft for matching invitation membership. A fresh lookup requires phone reentry. Try blank, `631555012` and `631-CALL-NOW` for validation errors. Mock saves produce on-screen confirmation only.

The automated suite covers typing, actual clipboard paste, deletion, mid-number edits, phone validation/normalization, required phone entry for declines, navigation and recovery, equivalent-format retries, exact `contactPhone` payloads, and these scenarios plus malformed session metadata and nested invitations, successful and failed submissions, idempotent retries, production exclusion of fictional fixtures, and exactly one API request for both initial lookup and expired-session re-verification through intercepted live transport. All deployed-endpoint calls in browser tests are intercepted with fictional responses; external network traffic is blocked.

Manual checks worth repeating when the design changes:

1. Use only the keyboard to find an invitation, choose all responses, review, correct and save in mock mode.
2. Accept an unnamed guest without a name; confirm the error points to that field. Decline the same guest and confirm no name is required.
3. Look up Sage Clover. Confirm attendance prepopulates, personal fields are blank, and the reentry and dietary replacement guidance is visible.
4. Enter angle brackets in a name or dietary field; confirm review displays literal text.
5. Paste a phone number, edit and delete digits, navigate back to attendance, then return to review. Confirm complete numbers format on blur and incomplete drafts survive. Trigger a failed save and retry without changing answers. Trigger expiry and reenter the same name; confirm the current draft returns.
6. Try 320 px, tablet and desktop widths, increased text size and reduced motion.
7. Build and run production preview. Confirm `?mock=true` does nothing and development modules return 404. Production uses the deployed endpoint; do not use mock names there or submit real responses.
