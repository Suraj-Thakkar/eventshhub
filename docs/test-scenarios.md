# Booking Management — Test Scenarios

**Feature**: Booking Management (View, Cancel, Clear All, Refund Eligibility)
**Generated**: 2026-05-01
**Coverage**: Happy Path · Business Rules · Security · Negative · Edge Cases · UI State

---

## Happy Path (TC-001–099)

### TC-001: View bookings list with existing bookings
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged-in user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings`
2. Wait for the page to fully load
**Expected Results**:
- `#booking-card` elements are displayed, one per booking
- Each card shows booking reference, event title, quantity, and total price
- "My Bookings" heading is visible
- "Clear all bookings" link is visible
**Business Rule**: Flow 4 — bookings list page
**Suggested Layer**: E2E

---

### TC-002: View booking detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged-in user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings`
2. Click "View Details" on any booking card
3. Wait for the detail page to load
**Expected Results**:
- `h1` shows the event title
- `span.font-mono.font-bold` shows the booking reference
- Event details section: event name, category, date, venue, city
- Customer details section: name, email, phone
- Payment summary section: quantity, price per ticket, total paid
- "Cancel Booking" button is visible
- "Check eligibility for refund?" link is visible (`#check-refund-btn`)
**Business Rule**: Flow 4 — booking detail view
**Suggested Layer**: E2E

---

### TC-003: Cancel a single booking via detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged-in user has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings/:id` for an existing booking
2. Click "Cancel Booking" button
3. A confirm dialog appears — verify it shows the booking ref and seat count
4. Click "Yes, cancel it"
**Expected Results**:
- Toast "Booking cancelled successfully" appears
- Page redirects to `/bookings`
- Cancelled booking no longer appears in the list
**Business Rule**: Business Rule #4 — booking deletion immediately frees seats; cancellation is instant
**Suggested Layer**: E2E

---

### TC-004: Clear all bookings from the bookings list page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: Logged-in user has 3+ bookings
**Steps**:
1. Navigate to `/bookings`
2. Click "Clear all bookings" link
3. Browser confirmation dialog appears — click OK
4. Wait for the list to refresh
**Expected Results**:
- All booking cards are removed
- Empty state is shown ("No bookings yet")
- API `DELETE /api/bookings` called (no `:id`)
**Business Rule**: Business Rule #4 — "Clear All Bookings" removes all bookings in one action
**Suggested Layer**: E2E

---

### TC-005: Check refund eligibility — single ticket (eligible)
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User has a booking with quantity = 1
**Steps**:
1. Navigate to the booking detail page for a 1-ticket booking
2. Click `#check-refund-btn`
3. Wait ~4 seconds for the spinner to resolve
**Expected Results**:
- `#refund-spinner` appears immediately after click
- After ~4 seconds, `#refund-result` appears with green styling
- Text: "Eligible for refund. Single-ticket bookings qualify for a full refund."
**Business Rule**: Business Rule #8 — quantity = 1 → eligible for refund
**Suggested Layer**: E2E

---

### TC-006: Check refund eligibility — multiple tickets (ineligible)
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User has a booking with quantity > 1 (e.g., 3 tickets)
**Steps**:
1. Navigate to the booking detail page for a multi-ticket booking
2. Click `#check-refund-btn`
3. Wait ~4 seconds for the spinner to resolve
**Expected Results**:
- `#refund-spinner` appears immediately after click
- After ~4 seconds, `#refund-result` appears with red styling
- Text: "Not eligible for refund. Group bookings (3 tickets) are non-refundable."
- The ticket count in the message matches the booking quantity
**Business Rule**: Business Rule #8 — quantity > 1 → not eligible, shows exact count
**Suggested Layer**: E2E

---

### TC-007: Navigate from bookings list to detail and back
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User has at least one booking
**Steps**:
1. Navigate to `/bookings`
2. Click "View Details" on a booking card
3. On the detail page, click "← Back to My Bookings"
**Expected Results**:
- Returns to `/bookings`
- Bookings list is still shown correctly
**Business Rule**: Flow 4 — navigation between list and detail
**Suggested Layer**: E2E

