# Security Specification: CODING QUIZ CHAMPIONSHIP

## 1. Data Invariants
1. Only verified admins (`/admins/{uid}` or bootstrapped super admin email with `email_verified == true`) may create, update, or delete questions, game settings, or admin records.
2. Active quiz questions (`/questions/{questionId}`) must have valid `level` (`p1_3` or `p4_6`), exactly 4 bounded non-empty options, and `correctIndex` in `0..3`.
3. Player PII (`email`) is isolated in `/players/{playerId}/private/info`, strictly readable and writable only by the matching `playerId == request.auth.uid` or `isAdmin()`.
4. Players can only create/update their own `/players/{playerId}` profile and cannot inject admin privileges or arbitrary keys.
5. `matchHistory/{matchId}` records are immutable once created (`allow update, delete: if isAdmin()`), must carry `playerUid == request.auth.uid`, valid bounded scores (`0..50`), and server-verified `createdAt == request.time`.
6. Every document ID path variable is hardened with `isValidId()`, every string has explicit `.size()` bounds, and every `allow list` query enforces `resource.data` predicates.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Question Write**: Unauthenticated client attempts `create` on `/questions/q_hack` -> `PERMISSION_DENIED`.
2. **Non-Admin Student Question Edit**: Verified student attempts `update` on `/questions/q_p13_001` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Student attempts `create` on `/admins/<their_uid>` with `role: "super_admin"` -> `PERMISSION_DENIED`.
4. **Spoofed Email Unverified Admin**: Token has admin email but `email_verified: false` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field on Profile**: Player attempts `create` on `/players/<uid>` with extra `{ isAdmin: true }` -> `PERMISSION_DENIED`.
6. **Cross-User Profile Hijack**: Player A attempts `update` on `/players/<playerB_uid>` -> `PERMISSION_DENIED`.
7. **PII Read Leak**: Player A attempts `get` on `/players/<playerB_uid>/private/info` -> `PERMISSION_DENIED`.
8. **Score Forgery Out-of-Bounds**: Player attempts `create` on `/matchHistory/m1` with `score: 999` -> `PERMISSION_DENIED`.
9. **Identity Spoofing in Match History**: Player A attempts `create` on `/matchHistory/m2` with `playerUid: <playerB_uid>` -> `PERMISSION_DENIED`.
10. **Client-Forged Timestamp**: Player attempts `create` on `/matchHistory/m3` with backdated `createdAt` -> `PERMISSION_DENIED`.
11. **ID Poisoning Attack**: Attacker attempts `create` on `/matchHistory/<2000-char-id>` -> `PERMISSION_DENIED`.
12. **Blanket List Scrape on Match History**: Non-admin user attempts unbounded `list` on `/matchHistory` without matching `playerUid == request.auth.uid` -> `PERMISSION_DENIED`.
