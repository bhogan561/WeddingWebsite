// Entirely fictional examples, published solely for local development.
export const fixtures = [
  { key: 'individual', firstName: 'Avery', lastName: 'Willow', attendees: [{ id: 'individual-1', displayName: 'Avery Willow', requiresName: false }] },
  { key: 'couple', firstName: 'Rowan', lastName: 'Meadow', attendees: [{ id: 'couple-1', displayName: 'Rowan Meadow', requiresName: false }, { id: 'couple-2', displayName: 'Quinn Meadow', requiresName: false }] },
  { key: 'unnamed', firstName: 'Jules', lastName: 'Brook', attendees: [{ id: 'unnamed-1', displayName: 'Jules Brook', requiresName: false }, { id: 'unnamed-2', displayName: 'Your guest', requiresName: true }] },
  { key: 'family', firstName: 'Morgan', lastName: 'Fern', attendees: ['Morgan', 'Casey', 'Riley', 'Robin'].map((name, i) => ({ id: `family-${i}`, displayName: `${name} Fern`, requiresName: false })) },
  { key: 'existing', firstName: 'Sage', lastName: 'Clover', attendees: [{ id: 'existing-1', displayName: 'Sage Clover', requiresName: false, response: { attendance: 'accept' } }, { id: 'existing-2', displayName: 'Your guest', requiresName: true, response: { attendance: 'accept' } }] },
  { key: 'expired', firstName: 'Ellis', lastName: 'Grove', attendees: [{ id: 'expired-1', displayName: 'Ellis Grove', requiresName: false }] },
  { key: 'closed', firstName: 'Remy', lastName: 'Vale', attendees: [{ id: 'closed-1', displayName: 'Remy Vale', requiresName: false }] },
  { key: 'network', firstName: 'Arden', lastName: 'Lake', attendees: [{ id: 'network-1', displayName: 'Arden Lake', requiresName: false }] },
  { key: 'failed', firstName: 'Finley', lastName: 'Reed', attendees: [{ id: 'failed-1', displayName: 'Finley Reed', requiresName: false }] },
  { key: 'declining', firstName: 'Blair', lastName: 'Moss', attendees: [{ id: 'declining-1', displayName: 'Blair Moss', requiresName: false }, { id: 'declining-2', displayName: 'Drew Moss', requiresName: false }] },
  { key: 'ambiguous-a', firstName: 'Alex', lastName: 'Orchard', attendees: [{ id: 'ambiguous-a-1', displayName: 'Alex Orchard', requiresName: false }] },
  { key: 'ambiguous-b', firstName: 'Alex', lastName: 'Orchard', attendees: [{ id: 'ambiguous-b-1', displayName: 'Alex Orchard', requiresName: false }] },
  { key: 'unassigned', firstName: 'Taylor', lastName: 'Pine', assigned: false, attendees: [] },
  { key: 'override', firstName: 'Wren', lastName: 'Ash', attendees: [{ id: 'override-1', displayName: 'Wren Ash', requiresName: false }] },
  { key: 'closing', firstName: 'Sky', lastName: 'Elm', attendees: [{ id: 'closing-1', displayName: 'Sky Elm', requiresName: false }] },
];
