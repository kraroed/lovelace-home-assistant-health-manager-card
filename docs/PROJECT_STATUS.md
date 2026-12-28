# Lovelace card project status

**Last reconciled:** 2026-12-27. Recheck live GitHub before relying on this snapshot.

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
- Main HEAD observed 2026-12-27: `518078d05f508bfd091e2de52394844aa8c4fcc3` (beta.27 release preparation).
- User-confirmed installed version: `0.1.0-beta.27`.
- Six views: Overview, Unavailable, Unknown, Integrations, Investigations, History.
- Overview shows diagnostic report verification; History shows retained availability events.
- User previously confirmed all six views render and the prior scroll bounce-to-top issue is fixed.

## Active change
PR #22: https://github.com/kraroed/lovelace-home-assistant-health-manager-card/pull/22

- Branch: `fix/expand-availability-history-events`
- Head: `47c2434f19454e5d32d5b0fc3493c480d047c616`
- Adds tap-to-expand event details, one expanded event at a time, explanation, recorded timestamp, and affected entity IDs.
- The two CI runs for this head passed (push run 47938269344 and pull_request run 47938306446).
- PR was open and unmerged at last check. User approval is required before merge.
- Live installation test has not yet occurred; the user must install a released version after merge/release approval and confirm actual phone behavior.

## Required integration contract
- Default history entity: `sensor.unavailable_entity_history_events`.
- Events are supplied through the history sensor's `events` attribute (or the supported consolidated availability-observation event attribute).
- The card must preserve the distinction between unavailable, unknown, missing, and returned. Unknown is not confirmed recovery.
- Event timestamp, action/event type, entity IDs, and optional note must be treated defensively; missing/malformed values must not break rendering.
- Report verification remains separate and is displayed in Overview. History UI changes must not alter report generation, archive verification, or Recorder overflow handling.

## Validation
CI checks JavaScript syntax, Node tests, HACS metadata JSON, and HACS plugin validation. Live Home Assistant testing is required for actual entity data, touch interaction, expansion behavior, scrolling, and responsive layout. Record exact commit, release, and user-observed result.
