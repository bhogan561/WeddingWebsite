import { config } from './config.js';
import { createApi, mockAllowed } from './api/client.js';
import { ApiError } from './api/errors.js';
import { createState, loadInvitation, prepareSubmission } from './state.js';
import { validateLookup, validateAttendees, validatePhone, formatPhone, limits } from './validation.js';

const $ = id => document.getElementById(id);
const developmentMode = document.querySelector('meta[name="rsvp-development"]')?.content;
const developmentMarker = developmentMode === 'mock';
const isMock = mockAllowed(location.hostname, developmentMarker);
const panels = [$('lookup-form'), $('attendance-form'), $('review-form'), $('confirmation')];
let state = createState();
let api;
let reauthenticating = false;
let validationNotice = false;
const stepContent = [
  ['A little note of reply', 'Find your invitation', 'Enter your first and last name as they appear on your invitation.'],
  ['Your invitation', 'Will you join us?', 'Please reply for every guest on your invitation. We look forward to celebrating together.'],
  ['One last look', 'Review your RSVP', 'Take a moment to check everyone’s details, then send your reply.'],
  ['With heartfelt thanks', 'Your RSVP is saved', 'Thank you for being part of our next chapter.'],
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function notice(message = '') {
  validationNotice = false;
  $('notice').textContent = message;
  $('notice').hidden = !message;
}

function showStep(step, focus = true) {
  state.step = step;
  panels.forEach((panel, index) => { panel.hidden = index !== step - 1; });
  const [kicker, heading, intro] = stepContent[step - 1];
  $('step-kicker').textContent = kicker;
  $('step-heading').textContent = heading;
  $('step-intro').textContent = intro;
  document.querySelectorAll('.progress li').forEach((item, index) => {
    item.classList.toggle('complete', index < step - 1);
    if (index === step - 1) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  if (focus) $('step-heading').focus();
}

function clearErrors() {
  document.querySelectorAll('.field-error').forEach(node => { node.textContent = ''; node.hidden = true; });
  document.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
}

function clearFieldError(id) {
  const error = $(`${id}-error`);
  if (error) { error.textContent = ''; error.hidden = true; }
  const control = $(id);
  control?.removeAttribute('aria-invalid');
  if (control?.tagName === 'FIELDSET') control.querySelectorAll('input').forEach(input => input.removeAttribute('aria-invalid'));
  if (validationNotice && !document.querySelector('.field-error:not([hidden])')) notice();
}

function showErrors(errors) {
  clearErrors();
  const entries = Object.entries(errors);
  for (const [id, message] of entries) {
    $(`${id}-error`).textContent = message;
    $(`${id}-error`).hidden = false;
    $(id).setAttribute('aria-invalid', 'true');
    if ($(id).tagName === 'FIELDSET') $(id).querySelectorAll('input').forEach(input => input.setAttribute('aria-invalid', 'true'));
  }
  if (entries.length) {
    notice('Please check the highlighted details before continuing.');
    validationNotice = true;
    const first = $(entries[0][0]);
    (first.tagName === 'FIELDSET' ? first.querySelector('input') : first).focus();
  }
  return entries.length > 0;
}

function setBusy(busy, message = '') {
  state.busy = busy;
  $('rsvp').setAttribute('aria-busy', String(busy));
  $('request-status').textContent = message;
  document.querySelectorAll('form input, form textarea, form button, #modify-rsvp').forEach(control => {
    control.disabled = busy || (state.closed && (control.type === 'submit' || control.id === 'modify-rsvp'));
  });
}

function enforceDeadline() {
  // Only the backend's rsvpOpen / RSVP_CLOSED decision can close responses.
  // A past deadline may be intentionally overridden by an administrator.
  if (state.closed) {
    document.querySelectorAll('button[type="submit"], #modify-rsvp').forEach(button => { button.disabled = true; });
    notice(new ApiError('RSVP_CLOSED').message);
    return true;
  }
  return false;
}

function showDeadline() {
  const deadline = state.deadline ? new Date(state.deadline) : null;
  $('deadline-note').hidden = !deadline;
  $('deadline-note').textContent = deadline ? `RSVP deadline: ${deadline.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}.` : '';
}

function handleError(error) {
  const safeError = error instanceof ApiError ? error : new ApiError('SERVER_ERROR');
  if (safeError.code === 'SESSION_EXPIRED') {
    reauthenticating = true;
    showStep(1);
  }
  if (safeError.code === 'RSVP_CLOSED') state.closed = true;
  notice(safeError.message);
}

function makeTextField(index, property, label, hint, multiline = false) {
  const id = `${property === 'dietaryRestrictions' ? 'dietary' : property}-${index}`;
  const wrapper = element('div', 'field');
  const labelNode = element('label', '', label);
  labelNode.htmlFor = id;
  const input = element(multiline ? 'textarea' : 'input');
  input.id = id;
  input.name = id;
  if (!multiline) input.type = 'text';
  input.autocomplete = 'off';
  input.maxLength = multiline ? limits.dietary : limits.name;
  input.value = state.attendees[index][property];
  input.setAttribute('aria-describedby', `${id}-hint ${id}-error`);
  input.required = property === 'guestName';
  input.addEventListener('input', () => { state.attendees[index][property] = input.value; clearFieldError(id); });
  const hintNode = element('p', 'field-hint', hint);
  hintNode.id = `${id}-hint`;
  const error = element('p', 'field-error');
  error.id = `${id}-error`;
  error.hidden = true;
  wrapper.append(labelNode, input, hintNode, error);
  return wrapper;
}

function renderAttendees() {
  $('existing-response-note').hidden = !state.hasExistingResponse;
  $('attendee-fields').replaceChildren();
  state.attendees.forEach((attendee, index) => {
    const fieldset = element('fieldset', 'attendee');
    fieldset.append(element('legend', '', attendee.displayName));
    const choices = element('fieldset', 'attendance-choices');
    choices.id = `attendance-${index}`;
    choices.setAttribute('aria-describedby', `attendance-${index}-error`);
    choices.append(element('legend', '', 'Attendance (required)'));
    const acceptedFields = element('div', 'accepted-fields');
    acceptedFields.hidden = attendee.attendance !== 'accept';
    for (const [value, label] of [['accept', 'Joyfully accepts'], ['decline', 'Regretfully declines']]) {
      const option = element('label', 'radio-option');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = `attendance-${index}`;
      radio.value = value;
      radio.required = true;
      radio.checked = attendee.attendance === value;
      radio.setAttribute('aria-describedby', `attendance-${index}-error`);
      radio.addEventListener('change', () => {
        state.attendees[index].attendance = value;
        clearFieldError(`attendance-${index}`);
        acceptedFields.hidden = value !== 'accept';
        if (value === 'decline') {
          clearFieldError(`guestName-${index}`);
          clearFieldError(`dietary-${index}`);
        }
        // Hidden answers stay in memory for corrections; declined payloads omit them.
      });
      option.append(radio, element('span', '', label));
      choices.append(option);
    }
    const error = element('p', 'field-error');
    error.id = `attendance-${index}-error`;
    error.hidden = true;
    choices.append(error);
    if (attendee.requiresName) acceptedFields.append(makeTextField(index, 'guestName', 'Guest’s full name (required)', 'Please tell us the name of the guest joining you.'));
    acceptedFields.append(makeTextField(index, 'dietaryRestrictions', 'Dietary restrictions or allergies (optional)', 'Please enter any dietary needs again when updating your RSVP. Leaving this blank replaces previously supplied dietary information.', true));
    fieldset.append(choices, acceptedFields);
    $('attendee-fields').append(fieldset);
  });
}

function renderReview() {
  $('review-summary').replaceChildren();
  state.attendees.forEach(attendee => {
    const article = element('article', 'review-attendee');
    article.append(element('h3', '', attendee.displayName));
    article.append(element('p', 'response-label', attendee.attendance === 'accept' ? 'Joyfully accepts' : 'Regretfully declines'));
    if (attendee.attendance === 'accept') {
      const details = element('dl');
      if (attendee.requiresName) details.append(element('dt', '', 'Guest’s full name'), element('dd', '', attendee.guestName.trim()));
      details.append(element('dt', '', 'Dietary restrictions or allergies'), element('dd', '', attendee.dietaryRestrictions.trim() || 'None noted'));
      article.append(details);
    }
    $('review-summary').append(article);
  });
  state.phone = formatPhone(state.phone);
  $('phone').value = state.phone;
}

function resetInvitation() {
  api.clearSession();
  state = createState();
  reauthenticating = false;
  $('lookup-form').reset();
  $('phone').value = '';
  $('attendee-fields').replaceChildren();
  $('review-summary').replaceChildren();
  $('confirmation-copy').textContent = '';
  $('saved-note').textContent = '';
  clearErrors();
  notice();
  setBusy(false);
  showDeadline();
  showStep(1);
  enforceDeadline();
}

$('lookup-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!api || state.busy || enforceDeadline()) return;
  notice();
  const credentials = { firstName: $('firstName').value.trim(), lastName: $('lastName').value.trim() };
  if (showErrors(validateLookup(credentials))) return;
  setBusy(true, 'Finding your invitation…');
  try {
    const invitation = await api.verifyInvitation(credentials);
    loadInvitation(state, invitation, { preserveDraft: reauthenticating });
    reauthenticating = false;
    $('lookup-form').reset();
    renderAttendees();
    showDeadline();
    showStep(2);
    enforceDeadline();
  } catch (error) { handleError(error); }
  finally { setBusy(false); }
});

$('attendance-form').addEventListener('submit', event => {
  event.preventDefault();
  if (state.busy || enforceDeadline()) return;
  notice();
  if (showErrors(validateAttendees(state.attendees))) return;
  renderReview();
  showStep(3);
});

for (const id of ['firstName', 'lastName']) $(id).addEventListener('input', () => clearFieldError(id));
$('phone').addEventListener('input', () => { state.phone = $('phone').value; clearFieldError('phone'); });
// Format complete numbers only after editing ends. Typing, paste, selection and
// deletion remain native, and incomplete drafts are left exactly as entered.
$('phone').addEventListener('blur', event => {
  // Updating the value during a pointer click can move the viewport between
  // mouse-down and mouse-up. Let submission format after the click completes.
  if (event.relatedTarget?.matches('#review-form button[type="submit"]')) return;
  state.phone = formatPhone($('phone').value);
  $('phone').value = state.phone;
});
$('edit-attendance').addEventListener('click', () => { notice(); clearErrors(); showStep(2); enforceDeadline(); });
$('start-over').addEventListener('click', resetInvitation);
$('modify-rsvp').addEventListener('click', () => { if (!enforceDeadline()) { notice(); renderAttendees(); showStep(2); } });

$('review-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy || enforceDeadline()) return;
  notice();
  if (showErrors(validatePhone(state.phone))) return;
  state.phone = formatPhone(state.phone);
  $('phone').value = state.phone;
  // Also revalidate attendance immediately before sending.
  if (Object.keys(validateAttendees(state.attendees)).length) { showStep(2); showErrors(validateAttendees(state.attendees)); return; }
  const payload = prepareSubmission(state);
  setBusy(true, 'Saving your RSVP…');
  try {
    const result = await api.submitRsvp(payload);
    state.savedAt = result.savedAt;
    $('confirmation-copy').textContent = state.attendees.some(a => a.attendance === 'accept')
      ? 'We’re so happy you’ll be joining us. Your invitation’s responses have been saved.'
      : 'We’ll miss you on our day. Thank you for letting us know; your invitation’s responses have been saved.';
    $('saved-note').textContent = `Saved ${new Date(result.savedAt).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}.`;
    showStep(4);
  } catch (error) { handleError(error); }
  finally { setBusy(false); if (state.closed) enforceDeadline(); }
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) enforceDeadline(); });
window.addEventListener('pagehide', () => { api?.clearSession(); });
window.addEventListener('pageshow', event => { if (event.persisted && api) resetInvitation(); });