---

### TC-008: Dismiss cancel booking confirmation dialog without cancelling
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User has at least one confirmed booking
**Steps**:
1. Navigate to `/bookings/:id`
2. Click "Cancel Booking"
3. In the confirm dialog, click the dismiss/close button (not "Yes, cancel it")
**Expected Results**:
- Dialog closes
- Booking is NOT cancelled
- User remains on the same booking detail page
- Booking still visible in `/bookings`
**Business Rule**: Cancellation requires explicit confirmation
**Suggested Layer**: E2E

---

## Business Rules (TC-100–199)

### TC-101: Booking reference first character matches event title first character
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User books an event with a known title (e.g., "Tech Conference Bangalore")
**Steps**:
1. Book an event titled starting with "T" (e.g., "Tech Conference Bangalore")
2. Navigate to the resulting booking detail page
3. Read the booking reference from `span.font-mono.font-bold`
**Expected Results**:
- The booking reference starts with "T-" (uppercase first letter of event title)
- Example: `T-A3B2C1`
**Business Rule**: Business Rule #7 — `bookingRef` prefix = uppercase first character of event title
**Suggested Layer**: E2E

---

### TC-102: FIFO pruning — 10th booking triggers deletion of oldest
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User already has exactly 9 bookings (the maximum)
**Steps**:
1. Record the IDs/refs of all 9 existing bookings (identify the oldest)
2. Create a 10th booking on a different event
3. Navigate to `/bookings`
**Expected Results**:
- Only 9 bookings are shown
- The oldest booking (by creation date) has been automatically removed
- The newly created booking is present
- No error is thrown to the user
**Business Rule**: Business Rule #4 — max 9 bookings; oldest is pruned automatically (FIFO)
**Suggested Layer**: E2E

---

### TC-103: FIFO pruning prefers a different event over same event
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has 9 bookings; at least one booking is for a different event than the one being booked
**Steps**:
1. User has 9 bookings: 8 on Event A, 1 on Event B
2. Create a 10th booking on Event A
3. Check which booking was pruned
**Expected Results**:
- The booking on Event B (different event) is pruned, not a booking on Event A
- The service tries to prune a booking for a different event first
**Business Rule**: `bookingService.createBooking` — FIFO prefers `findOldestUserBookingExcludingEvent` before falling back to same-event oldest
**Suggested Layer**: API

---

### TC-104: FIFO pruning falls back to same event if no other events
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has 9 bookings all on the same event
**Steps**:
1. User has 9 bookings all for "Tech Conference Bangalore"
2. Create a 10th booking for the same event
**Expected Results**:
- The oldest booking for that event is pruned
- A "same-event fallback" path permanently burns a seat via `decrementSeats`
- New booking is created successfully
**Business Rule**: `bookingService.createBooking` — same-event fallback path permanently decrements event seats
**Suggested Layer**: API

---

### TC-105: Seat count is restored after booking cancellation (dynamic events)
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has a booking on a user-created event
**Steps**:
1. Note the available seats count on the event detail page before cancellation
2. Cancel the booking (via detail page confirm dialog)
3. Navigate back to the event detail page
**Expected Results**:
- Available seats increases by the cancelled booking's quantity
- For dynamic events: `availableSeats = totalSeats - sum(user's remaining bookings)`
- The seat count reflects the cancellation immediately
**Business Rule**: Business Rule #6 — dynamic events compute `availableSeats = totalSeats - sum(user's bookings)`. Cancellation restores the computed value.
**Suggested Layer**: E2E

---

### TC-106: Total price calculated correctly (price × quantity)
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User knows the per-ticket price of an event (e.g., $1499 for Tech Conference Bangalore)
**Steps**:
1. Book "Tech Conference Bangalore" with quantity = 3
2. Navigate to the booking detail page
**Expected Results**:
- Payment summary shows "Price per ticket: $1,499"
- Total Paid shows "$4,497" (1499 × 3)
**Business Rule**: Business Rule #9 — `totalPrice = event.price × quantity`
**Suggested Layer**: E2E

