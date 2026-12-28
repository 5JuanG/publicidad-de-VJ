# Security Specification: Viejito John Label Templates

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document lives under `/users/{userId}/...` and requires `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
2. **Master Gate**: Subcollection documents (`templates`, `preferences`, `builtinOverrides`) require the parent `/users/{userId}` document to exist. Asset chunks require their parent `templates/{templateId}` or `builtinOverrides/{templateId}` document to exist (using `existsAfter` / `exists` so batched creates work atomically).
3. **Zero PII Exposure**: `UserProfile` stores only `ownerId` and `displayName`—no email, phone, or address—and is unreadable by anyone other than the owner.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
5. **Bounded Sizes & Chunk Limits**: Every string, array, map, and numeric field is strictly type-checked and bounded (`name` <= 120, `subtitle` <= 240, `thumbDataUrl` <= 32000, chunk `data` <= 250000, `deletedIds` <= 20).
6. **No Shadow Fields**: `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update block undeclared ghost fields.
7. **Secure List Queries**: Every `allow list` verifies `request.auth.uid == userId` AND `resource.data.ownerId == request.auth.uid`.
8. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs with `isValidId()` (`<= 128` chars matching `^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: `request.auth == null` targeting `/users/u1/templates/t1` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.uid == 'u1'` with `email_verified: false` creating `/users/u1/templates/t1` -> `PERMISSION_DENIED`.
3. **Cross-user identity spoofing (path)**: User `u2` reading or writing `/users/u1/templates/t1` -> `PERMISSION_DENIED`.
4. **Cross-user identity spoofing (payload)**: User `u1` creating `/users/u1/templates/t1` with `ownerId: 'u2'` -> `PERMISSION_DENIED`.
5. **Shadow / ghost field injection**: User `u1` creating `/users/u1/templates/t1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Update shadow field**: User `u1` updating `/users/u1/templates/t1` with `{ name: 'Valid', role: 'admin' }` -> `PERMISSION_DENIED`.
7. **Immutable field tampering**: User `u1` updating `ownerId` or `createdAt` on `/users/u1/templates/t1` -> `PERMISSION_DENIED`.
8. **Client timestamp forgery**: User `u1` creating `/users/u1/templates/t1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
9. **ID poisoning**: User `u1` creating `/users/u1/templates/` with an ID containing spaces/symbols or length > 128 -> `PERMISSION_DENIED`.
10. **Value poisoning / oversized chunk**: User `u1` creating an asset chunk with `data` > 250,000 chars or `labelWIn: 999` -> `PERMISSION_DENIED`.
11. **Unbounded array injection**: User `u1` writing `/users/u1/preferences/templates` with `deletedIds` having 25 elements or `[123]` -> `PERMISSION_DENIED`.
12. **Blanket/unscoped list or orphaned chunk**: User `u2` listing `/users/u1/templates`, or user `u1` creating an asset chunk whose parent template does not exist -> `PERMISSION_DENIED`.
