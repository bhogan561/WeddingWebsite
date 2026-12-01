import { test, expect } from '@playwright/test';

async function verify(page, firstName = 'Avery', lastName = 'Willow', pin = '1042') {
  await page.getByLabel('First name', { exact: true }).fill(firstName);
  await page.getByLabel('Last name', { exact: true }).fill(lastName);
  await page.getByLabel('Invitation PIN', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Find my invitation' }).click();
  await expect(page.locator('#rsvp')).toHaveAttribute('aria-busy', 'false');
}
async function attend(page, response = 'Joyfully accepts') {
  for (const radio of await page.getByRole('radio', { name: response, exact: true }).all()) await radio.check();
}
async function review(page, email = 'avery@example.test') {
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await page.getByLabel('Confirmation email', { exact: true }).fill(email);
}
async function submit(page) {
  await page.getByRole('button', { name: 'Send RSVP', exact: true }).click();
}
test.beforeEach(async ({ page }) => { await page.goto('/'); });

test('individual completes RSVP, has no preselected answer, and can modify', async ({ page }, testInfo) => {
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
  await page.screenshot({ path: testInfo.outputPath('confirmation.png'), fullPage: true, animations: 'disabled' });
  await expect(page.getByRole('link', { name: 'Return to our wedding website' })).toHaveAttribute('href', 'https://hogan2028.com');
  await page.getByRole('button', { name: 'Make a change' }).click();
  await expect(page.getByRole('radio', { name: 'Joyfully accepts', exact: true })).toBeChecked();
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)')).toHaveValue('Vegetarian');
});

test('named couple gets exactly two authorized seats', async ({ page }) => {
  await verify(page, 'Rowan', 'Meadow', '2846');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Rowan Meadow', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Quinn Meadow', exact: true })).toBeVisible();
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('accepting unnamed guest requires a name, retains corrections, and renders text safely', async ({ page }) => {
  await verify(page, 'Jules', 'Brook', '3601');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page);
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.locator('#guestName-1-error')).toBeVisible();
  const name = '<img src=x onerror=alert(1)> River Brook';
  await page.getByLabel('Guest’s full name (required)').fill(name);
  await page.getByLabel('Dietary restrictions or allergies (optional)').nth(1).fill('No <b>peanuts</b>');
  await review(page, 'jules@example.test');
  await expect(page.locator('#review-summary')).toContainText(name);
  await expect(page.locator('#review-summary img, #review-summary b, #review-summary script')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to attendance' }).click();
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue(name);
  await review(page, 'jules@example.test');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
  expect(page.url()).not.toContain('?');
});

test('family renders four named attendees with independent responses', async ({ page }) => {
  await verify(page, 'Morgan', 'Fern', '4720');
  await expect(page.locator('.attendee')).toHaveCount(4);
  await attend(page, 'Regretfully declines');
  await page.getByRole('radio', { name: 'Joyfully accepts', exact: true }).first().check();
  await expect(page.locator('.accepted-fields:visible')).toHaveCount(1);
  await review(page);
  await expect(page.locator('.review-attendee')).toHaveCount(4);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('existing RSVP prepopulates and a saved modification is retrieved on re-verification', async ({ page }) => {
  await verify(page, 'Sage', 'Clover', '5839');
  await expect(page.locator('input[type=radio]:checked')).toHaveCount(2);
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('River Clover');
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)').first()).toHaveValue('Vegetarian');
  await page.getByLabel('Guest’s full name (required)').fill('Rowan Clover');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Confirmation email', { exact: true })).toHaveValue('sage@example.test');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Make a change' }).click();
  await page.getByRole('button', { name: 'Find another invitation' }).click();
  await verify(page, 'Sage', 'Clover', '5839');
  await expect(page.getByLabel('Guest’s full name (required)')).toHaveValue('Rowan Clover');
});

