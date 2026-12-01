// Entirely fictional examples, published solely for local development.
export const fixtures = [
  { key: 'individual', firstName: 'Avery', lastName: 'Willow', pin: '1042', attendees: [{ id: 'individual-1', displayName: 'Avery Willow', requiresName: false }] },
  { key: 'couple', firstName: 'Rowan', lastName: 'Meadow', pin: '2846', attendees: [{ id: 'couple-1', displayName: 'Rowan Meadow', requiresName: false }, { id: 'couple-2', displayName: 'Quinn Meadow', requiresName: false }] },
  { key: 'unnamed', firstName: 'Jules', lastName: 'Brook', pin: '3601', attendees: [{ id: 'unnamed-1', displayName: 'Jules Brook', requiresName: false }, { id: 'unnamed-2', displayName: 'Your guest', requiresName: true }] },
  { key: 'family', firstName: 'Morgan', lastName: 'Fern', pin: '4720', attendees: ['Morgan', 'Casey', 'Riley', 'Robin'].map((name, i) => ({ id: `family-${i}`, displayName: `${name} Fern`, requiresName: false })) },
  { key: 'existing', firstName: 'Sage', lastName: 'Clover', pin: '5839', confirmationEmail: 'sage@example.test', attendees: [{ id: 'existing-1', displayName: 'Sage Clover', requiresName: false, response: { attendance: 'accept', dietaryRestrictions: 'Vegetarian', guestName: null } }, { id: 'existing-2', displayName: 'Your guest', requiresName: true, response: { attendance: 'accept', dietaryRestrictions: 'No peanuts', guestName: 'River Clover' } }] },
  { key: 'expired', firstName: 'Ellis', lastName: 'Grove', pin: '6948', attendees: [{ id: 'expired-1', displayName: 'Ellis Grove', requiresName: false }] },
  { key: 'closed', firstName: 'Remy', lastName: 'Vale', pin: '7057', attendees: [{ id: 'closed-1', displayName: 'Remy Vale', requiresName: false }] },
  { key: 'network', firstName: 'Arden', lastName: 'Lake', pin: '8166', attendees: [{ id: 'network-1', displayName: 'Arden Lake', requiresName: false }] },
  { key: 'failed', firstName: 'Finley', lastName: 'Reed', pin: '9275', attendees: [{ id: 'failed-1', displayName: 'Finley Reed', requiresName: false }] },
  { key: 'leading-zero', firstName: 'Wren', lastName: 'Ash', pin: '0042', attendees: [{ id: 'leading-zero-1', displayName: 'Wren Ash', requiresName: false }] },
  { key: 'declining', firstName: 'Blair', lastName: 'Moss', pin: '1384', attendees: [{ id: 'declining-1', displayName: 'Blair Moss', requiresName: false }, { id: 'declining-2', displayName: 'Drew Moss', requiresName: false }] },
  { key: 'closing', firstName: 'Sky', lastName: 'Elm', pin: '2493', attendees: [{ id: 'closing-1', displayName: 'Sky Elm', requiresName: false }] },
];
