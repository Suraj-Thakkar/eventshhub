import { test, expect } from '@playwright/test';

// BASE_URL removed — playwright.config.ts baseURL is the single source of truth;
// use relative paths throughout so the suite is environment-portable.
const API_BASE        = 'https://api.eventhub.rahulshettyacademy.com/api';
const USER_EMAIL      = 'rahulshetty1@gmail.com';
const USER_PASSWORD   = 'Magiclife1!';
const USER_B_EMAIL    = 'rahulshetty1@yahoo.com';
const USER_B_PASSWORD = 'Magiclife1!';

// ── Helpers ────────────────────────────────────────────────────────────────────

async function login(page) {
  await page.goto('/login');
  await page.getByPlaceholder('you@email.com').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.locator('#login-btn').click();
  // Home page loads after login — "Browse Events →" link confirms successful auth
  await expect(page.getByRole('link', { name: /Browse Events/i }).first()).toBeVisible();
}

/**
 * Books the first available (non-sold-out) event on the events page.
 * Returns { bookingRef, eventTitle } from the confirmation card.
 * Precondition: user must be logged in before calling.
 */
async function bookEvent(page) {
  await page.goto('/events');

  // Pick the first card that has a visible "Book Now" button (not sold out)
  const firstCard = page.getByTestId('event-card').filter({
    has: page.getByTestId('book-now-btn'),
  }).first();
  await expect(firstCard).toBeVisible();

  // Capture title before navigating away
  const eventTitle = (await firstCard.locator('h3').textContent())?.trim() ?? '';
  console.log(`Booking event: "${eventTitle}"`);

  await firstCard.getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(/\/events\/\d+/);

  // Fill booking form
  await page.getByLabel('Full Name').fill('Test User');
  await page.locator('#customer-email').fill('testuser@example.com');
  await page.getByPlaceholder('+91 98765 43210').fill('9876543210');
  await page.locator('.confirm-booking-btn').click();

  // Wait for confirmation card
  const refEl = page.locator('.booking-ref').first();
  await expect(refEl).toBeVisible();
  const bookingRef = (await refEl.textContent())?.trim() ?? '';
  console.log(`Booking confirmed. Ref: ${bookingRef}`);
  return { bookingRef, eventTitle };
}

/**
 * Clears all bookings. Safe to call when already empty.
 */
async function clearBookings(page) {
  await page.goto('/bookings');
  const alreadyEmpty = await page.getByText('No bookings yet').isVisible().catch(() => false);
  if (alreadyEmpty) return;

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /clear all bookings/i }).click();
  await expect(page.getByText('No bookings yet')).toBeVisible();
}

/**
 * Books an event with a specific ticket quantity (default 1).
 * Returns { bookingRef, eventTitle }.
 * Precondition: user must be logged in before calling.
 */
async function bookEventWithQty(page, qty = 1) {
  await page.goto('/events');

  const firstCard = page.getByTestId('event-card').filter({
    has: page.getByTestId('book-now-btn'),
  }).first();
  await expect(firstCard).toBeVisible();

  const eventTitle = (await firstCard.locator('h3').textContent())?.trim() ?? '';
  console.log(`Booking event: "${eventTitle}" (qty=${qty})`);
  await firstCard.getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(/\/events\/\d+/);

  // Increment quantity above the default of 1
  for (let i = 1; i < qty; i++) {
    await page.getByRole('button', { name: '+' }).click();
  }
  await expect(page.locator('#ticket-count')).toHaveText(String(qty));

  await page.getByLabel('Full Name').fill('Test User');
  await page.locator('#customer-email').fill('testuser@example.com');
  await page.getByPlaceholder('+91 98765 43210').fill('9876543210');
  await page.locator('.confirm-booking-btn').click();

  const refEl = page.locator('.booking-ref').first();
  await expect(refEl).toBeVisible();
  const bookingRef = (await refEl.textContent())?.trim() ?? '';
  console.log(`Booking confirmed. Ref: ${bookingRef}`);
  return { bookingRef, eventTitle };
}

/**
 * Navigates from the bookings list to the detail page for the given booking ref.
 * Precondition: user must be logged in before calling.
 */
async function navigateToBookingDetail(page, bookingRef) {
  await page.goto('/bookings');
  const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
  await card.getByRole('link', { name: 'View Details' }).click();
  await expect(page).toHaveURL(/\/bookings\/\d+/);
}

