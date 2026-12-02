import { test, expect } from '@playwright/test';
import { config } from '../../public/js/config.js';
import { previewUrls } from '../support/preview-urls.js';
import { readdir, readFile } from 'node:fs/promises';
import { fixtures } from '../../dev/mock-fixtures.js';

async function verify(page, firstName = 'Avery', lastName = 'Willow') {
  await page.getByLabel('First name', { exact: true }).fill(firstName);
  await page.getByLabel('Last name', { exact: true }).fill(lastName);
  await page.getByRole('button', { name: 'Find my invitation' }).click();
  await expect(page.locator('#rsvp')).toHaveAttribute('aria-busy', 'false');
}
async function attend(page, response = 'Joyfully accepts') {
  for (const radio of await page.getByRole('radio', { name: response, exact: true }).all()) await radio.check();
}
async function review(page, phone = '6315550123') {
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await page.getByLabel('Phone number', { exact: true }).fill(phone);
}
async function submit(page) {
  await page.getByRole('button', { name: 'Send RSVP', exact: true }).click();
}
const blockedRequests = new WeakMap();
test.beforeEach(async ({ context, page }) => {
  const blocked = [];
  blockedRequests.set(context, blocked);
  // No automated scenario may contact the deployed backend, including saves.
  // Explicit page-level API intercepts below take precedence over this guard.
  await context.route(/^https?:\/\//, route => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') return route.fallback();
    blocked.push(route.request().url());
    return route.abort('blockedbyclient');
  });
  await page.goto('/');
});
test.afterEach(async ({ context }) => {
  expect(blockedRequests.get(context), 'Unexpected external requests were blocked').toEqual([]);
});

test('individual completes RSVP, has no preselected answer, and can modify', async ({ page }, testInfo) => {
  await expect(page.locator('#lookup-form input')).toHaveCount(2);
  await expect(page.locator('#lookup-form input[list], #lookup-form datalist')).toHaveCount(0);
  for (const input of await page.locator('#lookup-form input').all()) await expect(input).toHaveAttribute('autocomplete', 'off');
  await page.screenshot({ path: testInfo.outputPath('invitation.png'), fullPage: true, animations: 'disabled' });
  await verify(page);
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeVisible();
  await expect(page.locator('input[type=radio]:checked')).toHaveCount(0);
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.locator('#attendance-0-error')).toBeVisible();
  await attend(page);
  await expect(page.locator('#attendance-0-error')).toBeHidden();
  await expect(page.getByRole('alert')).toBeHidden();
  await page.getByLabel('Dietary restrictions or allergies (optional)').fill('Vegetarian');
  await page.screenshot({ path: testInfo.outputPath('attendance.png'), fullPage: true, animations: 'disabled' });
  await review(page);
  await expect(page.locator('#review-summary')).toContainText('Vegetarian');
  await page.screenshot({ path: testInfo.outputPath('review.png'), fullPage: true, animations: 'disabled' });
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  await expect(page.locator('#confirmation')).not.toContainText(/email|SMS|text message/i);
  await page.screenshot({ path: testInfo.outputPath('confirmation.png'), fullPage: true, animations: 'disabled' });
  await expect(page.getByRole('link', { name: 'Return to our wedding website' })).toHaveAttribute('href', 'https://hogan2028.com');
  await page.getByRole('button', { name: 'Make a change' }).click();
  await expect(page.getByRole('radio', { name: 'Joyfully accepts', exact: true })).toBeChecked();
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)')).toHaveValue('Vegetarian');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('(631) 555-0123');
});

test('named couple gets exactly two authorized seats', async ({ page }) => {
  // Either named attendee finds the complete invitation.
  await verify(page, 'Quinn', 'Meadow');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Rowan Meadow', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Quinn Meadow', exact: true })).toBeVisible();
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('accepting unnamed guest requires a name, retains corrections, and renders text safely', async ({ page }) => {
  await verify(page, 'Jules', 'Brook');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page);
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.locator('#guestName-1-error')).toBeVisible();
  const name = '<img src=x onerror=alert(1)> River Brook';
  await page.getByLabel('Guest’s full name (required)').fill(name);
  await page.getByLabel('Dietary restrictions or allergies (optional)').nth(1).fill('No <b>peanuts</b>');
  await review(page, '6315550123');
  await expect(page.locator('#review-summary')).toContainText(name);
  await expect(page.locator('#review-summary img, #review-summary b, #review-summary script')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to attendance' }).click();
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue(name);
  await review(page, '6315550123');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  expect(page.url()).not.toContain('?');
});

