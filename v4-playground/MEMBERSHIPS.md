# V4 membership desk

The private preview uses the hosting platform's authenticated identity and V4 membership tables. Site admission is independent of plan status. Member journals are keyed by the stable site user ID. Member plans use the verified sign-in email. The developer preview profile switcher is not a membership grant.

## Operating the preview

Open /manage as the creator. Review payment references against actual receipts before approving. A reference never proves payment. Grants, replies and review decisions are made in the preview only. Monthly and yearly terms use the UTC calendar and extend an unexpired paid term. Trial access lasts seven days and never qualifies for paid collaboration. The admin log shows the most recent 100 membership changes. Payment requests and messages show up to 300 records per list.

Open /account as a member to see status, submit a reference and read private replies. Expired users can still use this page. Membership expiry blocks future personal reads and writes. Stored data is retained for renewal. Existing downloads are not remotely erased. No email or payment processor is connected.

## Optional V3 lookup (disabled)

The SQL in v3-lookup.branch-only.sql is intentionally outside the deployment migrations. No live changes were made. This is a subscription lookup only, not a migration or an OAuth session bridge. Users must be admitted to the Site and sign in with the matching verified address.

For a separately authorized staging exercise, use a staging database with the approved membership schema. Point lookup10 at that staging project before testing. Configure a randomly generated high-entropy token in Supabase Vault as journal_v4_lookup. Apply the separate SQL only to the approved target. Store the matching V3_LOOKUP_TOKEN and V3_PUBLISHABLE_KEY as server-only secrets. Never put the token in the client, repository, URL, logs or hosting manifest. Use a legacy anon-compatible publishable key. The lookup exposes only plan, expiry and revoked state for an exact address. Enforce request limits at the gateway.

Test missing credentials, revoked and expired plans, trial, monthly, yearly, legacy paid (lifetime) and sponsor expiry. Set MEMBERSHIP_SOURCE=v3 only after validation and separate approval. In this mode, each access check uses the connector and fails closed if unavailable. V4 plan writes and approval requests are disabled, while local audit records remain available. Remove the flag to return to independent V4 preview plans. Review existing preview grants before switching sources. The two stores are never automatically merged.

Run node build.mjs with JOURNAL_OWNER set to the creator's sign-in address, followed by node test.mjs and node insights.test.mjs. Tests use an isolated SQLite database and simulated identities.
