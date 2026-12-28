const test = require("node:test");
const assert = require("node:assert/strict");

let CardClass;
class FakeElement {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.listeners = {};
    this.checked = false;
    this.disabled = false;
    this.value = "";
  }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  async fire(name, event = {}) {
    if (this.disabled) return;
    return this.listeners[name]?.({ target: this, ...event });
  }
}

class FakeShadowRoot {
  constructor() {
    this._html = "";
    this.elements = new Map();
    this.entityInputs = [];
    this.reviewInputs = [];
    this.tabButtons = [];
    this.listeners = {};
  }
  addEventListener(name, callback) {
    this.listeners[name] = callback;
  }
  dispatch(name) {
    this.listeners[name]?.({ type: name });
  }
  set innerHTML(value) {
    this._html = value;
    this.elements.clear();
    this.scrollables = [...value.matchAll(/<(nav|div)\b([^>]*)>/g)]
      .filter((match) => {
        const className = match[2].match(/class="([^"]*)"/)?.[1] || "";
        return match[1] === "nav" || /(?:^|\s)(?:classification-list|item-list|entity-list)(?:\s|$)/.test(className);
      })
      .map((match) => {
        const attributes = match[2];
        const className = attributes.match(/class="([^"]*)"/)?.[1] || "";
        const preserveScroll = attributes.match(/data-preserve-scroll="([^"]*)"/)?.[1];
        return {
          tagName: match[1].toUpperCase(),
          className,
          dataset: preserveScroll ? { preserveScroll } : {},
          scrollTop: 0,
          scrollLeft: 0,
        };
      });
    this.details = [...value.matchAll(/<details\b([^>]*)>/g)]
      .map((match) => {
        const attributes = match[1] || "";
        const detailsKey = attributes.match(/data-details-key="([^"]*)"/)?.[1];
        return {
          open: /\bopen(?:\s|$)/.test(attributes),
          dataset: detailsKey ? { detailsKey } : {},
        };
      });
    this.entityInputs = [...value.matchAll(/<input type="checkbox" data-classification-entity="([^"]+)"([^>]*)>/g)]
      .map(match => {
        const element = new FakeElement({ classificationEntity: match[1] });
        element.checked = / checked/.test(match[2]);
        element.disabled = / disabled/.test(match[2]);
        return element;
      });
    this.reviewInputs = [...value.matchAll(/<input type="checkbox" data-classification-review-entity="([^"]+)"([^>]*)>/g)]
      .map(match => {
        const element = new FakeElement({ classificationReviewEntity: match[1] });
        element.checked = / checked/.test(match[2]);
        return element;
      });
    this.tabButtons = [...value.matchAll(/<button data-tab="([^"]+)"/g)]
      .map(match => new FakeElement({ tab: match[1] }));
    for (const [selector, pattern] of [
      ["[data-classification-select-all]", /data-classification-select-all/],
      ["[data-classification-search]", /<input type="search" data-classification-search/],
      ["[data-classification-filter]", /<select data-classification-filter/],
      ["[data-classification-clear]", /data-classification-clear/],
      ["[data-classification-choice]", /<select data-classification-choice/],
      ["[data-classification-reason]", /<textarea data-classification-reason/],
      ["[data-classification-review]", /<button data-classification-review/],
      ["[data-classification-edit]", /<button data-classification-edit/],
      ["[data-classification-save]", /<button data-classification-save/],
      ["[data-classification-review-select-all]", /<button data-classification-review-select-all/],
      ["[data-classification-review-clear]", /<button data-classification-review-clear/],
      ["[data-classification-review-start]", /<button data-classification-review-start/],
      ["[data-classification-review-edit]", /<button data-classification-review-edit/],
      ["[data-classification-review-confirm]", /<button data-classification-review-confirm/],
    ]) {
      if (pattern.test(value)) {
        const element = new FakeElement();
        if (selector === "[data-classification-review]") {
          element.disabled = /<button data-classification-review[^>]*disabled/.test(value);
        }
        if (selector === "[data-classification-save]") {
          element.disabled = /<button data-classification-save[^>]*disabled/.test(value);
        }
        if (selector.startsWith("[data-classification-review-")) {
          const attr = selector.slice(1, -1);
          element.disabled = new RegExp(`<button ${attr}[^>]*disabled`).test(value);
        }
        this.elements.set(selector, element);
      }
    }
  }
  get innerHTML() { return this._html; }
  querySelectorAll(selector) {
    if (selector === "input[data-classification-entity]") return this.entityInputs;
    if (selector === "input[data-classification-review-entity]") return this.reviewInputs;
    if (selector === "button[data-tab]") return this.tabButtons;
    if (selector === "details") return this.details || [];
    if (selector.includes("[data-preserve-scroll]")) return this.scrollables || [];
    return [];
  }
  querySelector(selector) {
    const element = this.elements.get(selector) || null;
    if (!element) return null;
    if (selector === "[data-classification-search]") {
      element.value = this._html.match(/<input type="search" data-classification-search value="([^"]*)"/)?.[1] || "";
    }
    if (selector === "[data-classification-filter]") {
      element.value = this._html.match(/<select data-classification-filter><option value="([^"]+)" selected/)?.[1] || "all";
    }
    return element;
  }
}

global.HTMLElement = class {
  attachShadow() {
    this.shadowRoot = new FakeShadowRoot();
    return this.shadowRoot;
  }
};
global.customElements = {
  define(_name, value) { CardClass = value; },
};
global.window = {
  listeners: {},
  addEventListener(name, callback) { this.listeners[name] = callback; },
  removeEventListener(name, callback) { if (this.listeners[name] === callback) delete this.listeners[name]; },
  dispatch(name) { this.listeners[name]?.({ type: name }); },
};
require("../health-manager-card.js");

const attributes = {
  last_assessment: "2026-11-23T10:00:00Z",
  active_issues: 4,
  unavailable_entity_count: 8,
  newly_unavailable_entity_count: 2,
  persistent_unavailable_entity_count: 6,
  missing_tracked_entity_count: 1,
  unavailable_investigation_group_count: 1,
  persistent_unavailable_entity_ids: ["sensor.one"],
  missing_tracked_entity_ids: ["sensor.gone"],
  unavailable_investigation_groups: [{
    title: "Living room device",
    group_type: "device",
    confidence: "strong",
    duration_minutes: 75,
    entity_ids: ["sensor.one"],
    evidence: ["Same registered device"],
  }],
  unknown_entity_count: 12,
  actionable_unknown_entity_count: 9,
  raw_actionable_unknown_entity_count: 10,
  classified_unknown_entity_count: 3,
  classification_review_due_count: 1,
  entity_classification_counts: { expected: 2, setup_in_progress: 1 },
  unknown_counts_by_domain: { sensor: 8, switch: 4 },
  classification_review_due_entities: [{
    entity_id: "sensor.review",
    classification: "expected",
    reason: "<script>alert(1)</script>",
  }],
  config_entry_count: 30,
  failed_config_entry_count: 1,
  integration_attention_domains: ["mqtt"],
  failed_config_entry_domains: { mqtt: 1 },
  config_entry_states: { mqtt: "setup_error" },
  integration_inventory: { attention_domain_count: 1, attention_domains: ["mqtt"] },
  integration_trend_summary: { active_attention_domain_count: 1 },
  unavailable_investigations: [{
    investigation_id: "inv-1",
    title: "Investigate sensor.one",
    status: "investigating",
    entity_ids: ["sensor.one"],
    evidence: ["same device"],
  }],
  unavailable_investigation_count: 1,
  unavailable_investigations_needing_review: 0,
  unavailable_investigations_in_progress: 1,
  unavailable_investigations_waiting: 0,
  unavailable_investigations_expected: 0,
  unavailable_investigations_resolved: 0,
  unavailable_investigation_status_counts: { investigating: 1 },
  availability_observation_event_count: 2,
  collection_coverage: { coverage_percent: 96 },
  compatibility_assessment: { overall_status: "compatible" },
  diagnostic_trend: { overall_direction: "improving" },
  report_count: 7,
  platform_updates: { core: { state: "off" } },
};