---

### TC-107: Booking status is always "confirmed"
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User has at least one booking
**Steps**:
1. Navigate to `/bookings/:id` for any booking
**Expected Results**:
- Badge on the page shows "confirmed" in green
- API response `data.status` = "confirmed"
- No other status values (e.g., "cancelled", "pending") are ever shown
**Business Rule**: `bookingService.createBooking` — `status: 'confirmed'` is hardcoded at creation
**Suggested Layer**: E2E

---

### TC-108: Booking reference has correct format (PREFIX-6CHARS)
**Category**: Business Rule
**Priority**: P1
**Preconditions**: Create a booking for an event with a known title
**Steps**:
1. Book "Bollywood Night Mumbai" (starts with "B")
2. Note the booking reference on the confirmation screen
**Expected Results**:
- Reference matches pattern `B-[A-Z0-9]{6}` (e.g., `B-F3G4H5`)
- Exactly 8 characters total (1 letter + 1 dash + 6 alphanumeric)
**Business Rule**: Business Rule #7 — `[FIRST_LETTER]-[6_RANDOM_ALPHANUMERIC]`
**Suggested Layer**: E2E

---

## Security (TC-200–299)

### TC-201: Cross-user booking access returns "Access Denied"
**Category**: Security
**Priority**: P0
**Preconditions**: Two separate user accounts exist; User A has a booking
**Steps**:
1. Log in as User A (rahulshetty1@gmail.com)
2. Create a booking and note its ID (e.g., booking ID = 42)
3. Log out; log in as User B (rahulshetty1@yahoo.com)
4. Navigate to `/bookings/42` directly
**Expected Results**:
- Page shows "Access Denied" heading
- Description: "You are not authorized to view this booking."
- "View My Bookings" button is shown
- HTTP 403 from `GET /api/bookings/42`
**Business Rule**: Business Rule #2 — cross-user booking access returns 403
**Suggested Layer**: E2E

---

### TC-202: Unauthenticated request to bookings API returns 401
**Category**: Security
**Priority**: P0
**Preconditions**: No auth token in request
**Steps**:
1. Make a direct API call: `GET /api/bookings` with no Authorization header
**Expected Results**:
- HTTP 401 response
- Body: `{ message: "Unauthorized" }` (or similar)
**Business Rule**: API Reference — missing auth token → 401 Unauthorized
**Suggested Layer**: API

---

### TC-203: Unauthenticated user accessing /bookings is redirected to login
**Category**: Security
**Priority**: P0
**Preconditions**: No user is logged in (localStorage cleared)
**Steps**:
1. Clear localStorage to remove JWT
2. Navigate to `/bookings`
**Expected Results**:
- Redirected to `/login` page (or shown login prompt)
- Bookings content is not displayed
**Business Rule**: Auth middleware enforces authentication on all booking routes
**Suggested Layer**: E2E

---

### TC-204: User cannot cancel another user's booking via API
**Category**: Security
**Priority**: P0
**Preconditions**: User A has a booking (ID = 42); User B is logged in
**Steps**:
1. Log in as User B
2. Make API call: `DELETE /api/bookings/42` with User B's JWT token
**Expected Results**:
- HTTP 403 Forbidden
- Booking 42 still exists and belongs to User A
**Business Rule**: `bookingService.cancelBooking` — `if (booking.userId !== userId) throw ForbiddenError`
**Suggested Layer**: API

---

### TC-205: User cannot clear all bookings of another user via API
**Category**: Security
**Priority**: P0
**Preconditions**: User A has 5 bookings; User B is logged in
**Steps**:
1. Log in as User B with a valid JWT
2. Make API call: `DELETE /api/bookings` with User B's JWT
**Expected Results**:
- Only User B's own bookings are deleted
- User A's bookings remain intact
**Business Rule**: `bookingService.clearAllBookings(userId)` — scoped to the authenticated user
**Suggested Layer**: API

---

