export const limits = Object.freeze({ name: 120, dietary: 1000 });

export function validateLookup({ firstName, lastName }) {
  const errors = {};
  for (const [key, value, label] of [
    ['firstName', firstName, 'first name'], ['lastName', lastName, 'last name'],
  ]) {
    if (typeof value !== 'string' || !value.trim()) errors[key] = `Please enter your ${label}.`;
    else if (value.trim().length > limits.name) errors[key] = `Please use ${limits.name} characters or fewer.`;
  }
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

// Validate the whole input before removing formatting; never discard letters or
// extra digits to turn an invalid number into a valid one. Keep numbers as strings.
export function normalizePhone(value) {
  if (typeof value !== 'string' || !/^(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}$/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 ? digits.slice(1) : digits;
}

export function formatPhone(value) {
  const digits = normalizePhone(value);
  return digits ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : value;
}

export function validatePhone(phone) {
  return normalizePhone(phone) !== null
    ? {} : { phone: 'Please enter a valid 10-digit US phone number, including the area code.' };
}
