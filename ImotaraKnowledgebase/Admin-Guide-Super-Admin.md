# Imotara Admin Guide (Super-Admin)

This guide is the source of truth for Imotara staff who operate the platform through the super-admin panel at **`www.imotara.com/admin`**. It covers who can do what, how to get the first admin account created, day-to-day account and security tasks, user support actions, license management, organization oversight, comment moderation, and Connect (consultant marketplace) review.

Audience: technical support, user support, administrators, and non-technical staff. Every procedure is grounded in the actual code. Where an action has **no UI and is API-only**, that is called out explicitly with the endpoint and an example.

> Terminology note: "super-admin" (the platform operator, stored in the `super_admins` table) is a completely different thing from a "user" (an app account stored in Supabase `auth.users`) and from an "org owner" (a customer who runs an organization). This guide is about super-admins.

---

## 1. What the super-admin system is

The super-admin system is a **separate login and account store from normal Imotara user accounts**. A super-admin does not sign in with Google/Apple like an app user does; they have their own email + password record in the `super_admins` database table and sign in at `/admin`.

Key facts (from `src/app/api/admin/_auth.ts` and `src/lib/imotara/adminCrypto.ts`):

- Passwords are hashed with **scrypt** (never stored in plain text).
- A successful login issues a session stored as an **httpOnly cookie** named `imotara_admin_session`.
- **Sessions last 8 hours** (`SESSION_TTL_MS = 8 hours`), then require re-login.
- Every admin API route checks the session cookie. The legacy `ADMIN_SECRET` Bearer fallback was **retired 16 Oct 2026** — switched off and its login tab removed (see §17).

### 1.1 Roles and exactly what each can/cannot do

There are three roles: **owner**, **admin**, and **connect_reviewer**.

| Capability | owner | admin | connect_reviewer |
|---|---|---|---|
| Log in to `/admin` | yes | yes | yes (limited view) |
| View/manage user Licenses | yes | yes | no |
| View/manage Organizations (create, edit, verify, suspend) | yes | yes | no |
| **Delete an organization** | yes | no | no |
| Ban / unban users; generate recovery links; suspend accounts | yes | yes | no |
| **Permanently delete a user's account** (own action, unrelated to orgs) | yes | no | no |
| List and **create** super-admin accounts | yes | yes (cannot create an *owner*) | no |
| **Create another owner** account | yes | no | no |
| **Edit / deactivate / delete / unlock** an existing super-admin | yes | no | no |
| Moderate blog comments (view/approve/delete) | yes | yes | yes |
| View Connect applications / consultants / refunds (read-only) | yes | yes | yes |
| **Approve/reject consultants, process payouts, approve refunds** | yes | yes | no |

Notes grounded in code:
- `connect_reviewer` is intentionally **excluded** from `adminAuthorized()` — it can only reach `/api/admin/connect/*` and `/api/admin/comments/*`. It cannot touch licenses, orgs, or user bans (`src/app/api/admin/_auth.ts`).
- Even inside Connect, `connect_reviewer` is **view + comment moderation only**. The consultant-approve, payout, and refund endpoints each reject it with a 403 ("Insufficient privileges..."). See §13.
- `admin` can create other admins/reviewers but **cannot manage them afterward** — editing role/password/active status, deleting, and unlocking all require `owner` (`super-admins/[id]/route.ts`, `unlock/route.ts`).

---

## 2. Creating the FIRST super-admin (bootstrap / seed)

Before anyone can log in, one owner account must be seeded. This is a one-time bootstrap.

**Endpoint:** `POST /api/admin/auth/seed` (API-only — there is no seed UI; the login screen just reminds you it exists).

How it works (`src/app/api/admin/auth/seed/route.ts`):
1. It only works while the `super_admins` table is **empty**. The moment one account exists, it permanently returns **409 "Seed already done"** and can never create another account. (A race between two simultaneous seed calls is also caught by a partial unique index and returns 409.)
2. The `super_admins.sql` migration must already have been run in Supabase, or you get a 500 "table not found."
3. The password must pass complexity rules (§4).
4. It creates the account with `role: owner` and `is_seed_owner: true`.

**Steps:**
1. Confirm the `super_admins` table exists in the Supabase project (migration applied).
2. Ensure the environment has `SUPABASE_SERVICE_ROLE_KEY` set (the seed writes with the service-role client).
3. Send the request:
   ```bash
   curl -X POST https://www.imotara.com/api/admin/auth/seed \
     -H "Content-Type: application/json" \
     -d '{"email":"you@imotara.com","name":"Your Name","password":"YourStr0ng!Passphrase"}'
   ```