### TC-206: Expired JWT token is rejected
**Category**: Security
**Priority**: P1
**Preconditions**: An expired JWT token (7-day TTL has passed)
**Steps**:
1. Craft or use an expired JWT token
2. Make API call: `GET /api/bookings` with the expired token in the Authorization header
**Expected Results**:
- HTTP 401 response
- Session is invalidated; user must re-login
**Business Rule**: Auth — JWT 7-day expiry
**Suggested Layer**: API

---

### TC-207: Booking ID enumeration blocked for non-owners
**Category**: Security
**Priority**: P1
**Preconditions**: User A has bookings with sequential IDs
**Steps**:
1. Log in as User B
2. Enumerate IDs sequentially: `GET /api/bookings/1`, `/api/bookings/2`, etc.
**Expected Results**:
- 403 Forbidden for any booking owned by User A
- 404 Not Found for IDs that don't exist
- No booking data exposed across user boundaries
**Business Rule**: Business Rule #2 — user sandbox isolation; 403 for cross-user access
**Suggested Layer**: API

---

## Negative / Error (TC-300–399)

### TC-301: View a non-existent booking ID
**Category**: Negative
**Priority**: P1
**Preconditions**: User is logged in; booking ID 99999 does not exist
**Steps**:
1. Navigate to `/bookings/99999`
**Expected Results**:
- Page shows "Booking not found" heading
- Description: "This booking doesn't exist or may have been cancelled."
- "View My Bookings" button shown
- API returns HTTP 404
**Business Rule**: `bookingService.getBookingById` — throws `NotFoundError` if not found
**Suggested Layer**: E2E

---

### TC-302: View bookings with no bookings (empty state)
**Category**: Negative
**Priority**: P1
**Preconditions**: User has zero bookings
**Steps**:
1. Navigate to `/bookings`
**Expected Results**:
- Empty state component shows "No bookings yet"
- Description: "You haven't booked any events yet..."
- "Browse Events" button is visible
- No booking cards are shown
- "Clear all bookings" link is still shown (always visible)
**Business Rule**: UI empty state per the bookings page component
**Suggested Layer**: E2E

---

### TC-303: Clear all bookings when there are no bookings
**Category**: Negative
**Priority**: P2
**Preconditions**: User has zero bookings
**Steps**:
1. Navigate to `/bookings`
2. Click "Clear all bookings"
3. Confirm the browser dialog
**Expected Results**:
- API `DELETE /api/bookings` is called
- Response is successful (no error)
- Empty state is still displayed (no change to UI)
**Business Rule**: `bookingService.clearAllBookings` — `deleteAllForUser` with count = 0 is a no-op
**Suggested Layer**: E2E

---

### TC-304: Cancel booking with a non-numeric ID in the URL
**Category**: Negative
**Priority**: P2
**Preconditions**: User is logged in
**Steps**:
1. Navigate to `/bookings/abc`
**Expected Results**:
- Page shows "Booking not found" or renders a 400/404 error state
- No server crash
**Business Rule**: Input validation — booking ID must be a valid integer
**Suggested Layer**: E2E

---

### TC-305: Backend unavailable — bookings list shows error state
**Category**: Negative
**Priority**: P1
**Preconditions**: Backend server is stopped or unreachable
**Steps**:
1. Stop the backend server
2. Navigate to `/bookings`
**Expected Results**:
- Error state component shown: "Couldn't load bookings"
- Description: "Failed to connect to the server. Please try again."
- "Retry" button is visible and re-triggers the fetch
**Business Rule**: UI error handling — `isError` state in `useBookings` hook
**Suggested Layer**: E2E

---

### TC-306: Cancel booking that has already been deleted
**Category**: Negative
**Priority**: P1
**Preconditions**: User has a booking ID; booking is then deleted out-of-band (e.g., via API)
**Steps**:
1. Get a valid booking ID
2. Delete it directly via API: `DELETE /api/bookings/:id`
3. Try to navigate to `/bookings/:id` again
**Expected Results**:
- Page shows "Booking not found" error state
- No crash or unhandled error
**Business Rule**: `bookingService.cancelBooking` — throws `NotFoundError` if booking not found
**Suggested Layer**: API

---

