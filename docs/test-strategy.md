# Test Strategy — Booking Confirmation
**Generated**: 2026-05-01
**Scope**: Booking creation and confirmation (TC-101, TC-106–108, TC-307–309, TC-401–410) and the full booking management lifecycle (TC-001–510)
**Input**: `docs/test-scenarios.md` — 51 test cases across TC-001–TC-510
**Pyramid target**: Wide at unit/API, narrow at E2E

---

## 1. Distribution Table

| Layer     | Count | Focus                                              | Approx. Run Time |
|-----------|-------|----------------------------------------------------|------------------|
| Unit      | 1     | Pure ref-generation logic (no I/O)                 | < 1s             |
| API       | 22    | Backend contracts, auth enforcement, business rules, input validation | ~7s |
| Component | 3     | Isolated UI state: skeleton, state machine, loading | ~1s             |
| E2E       | 25    | Critical user journeys, multi-page flows, full-stack verification | ~8–12 min |
| **Total** | **51**|                                                    |                  |

Pyramid shape: **1 Unit → 22 API → 3 Component → 25 E2E** ✓

---

## 2. Unit Tests (1)

_Criteria: Pure function, no I/O, no DB._
_Source: `backend/src/services/bookingService.js`_

| TC     | Name                                    | Function / File:Line                                          |
|--------|-----------------------------------------|---------------------------------------------------------------|
| TC-402 | Booking ref collision retry generates unique ref | `generateUniqueRef()` / `randomRef()` — `bookingService.js:8–30` |

**Rationale**: `randomRef()` (lines 8–15) is a pure function — uppercase prefix + 6 random alphanumeric chars, no I/O. Its format invariant (`[A-Z]-[A-Z0-9]{6}`) and prefix logic are testable without a running server. `generateUniqueRef()` (lines 16–30) has a retry-and-timestamp-fallback path (>10 collisions) that is impossible to trigger reliably via API and is best exercised with a mocked `bookingRepository.findByRef`.

---

## 3. API / Integration Tests (22)

_Criteria: Backend business rule, HTTP contract, or requires real DB state._
_Source: `bookingService.js`, `bookingController.js`, validators, auth middleware_

### Booking Creation (confirmation flow)

| TC     | Name                                          | Endpoint / Key Code                                          | Push-down? |
|--------|-----------------------------------------------|--------------------------------------------------------------|------------|
| TC-101 | bookingRef prefix = event title first char    | `POST /api/bookings` → `data.bookingRef[0]`                  | ✅ from E2E |
| TC-106 | totalPrice = price × quantity                 | `POST /api/bookings` → `data.totalPrice`                     | ✅ from E2E |
| TC-107 | Booking status is always "confirmed"          | `POST /api/bookings` → `data.status`                         | ✅ from E2E |
| TC-108 | bookingRef matches `[A-Z]-[A-Z0-9]{6}` regex | `POST /api/bookings` → `data.bookingRef`                     | ✅ from E2E |
| TC-307 | Missing customerName → 400 validation error   | `POST /api/bookings` blank name → validators                 | ✅ from E2E |
| TC-308 | Invalid customerEmail → 400                  | `POST /api/bookings` `notanemail` → validators               | ✅ from E2E |
| TC-309 | customerPhone < 10 digits → 400              | `POST /api/bookings` short phone → validators                | ✅ from E2E |
| TC-403 | Book exactly 1 available seat (qty=1) succeeds | `POST /api/bookings` → seat check `bookingService.js:72–76` | —          |
| TC-406 | Insufficient seats → 400 + clear message     | `POST /api/bookings` → `InsufficientSeatsError`              | —          |

### FIFO Pruning (booking creation side effects)

| TC     | Name                                                   | Key Code Reference                                               |
|--------|--------------------------------------------------------|------------------------------------------------------------------|
| TC-103 | FIFO prefers different-event booking to prune          | `bookingService.createBooking` → `findOldestUserBookingExcludingEvent` at line 73 |
| TC-104 | FIFO same-event fallback burns a seat permanently      | `bookingService.createBooking` → `sameEventFallback` + `decrementSeats` at line 95 |
| TC-410 | FIFO: oldest booking gone after 10th creation          | `GET /api/bookings/ref/<oldest_ref>` → 404                       |

### Booking Retrieval & Deletion

