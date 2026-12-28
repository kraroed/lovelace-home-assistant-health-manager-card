# Lovelace card project status

**Last reconciled:** 2026-12-28. Recheck live GitHub before relying on this snapshot.

## Purpose and ownership
This repository owns the phone-friendly Lovelace presentation for [Home Assistant Health Manager](https://github.com/kraroed/home-assistant-health-manager). The integration owns collection, event schemas, analysis, storage, and services. The card must not infer diagnostic facts that the integration has not supplied.

The shared project handbook is maintained in the integration repository:
- [Scope](https://github.com/kraroed/home-assistant-health-manager/blob/main/PROJECT_SCOPE.md)
- [Current status](https://github.com/kraroed/home-assistant-health-manager/blob/main/CURRENT_STATUS.md)
- [Roadmap](https://github.com/kraroed/home-assistant-health-manager/blob/main/ROADMAP.md)
- [Task checklist](https://github.com/kraroed/home-assistant-health-manager/blob/main/TASK_CHECKLIST.md)
- [Development workflow](https://github.com/kraroed/home-assistant-health-manager/blob/main/DEVELOPMENT_WORKFLOW.md)
- [Agent rules](https://github.com/kraroed/home-assistant-health-manager/blob/main/AGENTS.md)

## Current baseline
- Main HEAD observed 2026-12-28: `1ffb3c03597022bcc3b67be4b64804d665d3f373` (Repair History feature merge and beta.28 release); post-merge push CI run `52336482617` and release-tag push CI run `52338073808` passed.
- Published release `v0.1.0-beta.28` was published 2026-12-28 and points to `1ffb3c03597022bcc3b67be4b64804d665d3f373`.
- User-confirmed installed version: `0.1.0-beta.28`.
- Seven views: Overview, Unavailable, Unknown, Integrations, Investigations, History, Repair History.
- Overview shows diagnostic report verification; History shows retained availability events; Repair History shows focused repair-prompt investigation records.
- User previously confirmed the original six views render and the prior scroll bounce-to-top issue is fixed. On 2026-12-28 the user separately confirmed beta.28's Repair History tab renders and both current investigation records display with correct statuses; this is targeted validation, not a fresh re-test of every view.

## Active change
PR #22: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/22

- Branch: `fix/expand-availability-history-events`
- Current head after beta.28 reconciliation: `d26186bdc8d0632365726abb54bb9aeac489c1d2`
- Adds tap-to-expand event details, one expanded event at a time, explanations, recorded timestamps, and affected entity IDs.
- Uses the integration's current `became_unavailable` event action in the test fixture. Explanations cover all six availability actions plus `investigation_started` and all five `investigation_status_*` actions (`needs_review`, `investigating`, `waiting`, `resolved`, and `expected`). The empty-state helper only asks users to change `history_entity` when the dedicated sensor has a different entity ID on their installation.
- Falls back to paginated Health Overview availability events when the dedicated history sensor is absent or has an empty event list.
- Normalizes malformed event records and entity ID fields to prevent invalid data from breaking rendering.
- Preserves the expanded event by stable event identity when new events arrive and the card redraws.
- Labels the count as total retained events and explains when the visible list contains only the most recent 100.
- Tests cover all six availability actions and six user-investigation start/status actions, initially collapsed details markup, expansion/collapse state across redraws, shared one-at-a-time grouping, event identity across redraws, absent/empty sensor fallback, actual paginated detail-page sensor fallback, renamed-sensor guidance, malformed collections and records, invalid entity ID fields, unknown actions, neutral History heading, total-count versus visible-window wording, positive retained-event counts with unavailable rows from either source, and temporary disagreement between the dedicated-sensor and Health Overview counts.
- The updated beta.28-reconciled head `d26186bdc8d0632365726abb54bb9aeac489c1d2` passed exact-head push run `52348537801`: JavaScript syntax, all 63 Node tests, HACS metadata JSON, and HACS plugin validation passed. No pull_request-event run was returned for this head at the latest check.
- PR remains open and unmerged. User approval is required before merge.
- The user confirmed the released beta.28 Repair History tab and both records in the live dashboard. This does not test PR #22's expandable availability History interaction. That interaction still requires a released build and a separate live phone check after explicit release approval.

## Documentation change
PR #23: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/23

- Adds the card project status and development workflow documents and links to the shared integration handbook. Also explicitly sets `render_readme: true` in `hacs.json`, because the repository has no `info.md` and HACS requires this setting to render README content and its preview image.
- README distinguishes the Health Overview primary entity from supporting detail/page entities, documents the beta.27 fallback when the dedicated History sensor is unavailable, explicitly labels empty-array fallback and expandable event details as pending PR #22 behavior, and provides both HACS and Marketplace installation instructions.
- PR #23 was reconciled at head `0753b4c88af0099ef77fb2c963c5941f2863acd0`. Exact-head pull_request run `52320587846` passed, including JavaScript syntax, all 31 Node tests, HACS metadata JSON, and HACS plugin validation. Exact-head push run `52320576277` failed only at HACS plugin validation: `<Validation images>` reported no README images; syntax, tests, and JSON checks passed. The released beta.27 README contains the preview image reference and the SVG asset exists at the beta.27 tag. HACS's current publishing documentation says `README.md` is only used for rendering when `render_readme: true` is set if no `info.md` exists. The PR branch therefore adds that explicit `hacs.json` setting; re-run both exact-head workflows to confirm. This is an HACS presentation metadata correction, not a card runtime change.
- Because the README now documents PR #22's proposed empty-array fallback and expandable events as pending behavior, merge PR #22 before PR #23 if the README is to describe the merged feature. PR #23 also links to the integration handbook, so integration PR #24 must merge before PR #23. Integration PR #26 must merge before PR #24 because it fixes the source `detail_entities` reference to the entity ID documented by PR #24. PR #22 is independent of integration PRs #26/#24; preferred sequence is #26, #24, #22, #23. Each merge requires separate explicit approval.
- The branch remains open and unmerged. Current PR metadata reports `mergeable: false`; the branch is one commit behind and diverged from beta.28 `main`. Recheck mergeability after the current PR head and base are recalculated.

## Cross-repository contract audit (2026-12-28)
- Confirmed the card's default history entity `sensor.unavailable_entity_history_events` matches the integration sensor's unique ID/name (`availability_observation_event_count` / `Unavailable Entity History Events`).
- Confirmed the integration observer emits all six availability actions handled by the card: `became_unavailable`, `recovered`, `availability_changed_to_unknown`, `entity_missing`, `entity_returned`, and `source_changed`.
- Confirmed the coordinator emits `investigation_started` and `investigation_status_<status>` for all five supported user-managed statuses; the card explanations and PR #22 tests cover those actions.
- Confirmed the integration exposes the recent 100-event sensor attribute and a paginated `availability_observation_events` detail collection, matching the card's dedicated-sensor and paginated fallback paths.
- No event-action or history-entity naming mismatch was found in this audit. Actual phone interaction remains a live validation gate.
- Confirmed the report-verification sensor contract: the integration exposes status as the sensor state and `exists`, `readable`, `size_bytes`, `modified_at`, `path`, and error/member metadata as attributes; the card reads those same fields. The Health Overview `detail_entities` list had used the incorrect `sensor.report_verification` ID; integration PR #26 corrects it to `sensor.diagnostic_report_verification` and adds a regression test. The card's explicit default `report_verification_entity` already uses the correct ID.
- Confirmed dynamic detail-page entity IDs use the `detail_page_<collection>_<page>` object-ID pattern and publish `collection_key`, `record_kind`, `page`, `page_count`, `total_records`, and `records`; the card filters and reconstructs those records by collection and numeric page order.
- Confirmed the card's classification service payload (`entity_ids`, `classification`, `reason`) matches the integration service schema and allowed classification values; the card submits only its selected unclassified entities through the bulk/create-only path. The integration's separate review selector and single-record update path are covered by PR #29 and its focused tests.

## Required integration contract
- Default history entity: `sensor.unavailable_entity_history_events`.
- Events are supplied through the history sensor's `events` attribute (or the supported consolidated availability-observation event attribute).
- The card must preserve the distinction between unavailable, unknown, missing, and returned. Unknown is not confirmed recovery.
- The current event fields are timestamp (`occurred_at`), action (`action`), and entity ID list (`entity_ids`); missing or malformed values must not break rendering. User investigation notes belong to the saved investigation record, not the event record.
- Report verification remains separate and is displayed in Overview. History UI changes must not alter report generation, archive verification, or Recorder overflow handling.

## Validation
CI checks JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation. Live Home Assistant testing is required for actual entity data, touch interaction, expansion behavior, scrolling, and responsive layout. Record exact commit, release, and user-observed result.


## Exact-head continuation reconciliation — 2026-12-28
- Rechecked this PR at exact head `991ab942f6089f399f9e4d74d9dcfd2344470add`: push run `52321853656` and pull_request run `52321867315` both completed successfully. This supersedes the older PR #23 head and CI references in the historical status section above.
- PR #23 remains open, unmerged, not draft, and mergeable. The latest successful runs include JavaScript syntax, all 31 Node tests, HACS metadata JSON, and HACS plugin validation.
- No live Home Assistant validation is implied. PR #22 History interaction still requires a released build and user phone test; PR #23 still depends on integration handbook PR #24 and card History PR #22 being merged first, each with separate explicit approval.


## Latest handbook CI result — 2026-12-28
- The reconciliation commit `d33daa4d0e00cb2d1e36095fb578b8cee1bb6bf9` passed exact-head push run `52322530755` and pull_request run `52322540208`. JavaScript validation, Node tests, HACS metadata JSON, and HACS plugin validation succeeded.
- PR #23 remains open and unmerged. Live Home Assistant validation and the separately approved merge dependencies remain outstanding.


## Repair History beta.28 live validation — 2026-12-28
- Card PR #24 added the Repair History tab, separate from the availability-event History view. Its default source is `sensor.repair_investigations`; the entity can be overridden with `repair_investigations_entity`.
- PR #24 merged as `1ffb3c03597022bcc3b67be4b64804d665d3f373`. Published release: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/releases/tag/v0.1.0-beta.28.
- Exact release-commit workflow run `52338073808` passed JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation.
- User-confirmed live result: installed version `0.1.0-beta.28`; Repair History tab present; both records visible; statuses correct. The records are `integration_idaho_falls_snow` (`prompt_generated`) and `integration_home_assistant_health_manager` (`in_progress`).
- This validates the current populated Repair History view in the user's dashboard. Empty/missing sensor handling, malformed records, long-list layout, and the separate availability History expandable interaction remain distinct tests. Card PR #22 remains open for the latter.


## Documentation-branch exact-head CI and synchronization — 2026-12-28
- Card documentation branch `docs/project-handbook-links` head: `899d70f093644c33ad9dfc55f3c2056781cec469`.
- Exact-head push workflow run `52346174324` completed successfully. JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation all passed. No new pull_request-event run was returned for this exact head; the earlier PR-event pass applies to its earlier commit only.
- Live GitHub reports card PR #23 open and not draft. Compared with current `main` at `1ffb3c03597022bcc3b67be4b64804d665d3f373`, the branch is one commit behind and diverged; PR metadata reports `mergeable_state: dirty`. Reconcile the beta.28 README change from merged card PR #24 with this branch and recheck mergeability before any merge request. PR #23 also retains its documented dependencies on integration PR #24 and card PR #22. Do not merge without explicit approval.


## Latest PR #22 reconciliation and documentation-branch state — 2026-12-28
- Card PR #22 now carries the beta.28 Repair History implementation and configuration alongside the expandable availability History changes, the beta.28 version label, and HACS `render_readme: true` metadata. Its exact head is `d26186bdc8d0632365726abb54bb9aeac489c1d2`.
- Push workflow run `52348537801` passed all steps, including JavaScript syntax, all 63 Node tests, HACS metadata JSON, and HACS plugin validation. An intermediate run `52348326108` failed HACS validation because the branch manifest lacked `render_readme: true`; the manifest was corrected before this successful run. No pull_request-event run was returned for this exact head at the latest check.
- PR #22 remains open and unmerged. GitHub currently reports `mergeable: false`; compare against main shows the feature branch is one commit behind and diverged. Do not merge until mergeability is resolved and all checks are current.
- User live validation of beta.28 confirms Repair History only; expandable availability History remains unvalidated in a released build.
- Card documentation PR #23 branch `docs/project-handbook-links` was at `d4a05230b9b999294a6c9c091d2e7ad94081795c` before the status correction; the status-correction commit is `b7f64e720669bc2802e44c4736faddf916e1b00c`. Exact-head push run `52347965826` passed. No pull_request-event run was returned for that exact head. The branch is one commit behind and diverged from beta.28 `main`; GitHub reports PR #23 `mergeable: false`.


## Latest merge reconciliation — 2026-12-28

### Card History PR #22
- PR #22 was synchronized with the beta.28 main baseline using a non-force two-parent merge commit, preserving the PR feature branch as the second parent and overlaying only its three changed files (`health-manager-card.js`, `tests/card.test.cjs`, and `hacs.json`). Synchronization commit: `ab6dd9a6927a4cb3538df8a834c0a717dfdd183e`.
- Exact-head push run `52350418693` and pull_request run `52350428805` both passed all eight validation steps, including JavaScript syntax, all 63 Node tests, HACS metadata JSON, and HACS plugin validation.
- PR #22 was squash-merged. Merge commit: `0a9a847091f8f166c8a56471170050f07474c2cd`. Main now contains the beta.28 Repair History view plus expandable availability History and the HACS `render_readme: true` manifest metadata.
- No new release was published. The user's installed beta.28 still has its original availability History behavior. Expandable History requires a separately approved release and a live phone test.

### Card documentation PR #23
- PR #23 remains open at its prior head `efaee9e4dcf218a54db06061944e1de89a148014`; it is not yet synchronized with the new main head `0a9a847091f8f166c8a56471170050f07474c2cd`.
- README has now been corrected to distinguish the published beta.28 behavior from PR #22's merged-but-unreleased History behavior. This documentation commit changes the PR head and requires fresh exact-head push and pull_request CI after the branch is synchronized.
- PR #23 depends on the already merged integration handbook PR #24 and card History PR #22. After synchronizing it with current main, update its project status to record both dependencies as merged, run both workflows, and recheck mergeability before merge.


## Final merge state — 2026-12-28

All four PRs in the approved sequence are merged. This section supersedes earlier entries in this status file that list PR #22 or PR #23 as open.

- Card main HEAD: `2c6a7b38a1a44879ef5179e57b6ad4b4b84fd252`.
- PR #22 expandable availability History: synchronized head `ab6dd9a6927a4cb3538df8a834c0a717dfdd183e`; push run `52350418693` and pull_request run `52350428805` passed; squash merge `0a9a847091f8f166c8a56471170050f07474c2cd`.
- PR #23 card project documentation: synchronized head `0f403cb37b837a2cf6090a39c000d5f373b55ab2`; push run `52350748579` and pull_request run `52350756933` passed; squash merge `2c6a7b38a1a44879ef5179e57b6ad4b4b84fd252`.
- Integration dependencies PR #26 and handbook PR #24 are also merged; see integration handbook main for their merge commits and exact-head checks.
- Published release remains `v0.1.0-beta.28`. No new release was created. Expandable History exists in main only and is not yet available in the user's installed beta.28.
- User live-confirmed beta.28 Repair History only. Expandable History still needs a separately approved release and live phone validation.
- Card post-merge push run `52350936105`: all eight validation steps completed successfully; final cleanup was in progress at last poll.


## Final card merge-state reconciliation — 2026-12-28

This section supersedes earlier entries that describe card PR #22, #23, or #25 as open.
- Card main HEAD: `ff0984bb35f2ad2d7889f87cf55c318956f24d21`.
- PR #22 expandable availability History merged as `0a9a847091f8f166c8a56471170050f07474c2cd`; synchronized head `ab6dd9a6927a4cb3538df8a834c0a717dfdd183e`; push `52350418693` and pull_request `52350428805` passed.
- PR #23 card documentation merged as `2c6a7b38a1a44879ef5179e57b6ad4b4b84fd252`; synchronized head `0f403cb37b837a2cf6090a39c000d5f373b55ab2`; push `52350748579` and pull_request `52350756933` passed.
- PR #25 final status reconciliation merged as `ff0984bb35f2ad2d7889f87cf55c318956f24d21`; head `bd6336ee7ed2c0c70ef99ab05c123de9a509c0df`; push `52351137458` passed and pull_request `52351169873` passed after a HACS-only retry. No manifest change was required.
- Card main post-merge push run `52351582711` passed.
- Published release remains `v0.1.0-beta.28`; no new release was published. The user has live-confirmed the beta.28 Repair History view only. Expandable availability History remains merged-but-unreleased and requires a separately approved release plus live phone validation.

## Authoritative post-merge reconciliation — 2026-12-28

This section supersedes earlier historical PR-state entries above that list merged changes as open or awaiting approval.

- Card main HEAD: c87c9cf96ed222d305b6dc0b357dc2aae5226d05 (PR #26 merge).
- All previously open card PRs are merged; live GitHub reports zero open PRs.
- Main push workflow run 52352271147 completed successfully on this exact HEAD. JavaScript syntax, all 63 Node tests, HACS metadata JSON, and HACS plugin validation passed. The earlier generic HACS manifest failure did not reproduce on the completed run; no manifest alteration or validation bypass was required.
- Integration main HEAD: 630fda813414bf1906730dcc25cd4689c08c7389; its exact main push run 52352724878 passed Python syntax/unit tests, hassfest, and HACS validation.
- Card PR #22 expandable availability History merged as 0a9a847091f8f166c8a56471170050f07474c2cd; PR #23 documentation merged as 2c6a7b38a1a44879ef5179e57b6ad4b4b84fd252; PR #24 Repair History merged as 1ffb3c03597022bcc3b67be4b64804d665d3f373; PR #25 status reconciliation merged as ff0984bb35f2ad2d7889f87cf55c318956f24d21; PR #26 final reconciliation merged as this current main HEAD.
- Published card release remains v0.1.0-beta.28; integration release remains 0.1.0-beta.18. No new release was published.
- User-confirmed beta.28 live behavior: Repair History tab present, both current focused-investigation records visible, statuses correct. This does not validate expandable availability History.
- Expandable availability History is in main source but not in beta.28. Separate release approval and live phone validation remain required.
- No Home Assistant configuration/runtime changes were made.

### Next card validation
1. Keep the current beta.28 release as the installed/live baseline until a separate release decision.
2. After explicit release approval and installation of a build containing PR #22, request a phone-based check of expansion/collapse, one-item-at-a-time behavior, action descriptions, and persistence after new events/redraw.
3. Continue card contract and malformed/empty-state audits without treating automated tests as live rendering evidence.



## Newly opened workflow-maintenance follow-up — 2026-12-28
- Card PR #28: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/28 upgrades actions/checkout v4→v7 and actions/setup-node v4→v7 so the GitHub workflow uses Node 24-compatible action runtimes. The card's project test runtime remains Node 20; only the action runtime changes.
- PR #28 exact-head push run 52354107017 and pull_request run 52354132359 both passed on head 15ef8c8d1a091abae414e9b15d9b695a9dbc1ce3.
- PR #28 remains open pending user merge approval. No card runtime code or release changes are included.
- Card status reconciliation PR #27 is the documentation update containing this note; recheck its latest exact-head CI and mergeability after this update.
