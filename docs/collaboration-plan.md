# Invite someone to one project, plan or trip

Design proposal • No production changes

A subscriber plans a weekend away. They select Share on that trip, preview the itinerary, invite a friend by email and choose Editor. They send the link through WhatsApp. Their friend signs in with the invited address, accepts, and adds an activity. Both see it on the same itinerary. The friend needs no journal subscription and sees no other part of the subscriber’s journal.

## Paid student collaboration

This is a separate invitation mode. The guest rules below apply only to ordinary sponsored sharing. A study space or trip created in student mode cannot accept free guest links, even for the same trip. Show the mode before inviting and enforce it on the server.

- Require Student among the selected roles for both participants, including Student + Working professional and other combinations. Check membership in the role list, never exact profile equality. Roles are self-declared. Keep role eligibility separate from paid status. Use a minimal server-side eligibility record without exposing private journal state. Require an active monthly or lifetime subscription for each participant. Trials, pending payments and guest access do not qualify. Recheck on acceptance and every read, edit, attachment and download request.
- Start with two people. In Study mode choose Collaborate, invite by email or WhatsApp and confirm the verified address. Both can contribute notes, upload study files and plan trips together. Preview selected content before sharing. Publish independent copies of selected notes and attachments. Keep private originals and unselected notes private. New personal edits are not shared automatically. Keep attribution and version history for shared edits.
- Store contributions under the shared space, independent of either participant’s personal journal or subscription. Preserve each accepted membership independently of who initiated the invitation. Do not use the sponsored owner entitlement check for this mode. If either subscription ends, including the creator’s, deny that person all shared access immediately. Keep previously shared contributions from both people available to the still-paid member, including uploaded files and itineraries. Default to read and download for existing content while one participant is inactive. Pause joint editing, new uploads and invitations until both qualify again. No rights to the inactive person’s private originals.
- If both subscriptions lapse, neither can open the space. Preserve the space through lapses. On renewal re-evaluate each member separately and restore access only if still a member, eligible and not revoked. Explicit removal, account deletion and permanent deletion of shared content need a separate retention and consent policy before launch. Disclose before sharing that copies remain available to paid collaborators after lapse and downloads cannot be recalled.
- Use private storage and authenticated file delivery with current entitlement checks, including for previews and thumbnails. No permanent public URLs. Prevent persistent application caching, stop live updates, clear open views on expiry and reject queued edits. Already downloaded files remain accessible outside the app. Offline copies cannot be remotely erased.

### Student mode release tests

Test Student alone and combined roles, trial and unpaid rejection, expiration between invite and acceptance, forwarded links and attempts to enter through sponsored sharing. Repeat with creator and invitee expiring separately, then both. Verify the paid member can still read and download both parties’ contributions. Check direct file and API access, active tabs, queued edits, renewal after removal and private original isolation. Test with synthetic notes and trip files only.

## Sponsored guest mode decisions to validate

- The owner sponsors access. Propose enabling active monthly and lifetime accounts and the creator, with trials off initially. Keep plan eligibility and optional seat limits in server configuration. No new prices, automatic trials or billing changes. For sponsored guests only, check eligibility at invite, acceptance and every shared read and write. Suspend sharing on expiry, preserve owner access and require explicit reactivation after renewal.
- Viewer can read. Editor can also add and update shared tasks or itinerary entries and mark tasks complete. Only the owner can remove items, share, change roles, revoke access or end sharing. Guests can leave. A guest with a separate membership keeps their own journal permissions.
- Default to one named, verified email per invitation. Forwarding the link grants nothing. For WhatsApp without a known email, offer a separate request-access link later. The owner approves each verified requester before content is visible.
- Start with project checklists, then individual plans and trips. Share only selected dates and entries from a planner. Exclude budgets, private notes, traveler contact details, photos, documents, personal reminders and linked records by default. Preview exactly what others will see, including free text, before publishing.

## Implementation order

