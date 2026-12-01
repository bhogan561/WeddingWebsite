export const limits = Object.freeze({ name: 120, dietary: 1000, email: 254 });

export function validateLookup({ firstName, lastName, pin }) {
  const errors = {};
  for (const [key, value, label] of [
    ['firstName', firstName, 'first name'], ['lastName', lastName, 'last name'],
  ]) {
    if (typeof value !== 'string' || !value.trim()) errors[key] = `Please enter your ${label}.`;
    else if (value.trim().length > limits.name) errors[key] = `Please use ${limits.name} characters or fewer.`;
  }
  if (typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin)) errors.pin = 'Please enter the four digits printed on your invitation.';
  return errors;
}

export function validateAttendees(attendees) {
  const errors = {};
  for (const [index, attendee] of attendees.entries()) {
    if (!['accept', 'decline'].includes(attendee.attendance)) {
      errors[`attendance-${index}`] = `Please choose an attendance response for ${attendee.displayName}.`;
    }
    if (attendee.attendance === 'accept') {
      if (attendee.requiresName && !attendee.guestName.trim()) errors[`guestName-${index}`] = 'Please enter your guest’s full name.';
      else if (attendee.guestName.length > limits.name) errors[`guestName-${index}`] = `Please use ${limits.name} characters or fewer.`;
      if (attendee.dietaryRestrictions.length > limits.dietary) errors[`dietary-${index}`] = `Please use ${limits.dietary} characters or fewer.`;
    }
  }
  return errors;
}

export function validateEmail(email) {
  return typeof email === 'string' && email.length <= limits.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ? {} : { email: 'Please enter a valid email address for your RSVP confirmation.' };
}

export function deadlinePassed(deadline, now = Date.now()) {
  return Boolean(deadline && Number.isFinite(Date.parse(deadline)) && now >= Date.parse(deadline));
}