// ── Test Suite ─────────────────────────────────────────────────────────────────

test.describe('Booking Management — Critical Happy Paths', () => {

  // TC-001 ───────────────────────────────────────────────────────────────────
  test('TC-001: displays booking card on bookings list page', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef, eventTitle } = await bookEvent(page);

    // -- Step 2: Navigate to /bookings --
    await page.goto('/bookings');

    // -- Step 3: Assert booking card appears with correct data --
    const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await expect(card).toBeVisible();
    await expect(card).toContainText(eventTitle);
    await expect(card).toContainText('confirmed');
    await expect(card).toContainText(bookingRef);
  });

  // TC-002 ───────────────────────────────────────────────────────────────────
  test('TC-002: shows all sections on booking detail page', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef, eventTitle } = await bookEvent(page);

    // -- Step 2: Navigate to /bookings and click View Details --
    await page.goto('/bookings');
    const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await card.getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/bookings\/\d+/);

    // -- Step 3: Verify breadcrumb shows booking ref --
    await expect(page.locator('nav').getByText(bookingRef)).toBeVisible();

    // -- Step 4: Verify event details section --
    await expect(page.getByText('Event Details')).toBeVisible();
    await expect(page.getByText(eventTitle).first()).toBeVisible();

    // -- Step 5: Verify customer details section --
    await expect(page.getByText('Customer Details')).toBeVisible();
    await expect(page.getByText('Test User')).toBeVisible();

    // -- Step 6: Verify payment summary section --
    await expect(page.getByText('Payment Summary')).toBeVisible();
    await expect(page.getByText('Total Paid')).toBeVisible();

    // -- Step 7: Verify refund eligibility check button is present --
    await expect(page.locator('#check-refund-btn')).toBeVisible();
  });

  // TC-006 ───────────────────────────────────────────────────────────────────
  test('TC-006: navigates to bookings list after booking via View My Bookings link', async ({ page }) => {
    // -- Step 1: Login and clear state --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Book the first available event --
    const { bookingRef } = await bookEvent(page);

    // -- Step 3: Click "View My Bookings" link on the confirmation card --
    await page.getByRole('link', { name: 'View My Bookings' }).click();
    await expect(page).toHaveURL('/bookings');

    // -- Step 4: Assert the new booking appears in the list --
    const bookingCard = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await expect(bookingCard).toBeVisible();
  });

  // TC-102 ───────────────────────────────────────────────────────────────────
  test('TC-102: booking reference starts with first letter of event title (uppercase)', async ({ page }) => {
    // -- Step 1: Login and clear state --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Book first available event and capture title --
    const { bookingRef, eventTitle } = await bookEvent(page);

    // -- Step 3: Assert ref starts with the event title's first char --
    const expectedPrefix = eventTitle[0].toUpperCase();
    expect(bookingRef).toMatch(new RegExp(`^${expectedPrefix}-[A-Z0-9]{6}$`));
    console.log(`Ref "${bookingRef}" correctly starts with "${expectedPrefix}-" (event: "${eventTitle}")`);
  });

  // TC-003 + TC-506 ──────────────────────────────────────────────────────────
  test('TC-003: cancels booking from detail page — shows toast and redirects', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Navigate to booking detail via View Details --
    await page.goto('/bookings');
    const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await card.getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/bookings\/\d+/);

    // -- Step 3: Click Cancel Booking button on detail page --
    await page.getByRole('button', { name: 'Cancel Booking' }).click();

    // -- Step 4: Assert React confirmation dialog appears --
    await expect(page.getByText('Cancel this booking?')).toBeVisible();
    await expect(page.locator('#confirm-dialog-yes')).toBeVisible();

    // -- Step 5: Confirm cancellation --
    await page.locator('#confirm-dialog-yes').click();

    // -- Step 6: Assert redirect to /bookings and success toast --
    await expect(page).toHaveURL('/bookings');
    await expect(page.getByText('Booking cancelled successfully')).toBeVisible();

    // -- Step 7: Assert booking is no longer in the list --
    await expect(page.getByText('No bookings yet')).toBeVisible();
  });

  // TC-004 ───────────────────────────────────────────────────────────────────
  test('TC-004: clears all bookings and shows empty state', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    await bookEvent(page);

    // -- Step 2: Navigate to /bookings and verify booking exists --
    await page.goto('/bookings');
    await expect(page.getByTestId('booking-card').first()).toBeVisible();

    // -- Step 3: Click "Clear all bookings" and accept browser confirm dialog --
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /clear all bookings/i }).click();

    // -- Step 4: Assert empty state --
    await expect(page.getByText('No bookings yet')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Browse Events' })).toBeVisible();
  });

});