function createCard() {
  const card = new CardClass();
  card.connectedCallback();
  card.setConfig({});
  card.hass = {
    states: {
      "sensor.health_overview": { state: "attention", attributes },
      "sensor.unavailable_details": {
        state: "available",
        attributes: { persistent_unavailable_entity_ids: ["sensor.split-source"] },
      },
      "sensor.unknown_details": {
        state: "available",
        attributes: { classification_review_due_entities: [{ entity_id: "sensor.split-review", reason: "Review from detail sensor" }, { entity_id: "sensor.review", classification: "expected", reason: "<script>alert(1)</script>" }] },
      },
      "sensor.integration_details": {
        state: "available",
        attributes: { integration_inventory: { attention_domain_count: 1, attention_domains: ["split_domain"] } },
      },
      "sensor.investigation_details": {
        state: "available",
        attributes: { unavailable_investigations: [{ title: "Split investigation", status: "waiting" }] },
      },
      "sensor.diagnostic_details": {
        state: "available",
        attributes: { platform_updates: { core: { state: "off" } } },
      },
      "sensor.repair_investigations": { state: "2", attributes: { retained_limit: 50, status_counts: { prompt_generated: 1, in_progress: 1 }, investigations: [ { plan_id: "plan-a", title: "Investigate idaho_falls_snow", severity: "medium", status: "prompt_generated", generation_count: 1, prompt_path: "/config/health_manager/reports/a.md", prompt_verification: { status: "verified", exists: true, readable: true, path: "/config/health_manager/reports/a.md" } }, { plan_id: "plan-b", title: "Integration trend needs review", severity: "medium", status: "in_progress", generation_count: 2, prompt_verification: { status: "missing", exists: false, readable: false, error: "File not found" } } ] } },
      "sensor.unavailable_entity_history_events": {
        state: "2",
        attributes: {
          events: [{
            action: "became_unavailable",
            occurred_at: "2026-11-23T09:00:00Z",
            entity_ids: ["sensor.one"],
          }],
        },
      },
    },
  };
  return card;
}

test("renders focused repair-prompt history from its dedicated sensor", () => {
  const card = createCard();
  card._tab = "repair_history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Focused repair-prompt history/);
  assert.match(html, /Investigate idaho_falls_snow/);
  assert.match(html, /prompt_generated/);
  assert.match(html, /verified/);
  assert.match(html, /\/config\/health_manager\/reports\/a\.md/);
  assert.match(html, /Integration trend needs review/);
  assert.match(html, /missing/);
  assert.match(html, /File not found/);
  assert.match(html, /Status is a user-managed tracking label/);
});
test("warns when the focused repair investigation sensor is missing", () => {
  const card = createCard();
  delete card._hass.states["sensor.repair_investigations"];
  card._tab = "repair_history";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Repair investigation history is unavailable/);
  assert.match(card.shadowRoot.innerHTML, /sensor\.repair_investigations/);
});

test("registers the custom card", () => {
  assert.equal(typeof CardClass, "function");
});

test("defaults to the Health Overview and history entities", () => {
  const card = createCard();
  assert.equal(card._config.entity, "sensor.health_overview");
  assert.equal(card._config.history_entity, "sensor.unavailable_entity_history_events");
  assert.match(card.shadowRoot.innerHTML, /ATTENTION/);
});

test("renders all seven views from the integration attributes", () => {
  const card = createCard();
  const views = [
    ["overview", "Active issues", "96%"],
    ["unavailable", "Related persistent groups", "sensor.gone"],
    ["unknown", "Saved classification counts", "setup in progress"],
    ["integrations", "Integration attention", "mqtt"],
    ["investigations", "Saved investigations", "investigating"],
    ["repair_history", "Focused repair-prompt history", "idaho_falls_snow"],
    ["history", "Recent history", "became unavailable"],
  ];
  for (const [tab, heading, expected] of views) {
    card._tab = tab;
    card._render();
    assert.ok(card.shadowRoot.innerHTML.includes(heading), tab);
    assert.ok(card.shadowRoot.innerHTML.toLowerCase().includes(expected.toLowerCase()), tab);
    assert.ok(!card.shadowRoot.innerHTML.includes("NaN"), tab);
  }
});

test("renders current integration availability actions with explanations", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.one"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.one"] },
    { action: "availability_changed_to_unknown", occurred_at: "2026-11-23T09:20:00Z", entity_ids: ["sensor.two"] },
    { action: "entity_missing", occurred_at: "2026-11-23T09:30:00Z", entity_ids: ["sensor.three"] },
    { action: "entity_returned", occurred_at: "2026-11-23T09:40:00Z", entity_ids: ["sensor.three"] },
    { action: "source_changed", occurred_at: "2026-11-23T09:50:00Z", entity_ids: ["sensor.four"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  for (const action of [
    "became unavailable", "recovered", "availability changed to unknown",
    "entity missing", "entity returned", "source changed",
  ]) assert.ok(html.includes(action), action);
  assert.ok(html.includes("this is not confirmed recovery"));
  assert.ok(html.includes("not treated as recovery"));
  assert.ok(html.includes("source integration or device association changed"));
});

test("renders explanations for investigation start and every supported investigation status event", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "investigation_started", occurred_at: "2026-11-23T10:00:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_needs_review", occurred_at: "2026-11-23T10:01:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_investigating", occurred_at: "2026-11-23T10:02:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_waiting", occurred_at: "2026-11-23T10:03:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_resolved", occurred_at: "2026-11-23T10:04:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_expected", occurred_at: "2026-11-23T10:05:00Z", entity_ids: ["sensor.one"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  for (const explanation of [
    "A user started tracking an unavailable-entity investigation.",
    "The user marked this investigation as needing review.",
    "The user marked this investigation as in progress.",
    "The user marked this investigation as waiting; a reminder is scheduled.",
    "The user marked this investigation resolved for tracking; this does not verify that the underlying issue is fixed.",
    "The user marked this investigation as expected for tracking; it does not suppress or classify the entities.",
  ]) assert.ok(html.includes(explanation), explanation);
});