| TC     | Name                                            | Endpoint                             | Key Code                                      |
|--------|-------------------------------------------------|--------------------------------------|-----------------------------------------------|
| TC-303 | Clear all when empty → 200 no-op                | `DELETE /api/bookings`               | `bookingService.clearAllBookings` → `{ deleted: 0 }` |
| TC-306 | Cancel already-deleted booking → 404            | `DELETE /api/bookings/:id`           | `bookingService.cancelBooking` → `NotFoundError` line 129 |
| TC-407 | Ref lookup returns full booking object          | `GET /api/bookings/ref/:ref`         | `bookingService.getBookingByRef`              |
| TC-408 | Non-existent ref → 404                          | `GET /api/bookings/ref/Z-XXXXXX`     | `getBookingByRef` → `NotFoundError`           |
| TC-409 | Clear all → response body includes deleted count | `DELETE /api/bookings`              | `clearAllBookings` → `{ deleted: N }`         |

### Auth & Security (API layer)

| TC     | Name                                         | Endpoint                        | Enforcement Point                             |
|--------|----------------------------------------------|---------------------------------|-----------------------------------------------|
| TC-202 | No auth token → 401                          | `GET /api/bookings`             | Auth middleware (missing Authorization header)|
| TC-204 | Cancel another user's booking → 403          | `DELETE /api/bookings/:id`      | `bookingService.js:129`: `userId !== userId`  |
| TC-205 | Clear all scoped to authenticated user only  | `DELETE /api/bookings`          | `clearAllBookings(userId)` — scoped by userId |
| TC-206 | Expired JWT → 401                            | `GET /api/bookings`             | Auth middleware JWT TTL check                 |
| TC-207 | Booking ID enumeration → 403 or 404          | `GET /api/bookings/:id` (loop)  | `bookingService.getBookingById` ForbiddenError|

---

## 4. Component Tests (3)

_Criteria: Single component renders correctly from props or mocked hook state. No real network._
_Source: `frontend/app/bookings/`, `frontend/components/`_

| TC     | Name                                              | Component / State Under Test                                  |
|--------|---------------------------------------------------|---------------------------------------------------------------|
| TC-501 | Skeleton loading: 5 placeholder cards render      | `BookingCardSkeleton` — rendered when `isLoading=true` in `useBookings` hook |
| TC-503 | Refund button state machine: idle → checking → result | `BookingDetailPage` — `setTimeout` state on `#check-refund-btn` click |
| TC-505 | Cancel confirm dialog shows loading/disabled state | `ConfirmDialog` — `isPending=true` from `useCancelBooking` stub |

