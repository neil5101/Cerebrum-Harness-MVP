# 01: Repo Scaffold, Firebase Username Auth & 3-Tab Shell

**What to build:** Initialize the standalone `cerebrium` Next.js (App Router, TypeScript) repository with the core Supabase Postgres schema migrations, Firebase Auth username + password sign-in (mapping `<username>@cerebrium.local` behind the scenes), server-side Firebase ID token verification for all API routes, and a persistent 3-tab application shell (**Today**, **Monitor**, **Council**) that blocks unauthenticated access.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Visiting any app route while signed out redirects to the username + password login screen.
- [ ] Signing in with a valid Firebase-provisioned username and password establishes a session, upserts the user's `username` profile in Supabase, and lands on the **Today** tab.
- [ ] All `/api/*` endpoints reject missing or invalid Firebase ID tokens with `401`.
- [ ] Authenticated requests cannot access or mutate records owned by another `firebase_uid` (verified by integration tests).
- [ ] Top navigation switches cleanly between **Today**, **Monitor**, and **Council** tabs and includes a working Sign Out control.
- [ ] `.env.example` documents all required environment variables without committing any secrets.
