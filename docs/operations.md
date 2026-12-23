# Operating the Kampala pilot

[Admin dashboard](https://swapit-theta.vercel.app/admin) · [Member guide](marketplace.md) · [Deployment](deployment.md) · [Documentation](README.md)

## Access and responsibilities

| Role | What the role can do |
| --- | --- |
| Member | Manage their own listings and proposals, flag a concern, request deletion and send feedback. |
| Group administrator | Approve or decline applications to their own group. This gives no marketplace moderation rights. |
| Marketplace moderator | Open **Admin dashboard**, review reports, manage accounts and inventory, review feedback, change trading rules and see activity. |
| Designated ID reviewer | A moderator also listed in the server reviewer settings can open eligible private requests when the service is configured. |
| Database operator | Maintain application data and role assignments, coordinate recovery and handle final deletion requests. |

### Finding the dashboard

Sign in with the moderator account and open **My profile → Admin dashboard** or [go directly to /admin](https://swapit-theta.vercel.app/admin). The normal marketplace stays available. If the link is missing, refresh and check the account, profile completion and active status. The first registered user receives no automatic privileges.

For an approved appointment, the database operator verifies the person independently, resolves the exact profile and records the internal `profiles.id` in `moderators.member` on the intended branch. Avoid identifying a person by display name alone. The separate reviewer allowlist takes **public** IDs. Recheck access in a fresh session and confirm that an ordinary member still cannot enter. Remove the role and any reviewer entry when the assignment ends.

## Daily review

Start with **Reports** and **Handover holds**. Resolve urgent issues before handling pending listings, accounts and feedback. Use **Refresh** after another moderator makes a change.

| Dashboard section | What to do |
| --- | --- |
| Reports | Filter by listing, member or dispute. Read the reason and identify the affected trade before dismissing a report or freezing an account. |
| Accounts | Find the exact member. Check open reports and deletion status before suspending or reinstating. Moderator accounts require separate operator review. |
| Inventory | Choose **Inspect listing** to see the description, requested item and gallery. Approve, remove or restore as appropriate. A moderator cannot approve their own listing. |
| Handover holds | Review accepted direct and three-way trades paused by a dispute. Resolve all reports for that trade before releasing a remaining hold. |
| ID requests | Review queue status. Only designated reviewers may open documents. Keep this service disabled until [private review setup](deployment.md#private-review-and-cleanup) is complete. |
| Feedback | Group recurring problems by task. Feedback includes the member’s display name. Remove identifying details from bug reports. |
| Trading rules | Change the marketplace-wide starter cap, verified exception or review policy. Check the saved values after changing them. |
| Activity log | Review decisions and reasons. Keep reasons factual and concise. Never copy an ID number, private message, phone number or code into a reason. |

### Handling a dispute

1. **Check for a conflict.** Pass the case to another moderator if you are a party to it. Arrange coverage before taking reports involving the only moderator.
2. **Check what is paused.** A report on an accepted direct or three-way trade places it on hold. Three distinct reporters with unresolved reports about a member can automatically freeze the member and hide open listings.
3. **Review the facts.** Use the agreed support channel. Ask for the minimum information needed to resolve the case. Do not request passwords, sign-in codes or identity images through chat.
4. **Decide the report.** Dismissing the final report on a trade can clear the hold automatically. Freezing an account can leave the hold in place. A staff suspension persists until explicitly lifted.
5. **Verify the outcome.** Check the remaining reports, the account state, **Handover holds** and the activity log. Releasing a hold permits the participants to continue. Only the participants can confirm receipt.

### Listing review and trading rules

New and edited listings may be held for review if they contain suspicious links or payment language. Exact duplicate detection considers the owner, title, requested item, description and cover. A warning can be wrong. Read the listing before deciding. Removing a listing cancels pending proposals involving it.

The defaults in [migration 008](../migrations/008_pilot.sql) are a UGX 300,000 limit for the first three swaps, the verified exception off and review of every listing off. **Trading rules** displays the current settings. The limit applies to all items and the top-up while any participant is subject to it. Existing accepted trades keep their agreed terms.

Before requiring review of every new or edited listing, organise a second moderator to cover conflicts. Before allowing verified starters above the limit, confirm the phone and level-three ID flows work. A phone check or student ID alone cannot satisfy the exception.

## Account deletion and private reviews

A deletion request freezes the account, clears the phone and records `deletion_requested_at`. An accepted handover must be resolved first. Final erasure is manual.

- Verify the request through an agreed private channel and review outstanding disputes, trade records and group responsibilities.
- Review retention decisions, related records, public gallery objects, private review objects and the Neon Auth user together. Check foreign-key cascades before any removal.
- Record the outcome without copying private information into an issue. Confirm that public listings and the profile are unavailable. Track unfinished requests until resolved.

For private reviews, work in the designated dashboard only. Check the requested level. Never review your own submission or make copies of documents. Record the decision while the request is current. If removal is pending, follow the [cleanup procedure](deployment.md#private-review-and-cleanup). Pausing new submissions must leave withdrawal and cleanup available for earlier requests.

## Before a wider launch

Use this as a working checklist. A successful build alone cannot answer these questions.

- [ ] Name a support contact and assign coverage for disputes, conflicts, deletion requests and incidents.
- [ ] Review the [privacy notice](https://swapit-theta.vercel.app/privacy), retention periods and Uganda PDPO registration status with the responsible operator and qualified local adviser.
- [ ] Have a fluent Luganda speaker review sign-up, consent, safety, reporting and handover wording on a phone.
- [ ] Test sign-up, email verification and sign-in on an isolated staging branch. Document how to recover access. The app has no dedicated password-reset page.
- [ ] Rehearse a failed release and database recovery on staging. Confirm which optional services are intentionally disabled.
- [ ] Invite a small group of willing testers. The suggested starting cohort is 20–50 people. Include genuinely lower-value reciprocal listings and test photos on different phones.
- [ ] Review active profiles, open listings, pending proposals, completed trades, outstanding disputes and feedback together. A registration is different from a completed handover.

Keep posting free and the existing Vercel address in place during the pilot. Payments, a custom domain and native store distribution are separate release decisions.