### TC-307: Create booking with missing required fields (customerName blank)
**Category**: Negative
**Priority**: P1
**Preconditions**: User is on an event detail page
**Steps**:
1. Navigate to an event's booking form
2. Leave customerName blank
3. Click "Confirm Booking"
**Expected Results**:
- Booking is not created
- Validation error displayed (name min 2 chars)
- API returns HTTP 400 with validation error details
**Business Rule**: API Reference — missing required fields → 400 validation error; customerName min 2 chars
**Suggested Layer**: E2E

---

### TC-308: Create booking with invalid email format
**Category**: Negative
**Priority**: P1
**Preconditions**: User is on an event booking form
**Steps**:
1. Fill out the form with customerEmail = "notanemail"
2. Click "Confirm Booking"
**Expected Results**:
- Booking is not created
- HTTP 400 validation error for email format
**Business Rule**: Booking model — `customerEmail` must be valid email format per validators
**Suggested Layer**: API

---

### TC-309: Create booking with phone number shorter than 10 digits
**Category**: Negative
**Priority**: P1
**Preconditions**: User is on an event booking form
**Steps**:
1. Fill out the form with customerPhone = "12345"
2. Click "Confirm Booking"
**Expected Results**:
- Booking is not created
- HTTP 400 validation error for phone (min 10 digits)
**Business Rule**: Booking model — `customerPhone` min 10 digits
**Suggested Layer**: API

---

## Edge Cases (TC-400–499)

### TC-401: Create exactly the 9th booking (boundary — no pruning)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has exactly 8 bookings
**Steps**:
1. Create one more booking (the 9th)
2. Navigate to `/bookings`
**Expected Results**:
- All 9 bookings are visible
- No pruning has occurred
- 9th booking is present in the list
**Business Rule**: Business Rule #4 — pruning only triggers when `count >= MAX_USER_BOOKINGS (9)`
**Suggested Layer**: E2E

---

### TC-402: Booking reference collision retry — generates unique ref
**Category**: Edge Case
**Priority**: P3
**Preconditions**: Theoretical scenario (hard to force via UI)
**Steps**:
1. Inspect `bookingService.generateUniqueRef` logic in `backend/src/services/bookingService.js`
2. Understand: up to 10 retry attempts; falls back to timestamp-based ref after 10 collisions
**Expected Results**:
- Every generated booking reference is unique in the DB
- Under extreme collision (>10 attempts), the timestamp fallback format `[PREFIX]-[8CHAR_TIMESTAMP]` is used
**Business Rule**: Business Rule #7 — guaranteed unique booking reference via collision retry
**Suggested Layer**: Unit

---

### TC-403: Book event with exactly 1 available seat, quantity = 1
**Category**: Edge Case
**Priority**: P1
**Preconditions**: An event exists with exactly 1 remaining seat (user perspective)
**Steps**:
1. Find or create an event with 1 available seat
2. Book it with quantity = 1
**Expected Results**:
- Booking succeeds
- Available seats shows 0 after booking
**Business Rule**: `bookingService.createBooking` — seat check: `personalAvailable >= quantity`
**Suggested Layer**: API

---

### TC-404: Book event with quantity = 10 (maximum allowed)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: An event has at least 10 available seats
**Steps**:
1. Navigate to an event with 10+ available seats
2. Increment the ticket count to 10 using the "+" button
3. Fill in the form and confirm the booking
**Expected Results**:
- Booking created with quantity = 10
- Total price = price × 10
- Available seats reduced by 10
**Business Rule**: Booking model — `quantity: Int` with max 10 tickets
**Suggested Layer**: E2E

---

### TC-405: Attempt to book quantity = 11 (exceeds maximum)
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User is on an event detail page
**Steps**:
1. Try to increment ticket count past 10 using the "+" button
2. Or submit directly via API with `quantity: 11`
**Expected Results**:
- UI: "+" button is disabled at 10 (cannot go above 10)
- API: HTTP 400 validation error if `quantity > 10`
**Business Rule**: Booking model — `quantity: Int` 1–10 range
**Suggested Layer**: E2E

---