test("history event details are collapsed and share a one-at-a-time details group", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.one"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.one"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  const details = [...html.matchAll(/<details class="record history-event" name="availability-history" data-details-key="[^"]*">/g)];
  assert.equal(details.length, 2);
  assert.equal((html.match(/<summary>/g) || []).length, 2);
  assert.doesNotMatch(html, /<details[^>]*\bopen(?:\s|>)/);
});

test("history event expansion and collapse state survive card redraws", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.toggle"] },
  ];
  card._tab = "history";
  card._render();
  assert.equal(card.shadowRoot.details.length, 1);
  assert.equal(card.shadowRoot.details[0].open, false);

  card.shadowRoot.details[0].open = true;
  card._render();
  assert.equal(card.shadowRoot.details[0].open, true);

  card.shadowRoot.details[0].open = false;
  card._render();
  assert.equal(card.shadowRoot.details[0].open, false);
});

test("keeps an expanded history event attached to its identity when newer events arrive", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.old"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.middle"] },
  ];
  card._tab = "history";
  card._render();
  assert.equal(card.shadowRoot.details.length, 2);
  card.shadowRoot.details[1].open = true;

  history.attributes.events.push({
    action: "source_changed",
    occurred_at: "2026-11-23T09:20:00Z",
    entity_ids: ["sensor.new"],
  });
  card._render();

  assert.equal(card.shadowRoot.details.length, 3);
  assert.equal(card.shadowRoot.details[0].open, false);
  assert.equal(card.shadowRoot.details[1].open, false);
  assert.equal(card.shadowRoot.details[2].open, true);
});

test("history falls back to overview events when the dedicated sensor is absent", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.fallback"] },
  ];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity changed to unavailable."));
  assert.ok(!card.shadowRoot.innerHTML.includes("Configure history_entity"));
});

test("history fallback reconstructs paginated detail-page events when the dedicated sensor is empty", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._hass.states["sensor.detail_page_availability_observation_events_1"] = {
    state: "1",
    attributes: {
      collection_key: "availability_observation_events",
      record_kind: "list",
      page: 1,
      page_count: 1,
      total_records: 1,
      records: [{
        action: "became_unavailable",
        occurred_at: "2026-11-23T09:00:00Z",
        entity_ids: ["sensor.paginated_fallback"],
      }],
    },
  };
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.paginated_fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity changed to unavailable."));
  assert.ok(!card.shadowRoot.innerHTML.includes("Configure history_entity"));
});

test("history falls back to overview events when the dedicated sensor has an empty array", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.overview_fallback"] },
  ];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.overview_fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity returned to an available state."));
});

test("history distinguishes total retained events from the visible recent event window", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.state = "125";
  history.attributes.events = Array.from({ length: 100 }, (_, index) => ({
    action: "became_unavailable",
    occurred_at: `2026-11-23T09:${String(index % 60).padStart(2, "0")}:00Z`,
    entity_ids: [`sensor.item_${index}`],
  }));
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("Total retained events: 125"));
  assert.ok(card.shadowRoot.innerHTML.includes("Showing the 100 most recent of 125 retained events."));
});

test("history empty state describes the dedicated sensor as an alternate source", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("No events are available from the Health Overview data."));
  assert.ok(card.shadowRoot.innerHTML.includes("If the dedicated Unavailable Entity History Events sensor has a different entity ID on your installation, set history_entity to that ID."));
});

test("history empty state does not deny retained events when the count is positive but event rows are unavailable", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.state = "5";
  history.attributes.events = [];
  delete card._hass.states["sensor.health_overview"].attributes.availability_observation_events;
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("Total retained events: 5"));
  assert.ok(html.includes("The integration reports 5 retained events, but no event records are available from the configured sources."));
  assert.ok(!html.includes("No retained availability events are currently available."));
});

test("history empty state reports a positive Health Overview count when the dedicated sensor is absent", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  delete card._hass.states["sensor.health_overview"].attributes.availability_observation_events;
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 7;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("The integration reports 7 retained events, but no event records are available from the configured sources."));
});

test("history ignores malformed event collections without breaking rendering", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].state = "0";
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = { malformed: true };
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = "not-an-array";
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  assert.doesNotThrow(() => card._render());
  assert.ok(card.shadowRoot.innerHTML.includes("No retained availability events are currently available."));
});

test("history safely renders malformed event records and entity ID fields", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    null,
    "not-an-event-object",
    { action: "malformed_ids", entity_ids: "sensor.not_an_array" },
    { action: "filtered_ids", entity_ids: [null, 42, "sensor.valid"] },
    { action: "single_id_fallback", entity_ids: [], entity_id: "sensor.single" },
  ];
  card._tab = "history";
  assert.doesNotThrow(() => card._render());
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("sensor.valid"));
  assert.ok(html.includes("sensor.single"));
  assert.ok(!html.includes("sensor.not_an_array"));
  assert.ok(html.includes("No entity IDs recorded."));
  assert.ok(!html.includes("NaN"));
});

test("unknown history actions use a safe generic explanation", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "future_event_type", occurred_at: "2026-11-23T09:00:00Z", entity_ids: [] },
  ];
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("Availability history event recorded by Home Assistant Health Manager."));
  assert.ok(card.shadowRoot.innerHTML.includes("No entity IDs recorded."));
});

test("renders current integration availability actions with explanations", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.one"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.one"] },
    { action: "availability_changed_to_unknown", occurred_at: "2026-11-23T09:20:00Z", entity_ids: ["sensor.two"] },
    { action: "entity_missing", occurred_at: "2026-11-23T09:30:00Z", entity_ids: ["sensor.three"] },
    { action: "entity_returned", occurred_at: "2026-11-23T09:40:00Z", entity_ids: ["sensor.three"] },
    { action: "source_changed", occurred_at: "2026-11-23T09:50:00Z", entity_ids: ["sensor.four"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  for (const action of [
    "became unavailable", "recovered", "availability changed to unknown",
    "entity missing", "entity returned", "source changed",
  ]) assert.ok(html.includes(action), action);
  assert.ok(html.includes("this is not confirmed recovery"));
  assert.ok(html.includes("not treated as recovery"));
  assert.ok(html.includes("source integration or device association changed"));
});

test("renders explanations for investigation start and every supported investigation status event", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "investigation_started", occurred_at: "2026-11-23T10:00:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_needs_review", occurred_at: "2026-11-23T10:01:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_investigating", occurred_at: "2026-11-23T10:02:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_waiting", occurred_at: "2026-11-23T10:03:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_resolved", occurred_at: "2026-11-23T10:04:00Z", entity_ids: ["sensor.one"] },
    { action: "investigation_status_expected", occurred_at: "2026-11-23T10:05:00Z", entity_ids: ["sensor.one"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  for (const explanation of [
    "A user started tracking an unavailable-entity investigation.",
    "The user marked this investigation as needing review.",
    "The user marked this investigation as in progress.",
    "The user marked this investigation as waiting; a reminder is scheduled.",
    "The user marked this investigation resolved for tracking; this does not verify that the underlying issue is fixed.",
    "The user marked this investigation as expected for tracking; it does not suppress or classify the entities.",
  ]) assert.ok(html.includes(explanation), explanation);
});