1. **Separate the data.** Currently login.js reads and saves the owner's full state with a revision check. index.html uses S.projects and trip plans inside that state. Never expose the owner's state or add a collaborator exception to its policies. Add independent Supabase tables for shared items, child entries, memberships and invitations. Use stable IDs, owner ID, kind, role, status, timestamps and row revisions. Keep the private source mapping owner-only. Store only explicitly allowed fields. Reject unknown fields and enforce parent ownership.
2. **Enforce access in the database.** Enable row-level security with default denial. Restrict grants and expose narrow operations for create, invite, redeem, read, edit, revoke and close. Derive user and verified email from authenticated server identity. Check item, active membership, role and mode-specific entitlement per operation. Never trust client role, owner ID or URL alone. Keep invite addresses and membership management owner-only. Limit logs to action, actor, item and time. Do not return private state to guests, including through search, exports, notifications or subscriptions.
3. **Build a dedicated invite entry point.** Existing login.js and journal_gmail_allowed require Google/Gmail and journal approval. Use a separate shared page that authenticates without opening the journal, requesting Gmail send access, starting a trial or creating a journal row. Verify that auth hooks admit invitees. Support verified email codes for non-Gmail invitees through a separate invitation flow after testing provider settings, delivery and account linking. Keep full journal checks unchanged. Show the selected item only. Returning guests can reopen accepted items from their links after signing in.
4. **Deliver invitations.** Owner selects Share → preview → email → Viewer or Editor → Email, WhatsApp or Copy link. Generate a random single-use token server-side, store only its digest with item, email, role and proposed 7-day expiry. Use a generic message without journal content. Start with email and WhatsApp compose sheets where the owner sends the message. Keep tokens out of analytics and referrers. Preserve the pending invitation through login, clear it after use. Link previews and GET requests never accept invitations. Require explicit acceptance and atomically check identity, expiry, revocation, entitlement and limits before binding membership to user ID. Resending invalidates older invitations. Handle wrong account with Switch account.
5. **Connect the owner view.** Create a shared version from the preview once, with idempotent retries. Both views edit the same shared rows. Keep private fields in the journal. Route shared fields through the shared store, avoiding two-way full journal sync. Start with revision-based polling and conditional edits. On conflict show the latest value and retain the unsaved draft. Reject stale writes after revocation. Avoid persistent guest caches. Clear the view on lost access. Previously seen or copied content cannot be recalled.
6. **Handle lifecycle.** Manage people shows pending invitations and active roles. Revoke immediately, invalidate pending links and stop updates. On end sharing, let the owner save a private snapshot before closing. Include owner-visible shared content in a versioned private export without links, credentials or permissions. Restore as private only. Define and test reset, account deletion, lost ownership and orphan cleanup before enabling sharing. Never let a restored backup grant access.
7. **Stage and review.** Start behind a disabled flag in an isolated test project with synthetic records. Deliver a project-only vertical slice first, then plan and trip adapters. Confirm provider configuration and limits with the owner. Rollback disables guest access and invitations server-side, retains shared rows for owner recovery and leaves personal data intact. Require explicit review before merging, applying production migrations or publishing.

## Release checks

- Test owner, invited non-subscriber, unrelated account and existing subscriber in separate sessions on desktop and iPhone Safari, including WhatsApp's in-app browser and switching to Safari.
- Inspect network responses and direct database/API requests. Swapping item or child IDs, requesting journal state, accessing another trip, changing roles or writing as Viewer must fail. No private fields in HTML, browser storage, share previews or errors.
- Exercise forwarded, expired, reused, revoked and concurrently redeemed links, mismatched email, resend, cancellation, plan expiry, renewal, duplicate invitations and simultaneous edits.
- Verify owner and guest see the same changes. Test revoked access in an already open tab, offline retries, sign-out, backup, reset and deletion. Run existing journal regression tests. No live user data in tests.

## Save links where they belong