// ── Auth & Security ────────────────────────────────────────────────────────────

test.describe('Booking Management — Auth & Security', () => {

  // TC-203 ───────────────────────────────────────────────────────────────────
  test('TC-203: unauthenticated user navigating to /bookings is redirected to /login', async ({ page }) => {
    // Fresh browser context — no token in localStorage
    await page.goto('/bookings');
    // AuthGuard detects no token and calls router.replace('/login')
    await expect(page).toHaveURL('/login');
  });

  // TC-201 ───────────────────────────────────────────────────────────────────
  test('TC-201: User B accessing User A\'s booking URL sees "Access Denied"', async ({ page }) => {
    // -- Step 1: User A logs in, clears state, creates a booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Navigate to booking detail via View Details and capture URL --
    await page.goto('/bookings');
    const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await card.getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/bookings\/\d+/);
    const bookingUrl = page.url();
    console.log(`User A booking URL: ${bookingUrl}`);

    // -- Step 3: Clear User A's session (simulate logout without redirect) --
    await page.evaluate(() => localStorage.removeItem('eventhub_token'));

    // -- Step 4: Log in as User B --
    await page.goto('/login');
    await page.getByPlaceholder('you@email.com').fill(USER_B_EMAIL);
    await page.getByLabel('Password').fill(USER_B_PASSWORD);
    await page.locator('#login-btn').click();
    await expect(page.getByRole('link', { name: /Browse Events/i }).first()).toBeVisible();

    // -- Step 5: User B navigates directly to User A's booking URL --
    await page.goto(bookingUrl);

    // -- Step 6: Assert "Access Denied" message is rendered (HTTP 403 from API) --
    await expect(page.getByText('Access Denied')).toBeVisible();
    await expect(page.getByText('You are not authorized to view this booking.')).toBeVisible();
  });

});

// ── Refund Eligibility ─────────────────────────────────────────────────────────

test.describe('Booking Management — Refund Eligibility', () => {

  // TC-005 ───────────────────────────────────────────────────────────────────
  test('TC-005: qty=1 booking is eligible for refund — green result after 4s spinner', async ({ page }) => {
    // -- Step 1: Login, clear state, book one ticket (default qty=1) --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Navigate to booking detail --
    await navigateToBookingDetail(page, bookingRef);

    // -- Step 3: Click "Check eligibility for refund?" --
    await page.locator('#check-refund-btn').click();

    // -- Step 4: Spinner appears immediately --
    await expect(page.locator('#refund-spinner')).toBeVisible();

    // -- Step 5: Wait for the 4-second client-side timer (Business Rule #8 — no API call) --
    // not.toBeVisible with timeout waits until spinner disappears, up to 6s
    await expect(page.locator('#refund-spinner')).not.toBeVisible({ timeout: 6000 });

    // -- Step 6: Green eligible result is shown --
    await expect(page.locator('#refund-result')).toBeVisible();
    await expect(page.locator('#refund-result')).toContainText('Eligible for refund');
    await expect(page.locator('#refund-result')).toContainText('Single-ticket bookings qualify for a full refund');
  });

  // TC-502 ───────────────────────────────────────────────────────────────────
  test('TC-502: qty=2 booking is ineligible for refund — red result with count after 4s', async ({ page }) => {
    // -- Step 1: Login, clear state, book two tickets --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEventWithQty(page, 2);

    // -- Step 2: Navigate to booking detail --
    await navigateToBookingDetail(page, bookingRef);

    // -- Step 3: Click "Check eligibility for refund?" --
    await page.locator('#check-refund-btn').click();

    // -- Step 4: Spinner appears immediately --
    await expect(page.locator('#refund-spinner')).toBeVisible();

    // -- Step 5: Wait for the 4-second client-side timer to resolve --
    await expect(page.locator('#refund-spinner')).not.toBeVisible({ timeout: 6000 });

    // -- Step 6: Red ineligible result with exact ticket count interpolated --
    await expect(page.locator('#refund-result')).toBeVisible();
    await expect(page.locator('#refund-result')).toContainText('Not eligible for refund');
    await expect(page.locator('#refund-result')).toContainText('Group bookings (2 tickets) are non-refundable');
  });

});