test("history event details are collapsed and share a one-at-a-time details group", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.one"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.one"] },
  ];
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  const details = [...html.matchAll(/<details class="record history-event" name="availability-history" data-details-key="[^"]*">/g)];
  assert.equal(details.length, 2);
  assert.equal((html.match(/<summary>/g) || []).length, 2);
  assert.doesNotMatch(html, /<details[^>]*\bopen(?:\s|>)/);
});

test("history event expansion and collapse state survive card redraws", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.toggle"] },
  ];
  card._tab = "history";
  card._render();
  assert.equal(card.shadowRoot.details.length, 1);
  assert.equal(card.shadowRoot.details[0].open, false);

  card.shadowRoot.details[0].open = true;
  card._render();
  assert.equal(card.shadowRoot.details[0].open, true);

  card.shadowRoot.details[0].open = false;
  card._render();
  assert.equal(card.shadowRoot.details[0].open, false);
});

test("keeps an expanded history event attached to its identity when newer events arrive", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.attributes.events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.old"] },
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.middle"] },
  ];
  card._tab = "history";
  card._render();
  assert.equal(card.shadowRoot.details.length, 2);
  card.shadowRoot.details[1].open = true;

  history.attributes.events.push({
    action: "source_changed",
    occurred_at: "2026-11-23T09:20:00Z",
    entity_ids: ["sensor.new"],
  });
  card._render();

  assert.equal(card.shadowRoot.details.length, 3);
  assert.equal(card.shadowRoot.details[0].open, false);
  assert.equal(card.shadowRoot.details[1].open, false);
  assert.equal(card.shadowRoot.details[2].open, true);
});

test("history falls back to overview events when the dedicated sensor is absent", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [
    { action: "became_unavailable", occurred_at: "2026-11-23T09:00:00Z", entity_ids: ["sensor.fallback"] },
  ];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity changed to unavailable."));
  assert.ok(!card.shadowRoot.innerHTML.includes("Configure history_entity"));
});

test("history fallback reconstructs paginated detail-page events when the dedicated sensor is empty", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._hass.states["sensor.detail_page_availability_observation_events_1"] = {
    state: "1",
    attributes: {
      collection_key: "availability_observation_events",
      record_kind: "list",
      page: 1,
      page_count: 1,
      total_records: 1,
      records: [{
        action: "became_unavailable",
        occurred_at: "2026-11-23T09:00:00Z",
        entity_ids: ["sensor.paginated_fallback"],
      }],
    },
  };
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.paginated_fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity changed to unavailable."));
  assert.ok(!card.shadowRoot.innerHTML.includes("Configure history_entity"));
});

test("history falls back to overview events when the dedicated sensor has an empty array", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [
    { action: "recovered", occurred_at: "2026-11-23T09:10:00Z", entity_ids: ["sensor.overview_fallback"] },
  ];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 1;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("sensor.overview_fallback"));
  assert.ok(card.shadowRoot.innerHTML.includes("The entity returned to an available state."));
});

test("history distinguishes total retained events from the visible recent event window", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.state = "125";
  history.attributes.events = Array.from({ length: 100 }, (_, index) => ({
    action: "became_unavailable",
    occurred_at: `2026-11-23T09:${String(index % 60).padStart(2, "0")}:00Z`,
    entity_ids: [`sensor.item_${index}`],
  }));
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("Total retained events: 125"));
  assert.ok(card.shadowRoot.innerHTML.includes("Showing the 100 most recent of 125 retained events."));
});

test("history empty state describes the dedicated sensor as an alternate source", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = [];
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("No events are available from the Health Overview data."));
  assert.ok(card.shadowRoot.innerHTML.includes("If the dedicated Unavailable Entity History Events sensor has a different entity ID on your installation, set history_entity to that ID."));
});

test("history empty state does not deny retained events when the count is positive but event rows are unavailable", () => {
  const card = createCard();
  const history = card._hass.states["sensor.unavailable_entity_history_events"];
  history.state = "5";
  history.attributes.events = [];
  delete card._hass.states["sensor.health_overview"].attributes.availability_observation_events;
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("Total retained events: 5"));
  assert.ok(html.includes("The integration reports 5 retained events, but no event records are available from the configured sources."));
  assert.ok(!html.includes("No retained availability events are currently available."));
});

test("history empty state reports a positive Health Overview count when the dedicated sensor is absent", () => {
  const card = createCard();
  delete card._hass.states["sensor.unavailable_entity_history_events"];
  delete card._hass.states["sensor.health_overview"].attributes.availability_observation_events;
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 7;
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("The integration reports 7 retained events, but no event records are available from the configured sources."));
});

test("history ignores malformed event collections without breaking rendering", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].state = "0";
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = { malformed: true };
  card._hass.states["sensor.health_overview"].attributes.availability_observation_events = "not-an-array";
  card._hass.states["sensor.health_overview"].attributes.availability_observation_event_count = 0;
  card._tab = "history";
  assert.doesNotThrow(() => card._render());
  assert.ok(card.shadowRoot.innerHTML.includes("No retained availability events are currently available."));
});

test("history safely renders malformed event records and entity ID fields", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    null,
    "not-an-event-object",
    { action: "malformed_ids", entity_ids: "sensor.not_an_array" },
    { action: "filtered_ids", entity_ids: [null, 42, "sensor.valid"] },
    { action: "single_id_fallback", entity_ids: [], entity_id: "sensor.single" },
  ];
  card._tab = "history";
  assert.doesNotThrow(() => card._render());
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("sensor.valid"));
  assert.ok(html.includes("sensor.single"));
  assert.ok(!html.includes("sensor.not_an_array"));
  assert.ok(html.includes("No entity IDs recorded."));
  assert.ok(!html.includes("NaN"));
});

test("unknown history actions use a safe generic explanation", () => {
  const card = createCard();
  card._hass.states["sensor.unavailable_entity_history_events"].attributes.events = [
    { action: "future_event_type", occurred_at: "2026-11-23T09:00:00Z", entity_ids: [] },
  ];
  card._tab = "history";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("Availability history event recorded by Home Assistant Health Manager."));
  assert.ok(card.shadowRoot.innerHTML.includes("No entity IDs recorded."));
});

test("escapes untrusted entity classification reasons", () => {
  const card = createCard();
  card._tab = "unknown";
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("&lt;script&gt;"));
  assert.ok(!card.shadowRoot.innerHTML.includes("<script>alert(1)</script>"));
});

test("shows missing metric values as a dash rather than zero", () => {
  const card = createCard();
  assert.equal(card._number(undefined), "—");
  assert.equal(card._number(null), "—");
  assert.equal(card._number(""), "—");
  assert.equal(card._number("96%"), "96%");
});


test("merges focused detail sensors into the six card views", () => {
  const card = createCard();
  const attrs = card._attributes();
  assert.deepEqual(attrs.persistent_unavailable_entity_ids, ["sensor.split-source"]);
  assert.equal(attrs.classification_review_due_entities[0].entity_id, "sensor.split-review");
  assert.equal(attrs.integration_inventory.attention_domains[0], "split_domain");
  assert.equal(attrs.unavailable_investigations[0].title, "Split investigation");
  assert.equal(attrs.platform_updates.core.state, "off");
});


