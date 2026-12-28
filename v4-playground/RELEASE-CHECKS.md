# My Journal V4 · Private preview checks for phases 11–16

Keep the preview private. This branch leaves V3, billing, the V3 lookup and main unchanged. The preview uses its own account approvals. See [membership setup](MEMBERSHIPS.md) for the separate membership workflow.

## Repeatable checks

Run these in the V4 source folder with a current Node.js runtime supporting node:sqlite and Web Crypto. Set JOURNAL_OWNER to a test creator address for a local build. Keep the generated server bundle out of GitHub because it embeds that value.

```sh
JOURNAL_OWNER=creator@example.test node build.mjs
node --check dist/server/index.js
node test.mjs
node insights.test.mjs
```

The fixtures use temporary accounts and storage. The suite covers journal separation, membership changes, guest restrictions, owner approvals, a simulated membership lookup, conflicting saves, version retention, password-protected files, partial imports, shared permissions, comments, reactions and expense balances.

## What to check in a rehearsal

1. Use separate creator, subscriber and guest identities. Only the creator should see Admin. An invited guest can enter the assigned trip or project and request a member. The owner approves invitations. Check a copied link with the wrong email, an expired invitation, removal, lost paid access and renewal. Verify any still-eligible partner retains previously shared content. Previously downloaded files remain outside the app.
2. Check a read-only seat for posting, editing, commenting and reacting. Check a new Couple space after a partner leaves. Confirm private gift ideas and sealed capsules stay private. Compare a split expense with a settlement in Balances. Settlements only record payments made separately.
3. Use Backups with a sample journal. Save an encrypted backup and try a wrong password, then a successful restore in the original account. Rehearse two simultaneous edits. Confirm the device draft remains recoverable if the cloud version is chosen. Check a deleted item in the recycle bin and an earlier version in history. The 30-day window covers daily checkpoints and supported deletions. The latest 15 revisions can last longer.
4. Test a copy of a V3 export, keep the original safe and compare the preview counts before importing. Supported fields include dated notes and photos, selected wellness and meal fields, tasks, calendar events, projects, plants, memories and books. Reconcile omissions and duplicates. Accounts, plan history and unsupported records require a separate migration decision. The current size limit is 12 MB per personal journal.
5. Check the 43 views, date swipes, calendar moves, keyboard controls, font scaling, themes and download and upload flows on a real phone and tablet. Download the offline notebook while connected. Reopen it without service in a compatible browser, save a test note and append it through Backups after reconnecting.
6. Review the privacy boundary. The screen cover is visual and leaves the account signed in. File passwords protect downloaded backups and offline notes. Cloud records and browser drafts do not gain end-to-end encryption. Use only trusted devices and keep passwords safe. Shared records require their own recovery plan.

## Before any wider release

- Rehearse a database and file-store backup and restore together. Keep a known working site version, a matching data snapshot and the migration history. Migration 0004 adds tables. Reverting only the interface does not roll back stored data or enforce the new read-only permissions in older code.
- Stop writes during any recovery. Retain a copy of changes since the last snapshot. Restore to an isolated environment, reconcile new records, repeat access checks and only then reopen access. Avoid an older server while read-only seats exist.
- Finish real-device validation, multi-account hosting checks, privacy review and recovery testing. Decide separately on the live membership connector, full migration, public access and any merge. No production switchover is included.