test('invalid lookup is friendly and clears the PIN', async ({ page }) => {
  await verify(page, 'Nobody', 'Fictional', '9999');
  await expect(page.getByRole('alert')).toContainText('couldn’t find a matching invitation');
  await expect(page.getByLabel('Invitation PIN', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeEnabled();
});

test('expired session requires verification and preserves the authorized draft', async ({ page }) => {
  await verify(page, 'Ellis', 'Grove', '6948');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await page.getByLabel('Dietary restrictions or allergies (optional)').fill('No sesame');
  await review(page, 'ellis@example.test');
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('session has expired');
  await expect(page.getByRole('heading', { name: 'Find your invitation' })).toBeVisible();
  await verify(page, 'Ellis', 'Grove', '6948');
  await expect(page.getByLabel('Dietary restrictions or allergies (optional)')).toHaveValue('No sesame');
  await page.getByRole('button', { name: 'Review RSVP' }).click();
  await expect(page.getByLabel('Confirmation email', { exact: true })).toHaveValue('ellis@example.test');
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('closed deadline prevents responses', async ({ page }) => {
  await verify(page, 'Remy', 'Vale', '7057');
  await expect(page.getByRole('alert')).toContainText('deadline has passed');
  await expect(page.getByRole('button', { name: 'Review RSVP' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toHaveCount(0);
});

test('deadline closing during submission is terminal and never confirms success', async ({ page }) => {
  await verify(page, 'Sky', 'Elm', '2493');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('deadline has passed');
  await expect(page.getByRole('button', { name: 'Send RSVP', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toHaveCount(0);
});

test('network failure is recoverable and never reveals backend details', async ({ page }) => {
  await verify(page, 'Arden', 'Lake', '8166');
  await expect(page.getByRole('alert')).toContainText('check your connection');
  await verify(page);
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeVisible();
});

test('failed save keeps answers and retry confirms only after success', async ({ page }) => {
  await verify(page, 'Finley', 'Reed', '9275');
  await expect(page.locator('.attendee')).toHaveCount(1);
  await attend(page);
  await review(page);
  await submit(page);
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm');
  await expect(page.getByRole('heading', { name: 'Review your RSVP' })).toBeVisible();
  await expect(page.getByLabel('Confirmation email', { exact: true })).toHaveValue('avery@example.test');
  await submit(page);
  await expect(page.getByRole('button', { name: 'Send RSVP', exact: true })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('PIN with leading zeros is verified as a string', async ({ page }) => {
  await verify(page, 'Wren', 'Ash', '0042');
  await expect(page.getByRole('group', { name: 'Wren Ash', exact: true })).toBeVisible();
});

test('entire invitation may decline, including an unnamed guest without a name', async ({ page }) => {
  await verify(page, 'Blair', 'Moss', '1384');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page, 'Regretfully declines');
  await review(page);
  await expect(page.locator('#review-summary').getByText('Regretfully declines', { exact: true })).toHaveCount(2);
  await submit(page);
  await expect(page.getByText('We’ll miss you on our day.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Make a change' }).click();
  await page.getByRole('button', { name: 'Find another invitation' }).click();
  await verify(page, 'Jules', 'Brook', '3601');
  await expect(page.locator('.attendee')).toHaveCount(2);
  await attend(page, 'Regretfully declines');
  await expect(page.getByLabel('Guest’s full name (required)')).toBeHidden();
  await review(page);
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Your RSVP is saved' })).toBeVisible();
});

test('keyboard navigation, email errors, focus, progress, and responsive overflow', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to RSVP form' })).toBeFocused();
  await verify(page);
  await expect(page.getByRole('heading', { name: 'Will you join us?' })).toBeFocused();
  await attend(page);
  await review(page, 'invalid');
  await submit(page);
  await expect(page.getByLabel('Confirmation email', { exact: true })).toBeFocused();
  await expect(page.locator('#email-error')).toBeVisible();
  await expect(page.locator('[aria-current=step]')).toContainText('Review');
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('production build has no mock activation, guest data, or public dev files', async ({ page, request }) => {
  await page.goto('http://127.0.0.1:4174/?mock=true');
  await expect(page.locator('#development-banner')).toBeHidden();
  await expect(page.getByRole('alert')).toContainText('aren’t available just yet');
  await expect(page.getByRole('button', { name: 'Find my invitation' })).toBeDisabled();
  expect(await page.locator('meta[name=rsvp-development]').count()).toBe(0);
  for (const file of ['/__dev/mock-api.js', '/__dev/mock-fixtures.js', '/dev/mock-fixtures.js', '/package.json']) {
    expect((await request.get(`http://127.0.0.1:4174${file}`)).status()).toBe(404);
  }
  expect((await request.get('http://127.0.0.1:4174/robots.txt')).status()).toBe(200);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});