test("shows a visible warning and report reference for Recorder-overflow details", () => {
  const card = createCard();
  card._hass.states["sensor.diagnostic_details"].attributes = {
    recorder_attribute_overflow: true,
    overflowed_entity_key: "diagnostic_details",
    original_attribute_bytes: 24000,
    details_preserved_in_report: true,
    full_details_report: "/config/www/health_report.zip",
  };
  card._render();
  assert.ok(card.shadowRoot.innerHTML.includes("exceeded Home Assistant Recorder"));
  assert.ok(card.shadowRoot.innerHTML.includes("/config/www/health_report.zip"));
  assert.ok(card.shadowRoot.innerHTML.includes("diagnostic_details"));
});


test("reconstructs full detail collections from multiple size-aware page sensors", () => {
  const card = createCard();
  card._hass.states["sensor.detail_page_persistent_unavailable_entity_ids_1"] = {
    state: "2",
    attributes: {
      collection_key: "persistent_unavailable_entity_ids",
      record_kind: "list",
      page: 1,
      page_count: 2,
      records: ["sensor.page_one", "sensor.page_two"],
    },
  };
  card._hass.states["sensor.detail_page_persistent_unavailable_entity_ids_2"] = {
    state: "1",
    attributes: {
      collection_key: "persistent_unavailable_entity_ids",
      record_kind: "list",
      page: 2,
      page_count: 2,
      records: ["sensor.page_three"],
    },
  };
  card._hass.states["sensor.detail_page_unknown_counts_by_domain_1"] = {
    state: "2",
    attributes: {
      collection_key: "unknown_counts_by_domain",
      record_kind: "mapping",
      page: 1,
      page_count: 1,
      records: [{ key: "sensor", value: 8 }, { key: "switch", value: 4 }],
    },
  };
  const attrs = card._attributes();
  assert.deepEqual(attrs.persistent_unavailable_entity_ids, [
    "sensor.page_one", "sensor.page_two", "sensor.page_three",
  ]);
  assert.deepEqual(attrs.unknown_counts_by_domain, { sensor: 8, switch: 4 });
  assert.equal(attrs.recorder_detail_page_count, 3);
});


test("renders a selectable list of unknown non-button entities for bulk classification", () => {
  const card = createCard();
  card._hass.states["sensor.unknown_one"] = {
    state: "unknown",
    attributes: { friendly_name: "Unknown one" },
  };
  card._hass.states["switch.unknown_two"] = {
    state: "unknown",
    attributes: { friendly_name: "Unknown two" },
  };
  card._hass.states["button.stateless_action"] = {
    state: "unknown",
    attributes: { friendly_name: "Stateless action" },
  };
  card._tab = "unknown";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Classify unknown entities/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-entity="sensor\.unknown_one"/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-entity="switch\.unknown_two"/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-classification-entity="button\.stateless_action"/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-review/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-choice/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-reason/);
});


test("protects existing classifications and reasons from the bulk selector", () => {
  const card = createCard();
  card._hass.states["sensor.already_expected"] = {
    state: "unknown",
    attributes: { friendly_name: "Already expected" },
  };
  card._hass.states["sensor.new_unknown"] = {
    state: "unknown",
    attributes: { friendly_name: "New unknown" },
  };
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.already_expected",
    classification: "expected",
    reason: "Only reports data while the appliance is running.",
  }];
  const attributes = card._attributes();
  assert.deepEqual(card._unclassifiedUnknownIds(attributes), ["sensor.new_unknown"]);
  card._tab = "unknown";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Already classified: expected/);
  assert.match(card.shadowRoot.innerHTML, /Only reports data while the appliance is running\./);
  assert.match(card.shadowRoot.innerHTML, /data-classification-entity="sensor.already_expected" disabled/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-entity="sensor.new_unknown"/);
});

test("selectable unknown helper excludes saved, non-unknown, and button entities", () => {
  const card = createCard();
  card._hass.states["sensor.saved"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.available"] = { state: "on", attributes: {} };
  card._hass.states["button.stateless"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.new"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.saved",
    classification: "seasonal",
    reason: "Seasonal irrigation.",
  }];
  assert.deepEqual(card._unclassifiedUnknownIds(), ["sensor.new"]);
});


test("bulk classification supports select, reason, review, and one service call", async () => {
  const card = createCard();
  card._hass.states["sensor.bulk_one"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.bulk_two"] = { state: "unknown", attributes: {} };
  card._hass.states["button.ignored"] = { state: "unknown", attributes: {} };
  card._tab = "unknown";
  const calls = [];
  card._hass.callService = async (...args) => { calls.push(args); };
  card._render();

  await card.shadowRoot.querySelector("[data-classification-select-all]").fire("click");
  assert.deepEqual([...card._selectedUnknown].sort(), ["sensor.bulk_one", "sensor.bulk_two"]);

  const choice = card.shadowRoot.querySelector("[data-classification-choice]");
  choice.value = "seasonal";
  await choice.fire("change");

  const reason = card.shadowRoot.querySelector("[data-classification-reason]");
  reason.value = "Seasonal shutdown.";
  await reason.fire("input");
  await card.shadowRoot.querySelector("[data-classification-review]").fire("click");
  assert.equal(card._classificationReview, true);
  assert.match(card.shadowRoot.innerHTML, /sensor\.bulk_one/);
  assert.match(card.shadowRoot.innerHTML, /Seasonal shutdown\./);

  await card.shadowRoot.querySelector("[data-classification-save]").fire("click");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "home_assistant_health_manager");
  assert.equal(calls[0][1], "set_entity_classification");
  assert.deepEqual(calls[0][2], {
    entity_ids: ["sensor.bulk_one", "sensor.bulk_two"],
    classification: "seasonal",
    reason: "Seasonal shutdown.",
  });
  assert.equal(card._selectedUnknown.size, 0);
  assert.match(card.shadowRoot.innerHTML, /Successfully saved classification for 2 entities/);
});



test("unknown navigation searches friendly names and IDs, filters saved state, and preserves selection", async () => {
  const card = createCard();
  card._hass.states["sensor.kids_lamp"] = { state: "unknown", attributes: { friendly_name: "Kids Lamp" } };
  card._hass.states["sensor.garden_cycle"] = { state: "unknown", attributes: { friendly_name: "Garden Cycle" } };
  card._hass.states["sensor.saved_garden"] = { state: "unknown", attributes: { friendly_name: "Saved Garden" } };
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.saved_garden", classification: "seasonal", reason: "Winterized.",
  }];
  card._tab = "unknown";
  card._render();

  const search = card.shadowRoot.querySelector("[data-classification-search]");
  search.value = "kids";
  await search.fire("input");
  assert.match(card.shadowRoot.innerHTML, /sensor\.kids_lamp/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /sensor\.garden_cycle/);

  const checkbox = card.shadowRoot.entityInputs.find(input => input.dataset.classificationEntity === "sensor.kids_lamp");
  checkbox.checked = true;
  await checkbox.fire("change");
  assert.equal(card._selectedUnknown.has("sensor.kids_lamp"), true);

  search.value = "";
  await search.fire("input");
  const filter = card.shadowRoot.querySelector("[data-classification-filter]");
  filter.value = "classified";
  await filter.fire("change");
  assert.match(card.shadowRoot.innerHTML, /sensor\.saved_garden/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /sensor\.kids_lamp/);
  assert.equal(card._selectedUnknown.has("sensor.kids_lamp"), true,
    "changing filters must not discard selections outside the current view");

  filter.value = "unclassified";
  await filter.fire("change");
  assert.match(card.shadowRoot.innerHTML, /sensor\.kids_lamp/);

  search.value = "garden_cycle";
  await search.fire("input");
  assert.match(card.shadowRoot.innerHTML, /sensor\.garden_cycle/,
    "search must also match entity IDs");
  assert.doesNotMatch(card.shadowRoot.innerHTML, /sensor\.kids_lamp/);
  await card.shadowRoot.querySelector("[data-classification-select-all]").fire("click");
  assert.equal(card._selectedUnknown.has("sensor.kids_lamp"), true,
    "selection outside the visible search must be preserved");
  assert.equal(card._selectedUnknown.has("sensor.garden_cycle"), true,
    "select all must add visible unclassified matches");
  assert.equal(card._selectedUnknown.has("sensor.saved_garden"), false,
    "select all must never include already-classified entities");
});

