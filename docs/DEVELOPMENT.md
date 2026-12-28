# Card development and validation

## Before changing code
1. Read the shared [Home Assistant Health Manager project handbook](https://github.com/kraroed/home-assistant-health-manager/blob/main/AGENTS.md) and its scope, current status, roadmap, task checklist, and workflow.
2. Read this repository's README and relevant tests.
3. Inspect live main HEAD, active branches, PRs, tags/releases, and recent workflow runs.
4. Confirm the integration contract for any entity or event data being rendered.

## Implementation rules
- Keep the card a dependency-free custom element unless a dependency is justified and approved.
- Keep all user actions explicit. Do not automatically classify, dismiss, repair, or alter integration data.
- Defensively handle missing entities, absent attributes, empty arrays, malformed values, and long entity IDs.
- Keep History availability events separate from diagnostic report verification in Overview.
- Prefer touch-friendly controls, readable detail, predictable scroll behavior, and responsive layouts.
- Do not make integration behavior changes in this repository; propose those in the integration repository.

## Automated validation
The repository workflow runs:
- `node --check health-manager-card.js`
- `node --test`
- `python -m json.tool hacs.json`
- HACS plugin validation

Record the exact commit SHA and Actions run URLs. A successful CI run does not replace live Lovelace testing.

## Live validation
After a user-approved release is available:
- Install/update through Marketplace/HACS and refresh the browser.
- Check each of the six views.
- Test touch interaction and scrolling on the user's phone.
- Verify empty/unavailable states and long lists.
- For History, confirm an event expands on tap, the details match the integration event, and only one event is expanded at once if that is the intended interaction.
- Confirm Overview report verification remains unchanged.
- Record the user's actual result in the shared handbook.

## Approval
Open focused PRs. Do not merge or publish without explicit user approval. Merge approval and release approval are separate decisions.