- Trips and itinerary stops: save a place name, address or map link, with Open map beside the stop. Attach stay options (Airbnb, hotel or other listing), transport, tickets and restaurant links to the relevant day or the whole trip. Let people compare multiple stays with optional dates, price, currency and notes. Mark a stay Shortlisted or Booked manually.
- Wishlist (S.bucket) and shopping tasks: keep multiple buying links per item, each with an optional store, price, currency and label. Mark purchased without losing the links. Reuse the same Add link control on projects, study notes and other relevant items.
- Show a compact label and hostname with Open, Copy, Edit and Remove. Preserve the original URL including query parameters. Accept only valid HTTP(S) web links without embedded credentials. Render labels as text and open external links without sending a referrer. No automatic fetching, tracking or paid preview service.
- Keep links private by default. In the sharing preview allow explicit selection of public listings or maps. Never automatically share reservation management links, booking confirmations, payment links, personal addresses or private notes. Warn that anyone who receives a copied link may retain access outside the app. Apply the parent item's permissions and subscription rules to shared links.
- Implement as optional links with stable IDs. Preserve them on edit, sync, backup and restore. Test older records without links, long URLs on mobile, unsafe schemes, multiple sellers, private versus shared copies, and access after membership changes.

## Couple Corner

A proposed opt-in space for two consenting partners. Each keeps a separate account. Pair by a single-use invitation to a verified address, accepted by the recipient. Show the partner's identity and the audience on every composer. No access to either personal journal, contacts, location or full calendar. Do not assume a subscription rule for this mode. Settle eligibility, expiry and storage allowances before enabling it.

### First release

- **For us** — A shared board for thoughts, photographs, tiny thank-you notes and a weekly prompt like “What ordinary moment would you repeat?” Allow replies and saving a favourite. Drafts start private. Preview the exact post and tap Share with partner.
- **Date jar** — Add ideas with budget, location link, duration and an at-home option. Each partner can shortlist. Shuffle mutual favourites or suggest three times. Share proposed slots only. After both accept, offer to add the date to each person's own calendar. Rescheduling asks the other person to confirm. Surprise dates show only agreed details such as time, dress code and what to bring.
- **Just for me** — Each person has a separate gift notebook for hints, product links, photos, sizes, budget, order status and discreet reminders. Private by default, outside the shared space. A separate wish list lets a person deliberately share a wish without exposing the buyer's notes. Reveal a gift by creating a new card containing selected details only. Never change the private record's permissions.
- **Time capsules** — Seal a message, photo or planned Card Studio design for an anniversary or chosen time. Confirm the time zone and display the unlock time to the sender. Let the sender cancel before release. Use server time and check active pairing at reveal. Keep content, previews and media inaccessible to the recipient before release. Open on the next visit without requiring scheduled delivery. No automatic sending outside the app.

### Later ideas

- Our firsts timeline and a yearly scrapbook made only from shared memories.
- Two answers, one reveal: both answer an optional question privately before either answer appears. Allow withdrawal before reveal.
- Long-distance date mode with both local clocks, a countdown and the same activity checklist.
- A private surprise planner that produces a shareable invitation without exposing purchases or reservations.

### Privacy and acceptance tests

Use a distinct pair ID and server-enforced active membership for shared records. Keep personal gift notes and drafts owner-only. Exclude them from partner queries, shared search, exports, activity logs, notifications, calendar titles and link previews. Generic reminders by default. No public card link unless separately requested by its author. No read receipts or location tracking by default.

Either partner can leave or block without approval. Immediately close shared access, invalidate invitations and pending reveals, and keep private notebooks intact. Never attach old content to a new pairing. Explain what happens to shared history before pairing and confirm a retention policy before launch. Copies already downloaded cannot be recalled.

Test with two partners and an unrelated account. Verify private fields never reach the other browser, including via direct IDs and media URLs. Check early unlock attempts, changed device clocks, time zones, cancellation, unpairing before release, re-pairing, and surprise dates with hidden venues. Test mobile layout and keyboard access with fictional content only.