### TC-406: Attempt to book with insufficient seats
**Category**: Edge Case
**Priority**: P0
**Preconditions**: An event has 2 available seats; user tries to book 5
**Steps**:
1. Via API: `POST /api/bookings` with `quantity: 5` on an event with 2 seats available
**Expected Results**:
- HTTP 400 response
- Message: "Only 2 seat(s) available, but 5 requested"
**Business Rule**: API Reference — `InsufficientSeatsError` → 400; Business Rule #6 — per-user seat availability
**Suggested Layer**: API

---

### TC-407: Booking reference lookup by ref string
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has a booking with known ref (e.g., "T-A3B2C1")
**Steps**:
1. Call `GET /api/bookings/ref/T-A3B2C1` with valid auth token
**Expected Results**:
- Returns the correct booking object
- HTTP 200 with `data: Booking`
**Business Rule**: API Reference — `GET /api/bookings/ref/:ref` endpoint exists
**Suggested Layer**: API

---

### TC-408: Booking ref lookup for non-existent reference
**Category**: Edge Case
**Priority**: P2
**Preconditions**: Reference "Z-XXXXXX" does not exist in the DB
**Steps**:
1. Call `GET /api/bookings/ref/Z-XXXXXX` with valid auth token
**Expected Results**:
- HTTP 404
- Message: `Booking with reference "Z-XXXXXX" not found`
**Business Rule**: `bookingService.getBookingByRef` — throws `NotFoundError`
**Suggested Layer**: API

---

### TC-409: Clear all bookings — verify the DELETE response body
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User has 4 bookings
**Steps**:
1. Call `DELETE /api/bookings` with valid auth token
**Expected Results**:
- HTTP 200
- Response body includes the count of deleted bookings (e.g., `{ deleted: 4 }`)
**Business Rule**: `bookingService.clearAllBookings` — returns `{ deleted: result.count }`
**Suggested Layer**: API

---

### TC-410: FIFO pruning on 10th booking — oldest booking record is gone
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User has 9 bookings; the oldest one has a known booking ref
**Steps**:
1. Record the booking ref of the oldest booking
2. Create a 10th booking on a different event
3. Call `GET /api/bookings/ref/<oldest_ref>`
**Expected Results**:
- HTTP 404 for the oldest booking ref
- The 10th booking is present in the list
**Business Rule**: Business Rule #4 — oldest booking is deleted automatically on overflow
**Suggested Layer**: API

---

## UI State (TC-500–599)

### TC-501: Bookings list shows skeleton loading state
**Category**: UI State
**Priority**: P2
**Preconditions**: User is logged in; backend responds slowly
**Steps**:
1. Throttle the network to Slow 3G
2. Navigate to `/bookings`
3. Observe the page before data loads
**Expected Results**:
- `BookingCardSkeleton` components are rendered (5 placeholder cards)
- No actual content is shown during loading
- No errors are shown while loading
**Business Rule**: UI — `isLoading` state renders skeleton cards
**Suggested Layer**: Component

---

### TC-502: Refund eligibility — spinner shows for ~4 seconds
**Category**: UI State
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Click `#check-refund-btn`
2. Immediately observe `#refund-spinner`
3. Time the duration until `#refund-result` appears
**Expected Results**:
- Spinner (`#refund-spinner`) appears immediately after click
- After approximately 4 seconds (4000ms `setTimeout`), spinner is replaced by `#refund-result`
- "Check eligibility" button is no longer visible once checking starts
**Business Rule**: Business Rule #8 — 4-second spinner animation before showing refund result
**Suggested Layer**: E2E

---

### TC-503: Refund eligibility — check button disappears after clicking
**Category**: UI State
**Priority**: P1
**Preconditions**: User is on a booking detail page
**Steps**:
1. Verify `#check-refund-btn` is visible (status = 'idle')
2. Click `#check-refund-btn`
**Expected Results**:
- `#check-refund-btn` is no longer visible after click (status changes to 'checking')
- Spinner replaces it
- Once result shows, neither button nor spinner is visible
**Business Rule**: Business Rule #8 — UI state machine: idle → checking → eligible/ineligible
**Suggested Layer**: E2E