// ── Navigation ─────────────────────────────────────────────────────────────────

test.describe('Booking Management — Navigation', () => {

  // TC-007 ───────────────────────────────────────────────────────────────────
  test('TC-007: navigate from bookings list to detail then back via Back button', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef, eventTitle } = await bookEvent(page);

    // -- Step 2: Arrive at /bookings list; confirm card exists --
    await page.goto('/bookings');
    const card = page.getByTestId('booking-card').filter({ hasText: bookingRef });
    await expect(card).toBeVisible();

    // -- Step 3: Click "View Details" → lands on booking detail page --
    await card.getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/bookings\/\d+/);

    // -- Step 4: Breadcrumb shows booking ref; event title h1 is correct --
    await expect(page.locator('nav').getByText(bookingRef)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(eventTitle);

    // -- Step 5: Click "← Back to My Bookings" --
    await page.getByRole('link', { name: /Back to My Bookings/i }).click();

    // -- Step 6: Back on /bookings; booking card is still present --
    await expect(page).toHaveURL('/bookings');
    await expect(page.getByTestId('booking-card').filter({ hasText: bookingRef })).toBeVisible();
  });

});

// ── Dialog Interactions ────────────────────────────────────────────────────────

test.describe('Booking Management — Dialog Interactions', () => {

  // TC-008 ───────────────────────────────────────────────────────────────────
  test('TC-008: dismissing cancel dialog leaves booking intact', async ({ page }) => {
    // -- Step 1: Login, clear state, create one booking --
    await login(page);
    await clearBookings(page);
    const { bookingRef } = await bookEvent(page);

    // -- Step 2: Navigate to booking detail --
    await navigateToBookingDetail(page, bookingRef);

    // -- Step 3: Click "Cancel Booking" to open the confirm dialog --
    await page.getByRole('button', { name: 'Cancel Booking' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Cancel this booking?')).toBeVisible();

    // -- Step 4: Click "Cancel" (secondary dismiss button) — do NOT confirm --
    // exact: true prevents partial match against "Yes, cancel it"
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    // -- Step 5: Dialog is gone, still on booking detail page --
    await expect(dialog).not.toBeVisible();
    await expect(page).toHaveURL(/\/bookings\/\d+/);

    // -- Step 6: Booking card still present in bookings list --
    await page.goto('/bookings');
    await expect(page.getByTestId('booking-card').filter({ hasText: bookingRef })).toBeVisible();
  });

});

// ── Booking Effects ────────────────────────────────────────────────────────────

test.describe('Booking Management — Booking Effects', () => {

  // TC-105 ───────────────────────────────────────────────────────────────────
  test('TC-105: seat count decreases on booking and restores after cancellation', async ({ page, request }) => {
    // -- Step 1: Login, clear state --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Capture JWT and create a fresh dynamic event with 10 seats via API --
    const token = await page.evaluate(() => localStorage.getItem('eventhub_token'));
    const eventTitle = `Seat Test ${Date.now()}`;
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const createRes = await request.post(`${API_BASE}/events`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: eventTitle, category: 'Conference', city: 'Bangalore', venue: 'Test Venue', eventDate: futureDate, price: 100, totalSeats: 10 },
    });
    const eventId = (await createRes.json()).data?.id;
    console.log(`Created dynamic event: "${eventTitle}" (id=${eventId})`);

    // -- Step 3: Navigate to event detail and record seats before booking --
    await page.goto(`/events/${eventId}`);
    const seatsEl = page.getByText(/\d+ \/ 10 seats/);
    await expect(seatsEl).toBeVisible();
    const seatsText = (await seatsEl.textContent()) ?? '';
    const availBefore = parseInt(seatsText.split(' / ')[0], 10);
    console.log(`Available seats before booking: ${availBefore}`);

    // -- Step 4: Book 1 ticket --
    await page.getByLabel('Full Name').fill('Test User');
    await page.locator('#customer-email').fill('testuser@example.com');
    await page.getByPlaceholder('+91 98765 43210').fill('9876543210');
    await page.locator('.confirm-booking-btn').click();
    const refEl = page.locator('.booking-ref').first();
    await expect(refEl).toBeVisible();
    const bookingRef = (await refEl.textContent())?.trim() ?? '';
    console.log(`Booking confirmed. Ref: ${bookingRef}`);

    // -- Step 5: Verify seat count decreased by 1 --
    await page.goto(`/events/${eventId}`);
    await expect(page.getByText(`${availBefore - 1} / 10 seats`)).toBeVisible();
    console.log(`Seats after booking: ${availBefore - 1}`);

    // -- Step 6: Cancel the booking via the detail page --
    await navigateToBookingDetail(page, bookingRef);
    await page.getByRole('button', { name: 'Cancel Booking' }).click();
    await expect(page.locator('#confirm-dialog-yes')).toBeVisible();
    await page.locator('#confirm-dialog-yes').click();
    await expect(page).toHaveURL('/bookings');
    await expect(page.getByText('Booking cancelled successfully')).toBeVisible();

    // -- Step 7: Verify seat count restored to original --
    await page.goto(`/events/${eventId}`);
    await expect(page.getByText(`${availBefore} / 10 seats`)).toBeVisible();
    console.log(`Seats restored to: ${availBefore}`);
  });

});

