# Home Assistant Health Manager Card

![Home Assistant Health Manager Card preview](https://raw.githubusercontent.com/kraroed/lovelace-home-assistant-health-manager-card/main/images/health-manager-card-preview.svg)

A standalone Lovelace card for the [Home Assistant Health Manager](https://github.com/kraroed/home-assistant-health-manager) integration.

The card reads the integration's consolidated **Health Overview** sensor and presents its data in seven responsive views:

- **Overview** — overall status, issue counts, platform updates, compatibility, diagnostic coverage, and diagnostic report verification (file existence, readability, size, modification time, and path).
- **Unavailable** — current and persistent outages, evidence-based groups, missing entities, and affected entity IDs.
- **Unknown** — raw and actionable unknown counts, saved classification totals, domain counts, and reviews due.
- **Integrations** — failed integrations, attention domains, and integration state information.
- **Investigations** — unavailable investigation records, status counts, evidence, notes, and affected entities.
- **History** — recent availability and user-investigation events, preferring the dedicated history sensor and falling back to paginated Health Overview detail data when that sensor is unavailable.
- **Repair History** — focused repair-prompt investigations from `sensor.repair_investigations`, including title, severity, tracking status, generation count, timestamps, prompt-file verification, status counts, and retention limit.

The card includes explicit entity-classification workflows in the **Unknown** view. The classification list supports searching friendly names and entity IDs, filtering to all, unclassified, or already-classified entities, and selecting all visible unclassified matches while retaining selections across filter changes. Select currently unknown non-button entities, choose a classification, enter one shared reason, review the exact selection, and confirm a single bulk save. Saved classifications that are due for review can also be selected, inspected with their existing classification and reason, previewed, and confirmed in one bulk review operation. Review confirmation records the review date only; it never changes the saved classification or reason. Neither workflow automatically classifies entities, suppresses alerts, dismisses investigations, or changes investigation statuses.

## Requirements

- Home Assistant with Lovelace.
- The Home Assistant Health Manager integration installed and configured.
- The integration's Health Overview sensor available.
- Use compatible releases of the integration and card. As of **2026-12-28**, the latest published releases are integration **0.1.0-beta.18** and card **0.1.0-beta.28**. These are the current release references, not a claim that every older release is incompatible.
- For bulk classification, the integration must provide the `entity_ids` service support used by the card. Integration **0.1.0-beta.15** includes the required classification helper fixes; later integration releases include that release's changes.

### Relevant feature history

The following versions identify when specific card capabilities were introduced. They are historical milestones, not separate installation requirements:

- Card **0.1.0-beta.24** introduced Unknown-list search and filters, including selection across filter changes and visible-match bulk selection.
- Card **0.1.0-beta.21** introduced nested Unknown-list scrolling improvements, offscreen row-rendering optimizations, and reduced redundant page-scroll restoration.
- Card **0.1.0-beta.17** introduced render deferral during active scrolling and scroll-listener cleanup.

## Install with HACS or Home Assistant Marketplace

### HACS

1. Open **HACS → ⋮ → Custom repositories**.
2. Add `kraroed/lovelace-home-assistant-health-manager-card`.
3. Choose **Dashboard** as the category.
4. Install **Home Assistant Health Manager Card**.
5. Refresh the browser after installation.

### Home Assistant Marketplace

1. Open **Settings → Marketplace → Add from link**.
2. Enter `https://github.com/kraroed/lovelace-home-assistant-health-manager-card`.
3. Choose **Dashboard** if the Marketplace asks for a repository type.
4. Enable **Pre-release** when installing a beta.
5. Install the card and refresh the browser.

## Add the card

Add a Manual card to your dashboard:

```yaml
type: custom:home-assistant-health-manager-card
entity: sensor.health_overview
title: Home Assistant Health
```

If your Health Overview entity has a different entity ID, use the exact ID shown under **Settings → Devices & services → Entities**.

### History sensor

The card uses `sensor.unavailable_entity_history_events` by default to display retained availability events. If you renamed that entity, override it with the exact entity ID from your installation:

```yaml
type: custom:home-assistant-health-manager-card
entity: sensor.health_overview
history_entity: sensor.your_unavailable_entity_history_events
```

### Report verification sensor

The Overview reads `sensor.diagnostic_report_verification` by default. If Home Assistant assigned a different entity ID or you renamed it, set `report_verification_entity`:

```yaml
type: custom:home-assistant-health-manager-card
entity: sensor.health_overview
report_verification_entity: sensor.your_diagnostic_report_verification
```

## Notes

- The Health Overview sensor is the card's primary entity. The card also merges supported detail sensors and paginated detail-page entities for collections that do not fit safely in the overview attributes; report verification and retained History events have their own supporting data sources.
- In the published beta.28 card, the availability **History** view prefers events from the configured Unavailable Entity History Events sensor and falls back to the paginated `availability_observation_events` collection exposed through Health Overview detail-page sensors when the dedicated sensor is unavailable. If the dedicated sensor exists with an empty event array, beta.28 displays an empty history rather than using the fallback. Card PR #22 has now merged into `main` (merge commit `0a9a847091f8f166c8a56471170050f07474c2cd`): the merged, not-yet-released code also treats an empty event array as a fallback condition, adds action-specific explanations for availability and user-investigation events, and makes event details expandable one at a time while preserving expansion across redraws. These changes are not included in the published beta.28 release; live phone validation requires a separately approved release.
- The separate **Repair History** view was introduced in beta.28. It reads `sensor.repair_investigations` by default and displays focused repair-investigation records, their tracking status and generation metadata, prompt-file verification details, status counts, and the configured retention limit. Override the source with `repair_investigations_entity` if the sensor has a different entity ID on your installation.
- The History list shows at most the 100 most recent events. The integration can retain up to 1,000 events locally, so the total retained-event count may be larger than the number of rows shown.
- When `sensor.diagnostic_report_verification` is available, the Overview displays its verification status and report-file metadata. Recorder overflow is described as preserved only when the integration reports a verified archive; existing but corrupt, unreadable, or incomplete files are clearly distinguished from missing files.
- If the report-verification sensor is unavailable, the card explicitly shows that verification is unavailable and does not infer preservation from a stored file path.
- Grouping is an association lead based on available evidence, not confirmation of a shared root cause.
- Investigation statuses such as **Expected** and **Resolved** are user-managed tracking labels. They do not change availability counts or entity classifications.
- Classification is limited to entities currently in the `unknown` state (excluding stateless `button` entities). The user must select entities, supply a non-empty reason, review the selection, and confirm. A bulk save is one integration service operation; it does not change entity states or remove raw unknown records.
- Existing classifications can be reviewed directly in the card when their review is due. Classification changes and removals remain explicit integration actions; the review workflow only confirms that the saved classification and reason were checked.

## Development

The card is a dependency-free custom element in `health-manager-card.js`. No build step is required.


## Project documentation

This card is developed as part of the Home Assistant Health Manager project. See the shared [project handbook](https://github.com/kraroed/home-assistant-health-manager/blob/main/PROJECT_SCOPE.md) for overall scope and roadmap.

- [Card project status and integration contract](docs/PROJECT_STATUS.md)
- [Card development and validation workflow](docs/DEVELOPMENT.md)
- [Shared task checklist](https://github.com/kraroed/home-assistant-health-manager/blob/main/TASK_CHECKLIST.md)
