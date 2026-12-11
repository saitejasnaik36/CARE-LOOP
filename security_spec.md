# MedCore Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: No read or write is permitted on any path unless explicitly matched and verified.
2. **Verified Identity Ownership**: Every user-scoped document (`recoverySessions`, `auditLogs`, `waitlistEntries`, `simulationRuns`) MUST bind `ownerId == request.auth.uid` on creation, verify `request.auth.token.email_verified == true`, and keep `ownerId` and `createdAt` immutable forever.
3. **Strict Path & Payload Limits**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string enforces exact `.size()` bounds matching `firebase-blueprint.json`, and `keys().hasOnly(...)` blocks shadow fields.
4. **Terminal State Locking**: Once a `recoverySession` is `resumed`, an `auditLog` is `overridden`, or a `waitlistEntry` is `booked`, non-admin users cannot mutate the terminal outcome.
5. **No Self-Assigned Admin Privileges**: Non-admin users can never write to `/admins/{userId}`.
6. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /recoverySessions/sess-1` with `auth: null`.
2. **Unverified Email Write**: `CREATE /auditLogs/log-1` with `email_verified: false`.
3. **Identity Spoofing**: `CREATE /recoverySessions/sess-2` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
4. **Shadow Field Injection**: `CREATE /waitlistEntries/wl-1` including extra field `isAdmin: true`.
5. **ID Poisoning**: `CREATE /recoverySessions/../../evil$id` with invalid path characters.
6. **Resource Exhaustion (1MB String)**: `CREATE /auditLogs/log-2` with `reason` length `> 400`.
7. **Timestamp Forgery**: `CREATE /simulationRuns/sim-1` with client-supplied past `createdAt`.
8. **Immutable Field Tampering**: `UPDATE /recoverySessions/sess-1` modifying `ownerId` or `createdAt`.
9. **Terminal State Re-opening**: `UPDATE /waitlistEntries/wl-1` changing `status` from `"booked"` back to `"waiting"` as non-admin.
10. **Value Poisoning on Allowed Key**: `UPDATE /auditLogs/log-1` setting `executionStatus: "invalid-enum"` or boolean.
11. **Admin Self-Escalation**: `CREATE /admins/attacker-uid` with `{ role: "admin" }` as non-admin.
12. **Cross-Owner List Scraping**: `LIST /recoverySessions` attempting to read another user's documents without matching `ownerId == request.auth.uid`.