**Rationale for each:**
- **TC-501**: `BookingCardSkeleton` renders from `isLoading` alone — no server needed. Faster and more reliable than throttling a real network connection.
- **TC-503**: The 4-second refund eligibility timer is a `setTimeout` with no backend call (Business Rule #8 — client-side only). Use `vi.useFakeTimers()` to advance time instantly. An E2E test would add login + navigation overhead and wait 4+ real seconds per run.
- **TC-505**: `isPending` is a prop/state from `useCancelBooking`. Stub the hook to return `isPending: true` and verify the button is disabled and shows a spinner — no need to trigger a real API call.

---

## 5. E2E Tests (25)

_Criteria: Multi-page user journey, full-stack data flow, or cross-session security._
_Test file: `tests/booking-management.spec.js`_
_Test account: `rahulshetty1@gmail.com` / `Magiclife1!`_

### Already Implemented ✅

| TC    | Name                                                 | Status    |
|-------|------------------------------------------------------|-----------|
| TC-001 | Bookings list displays booking card with correct data | Implemented |
| TC-002 | Booking detail shows all sections (event, customer, payment, refund btn) | Implemented |
| TC-003 | Cancel booking from detail page → toast + redirect   | Implemented |
| TC-004 | Clear all bookings → empty state                     | Implemented |
| TC-102 | Booking ref prefix matches event title first char (via bookEvent helper) | Implemented (labelled as TC-102 in spec) |

### To Implement

| TC     | Name                                                    | Priority | Notes |
|--------|---------------------------------------------------------|----------|-------|
| TC-005 | Refund eligible (qty=1) → green text after 4s          | P1       | Use `await page.waitForTimeout(5000)` — intentional 4s timer |
| TC-006 | Refund ineligible (qty>1) → red text with count        | P1       | Verify count interpolation in message |
| TC-007 | Navigate list → detail → back (breadcrumb)             | P2       | Multi-page navigation assertion |
| TC-008 | Dismiss cancel dialog → booking still exists           | P2       | Dialog close without cancellation |
| TC-102 | FIFO: 10th booking auto-prunes oldest (UI count check) | P0       | Pre-seed 9 bookings via API, then book 10th via UI |
| TC-105 | Seat count restored after cancellation (dynamic event) | P1       | Check availableSeats before and after |
| TC-201 | Cross-user booking URL → "Access Denied" UI            | P0       | Requires two user sessions (use `rahulshetty1@yahoo.com` as User B) |
| TC-203 | Unauthenticated → redirect to /login                  | P0       | Clear localStorage before navigating |
| TC-301 | Non-existent booking ID → "Booking not found" UI      | P1       | Navigate to `/bookings/99999` |
| TC-302 | Empty bookings list → empty state UI                  | P1       | Clear bookings first, verify empty state |
| TC-304 | Non-numeric ID in URL → error state (no crash)        | P2       | Navigate to `/bookings/abc` |
| TC-305 | Backend unavailable → error state + retry button      | P1       | `page.route('**/api/bookings**', ...)` intercept → 500 |
| TC-401 | Create exactly 9th booking — no pruning               | P1       | Boundary: confirm all 9 visible, none pruned |
| TC-404 | Book quantity = 10 via UI quantity selector            | P1       | Max tickets; verify total price |
| TC-405 | "+" button disabled at quantity = 10                  | P1       | UI-side of qty=11 rule (API side covered by API layer) |
| TC-502 | Refund spinner appears immediately, resolves at ~4s    | P1       | `page.waitForTimeout` is acceptable here (the timer IS the feature) |
| TC-504 | Cancel button opens ConfirmDialog with ref + seat count | P1     | Verify dialog content includes bookingRef and quantity |
| TC-506 | Clear all → button shows "Clearing…" during request   | P2       | Intercept `DELETE /api/bookings` to slow it; observe button text |
| TC-507 | ⚠️ DUPLICATE of TC-201 — do not implement separately  | —        | See anti-patterns |
| TC-508 | Booking detail: event title in h1 + ref in breadcrumb | P2       | Already partially covered by TC-002 — merge, don't add new test |
| TC-509 | Empty state "Browse Events" → navigates to /events    | P2       | Click link, assert URL |

---

## 6. Decision Rationale — Contested Assignments

### TC-101 / TC-107 / TC-108 (bookingRef prefix, status, format) → API
**Original suggestion**: E2E
**Decision**: API (push down)

All three assertions check fields in the `POST /api/bookings` JSON response (`data.bookingRef`, `data.status`). The UI renders exactly what the API returns — there is no client-side transformation. Testing these at E2E adds login, navigation, form fill, and string-parsing overhead for what are pure API contract checks. An API test provides the same confidence in ~300ms vs ~20s. Defense-in-depth for TC-101 is maintained by the existing E2E test in `booking-management.spec.js` which already reads the booking ref from the confirmation card.

### TC-106 (totalPrice = price × quantity) → API
**Original suggestion**: E2E
**Decision**: API (push down)

`totalPrice` is computed in `bookingService.createBooking` line 91: `parseFloat(event.price) * data.quantity`. This is a server-side arithmetic expression. An API test directly asserts `data.totalPrice` against known price × quantity inputs — no need to parse currency-formatted strings from the UI (which could vary by locale formatting).

### TC-307 / TC-308 / TC-309 (input validation) → API
**Original suggestion**: E2E
**Decision**: API (push down)

Input validation is enforced before the service layer is reached. Testing `customerName: ""` at E2E requires filling a form to observe a 400 response — this is the **ice cream cone anti-pattern**: slow (adds 15–20s per test), brittle (depends on UI rendering of error messages), and testing at the wrong layer. API tests for these run in ~200ms each and directly verify the contract.

### TC-303 (clear all when empty) → API
**Original suggestion**: E2E
**Decision**: API (push down)

The observable behavior is that `DELETE /api/bookings` returns `{ deleted: 0 }` when there are no bookings. The UI just stays on the empty state — nothing changes visually. `bookingService.clearAllBookings` calls `bookingRepository.deleteAllForUser` which returns a Prisma `BatchPayload` with `count: 0`. This is purely an API-layer assertion.

### TC-503 / TC-505 (UI state machine, loading state) → Component
**Original suggestion**: E2E
**Decision**: Component (push down)

TC-503's 4-second spinner is `setTimeout` inside the component with no API call. A component test using `vi.useFakeTimers()` covers all three state transitions (idle → checking → eligible/ineligible) in milliseconds without login or navigation. TC-505 tests that `isPending=true` disables the confirm button — testable by stubbing `useCancelBooking`. Keeping these at E2E wastes 4+ seconds of real waiting per run.

### TC-102 (FIFO pruning) → E2E (kept)
**Decision**: E2E — NOT pushed down

While the FIFO service logic is also tested at API (TC-103, TC-104, TC-410), the UI-facing scenario (TC-102) confirms that a UI-initiated booking action results in the expected visible bookings count. This provides full-stack integration confidence: service → repository → UI list count. Pre-seed 9 bookings via API calls in test setup to avoid form fills.

---

## 7. Anti-Patterns Found

### In `docs/test-scenarios.md` (suggested layers)

| Anti-Pattern | Affected TCs | Correct Layer |
|---|---|---|
| Input validation at E2E | TC-307, TC-308, TC-309 | API — validator errors are HTTP contracts |
| API field assertions at E2E | TC-106, TC-107, TC-108 | API — `totalPrice`, `status`, `bookingRef` are server fields |
| Pure client-side state at E2E | TC-503, TC-505 | Component — no backend involved |
| Duplicate E2E scenario | TC-507 ≈ TC-201 | TC-507 adds nothing new; remove |
| No unit test for pure function | TC-402 only one | `randomRef()` is a textbook unit test candidate |

### In `tests/booking-management.spec.js` (existing tests)

| Anti-Pattern | Location | Fix |
|---|---|---|
| CSS class selectors | Lines 52–54: `.booking-ref`, `.confirm-booking-btn` | Use `data-testid` per locator priority (CLAUDE.md rule) |
| Helper reimplemented inline | TC-006 (lines 79–113) duplicates `bookEvent()` defined at line 22 | Call `bookEvent(page)` instead |
| TC-507 (if added) | N/A | Remove — duplicate of TC-201 |
| TC-508 overlaps TC-002 | Planned | Merge h1/breadcrumb assertions into TC-002 step 3 |

---

## 8. Defense-in-Depth Coverage Map

Critical rules tested at multiple layers:

| Rule | Unit | API | Component | E2E |
|---|---|---|---|---|
| bookingRef prefix = event title first char | TC-402 (format) | TC-101 | — | TC-102 (existing) |
| totalPrice = price × quantity | — | TC-106 | — | — |
| Refund: qty=1 eligible, qty>1 not | — | — | TC-503 | TC-005, TC-006 |
| Cross-user access → 403 | — | TC-204, TC-207 | — | TC-201 |
| Auth required on all booking endpoints | — | TC-202, TC-206 | — | TC-203 |
| Cancel booking deletes record, frees UI | — | TC-306 | — | TC-003 |
| FIFO pruning at 9 bookings | — | TC-103, TC-104, TC-410 | — | TC-102 |

---

## 9. Implementation Priority

**Tier 1 — P0 (gate on CI)**
- TC-001, TC-002, TC-003, TC-004 (E2E — already done ✅)
- TC-101, TC-107, TC-108 (API — booking creation contract)
- TC-202, TC-204 (API — security)
- TC-201, TC-203 (E2E — auth guard, cross-user)
- TC-406 (API — insufficient seats)

**Tier 2 — P1 (every PR)**
- TC-103, TC-104, TC-410 (API — FIFO pruning)
- TC-307, TC-308, TC-309 (API — input validation)
- TC-403 (API — seat boundary)
- TC-501, TC-503, TC-505 (Component)
- TC-005, TC-006, TC-102, TC-105 (E2E)
- TC-301, TC-302, TC-305 (E2E — error states)

**Tier 3 — P2 (nightly / pre-release)**
- TC-402 (Unit)
- TC-205, TC-206, TC-207, TC-303, TC-409 (API)
- TC-007, TC-008, TC-304, TC-401, TC-404, TC-405, TC-502, TC-504, TC-506, TC-509 (E2E)

---

## 10. Source File Map (for `/generate-tests`)

| Layer     | Test File                            | Key Backend Source                          |
|-----------|--------------------------------------|---------------------------------------------|
| Unit      | `tests/unit/bookingService.test.js`  | `backend/src/services/bookingService.js:8–30` |
| API       | `tests/api/bookings.api.spec.js`     | `backend/src/routes/`, `backend/src/validators/` |
| Component | `tests/components/booking-ui.spec.js`| `frontend/app/bookings/page.tsx`, `frontend/app/bookings/[id]/page.tsx` |
| E2E       | `tests/booking-management.spec.js`   | Full stack; use `rahulshetty1@gmail.com` / `rahulshetty1@yahoo.com` |
