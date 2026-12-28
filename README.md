# Home Assistant Health Manager Card

![Home Assistant Health Manager Card preview](https://raw.githubusercontent.com/kraroed/lovelace-home-assistant-health-manager-card/main/images/health-manager-card-preview.svg)

A standalone Lovelace card for the [Home Assistant Health Manager](https://github.com/kraroed/home-assistant-health-manager) integration.

The card reads the integration's consolidated **Health Overview** sensor and presents its data in seven responsive views:

- **Overview** — overall status, issue counts, platform updates, compatibility, diagnostic coverage, and diagnostic report verification (file existence, readability, size, modification time, and path).
- **Unavailable** — current and persistent outages, evidence-based groups, missing entities, and affected entity IDs.
- **Unknown** — raw and actionable unknown counts, saved classification totals, domain counts, and reviews due.
- **Integrations** — failed integrations, attention domains, and integration state information.
- **Investigations** — unavailable-entity investigation records, status counts, evidence, notes, and affected entities.
- **Repair History** — focused repair-prompt records from `sensor.repair_investigations`, including status, generation counts/timestamps, prompt-file verification, and local file path.
- **History** — recent availability events when the optional history sensor is configured.

The card includes explicit entity-classification workflows in the **Unknown** view. The classification list supports searching friendly names and entity IDs, filtering to all, unclassified, or already-classified entities, and selecting all visible unclassified matches while retaining selections across filter changes. Select currently unknown non-button entities, choose a classification, enter one shared reason, review the exact selection, and confirm a single bulk save. Saved classifications that are due for review can also be selected, inspected with their existing classification and reason, previewed, and confirmed in one bulk review operation. Review confirmation records the review date only; it never changes the saved classification or reason. Neither workflow automatically classifies entities, suppresses alerts, dismisses investigations, or changes investigation statuses.

## Requirements

- Home Assistant with Lovelace.
- The Home Assistant Health Manager integration installed and configured.
- The integration's Health Overview sensor available.
- For bulk classification, use this card with the Home Assistant Health Manager integration. The card's bulk workflow depends on the integration's `entity_ids` service support; install compatible releases of both repositories. The integration's **0.1.0-beta.15** release includes the required classification helper fixes. This card's **0.1.0-beta.24** release adds search and filters to the Unknown entity list, including selection across filter changes and visible-match bulk selection. **0.1.0-beta.21** includes nested Unknown-list scrolling improvements, offscreen row rendering optimizations, and avoids redundant page-scroll restoration. **0.1.0-beta.17** previously added render deferral during active scrolling and scroll-listener cleanup.

## Install with HACS

1. Open **HACS → ⋮ → Custom repositories**.
2. Add `kraroed/lovelace-home-assistant-health-manager-card`.
3. Choose **Dashboard** as the category.
4. Install **Home Assistant Health Manager Card**.
5. Refresh the browser after installation.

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

### Focused repair investigation history

The **Repair History** view reads `sensor.repair_investigations` by default. If its entity ID differs on your installation, set `repair_investigations_entity` in the card configuration. The view displays saved tracking labels and per-record prompt-file verification separately; a verified prompt file does not mean the underlying issue is fixed.

### Report verification sensor

The Overview reads `sensor.diagnostic_report_verification` by default. If Home Assistant assigned a different entity ID or you renamed it, set `report_verification_entity`:

```yaml
type: custom:home-assistant-health-manager-card
entity: sensor.health_overview
report_verification_entity: sensor.your_diagnostic_report_verification
```

## Notes

- The Health Overview views use its attributes. Repair History and History read their dedicated sensors directly and have default entity IDs.
- The History view can show the retained event count without the optional history sensor; the event list requires that sensor.
- When `sensor.diagnostic_report_verification` is available, the Overview displays its verification status and report-file metadata. Recorder overflow is described as preserved only when the integration reports a verified archive; existing but corrupt, unreadable, or incomplete files are clearly distinguished from missing files.
- If the report-verification sensor is unavailable, the card explicitly shows that verification is unavailable and does not infer preservation from a stored file path.
- Grouping is an association lead based on available evidence, not confirmation of a shared root cause.
- Investigation statuses such as **Expected** and **Resolved** are user-managed tracking labels. They do not change availability counts or entity classifications.
- Classification is limited to entities currently in the `unknown` state (excluding stateless `button` entities). The user must select entities, supply a non-empty reason, review the selection, and confirm. A bulk save is one integration service operation; it does not change entity states or remove raw unknown records.
- Existing classifications can be reviewed directly in the card when their review is due. Classification changes and removals remain explicit integration actions; the review workflow only confirms that the saved classification and reason were checked.

## Development

The card is a dependency-free custom element in `health-manager-card.js`. No build step is required.
