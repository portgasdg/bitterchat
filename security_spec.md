# Security Specification — Parkir Nusantara 3D

## 1. Data Invariants
1. **Owner-Only Profile & PII Isolation**: `users/{userId}` can only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No email/phone fields are exposed in public `leaderboard_entries`.
2. **1 Device = Max 1 Account (Anti Dual Apps)**: `device_locks/{deviceHash}` can only be created once with `boundUid == request.auth.uid` and `status == 'active'`. Updates and deletes by clients are forbidden, and reading an existing lock owned by a different UID fails with `PERMISSION_DENIED`.
3. **Leaderboard Integrity**: `leaderboard_entries/{entryId}` requires `entryId == cycleId + '_' + uid` and `uid == request.auth.uid`. `highestLevel` is bounded `[1..30]` and `bestTimeMs >= 15000` (preventing instant-clear speed cheats).
4. **Redemption Integrity**: `redemptions/{redemptionId}` can only be created by the verified owner with valid tiers (`30k` = 3000 coins / Rp30000, `50k` = 5000 coins / Rp50000, `100k` = 10000 coins / Rp100000), valid Indonesian mobile prefix (`^08[0-9]{8,13}$`), and initial `status == 'pending'`.
5. **Ad Event Integrity**: `ad_events/{eventId}` enforces `coinsAwarded >= 0 && coinsAwarded <= 15` and `uid == request.auth.uid`.
6. **Temporal Integrity**: All `createdAt` / `updatedAt` timestamps on create/update must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Profile**: Create `/users/victim_uid` while signed in as `attacker_uid` with `uid: "victim_uid"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Create `/users/attacker_uid` with extra ghost field `isAdmin: true`. -> `PERMISSION_DENIED` (`hasOnly` rejects).
3. **Dual-App Device Hijack**: Create `/device_locks/device_abc` when `/device_locks/device_abc` already exists for another UID. -> `PERMISSION_DENIED`.
4. **Device Lock Transfer**: Update `/device_locks/device_abc` to reassign `boundUid` to `attacker_uid`. -> `PERMISSION_DENIED` (`allow update: if false`).
5. **Unverified Email Write**: Attempt write when `request.auth.token.email_verified == false`. -> `PERMISSION_DENIED`.
6. **Coin Inflation Hack**: Create `/users/attacker_uid` with initial `coins: 999999`. -> `PERMISSION_DENIED` (`coins == 0` on create, and per-update coin delta capped at `<= 15`).
7. **Speed-Hack Leaderboard Entry**: Create `/leaderboard_entries/2026_12_attacker` with `bestTimeMs: 100`. -> `PERMISSION_DENIED` (`bestTimeMs >= 15000`).
8. **Impossible Level Injection**: Update leaderboard `highestLevel: 999`. -> `PERMISSION_DENIED` (`highestLevel <= 30`).
9. **Ad Coin Overflow**: Create `/ad_events/evt1` with `coinsAwarded: 5000`. -> `PERMISSION_DENIED` (`coinsAwarded <= 15`).
10. **Redemption Status Tampering**: Create `/redemptions/r1` with `status: "completed"` directly from client. -> `PERMISSION_DENIED` (`status == "pending"`).
11. **Invalid Payout Tier**: Create `/redemptions/r1` with `tierId: "30k"`, `coinsSpent: 1`, `amountIdr: 100000`. -> `PERMISSION_DENIED`.
12. **Resource Poisoning ID**: Attempt `get` or `create` on `/users/` + 200-char string ID. -> `PERMISSION_DENIED` (`isValidId` max 128 chars).
