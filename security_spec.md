# Firestore Security Specification & Red-Team Audit

## 1. Data Invariants
1. **Role Integrity**: Only the bootstrapped admins (`thuanmmmm8@gmail.com`, `kieugiang11042006@gmail.com` with `email_verified == true`) or users present in `/admins/{uid}` are admins. Learners (`hocvien`) cannot self-escalate `role` to `"admin"` on `/users/{userId}` creation or update.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info`, readable only by `isOwner(userId)` or `isAdmin()`.
3. **Curriculum Integrity**: Every `VocabWord` in `/words/{wordId}` must reference an existing `/lessons/{lessonId}` document (`exists(...)` on create). Only admins can create, update, or delete lessons and words.
4. **Student Progress Isolation**: All SRS states (`/users/{userId}/srs/{wordId}`), lesson progress (`/users/{userId}/lessonProgress/{lessonId}`), and test results (`/users/{userId}/testResults/{resultId}`) require `userId == request.auth.uid` both in the path and document payload.
5. **Immutable Records & Temporal Integrity**: `createdAt` is immutable on update and equals `request.time` on create; `updatedAt` equals `request.time` on create and update. Test results are append-only for learners.
6. **Admin-Only Level Settings & Website CMS Control**: `/hskConfigs/{configId}` (`hsk_1`..`hsk_9`), `/hotExams/{examId}`, `/hotExams/{examId}/questions/{questionId}`, `/blogPosts/{postId}`, `/spotlightVocab/{itemId}`, `/letterEntries/{entryId}`, `/stories/{storyId}`, and `/siteConfigs/{configId}` enforce strict schema bounds, allow published reads only to verified learners (`isAdmin()` for drafts/writes), and restrict create/update/delete exclusively to verified admins.
7. **Leaderboard PII Isolation & Monotonic Highest Realm Title**: `/leaderboard/{userId}` stores only public-safe ranking fields (`uid`, `displayName`, `tuVi`, `highestRealmIndex`, `streakCount`, `updatedAt`) with zero email/role PII, enforces `highestRealmIndex` within `1..9`, and requires `incoming().highestRealmIndex >= existing().highestRealmIndex` on updates.
8. **Notifications & Read Receipts**: `/notifications/{notificationId}` creation, updates, and deletions are admin-only (`isAdmin()`). Verified users can read `'all'` notifications and only `'vip'` notifications when their `/users/{uid}` document has `isVip == true`. Read receipts in `/users/{userId}/notificationReads/{notificationId}` are strictly owner-scoped.
9. **Daily Assistant Quota & VIP Non-Escalation**: `/users/{userId}` forbids learners from setting or changing `isVip`. `/users/{userId}/assistantUsage/{dateKey}` enforces valid `YYYY-MM-DD` keys, non-decreasing usage counts, and hard tier caps (`10` for standard verified users, `50` for VIP).
10. **Hot Exam Question Integrity**: `/hotExams/{examId}/questions/{questionId}` requires `examId` to match both path and document, restricts `skill` to `'listening' | 'reading'`, `part` to `1..4`, `options` to `1..6` valid keys (`A..F`), enforces `existsAfter(/hotExams/{examId})` on creation, and only permits verified learners to read questions whose parent `/hotExams/{examId}` has `isPublished == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: `hocvien` creates `/users/{uid}` with `role: "admin"` -> DENIED.
2. **Privilege Escalation on Update**: `hocvien` updates `/users/{uid}` changing `role` from `"hocvien"` to `"admin"` -> DENIED.
3. **Shadow Field Injection**: User writes `/users/{uid}/srs/{wordId}` or `/leaderboard/{uid}` with extra `isBypassed: true` / `email` field -> DENIED via `keys().hasOnly(...)`.
4. **Email Spoofing**: Unverified token (`email_verified: false`) matching admin email attempts to write `/lessons/{id}` or `/hotExams/{id}` -> DENIED.
5. **PII Scraping**: User B attempts `get` or `list` on `/users/{userA}/private/info` -> DENIED.
6. **Student Content Tampering**: `hocvien` attempts to `create` or `update` `/words/{wordId}`, `/hskConfigs/{configId}`, `/hotExams/{id}`, `/blogPosts/{id}`, `/stories/{id}`, or `/siteConfigs/home` -> DENIED.
7. **Orphaned Word**: Admin attempts to `create` `/words/{wordId}` referencing non-existent `lessonId` -> DENIED via `exists(...)`.
8. **ID Poisoning**: Client attempts to create `/lessons/<1500-char-junk-id>` -> DENIED via `isValidId(lessonId)`.
9. **Cross-User Progress & Leaderboard Forgery**: User A attempts to write `/users/{userB}/srs/{wordId}` or overwrite `/leaderboard/{userB}` -> DENIED.
10. **Timestamp Backdating**: Client attempts to create `/lessons/{id}` or `/leaderboard/{uid}` with forged timestamp not equal to `request.time` -> DENIED.
11. **Oversized String DoS**: Client writes `hanzi` > 40 chars or `displayName` > 80 chars -> DENIED.
12. **Unpublished Draft Scraping & Title Downgrade**: Non-admin queries `/lessons` or CMS collections where `isPublished == false` OR user tries to write invalid/downgraded `highestRealmIndex` -> DENIED.