// ── Error States ───────────────────────────────────────────────────────────────

test.describe('Booking Management — Error States', () => {

  // TC-301 ───────────────────────────────────────────────────────────────────
  test('TC-301: non-existent booking ID shows "Booking not found" error state', async ({ page }) => {
    // -- Step 1: Login (auth required to reach booking detail) --
    await login(page);

    // -- Step 2: Navigate directly to a booking ID that cannot exist --
    await page.goto('/bookings/99999');

    // -- Step 3: Assert error state renders correctly --
    await expect(page.getByRole('heading', { name: 'Booking not found' })).toBeVisible();
    await expect(page.getByText("This booking doesn't exist or may have been cancelled.")).toBeVisible();

    // -- Step 4: "View My Bookings" recovery link is present and navigates correctly --
    await page.getByRole('link', { name: 'View My Bookings' }).click();
    await expect(page).toHaveURL('/bookings');
  });

});

// ── FIFO Pruning ───────────────────────────────────────────────────────────────

test.describe('Booking Management — FIFO Pruning', () => {

  // TC-102-FIFO ──────────────────────────────────────────────────────────────
  test('TC-102-FIFO: creating a 10th booking auto-prunes the oldest — UI always shows ≤ 9', async ({ page, request }) => {
    // -- Step 1: Login and clear all existing bookings --
    await login(page);
    await clearBookings(page);

    // -- Step 2: Capture JWT for direct API pre-seeding --
    const token = await page.evaluate(() => localStorage.getItem('eventhub_token'));

    // -- Step 3: Pick a static event to book against --
    const eventsRes = await request.get(`${API_BASE}/events?page=1&limit=12`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const eventsData = await eventsRes.json();
    const staticEvent = eventsData.data.find((e) => e.isStatic) ?? eventsData.data[0];
    const eventId = staticEvent.id;
    console.log(`Pre-seeding on event: "${staticEvent.title}" (id=${eventId})`);

    // -- Step 4: Pre-seed 9 bookings via API to hit the FIFO limit --
    let firstRef = null;
    for (let i = 1; i <= 9; i++) {
      const res = await request.post(`${API_BASE}/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          eventId,
          customerName:  `Seed User ${i}`,
          customerEmail: `seed${i}@example.com`,
          customerPhone: '9876543210',
          quantity: 1,
        },
      });
      const body = await res.json();
      const ref = body.data?.bookingRef;
      if (i === 1) firstRef = ref;
      console.log(`Created booking ${i}/9: ${ref}`);
    }

    // -- Step 5: Verify all 9 API-seeded bookings are visible before triggering FIFO --
    await page.goto('/bookings');
    const cards = page.getByTestId('booking-card');
    await expect(cards).toHaveCount(9);

    // -- Step 6: Book a 10th event via UI — triggers FIFO pruning of the oldest --
    const { bookingRef: tenthRef } = await bookEvent(page);
    console.log(`10th booking via UI: ${tenthRef}`);

    // -- Step 7: Return to bookings list — count must still be capped at 9 --
    await page.goto('/bookings');
    await expect(cards).toHaveCount(9);

    // -- Step 8: The 10th (newest) booking appears in the list --
    await expect(cards.filter({ hasText: tenthRef })).toBeVisible();

    // -- Step 9: The 1st (oldest) API booking is gone — FIFO pruned it --
    expect(await cards.filter({ hasText: firstRef }).count()).toBe(0);
    console.log(`Oldest booking "${firstRef}" correctly pruned; newest "${tenthRef}" kept`);
  });

});