4. On success you get `201` and can now log in at `/admin` with that email + password.
5. Create all further accounts through the UI (§3) — never by re-seeding (it won't work).

**Related API endpoints:** `POST /api/admin/auth/seed`

---

## 3. Creating additional super-admins / connect_reviewers

**UI:** `/admin` -> **Admins** tab -> the "Add team member" form.

**Steps:**
1. Log in at `/admin` as an owner (or admin — but an admin cannot create an owner).
2. Open the **Admins** section.
3. Fill in name, email, and a starting password that meets the policy (§4).
4. Choose a role from the dropdown: **Owner** ("full access + manage admins"), **admin**, or **Connect Reviewer** ("review Connect applications only").
5. Submit. The account appears in the admins list immediately.

Rules enforced by the API (`src/app/api/admin/super-admins/route.ts`):
- Both owner and admin may create accounts.
- Only an **owner** may create another **owner** (a non-owner attempting this gets 403).
- Passwords are validated against the complexity policy and scrypt-hashed.

**Related API endpoints:** `GET /api/admin/super-admins` (list), `POST /api/admin/super-admins` (create)

---

## 4. Password rules, lockout, and resetting a forgotten admin password

### 4.1 Password policy
From `checkPasswordComplexity` in `src/lib/imotara/adminCrypto.ts`, every admin password must be:
- **At least 12 characters**
- At least **one uppercase letter**
- At least **one number**
- At least **one special character** (`!@#$%^&*` etc.)

### 4.2 Lockout policy
From the login route (`src/app/api/admin/auth/login/route.ts`):
- After **5 failed attempts**, the account is **locked for 15 minutes** (HTTP 429).
- Each failed attempt tells the user how many remain.
- Every login attempt (success or failure) is written to the `admin_login_audit` table with IP and user agent.
- A successful login resets the failure counter.

**To unlock a locked account before the 15 minutes elapse (owner only):**
1. Go to **Admins**.
2. Find the locked account and click its **Unlock** control.

This calls `POST /api/admin/super-admins/[id]/unlock` (owner only), which clears `failed_attempts` and `locked_until`.

### 4.3 Resetting a forgotten password (self-service)
The login screen has a **"Forgot password"** link.
1. On `/admin`, click **Forgot password** and enter your admin email.
2. This calls `POST /api/admin/auth/forgot-password`. For privacy it **always** responds "If that email belongs to a super-admin, a reset link has been sent" — regardless of whether the email exists. Rate-limited to **3 requests per hour** per account.
3. A reset email (valid **15 minutes**) arrives with a link of the form `.../admin?reset_token=...`.
4. Opening that link shows a set-new-password form (`GET`/`POST /api/admin/auth/reset-password`). Setting the password **revokes all existing sessions** for that admin, forcing re-login everywhere.

### 4.4 Resetting another admin's password (owner only)
An owner can overwrite any admin's password directly:
- **UI:** Admins section -> edit the target admin -> set a new password.
- **API:** `PATCH /api/admin/super-admins/[id]` with `{"password":"NewStr0ng!Pass"}`.

**Related API endpoints:** `POST /api/admin/auth/forgot-password`, `GET|POST /api/admin/auth/reset-password`, `POST /api/admin/super-admins/[id]/unlock`, `PATCH /api/admin/super-admins/[id]`

---

## 5. Two-factor authentication (2FA / TOTP)

> ✅ **It protects sign-in.** Wired up 18 Oct 2026. With 2FA on, email and password alone will not open the panel.

2FA uses a standard authenticator app (Google Authenticator, Authy, etc.) via TOTP.

⚠️ This section used to say "these are API-only endpoints — there is no 2FA management screen". That stopped being true: **Admins → Two-factor authentication** has a full setup, verify and disable flow with backup codes. Checked against the code on 18 Oct 2026.

### 5.1 Enable 2FA
On `/admin` → **👑 Admins** → *Two-factor authentication* → **Manage**:
1. **Set up** calls `POST /api/admin/auth/2fa/setup` and shows a QR code. 2FA is **not yet active** at this point.
2. Scan the QR (or enter the secret) into your authenticator app.
3. Enter the current 6-digit code. On the **first** successful verify, 2FA is marked enabled and **8 one-time backup codes** are shown — store them somewhere safe; they are shown only once.

### 5.2 Logging in with 2FA on

1. Enter email and password as usual.
2. The panel does **not** open. You are asked for the six digits from your authenticator app.
3. Enter them, and you are in.

⚠️ The session exists from the moment the password is accepted, but it is marked **unverified** and every admin route refuses it until a code arrives. There is no window in which a half-authenticated session can do anything.

**Lost your phone?** Use one of the **eight backup codes** issued when you enrolled. ⛔ Each works exactly once and is destroyed on use. Keep them somewhere that is not the phone holding the app.

**If every code is gone and the phone is lost**, the other owner can clear `totp_enabled` and `totp_secret` on your row in `super_admins`. That is the only way back, which is why there are two owner accounts.

🔴 **What this used to say, and why it is worth knowing:** this section described the `loginToken` flow as if it ran at sign-in. It did not and never had — the login route had no 2FA step at all, `admin_sessions` had no `two_fa_verified` column, and the eight backup codes were generated, stored and never compared to anything. An admin could enrol, save their codes, read "2FA is enabled" and still be let in by password alone. Half a control that announces itself is worse than none.

### 5.3 Disable 2FA
- Call `DELETE /api/admin/auth/2fa/disable` with `{"code":"123456"}` (a current valid code is required to confirm). This clears the secret, disables 2FA, and wipes the backup codes.

**Related API endpoints:** `POST /api/admin/auth/2fa/setup`, `POST /api/admin/auth/2fa/verify`, `DELETE /api/admin/auth/2fa/disable`

---

## 6. Logging in, session duration, and revoking sessions

### 6.1 Log in
1. Go to `/admin`.
2. Enter your email and password and submit (`POST /api/admin/auth/login`). A session cookie is set for **8 hours**.
3. Locked out? Use **Forgot password?** on the same card — it mails a reset link that expires in 15 minutes.

⚠️ This step used to describe a second **Secret key** tab. That tab was removed from the code on 16 Oct 2026 and `ADMIN_SECRET` was deleted from Vercel; there is no key login and no way to re-enable one without a reviewed code change. Email and password is the only way in.

### 6.2 See your active sessions
- `GET /api/admin/auth/sessions` lists your active sessions with IP, user agent, and timestamps, and marks which one is current.

### 6.3 Revoke sessions
- Revoke one: `DELETE /api/admin/auth/sessions?sessionId=<id>` (you can only revoke your own).
- Revoke all others (keep the one you're using): `DELETE /api/admin/auth/sessions?all=true`.
- Log out the current session: `DELETE /api/admin/auth/logout` (deletes the session row and clears the cookie).

Sessions also expire automatically after 8 hours, and a password reset revokes all of that admin's sessions.

**Related API endpoints:** `POST /api/admin/auth/login`, `GET /api/admin/auth/me`, `GET|DELETE /api/admin/auth/sessions`, `DELETE /api/admin/auth/logout`

---

## 7. Banning and unbanning a user (and what banning actually does)

**Where:** In `/admin` -> **Licenses**, open a user's detail panel. There is an **Account Ban** section.

**Steps to ban:**
1. Find the user (search by email in Licenses).
2. Open their detail panel.
3. In **Account Ban**, type a **reason** (required) and confirm. The confirm dialog warns "They will lose access immediately."

**Steps to unban:** open the same panel and click **Unban**.

**What banning actually does** (`src/app/api/admin/users/[userId]/ban/route.ts`):
- It applies a **real Supabase auth ban** (`ban_duration: "876000h"`, ~100 years — effectively indefinite). This **blocks sign-in and token refresh at the auth layer**.
- It also writes an audit row to `user_bans` (who banned whom, when, why). That table is audit-only.
- Important nuance: an **already-issued access token can remain valid until it needs to refresh (up to ~1 hour)**. Banning stops new sign-ins and refreshes immediately, but is not a guaranteed instant session kill.
- Historical note: before the v1.2.7 fix, "ban" only set the inert audit row and did nothing — banned users kept full access. It is now a real ban.

**Role note:** owner and admin can ban/unban/read ban status; **connect_reviewer is rejected (401)** on all three.

**Related API endpoints:** `POST /api/admin/users/[userId]/ban` (ban), `DELETE .../ban` (unban), `GET .../ban` (status)

---

## 8. Generating a user recovery link

Use this when a user has **permanently lost access to the Google/Apple account** their Imotara identity is tied to (there is no separate Imotara password to reset).

**Where:** the same user detail panel in **Licenses** has a **"Generate a sign-in link"** control.

**Steps:**
1. Open the user's detail panel.
2. Click **Generate a sign-in link** and confirm the warning ("Only do this once you're satisfied this request is genuinely from the account owner — this link signs in as them directly").
3. Copy the returned link and deliver it manually through a channel you trust belongs to the real account owner.

Behavior (`src/app/api/admin/users/[userId]/recovery-link/route.ts`):
- Generates a Supabase **magic link** for the user's email.
- The link **expires in ~1 hour**.
- It is **never sent automatically** — it is returned to you only. This is a deliberate manual, human-verified process, not a self-service "recover my account" flow.
- **connect_reviewer is rejected (401).**

**Related API endpoints:** `POST /api/admin/users/[userId]/recovery-link`

---

## 9. Permanently deleting a user's account (owner only)

Standalone, general-purpose account deletion — independent of orgs. **This is different from deleting an org (§11.6):** deleting an org releases its members' seats and resets their licenses to free but keeps their accounts intact; this action deletes one specific person's *entire* Imotara identity — chat history, memories, licenses, and any org membership. Use it for a person who genuinely needs to be gone (e.g. a stray test/leftover account), not as a side effect of an org going away.

**Where:** **Licenses** → open the user's detail panel → **"Danger zone — owner only"** at the bottom (only rendered for the `owner` role).

**Steps:**
1. Open the user's detail panel in Licenses.
2. Scroll to **Danger zone**.
3. Type the account's **exact email** into the confirmation field (the delete button stays disabled until it matches).
4. Click **Permanently delete account** and confirm the native dialog.

Behavior (`DELETE /api/admin/users/[userId]`, owner-only, `{confirmEmail}` in the body must match exactly):
- If the user holds any **active org membership**, it's released first via the same `revokeOrgLicense` path used elsewhere (correctly decrements the org's `seats_used`) — this avoids leaving an orphaned `org_members` row, since that table's `user_id` FK is `on delete set null`, not cascade.
- Deletes `imotara_history`, `user_memory` (companion memory + push subscriptions), `licenses`, `payment_licenses`, and `usage_events` for the user — the same data set the person's own self-service **"Delete my account"** (Settings) removes.
- Deletes the Supabase auth user last, once everything else succeeds.
- Sends an alert email to `info@imotara.com` recording who deleted whom.
- `admin` and `connect_reviewer` cannot use this — 403.

**Related API endpoints:** `DELETE /api/admin/users/[userId]`

---

## 10. Managing licenses from admin

**Where:** `/admin` -> **Licenses**. Two sub-tabs: **User Licenses** and **Action History**.

**Grant or change a user's license:**
1. Search for the user by email.
2. Open the detail panel — it shows the license row, payment history, and admin history for that user.
3. Set tier, status, expiry, and token balance, then save.

**Find users (added 7 Nov 2026, #86):** the User Licenses list has filters — tier, status, platform, and a joined/active date range — and each row shows **N messages · Last active <date> IST · platform**. Dates are entered and shown in IST. Backed by `admin_search_users_v5` (`docs/sql/admin_v5_users_activity.sql`); if that function is missing the route falls back to v4 and the activity line is hidden (`activityUnavailable`).

Behavior (`src/app/api/admin/licenses/route.ts` and `.../[userId]/route.ts`):
- `POST /api/admin/licenses` upserts the license (`source: manual`) and records a history entry with a derived action (`assign`, `tier_change`, `extend`, `token_adjust`, `withdraw`, `status_change`).
- `PATCH /api/admin/licenses/[userId]` supports partial updates including **absolute** `tokenBalance` or **relative** `tokenDelta` (floored at 0). It auto-creates a free license row if none exists.
- Every change writes to `admin_license_history`.

**View license action history:** the **Action History** sub-tab, or `GET /api/admin/licenses/history?userId=&page=&limit=` (omit `userId` for the global log).

These routes use `adminAuthorized` (owner/admin; connect_reviewer excluded).

**Related API endpoints:** `GET|POST /api/admin/licenses`, `GET|PATCH /api/admin/licenses/[userId]`, `GET /api/admin/licenses/history`

---

## 11. Organization oversight

**Where:** `/admin` -> **Organizations**. You can search by name, slug, or owner email, and filter by status.

### 11.1 View orgs and org detail
- The list comes from `adminSearchOrgs` (name, slug, billing type, tier, status, seats purchased/used, owner email, member count).
- **Owner email** is derived from the org's real, active `org_members` row (preferring role `owner`, else `admin`) — not from a separate pointer. If an org has no active members at all, it falls back to a legacy `organizations.owner_user_id` field and shows "no owner" if that's also empty.
- Expanding an org loads its detail + member list (`GET /api/admin/organizations/[orgId]`).

### 11.2 Create a new org, with an owner (`+ New Org`)
The create-org form's **Owner email** field, when filled in, goes through the **same provisioning pipeline as Create & Invite (§11.7.1)** — it creates the account if needed, adds them as an active `org_members` row (role `owner`), assigns the seat/license, and emails them a set-your-password invite. This only works if the org is created with **status active** and at least **1 seat purchased** — an org created as (default) **pending**, or with 0 seats, still gets created, but the owner isn't provisioned yet; the form shows an amber warning telling you to activate the org and then use **Create & Invite** or **Resend password link** (§11.7.1) to finish it. Check the org's member list to confirm the owner actually landed before considering it done — an owner email on the list row is not by itself proof they have a working seat if the org was created pending.

### 11.3 Activate a pending org
New self-serve orgs arrive as **pending**. To make one live:
1. Expand the org.
2. Set its **tier** and **seats_purchased**, and set **status -> active**.
3. Save. When tier changes or the org becomes active, the API syncs a `licenses` row for every active member so the org tier resolves immediately (`PATCH /api/admin/organizations/[orgId]`).
4. If the org was created with an **Owner email** that wasn't provisioned yet (§11.2), activating it here does **not** retroactively provision them — use **Create & Invite** or **Resend password link** afterward.

### 11.4 Verify an NGO/EDU org (approve or reject)
An org submits verification docs. To resolve it:
1. Expand the org and open the verification review.
2. Choose **approve** or **reject**, optionally adding a review note.
3. Save. This sends `PATCH /api/admin/organizations/[orgId]` with `verification_decision: "approved" | "rejected"`.
   - Approve sets `org_settings.verification_status = "verified"`; reject sets it to `"rejected"`.
   - The org owner is emailed the decision automatically.
   - This `PATCH` is the **only** way verification can move past "pending_review."

> Honesty note (per v1.2.7 changelog): document verification is **not** a prerequisite for subsidized NGO/EDU pricing — the discount applies unconditionally at checkout. Verification is an oversight/record step, not a paywall.

### 11.5 Suspend an org
- Set **status -> suspended** via `PATCH`. Members lose the org tier and fall back to their personal license or free.

### 11.6 Delete an org (owner only) — and what happens to licenses
**Only the Imotara `owner` role can delete an org.** admin and connect_reviewer get 403.

**Steps:**
1. Expand the org. As an owner you see a **"Danger zone — owner only"** panel at the bottom.
2. Type the org's **exact name** into the confirmation input (the delete button stays disabled until it matches).
3. Click delete and confirm the native dialog.

Behavior (`src/app/api/admin/organizations/[orgId]/route.ts` DELETE):
- Wrong name -> 400, org untouched. Nonexistent org -> 404.
- On success, the org row is deleted; `org_members`, `api_keys`, `org_invites`, `org_license_pools`, cohorts, and audit log **cascade-delete**.
- A **database trigger** (`trg_release_licenses_on_org_delete`) automatically **resets every affected member's license to free**: `tier: free`, `org_id: null`, `status: valid`, no `expires_at`, `source: manual`. This runs regardless of which delete path is used (admin or the org owner's own self-delete).
- An alert email is sent to `info@imotara.com` on every successful deletion.

### 11.7 Add a member to an org by email / change roles / suspend an account
`/api/admin/organizations/[orgId]/members`:
- **POST** — add an existing Imotara user directly by email (they must already have an account). Releases any prior org membership first (a user can only hold one paid org seat), then assigns the seat (seat-limit enforced).
- **PATCH** — change a member's `role`, set a per-member `overrideTier`, and/or `suspendAccess: true|false` (a reversible Supabase ban on that user; same ~1h token caveat as §7).
- **DELETE `?userId=`** — remove the member and release their seat/license.

### 11.7.1 Create & Invite — provisioning a member who has no Imotara account yet
Every end-user sign-in on Imotara is Google-only, so the plain **"Add existing user"** action above only works if the person has already signed in with Google at least once. **Create & Invite** removes that dependency: it creates the account for them and emails a **set-your-own-password** link — no plaintext password is ever emailed.

**Where:** the org's **Members** panel — check **"Create new account + email a password-set invite"** before submitting the add-member form.

**Steps:**
1. Expand the org, open **Members**, enter the person's email and role.
2. Check the **Create & Invite** box, then submit.
3. They receive an email ("You've been invited to join *[org]*") with an **"Accept invite & set your password →"** link, plus website/Android/iOS QR codes.
4. They click the link, land on **imotara.com/auth/accept**, choose a password (same complexity policy as admin passwords — see §4), and are signed straight into their org dashboard.
5. From then on, they sign in at **imotara.com/login** with that email + password — a separate, gated login page that only ever works for accounts created this way. It is **not** wired into the regular Google sign-in used everywhere else, so it doesn't expand the attack surface for the rest of the user base. **"Forgot password?"** on that page (`/auth/forgot-password`) lets them reset it themselves later.

Behavior (`POST .../members` with `action: "create_and_invite"`, requires a full session-based super-admin login; the legacy `ADMIN_SECRET` bearer no longer works at all, retired 16 Oct 2026):
- If the email has no Imotara account, creates one (`email_confirm: false`) and sends a Supabase **invite**-type link. If the email already has an account (e.g. a prior Google user), sends a **recovery**-type link instead — either way they land on the same set-password page.
- Idempotent: re-inviting the same email re-issues the link without duplicating the seat or the `org_members` row.
- Rate-limited to **20 provisions/hour per admin**.
- Every provision writes an `org_audit_log` row (`member_provisioned`), and a second row is written when they actually finish setting their password — `member_joined` for a genuine first accept, or `password_reset` for a later reset (distinguished server-side by whether `org_members.joined_at` is within the last 10 minutes).
- If account creation, license assignment, or link generation fails partway through, everything already done in that call is rolled back (member row removed, license revoked, and — if a new account was created this call — the account itself deleted) rather than leaving a half-provisioned, seat-consuming ghost member.
- Invite links expire after **24 hours** (Supabase's own hard cap for email links) — this is shorter than the plain 7-day member-invite link in §11.7, because it doubles as the only way to set a first password.
- `connect_reviewer` cannot provision members.
- **Link delivery:** the email contains our own `imotara.com/auth/accept?token_hash=...&type=...` URL, verified client-side (`verifyOtp`) — not Supabase's raw one-time link. Fixed as of this version: the raw link is a bare, unauthenticated GET that consumes the one-time token on the *first* HTTP fetch — including a corporate email security scanner pre-visiting the link before the recipient ever opens it, which made even a genuinely fresh invite show "session has expired." If a member reports that symptom on an older build, re-send the link (§11.7.2) — it'll use the fixed format.

**Org-owner/admin self-service Create & Invite is not built yet** — as of this writing, provisioning someone **without** a Google account is still super-admin-only, from `/admin`. This is different from the self-service invite org owners/admins already have for members *with* Google accounts (`Org-Owner-and-Admin-How-Tos.md` §3) — that one they can trigger themselves.

**Related API endpoints:** `POST .../members` (`action: "create_and_invite"`), `GET /auth/accept`, `GET /login`, `GET /auth/forgot-password`

### 11.7.2 Resend password link — for a member already provisioned but stuck
For an already-active member (created via §11.7.1) who lost their original email, or whose link expired/was consumed before they used it — **Create & Invite** refuses to touch an already-active membership (409), so use this instead: on the org's **Members** panel, click **"Resend password link"** next to that member's row.

Behavior (`POST .../members` with `action: "resend_password_link"`, super-admin session required, `connect_reviewer` excluded, same 20/hour rate limit):
- Confirms the target is an **active** member of *this* org first (404 if not — this can't be used to send an arbitrary user an unrelated login link).
- Generates a fresh **recovery**-type link (same `token_hash` delivery as §11.7.1) and emails it — does **not** touch membership, role, or license, since the person is already a confirmed member.
- Writes an `org_audit_log` row (`password_link_resent`).

**Related API endpoints:** `POST .../members` (`action: "resend_password_link"`)

### 11.8 Org analytics and audit (read-only oversight)
- `GET /api/admin/organizations/[orgId]/analytics?days=30` — aggregate-only usage (total events, active days, average WAU, average session minutes). **No individual-member data** by design.
- `GET /api/admin/organizations/[orgId]/audit?page=&limit=` — read-only view of the org's own audit log (invites, role changes, removals, tier changes).

**Related API endpoints:** `GET|POST /api/admin/organizations`, `GET|PATCH|DELETE /api/admin/organizations/[orgId]`, `POST|PATCH|DELETE /api/admin/organizations/[orgId]/members`, `GET /api/admin/organizations/[orgId]/analytics`, `GET /api/admin/organizations/[orgId]/audit`, `GET|POST|DELETE /api/admin/organizations/[orgId]/pools`

---

## 12. Blog comment moderation

**Where:** `/admin` -> **Comments**. Sub-tabs: pending / approved / all.

**Who can moderate:** **any** super-admin role — owner, admin, **and connect_reviewer** (the Comments tab becomes visible to connect_reviewer). These routes use `connectAdminAuthorized`.

**Steps:**
1. Open **Comments** and select **pending**.
2. **Approve** a comment (`PATCH /api/admin/comments/[id]` sets `approved: true`) to publish it, or **Delete** it (`DELETE /api/admin/comments/[id]`).

**Related API endpoints:** `GET /api/admin/comments?status=pending|approved|all`, `PATCH /api/admin/comments/[id]`, `DELETE /api/admin/comments/[id]`

---

## 13. Connect review — what connect_reviewer (and owner/admin) can do

`/admin` -> **Connect**. Sub-tabs include pending applications, all consultants, earnings/payouts, and session monitor.

**What connect_reviewer CAN do:** view pending consultant applications, view all consultants, view refund requests, and moderate blog comments. It is effectively **read-only for Connect plus comment moderation**.

**What only owner/admin can do (connect_reviewer is 403):**

### 12.1 Approve or reject a consultant application
1. Open **Connect -> pending**. Each application shows the submitted profile; verification documents are shown via **1-hour signed URLs**, and banking/payout fields are **masked** to the last 4 digits.
2. **Check the history first (#305, 22 Dec 2026).** If the person signed up before, the card shows **🔁 Signed up again** and a box "Signed up before on this account — N earlier entries" listing each earlier entry: when it was made, what happened to it (deleted / rejected) and when, and the reason. **⚠️ Same contact as another account** lists entries on *other* logins with the same contact email or phone — the same person may be back with a new login. Read both before approving.
3. **Set the platform fee** on the card before approving (hidden from the companion and from users): **chat** fee, default **20 %**, allowed 0–30 %; and, when calls are on, the **audio/video** fee, default **25 %**, allowed 0–35 %. It applies to the companion part only and to **new** sessions only; it can be changed later on the companion's row in the consultants list.
4. Choose **approve** or **reject**. A rejection **requires a reason**; an approval can include an optional personal note.
5. Submit (`PATCH /api/admin/connect/[id]/approve` with `{"action":"approve"|"reject","reason":"...","platform_fee_percent":20,"call_fee_percent":25}`; fees later via `PATCH /api/admin/connect/[id]/fee`). The consultant is emailed the outcome. The action is idempotent (approving an already-approved application is a no-op).

### 12.1b Audio / video calls and session notes — what admin sees (#281, #282)
- A session's mode (chat / audio / video) is stored on the session row in `connect_sessions`; the admin session monitor does not show it yet. Calls are **never recorded**, so there is nothing to play back.
- **Session notes are private to the user and the companion** — they never appear in admin screens, mails or logs. Support cannot read them; if a user asks, tell them the notes are under the session in their own Connect history and they can delete them there.
- The call charge per minute and the notes price come from `app_settings` rows `connect_call_pricing` / `connect_notes_pricing` (no admin screen; change by SQL only, with the owner's OK). Calls are switched on by the Vercel env `NEXT_PUBLIC_CONNECT_CALLS=on` (Production since 22 Dec 2026); removing it hides every call button and price, chat continues.
- ⏰ The calling-service plan ends after **30 Sep 2028** — board #304, hard reminder Apr–May 2028.

### 12.2 Process a payout
- `PATCH /api/admin/connect/payouts/[id]` moves a payout through `processing -> completed | failed`. Completing (or failing) atomically decrements the consultant's pending payout; a completed payout cannot be re-completed (optimistic lock).

### 12.3 Approve/reject a wallet refund
- `GET /api/admin/connect/refunds?status=` lists refund requests (bank details masked to last 4).
- `PATCH /api/admin/connect/refunds` sets `processing | completed | rejected`. Completing atomically decrements the user's wallet balance; double-completion is prevented by an optimistic lock.

**Related API endpoints:** `GET /api/admin/connect/pending`, `GET /api/admin/connect/consultants`, `PATCH /api/admin/connect/[id]/approve`, `GET /api/admin/connect/earnings`, `PATCH /api/admin/connect/payouts/[id]`, `GET|PATCH /api/admin/connect/refunds`, `GET /api/admin/connect/active-sessions`

---

## 14. The Dashboard tab

`/admin` -> **Dashboard** shows live platform stats: total/owners/admins/inactive super-admins, org counts, member counts, pool utilization, and a per-org breakdown table (member count, pool issued/available, status). Use it for an at-a-glance health check and to spot under- or over-provisioned pools (available = 0 with issued > 0 is flagged in red).

---

## 15. Crisis Events dashboard (added 2026-08-14)

**Where:** `/admin` -> the red **🆘 Crisis Events** button next to the tab bar, or directly at `/admin/crisis-events`.

**What it shows:** a chronological, metadata-only list of detected crisis-adjacent messages (suicidal ideation, self-harm, abuse language) — when, which user (by email), which platform (web/mobile), and which language. **The actual message text is never stored or shown** — this was a deliberate scope decision to minimize stored sensitive data. One row is logged per ~60-minute episode per user, not per message, so an ongoing conversation doesn't flood the list.

**What it does NOT do:** no real-time alert is sent anywhere (dashboard-only by design) — check it periodically rather than expecting a notification. It's read-only; there's no action to take from this page itself (follow up with the user directly if needed).

**Role note:** owner and admin can view it; **connect_reviewer cannot** (the link doesn't even render for that role, and the API 401s if called directly) — this is general user-safety data, not scoped to Connect.

**Backend:** `GET /api/admin/crisis-events`, table `crisis_events` (`docs/sql/crisis_events_v1.sql`), written by `/api/chat-reply` whenever `CRISIS_HINT_REGEX` fires (see the AI & TTS doc for detection details).

**What the card showed (added 8 Nov 2026, #105):** each row also says what the person actually SAW — `card_shown`, the card's language (`card_lang`), `tier` (1 or 2), the country whose helplines were offered (`resources_country`; `ZZ` = the international list) and the exact lines (`resource_ids`). The card reports it itself through `POST /api/safety/crisis-shown` (web: live 8 Nov; phone: from app 1.6.7), once per card, never message text. The report finds the episode chat-reply logged by identifying the person the same way the chat does (sign-in cookie, the phone's Bearer token, or a web guest's own `x-imotara-guest-token`), so detection and display stay ONE row. **Use it to check the one thing this screen is for: was the right country's helpline offered?** Rows from before 8 Nov have these fields empty.

---

## 16. Broadcast email (added 2026-09-03/04) — **owner only**

**Where:** `/admin` → the **📣 Broadcast** tab. It is the only tab restricted to the `owner` role. Every route behind it calls `requireOwner()`, so the hidden tab is convenience and the server is the rule. `requireOwner()` also **refuses the legacy `ADMIN_SECRET` bearer path** (§17): that path returns a synthetic identity which is not a row in `super_admins`, so it could never satisfy `created_by`.

The tab has five screens: **Broadcasts**, **Recipient lists**, **Requests**, **Sending status**, **Templates**.

### 16.0 Message templates and the usage counter (added 2026-10-15, v1.5.8)

**Where:** inside the composer, a **Start from a template** card above the subject.

Fifty ready-made messages across five audiences — **Individual users, NGOs, Educational institutes, Corporates, Old age homes**, ten each. Choosing one fills the subject and body with ordinary composer markup that you then edit. Nothing is sent as written.

**The house style is a deliverability decision, not a matter of taste.** Every template deliberately has **no images, no call-to-action buttons and at most one link**, because those are precisely the signals that route mail to Gmail's Promotions tab. Enforced by `src/__tests__/broadcast/templateHouseStyle.test.ts` — promotional vocabulary, shouted or duplicated subject lines and missing questions all fail the build. If you add a template, it must pass the same rules.

**Every template ends with a question.** As of 15 October 2026, 233 broadcasts had been delivered and **not one recipient had ever replied**. A reply is the strongest signal a mail provider has that a sender is wanted, so each message asks something answerable.

> ⚠️ **Four of the five sets are NOT a newsletter.** NGOs, educational institutes, corporates and old age homes are **sales outreach, to be sent one-to-one to a named person**. Measured on 15 October: organisation generic inboxes (`info@…`) bounced at **30.1%**, individuals at **4.8%**. Fanning a newsletter at `info@` addresses is what put the sending domain at risk. The picker shows a warning on those four; it cannot stop you.

**Templates screen** — per template: how many drafts were **used**, how many were **sent**, how many were still **unedited**, plus recipients, delivered, bounced with rate, and the date last used. Toggle between the templates that have been used and all fifty.

*Used* and *unedited* are two separate numbers on purpose. A template is a starting point you rewrite, so a single count would claim a message still says what the template says when it may not. A template that is **always** heavily edited is the most useful thing the screen can tell you: it needs rewriting.

Requires `docs/sql/broadcast_template_usage.sql` (applied to production 15 Oct 2026). If the columns are missing the screen says so rather than showing an empty table.

### 16.0.1 Addresses are checked when they are imported

Pasting recipients now runs a DNS check on each distinct domain. An address whose domain has **no mail server** is refused and listed separately from "not a valid address" — there is nothing to fix in `someone@dead-domain.org`, so the action is to drop it rather than correct it.

The check deliberately **fails open**: a timeout, a SERVFAIL or any ambiguous answer lets the address through. Wrongly rejecting a real subscriber is silent and permanent; wrongly accepting a dead address costs one bounce that suppression then catches.

⚠️ **It will not fix a high bounce rate on its own.** Measured against the 33 real hard bounces of 15 October, it would have caught **none of them** — every one of those domains was live and only the mailbox was dead. Catching that needs a paid verification service, or not mailing the list.

### 16.0.1b One mail per person per 7 days (added 2026-11-08)

The same address can sit on several lists. A broadcast now **skips anyone who was sent any Imotara mail in the last 7 days**, whether from another broadcast or from the outreach mailer. They are recorded as skipped with the reason *"already had a mail from us in the last 7 days"*, so the review screen still adds up (on the list = will receive + skipped). They are not queued later; they simply miss that one broadcast.

Requires `docs/sql/broadcast_weekly_cap.sql` on the live database (it adds the new skip reason). The outreach mailer keeps its own spacing between its four mails and does not look at broadcasts.

### 16.0.2 Outreach mail is re-checked every time it is sent (added 2026-11-08)

The automatic outreach mails (5 audiences × 4 mails, sent from the Call Directory sheet every 10 minutes) are checked when they are written **and again just before each send**. If an approved mail no longer passes today's checks, for example a wrong sign-off, a promotional word or a false claim about what stays on the phone, it is **not sent**. It goes back to **needs review** with the reasons, and appears on the **To do** page under *Outreach mail*. Fix the text and approve it again; sending resumes on the next run.

Why: on 5 November the sign-off rule changed to "— The Imotara team", but the 20 mails approved before that still ended with a former team member's name and kept being sent. An approval judges the text against the rules of that day; the send-time check holds it to today's.

---

### 16.1 Who a broadcast is sent as

Set on **Sending status → Sent as**. Each entry is a **name and an address together** — "Imotara" and `suchismita.sen@imotara.com` — and they are edited as one thing.

That pairing is deliberate. Before it existed, the name came from whoever was signed in and the address from configuration, which produced mail reading *"Soumen Roy &lt;suchismita.sen@imotara.com&gt;"* — one person's name beside another person's address, which a recipient reasonably reads as that person owning the address.

Rules:

- An address must be on the **verified sending domain** (`imotara.com`). Resend refuses anything else, so the panel refuses it too rather than letting it fail at send time.
- The **first entry** is what new drafts use. The picker only appears in the composer when there is genuinely more than one.
- **Replies always go to the admin who wrote the broadcast**, whatever address carried it. So an owner whose login is a personal Gmail address can still send, under the company address, and still hears the answers.
- Stored in `app_settings` under the key `broadcast_identities`, so changing the sender takes effect immediately — no redeploy. `BROADCAST_FROM_EMAIL` is the fallback for a fresh install and accepts either `hello@imotara.com` or `Imotara <hello@imotara.com>`.
- Names have quotes and backslashes stripped: either would break out of the display-name quoting and let a configured value forge a second address in the header.

**Two owners, one domain.** `soumenroys@gmail.com` is an owner but is not on `imotara.com`. They can still compose and send — the message goes out as the configured identity, and replies come back to their Gmail.

---

### 16.2 Recipient lists

**Broadcast → Recipient lists.** A new list is named for the moment it was created — `202609042345 (04 Sep 26 23 45)` — with the digits first so sorting by name sorts by when it was made. Type over it if the list deserves a better name; two lists cannot share one, and the check ignores case.

Addresses go in two ways:

- **Type them in** — one per row: local part, `@`, domain from a list of nine common ones (with *another domain…* for the rest). A new row inherits the domain above it, Enter starts the next address, and only characters an address may contain are accepted as you type. Rows are numbered and a running count shows how many are complete.
- **Paste a list** — one per line or comma-separated. `Priya N <priya.n@childcare.org>` is understood, and **the name is kept** for personalisation.

**Nothing is written until you press Check, then Add.** Check is a real dry run against the database and reports five buckets:

| Bucket | Meaning |
|---|---|
| new | will be added |
| already on this list | skipped |
| repeated in what you pasted | counted once |
| unsubscribed or bounced | **cannot** be added |
| not a valid address | with a suggested correction where one is obvious |

**Provenance is mandatory.** A source (one of eight, all describing something the *person* did — there is deliberately no "found online"), a free-text detail, and a collection date. The API rejects a write missing any of the three, so the disabled button is convenience and the server is the rule. Changing the source chip rewrites the description until you type your own words, which stops the record saying "Communication from Social Media" beside a source of "event".

The **×** beside an address removes list membership only. It never touches suppression: opting out is the recipient's decision, not the admin's.

---

### 16.3 Writing the message

The composer stores a **markup**, not HTML. Available: headings, bold, italic, underline, strikethrough, colour, font family, size, alignment, bullet lists, quotes, dividers, buttons, links and images.

All of it is rendered to email HTML **server-side from a whitelist**. The client sends `body_source` only; `body_html` and `body_text` are never accepted from a request. Colour and font values are *checked* against a list rather than escaped — escaping alone would happily pass `red;background:url(http://tracker/p.gif)` into a style attribute and turn every message into someone else's tracking beacon.

**Personalisation:** `{{name|there}}` and `{{email}}`. The fallback after the pipe matters — most addresses arrive without a name, and "Hi ," on half your recipients is worse than not trying. Values are HTML-escaped at send time, because a recipient's own name is untrusted data.

**Images** can be uploaded, dragged onto the message, pasted from the clipboard, or given as a URL. Uploads go to the public `broadcast-images` bucket. **Google Drive, OneDrive, SharePoint, iCloud and Google Photos share links are refused** — they point at a viewer page, not an image, and would arrive as a broken picture. Dropbox links are repaired automatically.

Fonts are the families already installed on the machines people read mail on; a web font would not load in Gmail or Outlook. Video does not play in Gmail — a GIF does, added as an image.

The composer measures the rendered message against **Gmail's ~102KB clipping limit** and warns before the unsubscribe link becomes the part that gets hidden.

**Send me a test** puts the real message in your own inbox immediately, bypassing the queue, with `[TEST]` prefixed to the subject. Use it. No preview reproduces what Gmail actually does to a message. Tests do not pass through the send record and so do not count against the daily allowance; they are capped at 30 a day.

**Message type** is either a **broadcast** (carries the unsubscribe link and header — anything promotional) or an **operational notice** (no unsubscribe — a policy change, an outage; something a recipient cannot opt out of). Sending promotion as operational is what gets a domain blocked, and this domain also carries password resets.

---

### 16.4 Review, schedule and send

The review screen shows arithmetic you can check: who is on the list, who is skipped and why, how many will receive it, and — when the queue is larger than today's warm-up ceiling — roughly how many days it will take, which must be acknowledged before the button unlocks.

**Confirmation is typing the recipient count**, not a word like SEND. Typing "412" requires having read the number. If the list changed while the screen was open, the send is refused and the screen reloads with the new figure rather than letting the old one be retyped.

**Send later** takes a date and time. The queue is built when you press the button, so what goes out is the list as it stood then, not as it might be edited in between. The run sits as `scheduled` and the cron promotes it the first tick after its time passes.

Pressing send does **not** send. It builds the queue and flips the status; `/api/cron/broadcast-queue` drains it every minute, up to 100 messages a batch. Sending therefore survives a crash, a closed laptop, and a run larger than a function timeout.

---

### 16.5 Stopping a run

On a sending broadcast: **Stop this send**, then choose.

- **Pause** — the queue is kept and you can resume from the same page.
- **Stop for good** — the remaining queued messages are marked *skipped*, not deleted, because the record has to keep saying those people were meant to receive it.

Anything already handed to Resend is genuinely gone and cannot be recalled. Everything still queued can be, and that is the difference between a mistake and an unrecoverable one.

A run also **pauses itself** on a fatal error — an expired API key, an unverified domain. The queue stays intact, nobody is mailed twice, and **you are emailed about it**.

---

### 16.6 Reports

Three depths, all under the Broadcast tab (never the Dashboard tab, which `admin` and `connect_reviewer` can also see — recipient lists are personal data with consent records attached).

1. **Across all broadcasts** — the strip at the top of the Broadcasts tab. Delivered shows "—" rather than "0%" when nothing has been attempted, because those mean opposite things.
2. **One broadcast** — click any row: per-status tallies, the timeline, resume/stop, and the CSV.
3. **Every recipient** — the list under those tallies. Address, status, when, and what happened, with the bounce message **verbatim as the receiving mail server wrote it** — that text is the only thing distinguishing a permanently dead address from one refused today. **Press any tally to filter to it**; search matches any part of an address; failed statuses sort first.

**How long it took** shows first and last message out, the whole window, queued → handed over, handed over → delivered, and the slowest delivery. These are *middle* values, not averages: one message held behind a rate limit drags a mean away from anything typical.

Two words are kept distinct throughout, and conflating them is how a report ends up claiming mail arrived when it did not. **Handed over** = Resend accepted it. **Delivered** = the receiving server accepted it. Only the second means it arrived, and it exists only because the delivery webhook is wired up.

The **CSV** carries the same rows plus the consent record for each address. That is the version to keep if anyone asks you to justify a send.

---

### 16.7 The public form and confirmed opt-in

**www.imotara.com/updates**, linked from the site footer. Submissions appear under **Broadcast → Requests**.

A form submission proves someone *typed* an address, not that they own it. So a **confirmation email** goes out, and until the person presses the link the address is only a claim:

- an unconfirmed address **cannot be added to a list** — the API refuses it, not just the button;
- at most **one confirmation per address per day**, which is what stops the form being used to mail a stranger repeatedly;
- an address already on the suppression list is **flagged, never silently cleared** — anyone can type anyone's address, so a stranger must not be able to put a person back on a list they left.

Adding someone from Requests copies their provenance across — source `website_form`, the real submission date, the IP the consent came from — rather than retyping it, so it cannot be transcribed wrong. **You are emailed when a submission arrives.**

---

### 16.8 Warm-up, and why the ceiling exists

Per-day ceilings ramp by week from the first real send: **100 → 500 → 2000 → 50,000**. The week and the day's usage are derived from `broadcast_sends`, never from a stored counter — a counter that drifts always drifts in the direction that lets too much out.

`BROADCAST_DAILY_CAP` overrides the schedule; setting it to **0 halts all sending**.

This is not bureaucracy. A new sending domain that suddenly emits thousands of messages is filtered as a spammer, and **this domain also carries password resets and session notices**. Burning it costs far more than a slow campaign.

---

### 16.9 Unsubscribing

Every broadcast carries a `List-Unsubscribe` header pointing at `POST /api/unsubscribe` (RFC 8058 one-click) and a visible footer link. Both suppress immediately **and drop anything already queued for that address**. Operational messages carry neither.

The footer reads **Unsubscribe · Imotara**. The postal address was removed at the owner's request on 2026-09-04; a note in `src/lib/broadcast/markup.ts` records that CAN-SPAM requires a physical address in commercial mail reaching US recipients, and restoring it is a one-line change there.

**Never remove someone from the suppression list to "let them back in".** A working unsubscribe is the reason a recipient presses it instead of "Report spam", and one spam report costs more reputation than a hundred unsubscribes.

---

### 16.10 Watch these

**Sending status** answers two questions: can we send at all, and how much today. Everything on it is read live — the environment for the secrets, `broadcast_sends` for the usage — never a stored flag.

- **Delivery reporting** — without `RESEND_WEBHOOK_SECRET`, mail still sends but every message stays at "sent", so delivered, bounced and complaint all read zero whatever actually happens. The report then looks healthy while describing nothing.
- **A send has stopped moving** — something is marked sending, work is waiting, and nothing has gone out for fifteen minutes. That is longer than the every-minute schedule or any ordinary rate limit, so it means the cron is not running or Resend is refusing every attempt.
- **Spam reports** — mailbox providers judge a sender on complaint rate and the threshold is around 0.1%. A climbing number is the content's fault, not the infrastructure's.

---

### 16.11 Consent policy

Only people who approached Imotara may be mailed: an event, a meeting, an email, WhatsApp, social media, the website form, a phone call, or an app signup. **Harvested, scraped or bought lists are not permitted**, which is why the source list has no value for them. If asked to mail one, refuse.

---

**Files:** `docs/sql/broadcast_v1.sql` (12 sections, all applied to production). Routes under `src/app/api/admin/broadcast/`, public ones at `/api/interest`, `/api/interest/confirm`, `/api/unsubscribe`, `/api/webhooks/resend`. UI in `src/components/admin/Broadcast*.tsx`. Rendering and merge fields in `src/lib/broadcast/markup.ts`.

**Environment:** `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `BROADCAST_UNSUBSCRIBE_SECRET`, `BROADCAST_FROM_EMAIL` (fallback identity), optional `BROADCAST_DAILY_CAP`, optional `BROADCAST_ALERT_EMAIL` (defaults to `ALERT_GMAIL_USER`).

---

## 17. The ADMIN_SECRET legacy fallback — **retired 16 Oct 2026**

**Short version: it is off, the login box is gone, and sign-in is email + password with 2FA. There is nothing you need to do.**

There used to be a second way in: a single shared secret sent as `Authorization: Bearer <ADMIN_SECRET>`, and a **"Secret key" tab on the `/admin` login card** that posted it for you. Anyone holding that one secret had admin access with no individual accountability, no 2FA and no per-person audit trail — and the key in production was **194 days old and present in Preview as well as Production**.

**What changed, 16 Oct 2026:**

| | |
|---|---|
| `ADMIN_SECRET_DISABLED=true` | set in **Production and Preview**, and production **redeployed** — the variable alone does nothing until a deploy |
| The **"Secret key" tab** on `/admin` | **removed from the code**, along with its form and handler |
| The footer hint *"Set ADMIN_SECRET in .env.local"* | replaced — it would have sent a locked-out admin chasing a key that no longer works |

**How to get in now:** email + password on `/admin`, with 2FA if you have it enabled. Locked out? Use **Forgot password?** — a 15-minute reset link is emailed to you.

⚠️ **A correction to what this section used to say.** It claimed the key authenticates as a synthetic **owner**. That was true once and is not now: it reports role `admin`, deliberately, so it cannot delete an organisation, mint a new owner-role super-admin, or unlock an existing one. It also claimed `adminAuthorized()` and `connectAdminAuthorized()` were the two functions honouring the switch — **a third, `requireSuperAdmin()`, did not**, and it guarded more routes than both of those combined, including the one that issues a sign-in link for any user. Fixed 16 Oct.

**If you ever genuinely need break-glass access**, the path is `git revert` of the UI removal, **re-creating `ADMIN_SECRET` in Vercel with a freshly generated value**, setting `ADMIN_SECRET_DISABLED=false`, and redeploying — a deliberate, reviewable act, not an env var someone can quietly flip.

⛔ **The `ADMIN_SECRET` variable was DELETED from Vercel on 16 Oct 2026** (Production and Preview — it had no Development target) and the project redeployed. The old value is **gone and unrecoverable**, which is the point: break-glass now means minting a new key on purpose, not reusing a secret that had been sitting in the dashboard since 17 May 2026.

## Funnel (anonymous) — Admin → Analytics (added 11 Nov 2026, #129)

A card on Admin → Analytics counts how many devices reached each step, **once per device per day**, with no names or accounts (table `visit_tallies`, kind `funnel`; endpoint `GET /api/admin/funnel?days=30`, admin only).

Steps: check-in invite shown / accepted / declined · welcome-back shown / Pick up / Start fresh · check-in reminder opened (the push opens `/chat?src=checkin`) · upgrade page viewed · checkout started · payment done · checkout closed or failed · daily free limit reached. Rates shown: invite accepted, welcome-back picked, upgrade → checkout, checkout → paid.

- Web counts from 11 Nov 2026; the apps from their next release.
- Needs `docs/sql/visit_tallies_funnel.sql` run once (widens the kind check). Until then the counts are dropped silently.
- Step numbers are stored — never renumber; add new steps at the end (`FUNNEL_STEPS` in `src/lib/analytics/visitTally.ts`).

