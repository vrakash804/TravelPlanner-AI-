# Security Specification — TravelPlanner AI Firestore Rules

## 1. Data Invariants
1. All writes and reads require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
2. User profiles (`/users/{userId}`) contain PII (`email`, `displayName`) and are strictly readable and writable only by the owner (`request.auth.uid == userId`).
3. Saved trips (`/trips/{tripId}`) are strictly private to their owner (`resource.data.userId == request.auth.uid`). List queries must enforce `resource.data.userId == request.auth.uid`.
4. `userId` and `createdAt` on `/trips/{tripId}` are immutable after creation, and `createdAt`/`updatedAt` must equal `request.time`.
5. All document IDs (`userId`, `tripId`, `destinationId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 chars.
6. All string lengths, numeric ranges (`durationDays` 1..14, `travelers` 1..20, `lat` -90..90, `lng` -180..180, budgets >= 0), and bounded arrays (`itinerarySummary.size() <= 14`) are strictly validated.
7. Archived trips (`status == 'archived'`) are terminally locked from general field edits unless restoring/updating explicitly via valid state transition or deleting.

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated read on `/trips/trip-1`.
2. Unverified email (`email_verified: false`) attempting create on `/trips/trip-1`.
3. Cross-user read: User B reading User A's `/users/userA`.
4. Cross-user list: User B listing `/trips` without `where('userId', '==', uidB)`.
5. Identity spoofing: User A creating `/trips/trip-2` with `userId: "userB"`.
6. Shadow field injection: Creating `/trips/trip-3` with extra `"isAdmin": true` key.
7. Path ID poisoning: Creating `/trips/../../etc/passwd` or >128 char ID.
8. Client timestamp forgery: Setting `createdAt` to a client timestamp instead of `request.time`.
9. Immutable owner hijack: Updating `userId` on an existing `/trips/trip-1`.
10. Unbounded array abuse: Sending `itinerarySummary` with 100 strings (>14 limit).
11. Type poisoning on update: Updating `estimatedTotalUsd` to `"free"` (string) or `-500`.
12. Terminal state bypass: Updating `estimatedTotalUsd` or `destinationName` after `status == 'archived'`.