test('family renders four named attendees with independent responses', async ({ page }) => {
  await verify(page, 'Morgan', 'Fern');
  await expect(page.locator('.attendee')).toHaveCount(4);
  await attend(page, 'Regretfully declines');
  await page.getByRole('radio', { name: 'Joyfully accepts', exact: true }).first().check();
  await expect(page.locator('.accepted-fields:visible')).toHaveCount(1);
  await review(page);
  await expect(page.locator('.review-attendee')).toHaveCount(4);
  await expect(page.locator('#review-form input[type=tel]')).toHaveCount(1);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('existing RSVP shows attendance only and requires personal details again', async ({ page }) => {
  await verify(page, 'Sage', 'Clover');
  await expect(page.locator('input[type=radio]:checked')).toHaveCount(2);
  await expect(page.locator('#existing-response-note')).toContainText('reenter your phone number and any applicable guest names and dietary restrictions');
  await expect(page.locator('#existing-response-note')).toContainText('Leaving dietary restrictions blank replaces previously supplied dietary information');
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('');
  for (const dietary of await page.getByLabel('Dietary restrictions or allergies (optional)').all()) await expect(dietary).toHaveValue('');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.locator('#guestName-1-error')).toBeVisible();
  await page.getByLabel('Guest’s full name (required)').fill('Rowan Clover');
  await page.getByRole('radio', { name: 'Regretfully declines', exact: true }).first().check();
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('');
  await submit(page);
  await expect(page.locator('#phone-error')).toBeVisible();
  await page.getByLabel('Phone number', { exact: true }).fill('6315550123');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Make a change' }).click();
  await page.getByRole('button', { name: 'Find another invitation' }).click();
  await verify(page, 'Sage', 'Clover');
  await expect(page.locator('input[type=radio]:checked')).toHaveCount(2);
  await expect(page.getByRole('radio', { name: 'Regretfully declines', exact: true }).first()).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Joyfully accepts', exact: true }).nth(1)).toBeChecked();
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('');
  await page.getByLabel('Guest’s full name (required)').fill('River Clover');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('');
  await submit(page);
  await expect(page.locator('#phone-error')).toBeVisible();
  await page.reload();
  await verify(page, 'Sage', 'Clover');
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('');
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

for (const [scenario, firstName, lastName] of [
  ['incorrect name', 'Nobody', 'Fictional'],
  ['ambiguous name', 'Alex', 'Orchard'],
  ['unassigned invitation', 'Taylor', 'Pine'],
]) {
  test(`${scenario} gives the same friendly assistance message`, async ({ page }) => {
    await verify(page, firstName, lastName);
    await expect(page.getByRole('alert')).toHaveText('We couldn’t find a matching invitation. Please check your first and last name or contact Maya and Benjamin for assistance.');
    await expect(page.locator('.attendee')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeEnabled();
  });
}

test('expired session requires verification and preserves the authorized draft', async ({ page }) => {
  await verify(page, 'Ellis', 'Grove');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await page.getByLabel('Dietary restrictions or allergies (optional)').fill('No sesame');
  await review(page, '6315550123');
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('session has expired');
  await expect(page.getByRole('heading', { name: 'Find your invitation' })).toBeVisible();
  await verify(page, 'Ellis', 'Grove');
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)')).toHaveValue('No sesame');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('(631) 555-0123');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('closed RSVPs without a deadline prevent responses', async ({ page }) => {
  await verify(page, 'Remy', 'Vale');
  await expect(page.getByRole('alert')).toHaveText('Online RSVPs are currently closed. Please contact Maya and Benjamin if you need assistance.');
  await expect(page.getByRole('button', { name: 'Review RSVP' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toHaveCount(0);
});

test('RSVP closure during submission is terminal and never confirms success', async ({ page }) => {
  await verify(page, 'Sky', 'Elm');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('alert')).toHaveText('Online RSVPs are currently closed. Please contact Maya and Benjamin if you need assistance.');
  await expect(page.getByRole('button', { name: 'Send RSVP', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toHaveCount(0);
});

test('network failure is recoverable and never reveals backend details', async ({ page }) => {
  await verify(page, 'Arden', 'Lake');
  await expect(page.getByRole('alert')).toContainText('check your connection');
  await verify(page);
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeVisible();
});

test('failed save keeps answers and retry confirms only after success', async ({ page }) => {
  await verify(page, 'Finley', 'Reed');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm');
  await expect(page.getByRole('heading', { name: 'Review your RSVP' })).toBeVisible();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('(631) 555-0123');
  await submit(page);
  await expect(page.getByRole('button', { name: 'Send RSVP', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('name lookup ignores case and surrounding whitespace', async ({ page }) => {
  await verify(page, ' aVeRy ', ' wIlLoW ');
  await expect(page.getByRole('group', { name: 'Avery Willow', exact: true })).toBeVisible();
});

test('entire invitation may decline, including an unnamed guest without a name', async ({ page }) => {
  await verify(page, 'Blair', 'Moss');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page, 'Regretfully declines');
  await review(page, '');
  await expect(page.locator('#review-summary').getByText('Regretfully declines', { exact: true })).toHaveCount(2);
  await submit(page);
  await expect(page.locator('#phone-error')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Review your RSVP' })).toBeVisible();
  await page.getByLabel('Phone number', { exact: true }).fill('6315550123');
  await submit(page);
  await expect(page.getByText('We’ll miss you on our day.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Make a change' }).click();
  await page.getByRole('button', { name: 'Find another invitation' }).click();
  await verify(page, 'Jules', 'Brook');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page, 'Regretfully declines');
  await expect(page.getByLabel('Guest’s full name (required)')).toBeHidden();
  await review(page);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('keyboard navigation, phone errors, focus, progress, and responsive overflow', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to RSVP form' })).toBeFocused();
  await verify(page);
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeFocused();
  await attend(page);
  await review(page, 'invalid');
  await submit(page);
  await expect(page.getByLabel('Phone number', { exact: true })).toBeFocused();
  await expect(page.locator('#phone-error')).toBeVisible();
  await expect(page.locator('[aria-current=step]')).toContainText('Review');
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('phone accepts common US formats and formats only after editing', async ({ page }) => {
  await verify(page);
  await attend(page);
  await review(page, '');
  const phone = page.getByLabel('Phone number', { exact: true });
  await expect(phone).toHaveAttribute('type', 'tel');
  await expect(phone).toHaveAttribute('autocomplete', 'tel');
  await expect(phone).toHaveAttribute('required', '');
  await expect(phone).toHaveAttribute('aria-describedby', 'phone-hint phone-error');
  await expect(page.locator('#phone-hint')).toHaveText('In case we need to contact you regarding your RSVP or wedding arrangements.');
  for (const value of ['6315550123', '(631) 555-0123', '631-555-0123', '631 555 0123', '+1 631 555 0123']) {
    await phone.fill(value);
    await expect(phone).toHaveValue(value);
    await page.getByRole('heading', { name: 'Review your RSVP' }).focus();
    await expect(phone).toHaveValue('(631) 555-0123');
  }
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('phone supports paste, deletion, mid-number editing and navigation with partial drafts', async ({ page, context }) => {
  await verify(page);
  await attend(page);
  await review(page, '');
  const phone = page.getByLabel('Phone number', { exact: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('+1 631 555 0123'));
  await phone.focus();
  await phone.press('Control+V');
  await expect(phone).toHaveValue('+1 631 555 0123');
  await page.getByRole('heading', { name: 'Review your RSVP' }).focus();
  await expect(phone).toHaveValue('(631) 555-0123');
  await phone.focus();
  await phone.press('End');
  await phone.press('Backspace');
  await expect(phone).toHaveValue('(631) 555-012');
  await phone.press('Tab');
  await expect(phone).toHaveValue('(631) 555-012');
  await phone.press('End');
  await phone.press('3');
  await phone.evaluate(input => input.setSelectionRange(1, 4));
  await phone.press('6');
  await phone.press('3');
  await phone.press('2');
  await expect(phone).toHaveValue('(632) 555-0123');
  await phone.fill('631');
  await page.getByRole('button', { name: 'Back to attendance' }).click();
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(phone).toHaveValue('631');
  await phone.fill('631-555-0123');
  await page.getByRole('button', { name: 'Back to attendance' }).click();
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(phone).toHaveValue('(631) 555-0123');
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookies: document.cookie }))).toEqual({ local: 0, session: 0, cookies: '' });
  expect(page.url()).not.toContain('?');
});

test('missing, incomplete and alphabetic phone numbers block submission accessibly', async ({ page }) => {
  await verify(page);
  await attend(page);
  await review(page, '');
  const phone = page.getByLabel('Phone number', { exact: true });
  for (const value of ['', '631555012', '63155501234', '6315550123abc', '631-CALL-NOW']) {
    await phone.fill(value);
    await submit(page);
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#phone-error')).toContainText('valid 10-digit US phone number');
    await expect(page.getByRole('heading', { name: 'Review your RSVP' })).toBeVisible();
  }
  await phone.fill('6315550123');
  await expect(page.locator('#phone-error')).toBeHidden();
  await expect(phone).not.toHaveAttribute('aria-invalid');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('production build has no mock activation, guest data, or public dev files', async ({ page, request }) => {
  const dist = new URL('../../dist/', import.meta.url);
  for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const content = await readFile(`${entry.parentPath}/${entry.name}`, 'utf8');
    for (const fixture of fixtures) expect(content).not.toContain(`${fixture.firstName} ${fixture.lastName}`);
    expect(content).not.toMatch(/63155501\d{2}|fictional-token|fictional-seat/);
  }
  await page.goto(`${previewUrls.production}/?mock=true`);
  await expect(page.locator('#development-banner')).toBeHidden();
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeEnabled();
  expect(await page.locator('meta[name=rsvp-development]').count()).toBe(0);
  for (const file of ['/__dev/mock-api.js', '/__dev/mock-fixtures.js', '/dev/mock-fixtures.js', '/package.json']) {
    expect((await request.get(`${previewUrls.production}${file}`)).status()).toBe(404);
  }
  expect((await request.get(`${previewUrls.production}/robots.txt`)).status()).toBe(200);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  let captured;
  await page.route(config.apiEndpoint, route => {
    captured = route.request().postDataJSON();
    return route.fulfill({ json: { ok: false, error: { code: 'INVALID_INVITATION' } } });
  });
  // This fictional invitation exists in mocks; rejection proves production used
  // the configured transport rather than silently falling back to mock data.
  await verify(page);
  expect(captured).toEqual({ version: 1, action: 'verifyInvitation', firstName: 'Avery', lastName: 'Willow' });
  await expect(page.getByRole('alert')).toContainText('couldn’t find a matching invitation');
  await expect(page.locator('.attendee')).toHaveCount(0);
});

test('missing endpoint still disables lookup without falling back to mocks', async ({ page }) => {
  await page.route('**/js/config.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(config.apiEndpoint, '') });
  });
  await page.goto(`${previewUrls.production}/`);
  await expect(page.getByRole('alert')).toContainText('aren’t available just yet');
  await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeDisabled();
});

test('live preview uses intercepted transport, honors backend override, and retries failed saves', async ({ page, request }) => {
  const captured = [];
  let saveAttempts = 0;
  await page.route(config.apiEndpoint, async route => {
    const req = route.request();
    const payload = req.postDataJSON();
    captured.push(payload);
    expect(req.method()).toBe('POST');
    expect(req.headers()['content-type']).toBe('text/plain;charset=UTF-8');
    let envelope;
    if (payload.action === 'verifyInvitation') envelope = { ok: true, data: { sessionToken: 'fictional-intercepted-token', expiresAt: '2099-01-01T00:00:00Z', invitation: {
      invitationId: 'fictional-live-test', rsvpOpen: true, rsvpDeadline: '2020-01-01T00:00:00Z',
      contactPhone: '', attendees: [{ id: 'fictional-live-seat', displayName: 'Avery Willow', requiresName: false, response: null }],
    } } };
    else if (payload.action === 'submitRsvp') {
      envelope = ++saveAttempts === 1
        ? { ok: false, error: { code: 'SAVE_FAILED' } }
        : { ok: true, data: { saved: true, savedAt: '2028-01-01T00:00:00Z', receiptId: 'fictional-intercepted-receipt' } };
    } else throw new Error('Unexpected API action');
    await route.fulfill({ json: envelope });
  });
  await page.goto(`${previewUrls.live}/?mock=true`);
  await expect(page.locator('#development-banner')).toContainText('Real RSVP backend');
  await expect(page.locator('meta[name=rsvp-development]')).toHaveAttribute('content', 'live');
  for (const file of ['/__dev/mock-api.js', '/__dev/mock-fixtures.js']) {
    expect((await request.get(`${previewUrls.live}${file}`)).status()).toBe(404);
  }
  await verify(page);
  expect(captured.map(p => p.action)).toEqual(['verifyInvitation']);
  expect(captured[0]).toEqual({ version: 1, action: 'verifyInvitation', firstName: 'Avery', lastName: 'Willow' });
  await expect(page.locator('#deadline-note')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review RSVP' })).toBeEnabled();
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm');
  await expect(page.getByRole('heading', { name: 'Review your RSVP' })).toBeVisible();
  // Formatting-only corrections must preserve the normalized retry payload.
  await page.getByLabel('Phone number', { exact: true }).fill('+1 631 555 0123');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  expect(captured.map(p => p.action)).toEqual(['verifyInvitation', 'submitRsvp', 'submitRsvp']);
  expect(captured[1].sessionToken).toBe('fictional-intercepted-token');
  expect(captured[1]).toEqual(captured[2]);
  expect(captured[2]).toEqual({
    version: 1, action: 'submitRsvp', sessionToken: 'fictional-intercepted-token', requestId: expect.any(String),
    contactPhone: '6315550123',
    attendees: [{ attendeeId: 'fictional-live-seat', attendance: 'accept', guestName: null, dietaryRestrictions: '' }],
  });
});

test('expired session re-verification makes exactly one request and restores the current draft', async ({ page }) => {
  const captured = [];
  let saveAttempts = 0;
  const invitation = {
    invitationId: 'fictional-reauth-invitation', rsvpOpen: true, rsvpDeadline: null, contactPhone: '',
    attendees: [{ id: 'fictional-reauth-seat', displayName: 'Your guest', requiresName: true, response: { attendance: 'accept' } }],
  };
  await page.route(config.apiEndpoint, route => {
    const payload = route.request().postDataJSON();
    captured.push(payload);
    if (payload.action === 'verifyInvitation') return route.fulfill({ json: { ok: true, data: {
      sessionToken: `fictional-token-${captured.length}`, expiresAt: '2099-01-01T00:00:00Z', invitation,
    } } });
    if (payload.action === 'submitRsvp') return route.fulfill({ json: ++saveAttempts === 1
      ? { ok: false, error: { code: 'SESSION_EXPIRED' } }
      : { ok: true, data: { saved: true, savedAt: '2028-01-01T00:00:00Z', receiptId: 'fictional-reauth-receipt' } },
    });
    throw new Error(`Unexpected API action: ${payload.action}`);
  });
  await page.goto(previewUrls.live);
  await verify(page, 'Jules', 'Brook');
  expect(captured.map(p => p.action)).toEqual(['verifyInvitation']);
  await expect(page.locator('#attendance-form')).not.toContainText(invitation.invitationId);
  await page.getByLabel('Guest’s full name (required)').fill('River Brook');
  await page.getByLabel('Dietary restrictions or allergies (optional)').fill('No sesame');
  await review(page, '6315550123');
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('session has expired');
  const requestsBeforeReverification = captured.length;
  await verify(page, 'Jules', 'Brook');
  expect(captured.slice(requestsBeforeReverification)).toEqual([
    { version: 1, action: 'verifyInvitation', firstName: 'Jules', lastName: 'Brook' },
  ]);
  await expect(page.getByRole('radio', { name: 'Joyfully accepts', exact: true })).toBeChecked();
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('River Brook');
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)')).toHaveValue('No sesame');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Phone number', { exact: true })).toHaveValue('(631) 555-0123');
  expect(captured.map(p => p.action)).toEqual(['verifyInvitation', 'submitRsvp', 'verifyInvitation']);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  expect(captured[3].sessionToken).toBe('fictional-token-3');
  expect(captured[3]).toEqual({ ...captured[1], sessionToken: 'fictional-token-3' });
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('malformed combined invitation response stays on lookup and allows retry', async ({ page }) => {
  const captured = [];
  await page.route(config.apiEndpoint, route => {
    captured.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true, data: {
      sessionToken: 'fictional-malformed-token', expiresAt: '2099-01-01T00:00:00Z',
      invitation: { invitationId: 'fictional-malformed-invitation', rsvpOpen: true, rsvpDeadline: null, attendees: [] },
    } } });
  });
  await page.goto(previewUrls.live);
  await verify(page);
  await expect(page.getByRole('alert')).toContainText('unexpected response');
  await expect(page.getByRole('heading', { name: 'Find your invitation' })).toBeVisible();
  await expect(page.locator('.attendee')).toHaveCount(0);
  expect(captured).toEqual([{ version: 1, action: 'verifyInvitation', firstName: 'Avery', lastName: 'Willow' }]);
  await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeEnabled();
});