async function initialize() {
  $('development-banner').hidden = !isMock && developmentMode !== 'live';
  if (developmentMode === 'live') $('development-banner').textContent = 'Local live API preview · Real RSVP backend · Use approved test invitations only';
  document.title = `Kindly reply · ${config.couple}`;
  $('couple-names').textContent = config.fullNames;
  // Keep the intended line breaks without interpreting settings as HTML.
  const names = config.fullNames.split(' & ');
  if (names.length === 2) $('couple-names').replaceChildren(document.createTextNode(names[0]), element('br'), element('span', '', '&'), element('br'), document.createTextNode(names[1]));
  $('wedding-date').textContent = config.weddingDateLabel;
  $('wedding-date').dateTime = config.weddingDate;
  $('footer-date').textContent = config.weddingDateLabel;
  document.querySelectorAll('[data-main-link]').forEach(link => { link.href = config.mainWebsiteUrl; });
  try {
    api = await createApi(config, { hostname: location.hostname, developmentMarker });
    if (!isMock && !config.apiEndpoint) {
      notice(new ApiError('NOT_CONFIGURED').message);
      $('lookup-form').querySelector('button').disabled = true;
    }
    showDeadline();
    enforceDeadline();
  } catch (error) {
    handleError(error);
    $('lookup-form').querySelector('button').disabled = true;
  }
}

initialize();
