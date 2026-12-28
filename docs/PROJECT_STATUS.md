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
- Main HEAD observed 2026-12-27: `518078d05f508bfd091e2de52394844aa8c4fcc3` (beta.27 release preparation); main push CI run `52230321746` passed on this exact commit.
- Published release `0.1.0-beta.27` was published 2026-12-07 and its tag points to this same main commit.
- User-confirmed installed version: `0.1.0-beta.27`.
- Six views: Overview, Unavailable, Unknown, Integrations, Investigations, History.
- Overview shows diagnostic report verification; History shows retained availability events.
- User previously confirmed all six views render and the prior scroll bounce-to-top issue is fixed.

## Active change
PR #22: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/22

- Branch: `fix/expand-availability-history-events`
- Current head at this reconciliation: `2af810171f964fb17142ac00c942e34f779cb138`
- Adds tap-to-expand event details, one expanded event at a time, explanations, recorded timestamps, and affected entity IDs.
- Uses the integration's current `became_unavailable` event action in the test fixture.
- Falls back to paginated Health Overview availability events when the dedicated history sensor is absent or has an empty event list.
- Normalizes malformed event records and entity ID fields to prevent invalid data from breaking rendering.
- Preserves the expanded event by stable event identity when new events arrive and the card redraws.
- Tests cover all current action explanations, collapsed details markup and shared one-at-a-time grouping, expansion-state identity across redraws, both fallback cases, malformed collections and records, invalid entity ID fields, unknown future actions, and the empty-state guidance for configuring the dedicated sensor as an alternate source.
- Push run `52235462372` and pull_request run `52235467765` both passed on this exact head.
- PR remains open and unmerged. User approval is required before merge.
- Live installation test has not yet occurred; the user must install a released version after merge/release approval and confirm actual phone behavior.

## Documentation change
PR #23: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/23

- Adds the card project status and development workflow documents and links to the shared integration handbook.
- README distinguishes the Health Overview primary entity from supporting detail/page entities, documents History fallback in both the Notes section and six-view summary, and provides both HACS and Marketplace installation instructions.
- README commit `4798e2485845fb65bd5bd64353ae65e2c62f5a8b` was validated by push run `52235436334` and pull_request run `52235441636`; both passed. At this reconciliation, PR #23 status-document head was `78ac55b9da16732cc7eb8fd2a68df691ebadb5bf`, with push run `52235598645` and pull_request run `52235604029` in progress. This status update creates a subsequent head; recheck live CI before merge.
- The branch remains open and unmerged.

## Required integration contract
- Default history entity: `sensor.unavailable_entity_history_events`.
- Events are supplied through the history sensor's `events` attribute (or the supported consolidated availability-observation event attribute).
- The card must preserve the distinction between unavailable, unknown, missing, and returned. Unknown is not confirmed recovery.
- Event timestamp, action/event type, entity IDs, and optional note must be treated defensively; missing/malformed values must not break rendering.
- Report verification remains separate and is displayed in Overview. History UI changes must not alter report generation, archive verification, or Recorder overflow handling.

## Validation
CI checks JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation. Live Home Assistant testing is required for actual entity data, touch interaction, expansion behavior, scrolling, and responsive layout. Record exact commit, release, and user-observed result.
