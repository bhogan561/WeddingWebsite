# Fictional local invitations

Use only with `npm run dev` at http://127.0.0.1:4173. **All names, PINs and responses below are fabricated public test fixtures.** No real guest data is present. Match names without regard to capitalization; PINs are exact strings. Reload resets everything.

| Scenario | First name | Last name | Fictional PIN | Expected behavior |
| --- | --- | --- | --- | --- |
| 1. Individual | Avery | Willow | `1042` | One named attendee, initially unanswered |
| 2. Named couple | Rowan | Meadow | `2846` | Rowan and Quinn, two independent responses |
| 3. Unnamed guest | Jules | Brook | `3601` | Jules plus one authorized unnamed attendee; full name required only when accepting |
| 4. Family | Morgan | Fern | `4720` | Morgan, Casey, Riley and Robin, four named seats |
| 5. Existing response | Sage | Clover | `5839` | Both accepting, guest River Clover, dietary details and `sage@example.test` prepopulated; edit, save and verify again without reloading to retrieve changes |
| 6. Invalid lookup | Nobody | Fictional | `9999` | Friendly mismatch message; any wrong name/PIN combination also fails |
| 7. Expired session | Ellis | Grove | `6948` | First save returns session expiry; verify again to restore the authorized draft and successfully save |
| 8. Closed deadline | Remy | Vale | `7057` | Backend reports RSVPs closed; response submission stays disabled |
| 9. Network failure | Arden | Lake | `8166` | Lookup fails with a connection message; other invitations still work |
| 10. Failed submission | Finley | Reed | `9275` | First save fails, answers remain, retry succeeds |
| 11. Leading zeros | Wren | Ash | `0042` | Exact four-character PIN works; numeric `42` is invalid |
| 12. Entire invitation declining | Blair | Moss | `1384` | Choose decline for Blair and Drew, then review and save; all other invitations can also decline |
| Extra: closes during save | Sky | Elm | `2493` | Lookup succeeds; save returns `RSVP_CLOSED`, never a success confirmation |

All mocks use the same client/session boundary as the future real transport. They simulate a short delay and keep sessions, fictional updates and receipts exclusively in the page's memory. They are browser modules, not a backend service and not a backend implementation template.

Manual checks worth repeating when the design changes:

1. Use only the keyboard to find an invitation, choose all responses, review, correct and save.
2. Accept the unnamed guest without a name; confirm the error points to that field. Decline the same guest and confirm no name is required.
3. Enter angle brackets in a name or dietary field; confirm review displays literal text.
4. Trigger a failed save and confirm success remains hidden. Retry without changing answers.
5. Try 320 px, tablet and desktop widths, increased text size and reduced motion.
6. Build and run production preview. Confirm `?mock=true` does nothing, development modules return 404, and the unconfigured API message appears.