test("unknown navigation explains when the current search and filter have no matches", async () => {
  const card = createCard();
  card._hass.states["sensor.kids_lamp"] = { state: "unknown", attributes: { friendly_name: "Kids Lamp" } };
  card._tab = "unknown";
  card._render();

  const search = card.shadowRoot.querySelector("[data-classification-search]");
  search.value = "no-such-entity";
  await search.fire("input");

  assert.ok(card.shadowRoot.innerHTML.includes("No entities match the current search and filter."));
  assert.ok(!card.shadowRoot.innerHTML.includes("No non-button entities are currently in the unknown state"));
});

test("classification review panel shows due entities and their saved explanations", () => {
  const card = createCard();
  card._hass.states["sensor.unknown_details"].attributes.classification_review_due_entities = ["sensor.split-review"];
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.split-review",
    classification: "seasonal",
    reason: "Sprinklers are winterized.",
  }];
  card._tab = "unknown";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Review saved classifications/);
  assert.match(card.shadowRoot.innerHTML, /data-classification-review-entity="sensor\.split-review"/);
  assert.match(card.shadowRoot.innerHTML, /seasonal · Sprinklers are winterized\./);
  assert.match(card.shadowRoot.innerHTML, /data-classification-review-start/);
});

test("bulk classification review previews selection and calls review service once", async () => {
  const card = createCard();
  card._hass.states["sensor.unknown_details"].attributes.classification_review_due_entities = [
    { entity_id: "sensor.review_a", classification: "expected", reason: "Idle until used." },
    { entity_id: "sensor.review_b", classification: "seasonal", reason: "Winter shutdown." },
  ];
  card._tab = "unknown";
  const calls = [];
  card._hass.callService = async (...args) => { calls.push(args); };
  card._render();

  const selectAll = card.shadowRoot.querySelector("[data-classification-review-select-all]");
  await selectAll.fire("click");
  assert.deepEqual([...card._selectedClassificationReviews].sort(), ["sensor.review_a", "sensor.review_b"]);
  await card.shadowRoot.querySelector("[data-classification-review-start]").fire("click");
  assert.equal(card._classificationReviewConfirmation, true);
  assert.match(card.shadowRoot.innerHTML, /Confirm review/);
  assert.match(card.shadowRoot.innerHTML, /Winter shutdown\./);

  await card.shadowRoot.querySelector("[data-classification-review-confirm]").fire("click");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "home_assistant_health_manager");
  assert.equal(calls[0][1], "review_entity_classifications");
  assert.deepEqual(calls[0][2], { entity_ids: ["sensor.review_a", "sensor.review_b"] });
  assert.equal(card._selectedClassificationReviews.size, 0);
  assert.match(card.shadowRoot.innerHTML, /Successfully confirmed review of 2 classifications/);
});

test("classification review selection drops entities no longer due", () => {
  const card = createCard();
  card._selectedClassificationReviews.add("sensor.no_longer_due");
  card._tab = "unknown";
  card._render();
  assert.equal(card._selectedClassificationReviews.has("sensor.no_longer_due"), false);
});

test("classification review service failures are visible and do not claim success", async () => {
  const card = createCard();
  card._hass.states["sensor.unknown_details"].attributes.classification_review_due_entities = [
    { entity_id: "sensor.review_failure", classification: "expected", reason: "Idle." },
  ];
  card._selectedClassificationReviews.add("sensor.review_failure");
  card._classificationReviewConfirmation = true;
  card._tab = "unknown";
  card._hass.callService = async () => { throw new Error("review service unavailable"); };
  card._render();
  await card.shadowRoot.querySelector("[data-classification-review-confirm]").fire("click");
  assert.match(card.shadowRoot.innerHTML, /Review failed; no success was reported/);
  assert.match(card.shadowRoot.innerHTML, /review service unavailable/);
  assert.equal(card._classificationReviewConfirmation, true);
});

test("bulk save excludes entities classified after selection", async () => {
  const card = createCard();
  card._hass.states["sensor.raced"] = { state: "unknown", attributes: {} };
  card._selectedUnknown.add("sensor.raced");
  card._classificationReason = "New reason";
  card._classificationReview = true;
  card._tab = "unknown";
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.raced", classification: "expected", reason: "Existing reason",
  }];
  const calls = [];
  card._hass.callService = async (...args) => calls.push(args);
  card._render();
  await card.shadowRoot.querySelector("[data-classification-save]").fire("click");
  assert.equal(calls.length, 0);
  assert.equal(card._selectedUnknown.has("sensor.raced"), false);
});

test("bulk save reports service failures without claiming success", async () => {
  const card = createCard();
  card._hass.states["sensor.failure"] = { state: "unknown", attributes: {} };
  card._selectedUnknown.add("sensor.failure");
  card._classificationReason = "Test failure path";
  card._classificationReview = true;
  card._tab = "unknown";
  card._hass.callService = async () => { throw new Error("service unavailable"); };
  card._render();
  await card.shadowRoot.querySelector("[data-classification-save]").fire("click");
  assert.match(card.shadowRoot.innerHTML, /Save failed; no success was reported/);
  assert.match(card.shadowRoot.innerHTML, /service unavailable/);
  assert.equal(card._classificationReview, true);
});


test("bulk selection supports deselecting entities and never saves an empty selection", async () => {
  const card = createCard();
  card._hass.states["sensor.saved"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.first"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.second"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.unknown_details"].attributes.entity_classification_records = [{
    entity_id: "sensor.saved", classification: "seasonal", reason: "Already documented.",
  }];
  card._tab = "unknown";
  const calls = [];
  card._hass.callService = async (...args) => calls.push(args);
  card._render();

  await card.shadowRoot.querySelector("[data-classification-select-all]").fire("click");
  assert.deepEqual([...card._selectedUnknown].sort(), ["sensor.first", "sensor.second"]);

  const first = card.shadowRoot.entityInputs.find(
    input => input.dataset.classificationEntity === "sensor.first"
  );
  first.checked = false;
  await first.fire("change");
  assert.deepEqual([...card._selectedUnknown], ["sensor.second"]);

  const second = card.shadowRoot.entityInputs.find(
    input => input.dataset.classificationEntity === "sensor.second"
  );
  second.checked = false;
  await second.fire("change");
  assert.equal(card._selectedUnknown.size, 0);
  assert.equal(card.shadowRoot.querySelector("[data-classification-review]").disabled, true);

  card._classificationReason = "Reason supplied";
  card._render();
  await card.shadowRoot.querySelector("[data-classification-clear]").fire("click");
  assert.equal(card._selectedUnknown.size, 0);
  assert.equal(calls.length, 0);
});


