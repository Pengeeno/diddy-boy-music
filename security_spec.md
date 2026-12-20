# Vesper Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Public visitors and authenticated listeners may read only `published` releases, tracks, and artworks, plus artist profiles. `draft` items are readable and writable strictly by verified administrators.
2. Only verified admins (`request.auth.token.email == 'lachlanrochee@gmail.com' && request.auth.token.email_verified == true` or existence in `/admins/{uid}`) may create, update metadata, publish, or delete artists, releases, tracks, and artworks.
3. No user can escalate privileges by setting `role` or `isAdmin` on `/users/{userId}` or writing into `/admins/{uid}`.
4. Private user PII (`email`) in `/users/{userId}` is readable only by the owning user or an admin.
5. Custom playlists (`/users/{userId}/playlists/{playlistId}`) and listening history (`/users/{userId}/history/{eventId}`) are strictly scoped to `request.auth.uid == userId` and enforce immutable `ownerId`.
6. Every document ID must satisfy `^[a-zA-Z0-9_\-]+$` with length <= 128.
7. Every timestamp written by clients must equal `request.time` (`createdAt` immutable on update).
8. Authenticated verified listeners may increment `playCount` on published tracks/releases strictly by `+1`.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Write to `/artists/new` with `email: "lachlanrochee@gmail.com"` and `email_verified: false`.
2. **Self-Assigned Role Escalation**: Create `/users/{uid}` with extra ghost field `isAdmin: true`.
3. **Admin Collection Poisoning**: Write to `/admins/{uid}` as a standard authenticated user.
4. **Shadow Field Injection on Release**: Admin creates `/releases/rel1` with extra key `shadowFlag: true`.
5. **Cross-User PII Read**: User A reads `/users/userB`.
6. **Cross-User Playlist List**: User A lists `/users/userB/playlists`.
7. **ID Poisoning Attack**: Create `/tracks/{1500_char_string}` as admin.
8. **Draft Leak Read**: Anonymous or standard user reads `/releases/draft-rel` where `status == 'draft'`.
9. **Play Count Inflation**: Signed-in user updates `/tracks/t1` setting `playCount: 999999` instead of `existing + 1`.
10. **Immutable Owner Rewrite**: User A updates `/users/userA/playlists/p1` changing `ownerId` to `userB`.
11. **Array Size Flooding**: User A updates `/users/userA/playlists/p1` with 500 `trackIds`.
12. **Client Timestamp Forgery**: User A creates `/users/userA/history/h1` with backdated `playedAt` not equal to `request.time`.
