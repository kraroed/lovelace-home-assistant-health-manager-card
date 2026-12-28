# Lovelace card project status

**Last reconciled:** 2026-12-27 local date (GitHub Actions and commit timestamps are 2026-12-28 UTC). Recheck live GitHub before relying on this snapshot.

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
- Main HEAD observed 2026-12-27: `518078d05f508bfd091e2de52394844aa8c4fcc3` (beta.27 release preparation); main push CI run `47759869142` passed on this exact commit. Run `52230321746` was a push on `docs/project-handbook-links` at the same base commit, not a main-branch run.
- Published release `0.1.0-beta.27` was published 2026-12-07 and its tag points to this same main commit.
- User-confirmed installed version: `0.1.0-beta.27`.
- Six views: Overview, Unavailable, Unknown, Integrations, Investigations, History.
- Overview shows diagnostic report verification; History shows retained availability events.
- User previously confirmed all six views render and the prior scroll bounce-to-top issue is fixed.

## Active change
PR #22: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/22

- Branch: `fix/expand-availability-history-events`
- Current head at this reconciliation: `c04f93edc9259e795cad10ab73252d0a5bc4b4ce`
- Adds tap-to-expand event details, one expanded event at a time, explanations, recorded timestamps, and affected entity IDs.
- Uses the integration's current `became_unavailable` event action in the test fixture. Explanations cover all six availability actions plus `investigation_started` and all five `investigation_status_*` actions (`needs_review`, `investigating`, `waiting`, `resolved`, and `expected`). The empty-state helper only asks users to change `history_entity` when the dedicated sensor has a different entity ID on their installation.
- Falls back to paginated Health Overview availability events when the dedicated history sensor is absent or has an empty event list.
- Normalizes malformed event records and entity ID fields to prevent invalid data from breaking rendering.
- Preserves the expanded event by stable event identity when new events arrive and the card redraws.
- Labels the count as total retained events and explains when the visible list contains only the most recent 100.
- Tests cover all six availability actions and six user-investigation start/status actions, initially collapsed details markup, expansion/collapse state across redraws, shared one-at-a-time grouping, event identity across redraws, absent/empty sensor fallback, actual paginated detail-page sensor fallback, renamed-sensor guidance, malformed collections and records, invalid entity ID fields, unknown actions, neutral History heading, total-count versus visible-window wording, positive retained-event counts with unavailable rows from either source, and temporary disagreement between the dedicated-sensor and Health Overview counts.
- Push run `52239688736` and pull_request run `52239695675` both passed on this exact head.
- PR remains open and unmerged. User approval is required before merge.
- Live installation test has not yet occurred; the user must install a released version after merge/release approval and confirm actual phone behavior.

## Documentation change
PR #23: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/23

- Adds the card project status and development workflow documents and links to the shared integration handbook.
- README distinguishes the Health Overview primary entity from supporting detail/page entities, documents the beta.27 fallback when the dedicated History sensor is unavailable, explicitly labels empty-array fallback and expandable event details as pending PR #22 behavior, and provides both HACS and Marketplace installation instructions.
- Earlier README commit `c60c82439521e8188fb2013c6ba9a203e507d089` passed push run `52236836405` and pull_request run `52236844104`. README commit `018225d270b9ecb58103447d8c56543008ea1fad` distinguished beta.27's absent-sensor fallback from PR #22's pending empty-array fallback/expandable behavior. README commit `0695a247728194da0dad09963f07b3236c70be4a` also documents availability and user-investigation event types and identifies PR #22's action-specific explanations as pending. PR #23 head before this status refresh was `d0359b6fa2ebba6c7b49c38c0dbd3952adda9f3e`; push run `52239951834` and pull_request run `52239959199` both passed. This status update creates a new PR #23 head; recheck its exact-head CI before merge.
- Because the README now documents PR #22's proposed empty-array fallback and expandable events as pending behavior, merge PR #22 before PR #23 if the README is to describe the merged feature. PR #23 also links to the integration handbook, so integration PR #24 must merge before PR #23. Integration PR #26 must merge before PR #24 because it fixes the source `detail_entities` reference to the entity ID documented by PR #24. PR #22 is independent of integration PRs #26/#24; preferred sequence is #26, #24, #22, #23. Each merge requires separate explicit approval.
- The branch remains open and unmerged.

## Required integration contract
- Default history entity: `sensor.unavailable_entity_history_events`.
- Events are supplied through the history sensor's `events` attribute (or the supported consolidated availability-observation event attribute).
- The card must preserve the distinction between unavailable, unknown, missing, and returned. Unknown is not confirmed recovery.
- The current event fields are timestamp (`occurred_at`), action (`action`), and entity ID list (`entity_ids`); missing or malformed values must not break rendering. User investigation notes belong to the saved investigation record, not the event record.
- Report verification remains separate and is displayed in Overview. History UI changes must not alter report generation, archive verification, or Recorder overflow handling.

## Validation
CI checks JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation. Live Home Assistant testing is required for actual entity data, touch interaction, expansion behavior, scrolling, and responsive layout. Record exact commit, release, and user-observed result.