test("bulk save rechecks entity state and submits only entities still unknown", async () => {
  const card = createCard();
  card._hass.states["sensor.still_unknown"] = { state: "unknown", attributes: {} };
  card._hass.states["sensor.became_available"] = { state: "unknown", attributes: {} };
  card._selectedUnknown.add("sensor.still_unknown");
  card._selectedUnknown.add("sensor.became_available");
  card._classificationReason = "Reviewed unknown entities.";
  card._classificationReview = true;
  card._tab = "unknown";

  // Simulate Home Assistant updating one entity after selection/review.
  card._hass.states["sensor.became_available"].state = "on";
  const calls = [];
  card._hass.callService = async (...args) => calls.push(args);
  card._render();

  await card.shadowRoot.querySelector("[data-classification-save]").fire("click");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0][2].entity_ids, ["sensor.still_unknown"]);
  assert.equal(card._selectedUnknown.size, 0);
  assert.match(card.shadowRoot.innerHTML, /Successfully saved classification for 1 entities/);
});


test("preserves navigation and list scroll through an actual classification redraw", async () => {
  const card = createCard();
  card._hass.states["sensor.scroll_test"] = { state: "unknown", attributes: {} };
  card._tab = "unknown";
  card._render();

  const originalScrollTo = global.window.scrollTo;
  const originalScrollX = global.window.scrollX;
  const originalScrollY = global.window.scrollY;
  const oldNav = card.shadowRoot.scrollables.find((element) => element.tagName === "NAV");
  const oldClassificationList = card.shadowRoot.scrollables.find((element) => element.className === "classification-list");
  const oldItemList = card.shadowRoot.scrollables.find((element) => element.className === "item-list");
  assert.ok(oldNav);
  assert.ok(oldClassificationList);
  assert.ok(oldItemList);

  oldNav.scrollLeft = 84;
  oldClassificationList.scrollTop = 218;
  oldItemList.scrollTop = 42;
  global.window.scrollX = 12;
  global.window.scrollY = 640;
  let restoredWindowPosition = null;
  global.window.scrollTo = (x, y) => { restoredWindowPosition = [x, y]; };

  const checkbox = card.shadowRoot.entityInputs.find(
    (input) => input.dataset.classificationEntity === "sensor.scroll_test"
  );
  checkbox.checked = true;
  await checkbox.fire("change");

  const newNav = card.shadowRoot.scrollables.find((element) => element.tagName === "NAV");
  const newClassificationList = card.shadowRoot.scrollables.find((element) => element.className === "classification-list");
  const newItemList = card.shadowRoot.scrollables.find((element) => element.className === "item-list");
  assert.notEqual(newNav, oldNav, "the redraw must replace the navigation node");
  assert.notEqual(newClassificationList, oldClassificationList, "the redraw must replace the classification list node");
  assert.notEqual(newItemList, oldItemList, "the redraw must replace the summary list node");
  assert.equal(newNav.scrollLeft, 84);
  assert.equal(newClassificationList.scrollTop, 218);
  assert.equal(newItemList.scrollTop, 42);
  assert.equal(restoredWindowPosition, null, "unchanged page coordinates must not trigger scrollTo");
  assert.equal(card._selectedUnknown.has("sensor.scroll_test"), true);
  global.window.scrollTo = originalScrollTo;
  global.window.scrollX = originalScrollX;
  global.window.scrollY = originalScrollY;
});

test("preserves entity-list scroll and expanded details through an actual tab redraw", async () => {
  const card = createCard();
  card._tab = "unavailable";
  card._render();

  const oldNav = card.shadowRoot.scrollables.find((element) => element.tagName === "NAV");
  const oldItemList = card.shadowRoot.scrollables.find((element) => element.className === "item-list");
  const oldEntityList = card.shadowRoot.scrollables.find((element) => element.className === "entity-list");
  const oldDetails = card.shadowRoot.details[0];
  assert.ok(oldNav);
  assert.ok(oldItemList);
  assert.ok(oldEntityList);
  assert.ok(oldDetails);

  oldNav.scrollLeft = 51;
  oldItemList.scrollTop = 63;
  oldEntityList.scrollTop = 27;
  oldDetails.open = true;

  await card.shadowRoot.tabButtons.find((button) => button.dataset.tab === "unavailable").fire("click");

  const newNav = card.shadowRoot.scrollables.find((element) => element.tagName === "NAV");
  const newItemList = card.shadowRoot.scrollables.find((element) => element.className === "item-list");
  const newEntityList = card.shadowRoot.scrollables.find((element) => element.className === "entity-list");
  const newDetails = card.shadowRoot.details[0];
  assert.notEqual(newNav, oldNav, "the redraw must replace the navigation node");
  assert.notEqual(newItemList, oldItemList, "the redraw must replace the summary list node");
  assert.notEqual(newEntityList, oldEntityList, "the redraw must replace the entity list node");
  assert.notEqual(newDetails, oldDetails, "the redraw must replace the details node");
  assert.equal(newNav.scrollLeft, 51);
  assert.equal(newItemList.scrollTop, 63);
  assert.equal(newEntityList.scrollTop, 27);
  assert.equal(newDetails.open, true);
});


test("coalesces repeated Home Assistant updates until nested scrolling settles", async () => {
  const card = createCard();
  const originalNav = card.shadowRoot.scrollables.find(element => element.tagName === "NAV");
  const originalHtml = card.shadowRoot.innerHTML;

  card.shadowRoot.dispatch("scroll");
  card.hass = {
    ...card._hass,
    states: {
      ...card._hass.states,
      "sensor.health_overview": {
        state: "healthy",
        attributes: { ...attributes, active_issues: 3 },
      },
    },
  };
  card.hass = {
    ...card._hass,
    states: {
      ...card._hass.states,
      "sensor.health_overview": {
        state: "healthy",
        attributes: { ...attributes, active_issues: 2 },
      },
    },
  };

  assert.equal(card.shadowRoot.innerHTML, originalHtml, "the visible DOM must remain unchanged during scrolling");
  assert.equal(card.shadowRoot.scrollables.find(element => element.tagName === "NAV"), originalNav);

  await new Promise(resolve => setTimeout(resolve, 950));

  assert.equal(card.shadowRoot.scrollables.find(element => element.tagName === "NAV"), originalNav,
    "a longer pause between iOS momentum-scroll bursts must not replace the visible DOM");
  card.shadowRoot.dispatch("scrollend");

  assert.notEqual(card.shadowRoot.scrollables.find(element => element.tagName === "NAV"), originalNav);
  assert.match(card.shadowRoot.innerHTML, /HEALTHY/);
  assert.match(card.shadowRoot.innerHTML, />2</);
});