---

### TC-504: Cancel booking button shows confirm dialog
**Category**: UI State
**Priority**: P1
**Preconditions**: User is on a booking detail page with a confirmed booking
**Steps**:
1. Click "Cancel Booking" button
**Expected Results**:
- `ConfirmDialog` modal opens
- Title: "Cancel this booking?"
- Description includes the booking ref and seat count
- Two buttons: "Yes, cancel it" (danger) and close/dismiss
**Business Rule**: UI — cancellation requires explicit confirmation via ConfirmDialog
**Suggested Layer**: E2E

---

### TC-505: Cancel booking shows loading state in confirm dialog
**Category**: UI State
**Priority**: P2
**Preconditions**: User has clicked "Yes, cancel it" and cancellation is in progress
**Steps**:
1. Click "Cancel Booking" → confirm dialog → click "Yes, cancel it"
2. Observe the confirm dialog during the API call
**Expected Results**:
- "Yes, cancel it" button shows a loading spinner (`isPending = true`)
- The button is disabled during the request
- Dialog remains open until the request completes
**Business Rule**: UI — `isPending` state from `useCancelBooking` drives dialog loading state
**Suggested Layer**: E2E

---

### TC-506: Clear all bookings — button shows "Clearing…" during request
**Category**: UI State
**Priority**: P2
**Preconditions**: User has at least one booking
**Steps**:
1. Click "Clear all bookings"
2. Confirm the browser dialog
3. Observe the button text during the API call
**Expected Results**:
- Button text changes to "Clearing…"
- Button is disabled (`disabled={clearing}`)
- After completion, button returns to normal and bookings list refreshes
**Business Rule**: UI — `clearing` state variable drives the button's loading text and disabled state
**Suggested Layer**: E2E

---

### TC-507: Cross-user booking URL shows "Access Denied" UI
**Category**: UI State
**Priority**: P0
**Preconditions**: User B navigates to User A's booking URL
**Steps**:
1. Log in as User B
2. Navigate directly to `/bookings/<userA_booking_id>`
3. Wait for the page to render
**Expected Results**:
- Page title shows "Access Denied"
- Description: "You are not authorized to view this booking."
- "View My Bookings" button navigates back to `/bookings`
- Cancel Booking button is NOT shown
**Business Rule**: Business Rule #2; UI — `is403` check in `BookingDetailPage` renders `EmptyState` with "Access Denied"
**Suggested Layer**: E2E

---

### TC-508: Booking detail page — event title in h1 and breadcrumb shows booking ref
**Category**: UI State
**Priority**: P2
**Preconditions**: User has a confirmed booking
**Steps**:
1. Navigate to `/bookings/:id`
**Expected Results**:
- `h1` shows the event title
- Breadcrumb shows: "My Bookings / [bookingRef]" where bookingRef is in monospace font
- Booking reference badge is styled with indigo background
- Status badge shows "confirmed" in green
**Business Rule**: UI — booking detail layout with breadcrumb navigation
**Suggested Layer**: E2E

---

### TC-509: Empty bookings page — "Browse Events" button navigates to /events
**Category**: UI State
**Priority**: P2
**Preconditions**: User has zero bookings
**Steps**:
1. Navigate to `/bookings`
2. Click "Browse Events" button in the empty state
**Expected Results**:
- User is navigated to `/events`
**Business Rule**: UI empty state — `<Link href="/events">` wraps the Browse Events button
**Suggested Layer**: E2E

---

### TC-510: Bookings page pagination controls appear with multiple pages
**Category**: UI State
**Priority**: P2
**Preconditions**: User has enough bookings to span multiple API pages
**Steps**:
1. Use API to inspect pagination response for `/api/bookings?page=1&limit=9`
2. If `totalPages > 1`, navigate to `/bookings?page=2`
**Expected Results**:
- Pagination component is rendered
- Current page is highlighted
- Navigating to page 2 shows the next set of bookings
**Business Rule**: Business Rule #4 — bookings page shows max 9 at a time with pagination
**Suggested Layer**: E2E