test("coalesces Home Assistant updates during page scrolling too", async () => {
  const card = createCard();
  const originalHtml = card.shadowRoot.innerHTML;
  global.window.dispatch("scroll");

  card.hass = {
    ...card._hass,
    states: {
      ...card._hass.states,
      "sensor.health_overview": {
        state: "healthy",
        attributes: { ...attributes, active_issues: 1 },
      },
    },
  };

  assert.equal(card.shadowRoot.innerHTML, originalHtml);
  await new Promise(resolve => setTimeout(resolve, 230));
  assert.equal(card.shadowRoot.innerHTML, originalHtml,
    "page scrolling also remains stable through short momentum pauses");
  global.window.dispatch("scrollend");
  assert.notEqual(card.shadowRoot.innerHTML, originalHtml);
  assert.match(card.shadowRoot.innerHTML, />1</);
});


test("removes the page scroll listener and pending timer when disconnected", () => {
  const card = createCard();
  assert.equal(typeof global.window.listeners.scroll, "function");
  card._handleScroll();
  assert.notEqual(card._scrollEndTimer, null);

  card.disconnectedCallback();

  assert.equal(global.window.listeners.scroll, undefined);
  assert.equal(global.window.listeners.scrollend, undefined);
  assert.equal(card._scrollEndTimer, null);
  assert.equal(card._isScrolling, false);
  assert.equal(card._pendingHassRender, false);

  card.connectedCallback();
  assert.equal(typeof global.window.listeners.scroll, "function");
  card.disconnectedCallback();
});


test("avoids redundant page scroll restoration while a nested list is scrolling", () => {
  const card = createCard();
  const originalScrollTo = global.window.scrollTo;
  const originalScrollX = global.window.scrollX;
  const originalScrollY = global.window.scrollY;
  let calls = 0;
  global.window.scrollX = 12;
  global.window.scrollY = 640;
  global.window.scrollTo = () => { calls += 1; };

  card._restoreInteractionState({
    scrollPositions: {},
    detailsOpen: [],
    windowX: 12,
    windowY: 640,
  });

  assert.equal(calls, 0, "unchanged page coordinates must not trigger scrollTo");
  global.window.scrollTo = originalScrollTo;
  global.window.scrollX = originalScrollX;
  global.window.scrollY = originalScrollY;
});

test("uses isolated momentum scrolling and skips offscreen classification row rendering", () => {
  const card = createCard();
  card._tab = "unknown";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /-webkit-overflow-scrolling:touch/);
  assert.match(card.shadowRoot.innerHTML, /overscroll-behavior:contain/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /content-visibility:auto/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /contain:layout paint style/);
});


test("renders compact platform update states when diagnostic details overflow", () => {
  const card = createCard();
  const overview = card._hass.states["sensor.health_overview"];
  delete overview.attributes.platform_updates;
  overview.attributes.platform_update_states = {
    core: "off",
    supervisor: "off",
    operating_system: "off",
  };

  card._render();

  assert.match(card.shadowRoot.innerHTML, /<strong>core<\/strong><span>up to date<\/span>/);
  assert.match(card.shadowRoot.innerHTML, /<strong>supervisor<\/strong><span>up to date<\/span>/);
  assert.match(card.shadowRoot.innerHTML, /<strong>operating system<\/strong><span>up to date<\/span>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /not detected/);
});

test("normalizes detailed platform update objects and preserves missing detection", () => {
  const card = createCard();
  const detailedUpdates = {
    core: { entity_present: true, state: "off", update_available: false },
    supervisor: { entity_present: true, state: "on", update_available: true },
    operating_system: { entity_present: false, state: "missing", update_available: false },
  };
  card._hass.states["sensor.health_overview"].attributes.platform_updates = detailedUpdates;
  card._hass.states["sensor.diagnostic_details"].attributes.platform_updates = detailedUpdates;

  card._render();

  assert.match(card.shadowRoot.innerHTML, /<strong>core<\/strong><span>up to date<\/span>/);
  assert.match(card.shadowRoot.innerHTML, /<strong>supervisor<\/strong><span>update available<\/span>/);
  assert.match(card.shadowRoot.innerHTML, /<strong>operating system<\/strong><span>not detected<\/span>/);
});


test("unavailable view safely ignores malformed groups and entity lists", () => {
  const card = createCard();
  const attributes = card._hass.states["sensor.health_overview"].attributes;
  attributes.unavailable_investigation_groups = [
    null,
    "not-a-group",
    { group_id: "malformed", entity_ids: "sensor.not_an_array", evidence: "not-an-array" },
  ];
  card._hass.states["sensor.unavailable_details"].attributes.persistent_unavailable_entity_ids = [null, 42, "sensor.persistent"];
  attributes.missing_tracked_entity_ids = [null, 42, "sensor.missing"];
  card._tab = "unavailable";
  assert.doesNotThrow(() => card._render());
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("sensor.persistent"));
  assert.ok(html.includes("sensor.missing"));
  assert.ok(!html.includes("sensor.not_an_array"));
});

test("integrations view safely ignores malformed attention and summary collections", () => {
  const card = createCard();
  const attributes = card._hass.states["sensor.health_overview"].attributes;
  card._hass.states["sensor.integration_details"].attributes.integration_inventory = { attention_domains: [null, "mqtt", { domain: "zha" }] };
  card._hass.states["sensor.integration_details"].attributes.failed_config_entry_domains = null;
  card._hass.states["sensor.integration_details"].attributes.config_entry_states = "not-a-mapping";
  card._tab = "integrations";
  assert.doesNotThrow(() => card._render());
  const html = card.shadowRoot.innerHTML;
  assert.ok(html.includes("mqtt"));
  assert.ok(html.includes("zha"));
  assert.ok(html.includes("No failed integration domains reported."));
  assert.ok(html.includes("No integration state details available."));
});

test("investigations view safely ignores malformed records and list fields", () => {
  const card = createCard();
  const attributes = card._hass.states["sensor.health_overview"].attributes;
  card._hass.states["sensor.investigation_details"].attributes.unavailable_investigations = [
    null,
    "not-a-record",
    { title: "Malformed lists", entity_ids: "sensor.not_an_array", evidence: "not-an-array" },
  ];
  attributes.unavailable_investigation_status_counts = [];
  card._tab = "investigations";
  assert.doesNotThrow(() => card._render());
  assert.ok(card.shadowRoot.innerHTML.includes("Malformed lists"));
  assert.ok(!card.shadowRoot.innerHTML.includes("sensor.not_an_array"));
});

test("Repair History safely ignores malformed investigation records and status counts", () => {
  const card = createCard();
  const state = card._hass.states["sensor.repair_investigations"];
  state.attributes.investigations = [
    null,
    "not-a-record",
    { title: "Valid retained record", status: "in_progress", generation_count: 1 },
  ];
  state.attributes.status_counts = [];
  card._tab = "repair_history";
  assert.doesNotThrow(() => card._render());
  assert.ok(card.shadowRoot.innerHTML.includes("Valid retained record"));
  assert.ok(!card.shadowRoot.innerHTML.includes("not-a-record"));
});
