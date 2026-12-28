/* Home Assistant Health Manager Lovelace card */
const CARD_VERSION = "0.1.0-beta.28";
const DEFAULT_ENTITY = "sensor.health_overview";

class HomeAssistantHealthManagerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "overview";
    this._config = null;
    this._selectedUnknown = new Set();
    this._classificationSearch = "";
    this._classificationFilter = "all";
    this._classificationChoice = "actionable";
    this._classificationReason = "";
    this._classificationReview = false;
    this._classificationStatus = "";
    this._selectedClassificationReviews = new Set();
    this._classificationReviewConfirmation = false;
    this._classificationReviewStatus = "";
    this._isScrolling = false;
    this._pendingHassRender = false;
    this._scrollEndTimer = null;
    this._finishScrolling = () => {
      if (this._scrollEndTimer !== null) clearTimeout(this._scrollEndTimer);
      this._scrollEndTimer = null;
      if (!this._isScrolling) return;
      this._isScrolling = false;
      if (this._pendingHassRender) {
        this._pendingHassRender = false;
        this._render();
      }
    };
    this._handleScroll = () => {
      this._isScrolling = true;
      if (this._scrollEndTimer !== null) clearTimeout(this._scrollEndTimer);
      // Keep the DOM stable through iOS momentum-scroll pauses. The native
      // scrollend event below flushes immediately when momentum truly ends.
      this._scrollEndTimer = setTimeout(this._finishScrolling, 1800);
    };
    this.shadowRoot.addEventListener?.("scroll", this._handleScroll, true);
    this.shadowRoot.addEventListener?.("scrollend", this._finishScrolling, true);
    this._windowScrollListenerAttached = false;
  }

  connectedCallback() {
    if (this._windowScrollListenerAttached) return;
    window.addEventListener?.("scroll", this._handleScroll, { capture: true, passive: true });
    window.addEventListener?.("scrollend", this._finishScrolling, { capture: true, passive: true });
    this._windowScrollListenerAttached = true;
  }

  disconnectedCallback() {
    if (this._windowScrollListenerAttached) {
      window.removeEventListener?.("scroll", this._handleScroll, true);
      window.removeEventListener?.("scrollend", this._finishScrolling, true);
      this._windowScrollListenerAttached = false;
    }
    if (this._scrollEndTimer !== null) clearTimeout(this._scrollEndTimer);
    this._scrollEndTimer = null;
    this._isScrolling = false;
    this._pendingHassRender = false;
  }

  setConfig(config) {
    if (!config) {
      throw new Error("Card configuration is required.");
    }
    this._config = {
      title: "Home Assistant Health",
      entity: DEFAULT_ENTITY,
      history_entity: "sensor.unavailable_entity_history_events",
      repair_investigations_entity: "sensor.repair_investigations",
      report_verification_entity: "sensor.diagnostic_report_verification",
      ...config,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    // Home Assistant can publish many state updates while a user is scrolling.
    // Keep the current DOM alive until scrolling settles, then render the latest
    // state once rather than repeatedly replacing the list under the user's finger.
    if (this._isScrolling) {
      this._pendingHassRender = true;
      return;
    }
    this._render();
  }

  getCardSize() {
    return 7;
  }

  _captureInteractionState() {
    const scrollPositions = {};
    const scrollables = this.shadowRoot.querySelectorAll(
      "[data-preserve-scroll], nav, .classification-list, .item-list, .entity-list"
    );
    scrollables.forEach((element, index) => {
      const key = element.dataset?.preserveScroll || `${element.className || element.tagName || "list"}:${index}`;
      scrollPositions[key] = {
        top: element.scrollTop || 0,
        left: element.scrollLeft || 0,
      };
    });
    const detailsOpen = [...this.shadowRoot.querySelectorAll("details")].map(
      (element, index) => ({
        key: element.dataset?.detailsKey || null,
        index,
        open: Boolean(element.open),
      })
    );
    const activeElement = this.shadowRoot.activeElement;
    const searchFocused = activeElement?.matches?.("[data-classification-search]") === true;
    return {
      scrollPositions,
      detailsOpen,
      searchFocused,
      searchSelectionStart: searchFocused ? activeElement.selectionStart : null,
      searchSelectionEnd: searchFocused ? activeElement.selectionEnd : null,
      windowX: window.scrollX || 0,
      windowY: window.scrollY || 0,
    };
  }

  _restoreInteractionState(snapshot) {
    if (!snapshot) return;
    const scrollables = this.shadowRoot.querySelectorAll(
      "[data-preserve-scroll], nav, .classification-list, .item-list, .entity-list"
    );
    scrollables.forEach((element, index) => {
      const key = element.dataset?.preserveScroll || `${element.className || element.tagName || "list"}:${index}`;
      const position = snapshot.scrollPositions[key];
      if (position) {
        element.scrollTop = position.top;
        element.scrollLeft = position.left;
      }
    });
    const openByKey = new Map(
      snapshot.detailsOpen.filter(item => item.key).map(item => [item.key, item.open])
    );
    const openByIndex = new Map(
      snapshot.detailsOpen.filter(item => !item.key).map(item => [item.index, item.open])
    );
    this.shadowRoot.querySelectorAll("details").forEach((element, index) => {
      const key = element.dataset?.detailsKey;
      if (key && openByKey.has(key)) {
        element.open = openByKey.get(key);
      } else if (!key && openByIndex.has(index)) {
        element.open = openByIndex.get(index);
      }
    });
    if (snapshot.searchFocused) {
      const search = this.shadowRoot.querySelector?.("[data-classification-search]");
      search?.focus?.();
      if (search && snapshot.searchSelectionStart !== null) {
        search.setSelectionRange?.(snapshot.searchSelectionStart, snapshot.searchSelectionEnd);
      }
    }
    // Avoid redundant page scrolling: mobile Safari can interrupt nested
    // overflow momentum even when scrollTo receives the current coordinates.
    if (
      typeof window.scrollTo === "function" &&
      ((window.scrollX || 0) !== snapshot.windowX || (window.scrollY || 0) !== snapshot.windowY)
    ) {
      window.scrollTo(snapshot.windowX, snapshot.windowY);
    }
  }

  _state() {
    return this._hass?.states?.[this._config?.entity] || null;
  }

  _attributes() {
    const attributes = { ...(this._state()?.attributes || {}) };
    const detailEntities = this._config?.detail_entities || [
      "sensor.unavailable_details",
      "sensor.unknown_details",
      "sensor.integration_details",
      "sensor.investigation_details",
      "sensor.diagnostic_details",
    ];
    const overflowEntities = [];
    for (const entityId of detailEntities) {
      const detail = this._hass?.states?.[entityId]?.attributes;
      if (detail && typeof detail === "object") {
        if (detail.recorder_attribute_overflow) {
          overflowEntities.push({
            entityId,
            entityKey: detail.overflowed_entity_key || entityId,
            report: detail.full_details_report || null,
            preserved: detail.details_preserved_in_report === true,
            bytes: detail.original_attribute_bytes,
          });
        }
        Object.assign(attributes, detail);
      }
    }
    const reportEntity = this._config?.report_verification_entity || "sensor.diagnostic_report_verification";
    const reportState = this._hass?.states?.[reportEntity];
    if (reportState) {
      attributes.report_verification = {
        ...(reportState.attributes || {}),
        status: reportState.state || reportState.attributes?.status || "unknown",
      };
    }

    const pageEntities = Object.entries(this._hass?.states || {})
      .filter(([entityId, state]) =>
        entityId.includes("detail_page_") &&
        state?.attributes?.collection_key &&
        Array.isArray(state.attributes.records)
      )
      .sort((left, right) =>
        String(left[1].attributes.collection_key).localeCompare(String(right[1].attributes.collection_key)) ||
        Number(left[1].attributes.page || 0) - Number(right[1].attributes.page || 0)
      );

    const pagedCollections = new Set();
    for (const [, state] of pageEntities) {
      const page = state.attributes;
      const key = page.collection_key;
      if (!pagedCollections.has(key)) {
        attributes[key] = page.record_kind === "mapping" ? {} : [];
        pagedCollections.add(key);
      }
      if (page.record_kind === "mapping") {
        const merged = { ...(attributes[key] || {}) };
        for (const record of page.records) {
          if (record && Object.prototype.hasOwnProperty.call(record, "key")) {
            merged[record.key] = record.value;
          }
        }
        attributes[key] = merged;
      } else {
        attributes[key] = [
          ...(Array.isArray(attributes[key]) ? attributes[key] : []),
          ...page.records,
        ];
      }
    }

    attributes.recorder_attribute_overflow_entities = overflowEntities;
    attributes.recorder_detail_page_count = pageEntities.length;
    return attributes;
  }

  _esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }

  _number(value) {
    if (value === null || value === undefined || value === "") return "—";
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed.toLocaleString() : this._esc(value);
  }

  _date(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? this._esc(value) : date.toLocaleString();
  }

  _list(items, renderItem) {
    if (!Array.isArray(items) || items.length === 0) {
      return '<p class="muted">Nothing to report.</p>';
    }
    return '<div class="item-list">' + items.map(renderItem).join("") + "</div>";
  }

  _metric(label, value, detail = "") {
    return `<div class="metric"><div class="metric-value">${this._esc(this._number(value))}</div><div class="metric-label">${this._esc(label)}</div>${detail ? `<div class="metric-detail">${this._esc(detail)}</div>` : ""}</div>`;
  }

  _section(title, content, note = "") {
    return `<section><h3>${this._esc(title)}</h3>${note ? `<p class="muted">${this._esc(note)}</p>` : ""}${content}</section>`;
  }

  _tabs() {
    const tabs = [
      ["overview", "Overview"], ["unavailable", "Unavailable"],
      ["unknown", "Unknown"], ["integrations", "Integrations"],
      ["investigations", "Investigations"], ["repair_history", "Repair History"], ["history", "History"],
    ];
    return '<nav aria-label="Health views">' + tabs.map(([id, label]) =>
      `<button data-tab="${id}" class="${this._tab === id ? "active" : ""}" aria-pressed="${this._tab === id}">${label}</button>`
    ).join("") + "</nav>";
  }

  _overview(a, state) {
    const detailedUpdates = a.platform_updates && typeof a.platform_updates === "object" ? a.platform_updates : {};
    const compactUpdates = a.platform_update_states && typeof a.platform_update_states === "object" ? a.platform_update_states : {};
    const updates = { ...detailedUpdates };
    for (const [key, compactState] of Object.entries(compactUpdates)) {
      if (typeof compactState !== "string") continue;
      const detailed = updates[key];
      updates[key] = detailed && typeof detailed === "object"
        ? { ...detailed, state: detailed.state ?? compactState }
        : compactState;
    }
    const status = String(state.state || "unknown").replaceAll("_", " ");
    const coverage = a.collection_coverage?.coverage_percent;
    const coverageText = coverage == null ? "—" : `${coverage}%`;
    const report = a.report_verification || {};
    const reportStatus = report.status || "not_available";
    const reportExists = report.exists === true ? "Yes" : report.exists === false ? "No" : "Unknown";
    const reportReadable = report.readable === true ? "Yes" : report.readable === false ? "No" : "Unknown";
    return `
      <div class="status-row"><span class="status-dot ${status === "healthy" ? "good" : "attention"}"></span><div><strong>${this._esc(status.toUpperCase())}</strong><div class="muted">Last assessment: ${this._date(a.last_assessment)}</div></div></div>
      <div class="metrics">
        ${this._metric("Active issues", a.active_issues)}
        ${this._metric("Unavailable", a.unavailable_entity_count, `${this._number(a.persistent_unavailable_entity_count)} persistent`)}
        ${this._metric("Unknown", a.unknown_entity_count, `${this._number(a.actionable_unknown_entity_count)} actionable`)}
        ${this._metric("Failed integrations", a.failed_config_entry_count)}
        ${this._metric("Reviews due", a.classification_review_due_count)}
        ${this._metric("Diagnostic coverage", coverageText)}
      </div>
      ${this._section("Platform updates", `<div class="item-list">${Object.entries(updates).map(([key, item]) => { const rawState = typeof item === "string" ? item : item?.state; const label = item && typeof item === "object" ? (item.entity_present === false || rawState === "missing" ? "not detected" : item.update_available === true || rawState === "on" || rawState === "update_available" ? "update available" : rawState === "off" || rawState === "up_to_date" ? "up to date" : rawState || "unknown") : (rawState === "off" || rawState === "up_to_date" ? "up to date" : rawState === "on" || rawState === "update_available" ? "update available" : rawState === "missing" || !rawState ? "not detected" : rawState); return `<div class="item"><strong>${this._esc(key.replaceAll("_", " "))}</strong><span>${this._esc(label)}</span></div>`; }).join("") || '<p class="muted">No update information.</p>'}</div>`)}
      ${this._section("Diagnostic summary", `<div class="item-list"><div class="item"><strong>Compatibility</strong><span>${this._esc(a.compatibility_assessment?.overall_status || "not assessed")}</span></div><div class="item"><strong>Diagnostic trend</strong><span>${this._esc(a.diagnostic_trend?.overall_direction || "insufficient data")}</span></div><div class="item"><strong>Generated reports</strong><span>${this._number(a.report_count)}</span></div></div>`)}
      ${this._section("Diagnostic report verification", `<div class="item-list"><div class="item"><strong>Verification</strong><span>${this._esc(reportStatus.replaceAll("_", " "))}</span></div><div class="item"><strong>File exists</strong><span>${reportExists}</span></div><div class="item"><strong>Readable and complete</strong><span>${reportReadable}</span></div><div class="item"><strong>File size</strong><span>${report.size_bytes == null ? "—" : this._number(report.size_bytes) + " bytes"}</span></div><div class="item"><strong>Last modified</strong><span>${this._date(report.modified_at)}</span></div><div class="item"><strong>Report path</strong><span>${this._esc(report.path || "Not recorded")}</span></div></div>`, reportStatus === "verified" ? "The ZIP archive, required files, and diagnostic JSON were verified." : (report.error || "Report preservation is unconfirmed until verification succeeds."))}
    `;
  }

  _unavailable(a) {
    const groups = Array.isArray(a.unavailable_investigation_groups)
      ? a.unavailable_investigation_groups.filter(group => group && typeof group === "object" && !Array.isArray(group))
      : [];
    const missing = Array.isArray(a.missing_tracked_entity_ids)
      ? a.missing_tracked_entity_ids.filter(id => typeof id === "string")
      : [];
    const persistent = Array.isArray(a.persistent_unavailable_entity_ids)
      ? a.persistent_unavailable_entity_ids.filter(id => typeof id === "string")
      : [];
    const groupHtml = this._list(groups, (group) => `
      <article class="record">
        <div class="record-heading"><strong>${this._esc(group.title || group.group_id || "Unavailable group")}</strong><span class="pill">${this._esc(group.confidence || "unassessed")}</span></div>
        <div class="muted">${this._esc(group.group_type || "group")} · ${this._number(Array.isArray(group.entity_ids) ? group.entity_ids.length : 0)} entities · ${this._number(group.duration_minutes)} min</div>
        <div class="entity-list">${(Array.isArray(group.entity_ids) ? group.entity_ids : []).filter(id => typeof id === "string").map(id => `<code>${this._esc(id)}</code>`).join("")}</div>
        ${Array.isArray(group.evidence) && group.evidence.length ? `<details><summary>Association evidence</summary><ul>${group.evidence.map(e => `<li>${this._esc(typeof e === "string" ? e : JSON.stringify(e))}</li>`).join("")}</ul></details>` : ""}
        <p class="muted">Association evidence only; root cause is not confirmed.</p>
      </article>`);
    return `
      <div class="metrics">
        ${this._metric("Currently unavailable", a.unavailable_entity_count)}
        ${this._metric("Newly unavailable", a.newly_unavailable_entity_count)}
        ${this._metric("Persistent", a.persistent_unavailable_entity_count)}
        ${this._metric("Missing from registry", a.missing_tracked_entity_count)}
        ${this._metric("Investigation groups", a.unavailable_investigation_group_count)}
      </div>
      ${this._section("Related persistent groups", groupHtml, "Groups are evidence-based leads for review, not confirmed causes.")}
      ${this._section("Persistent entity IDs", this._list(persistent, id => `<div class="item"><code>${this._esc(id)}</code></div>`))}
      ${this._section("Missing tracked entities", this._list(missing, id => `<div class="item"><code>${this._esc(id)}</code></div>`), "Missing means no longer present in the entity registry; it is not automatically treated as recovery.")}
    `;
  }

  _savedClassificationMap(attributes = this._attributes()) {
    return new Map(
      (Array.isArray(attributes.entity_classification_records) ? attributes.entity_classification_records : [])
        .filter(record => record && typeof record.entity_id === "string")
        .map(record => [record.entity_id, record])
    );
  }

  _unclassifiedUnknownIds(attributes = this._attributes()) {
    const saved = this._savedClassificationMap(attributes);
    return Object.entries(this._hass?.states || {})
      .filter(([entityId, state]) =>
        entityId.split(".", 1)[0] !== "button" &&
        state?.state === "unknown" &&
        !saved.has(entityId)
      )
      .map(([entityId]) => entityId)
      .sort();
  }

  _classificationPanel(attributes = {}) {
    const unknown = Object.entries(this._hass?.states || {})
      .filter(([entityId, state]) => entityId.split(".", 1)[0] !== "button" && state?.state === "unknown")
      .sort((left, right) => left[0].localeCompare(right[0]));
    const savedClassifications = this._savedClassificationMap(attributes);
    const unclassifiedIds = new Set(this._unclassifiedUnknownIds(attributes));
    const unclassified = unknown.filter(([entityId]) => unclassifiedIds.has(entityId));
    const available = new Set(unclassified.map(([entityId]) => entityId));
    this._selectedUnknown = new Set([...this._selectedUnknown].filter(id => available.has(id)));
    const selected = [...this._selectedUnknown];
    const search = this._classificationSearch.trim().toLocaleLowerCase();
    const filteredUnknown = unknown.filter(([entityId, state]) => {
      const saved = savedClassifications.has(entityId);
      if (this._classificationFilter === "unclassified" && saved) return false;
      if (this._classificationFilter === "classified" && !saved) return false;
      if (!search) return true;
      const name = state.attributes?.friendly_name || entityId;
      return `${name} ${entityId}`.toLocaleLowerCase().includes(search);
    });
    const filteredUnclassified = filteredUnknown.filter(([entityId]) => unclassifiedIds.has(entityId));
    const filteredSelectedCount = filteredUnclassified.filter(([entityId]) => this._selectedUnknown.has(entityId)).length;
    const choices = [
      ["actionable", "Actionable — investigate"],
      ["expected", "Expected — documented limitation"],
      ["setup_in_progress", "Setup in progress"],
      ["seasonal", "Seasonal — review when active"],
    ];
    const entityRows = filteredUnknown.length ? filteredUnknown.map(([entityId, state]) => {
      const name = state.attributes?.friendly_name || entityId;
      const saved = savedClassifications.get(entityId);
      const classificationText = saved
        ? `Already classified: ${String(saved.classification || "saved").replaceAll("_", " ")} — ${saved.reason || "No reason recorded"}`
        : "Not yet classified";
      return `<label class="classification-entity"><input type="checkbox" data-classification-entity="${this._esc(entityId)}" ${saved ? "disabled" : ""} ${this._selectedUnknown.has(entityId) ? "checked" : ""}><span><strong>${this._esc(name)}</strong><small>${this._esc(entityId)}</small><small class="classification-existing ${saved ? "saved" : ""}">${this._esc(classificationText)}</small></span></label>`;
    }).join("") : '<p class="muted">No entities match the current search and filter.</p>';
    const review = this._classificationReview ? `
      <div class="classification-review">
        <strong>Review before saving</strong>
        <p>${selected.length} entity/entities will be classified as <strong>${this._esc(this._classificationChoice.replaceAll("_", " "))}</strong>.</p>
        <div class="entity-list">${selected.map(id => `<code>${this._esc(id)}</code>`).join("")}</div>
        <p>${this._esc(this._classificationReason)}</p>
        <button data-classification-save ${selected.length && this._classificationReason.trim() ? "" : "disabled"}>Confirm and save</button>
        <button data-classification-edit>Edit selection</button>
      </div>` : `
      <div class="classification-controls">
        <label>Classification<select data-classification-choice>${choices.map(([value,label]) => `<option value="${value}" ${this._classificationChoice === value ? "selected" : ""}>${this._esc(label)}</option>`).join("")}</select></label>
        <label>Reason<textarea data-classification-reason rows="3" placeholder="Explain why these entities have this classification">${this._esc(this._classificationReason)}</textarea></label>
        <button data-classification-review ${selected.length && this._classificationReason.trim() ? "" : "disabled"}>Review ${selected.length} selected</button>
      </div>`;
    return `
      <section class="classification-panel">
        <h3>Classify unknown entities</h3>
        <p class="muted">Select unclassified entities, choose a classification, and provide a reason. Existing classifications and reasons are shown below and are protected from bulk overwrite here. Nothing is saved until you confirm.</p>
        <div class="classification-list">
          <div class="classification-list-heading"><strong>Unknown (${unknown.length}) · Unclassified (${unclassified.length})</strong><span>${filteredUnknown.length} shown · ${selected.length} selected · ${filteredSelectedCount} shown selected</span><button data-classification-select-all>Select all ${filteredUnclassified.length} shown unclassified</button><button data-classification-clear>Clear all</button></div>
          <div class="classification-filters">
            <label>Search entities<input type="search" data-classification-search value="${this._esc(this._classificationSearch)}" placeholder="Friendly name or entity ID"></label>
            <label>Show<select data-classification-filter><option value="all" ${this._classificationFilter === "all" ? "selected" : ""}>All unknown</option><option value="unclassified" ${this._classificationFilter === "unclassified" ? "selected" : ""}>Unclassified</option><option value="classified" ${this._classificationFilter === "classified" ? "selected" : ""}>Already classified</option></select></label>
          </div>
          ${entityRows}
        </div>
        ${review}
        ${this._classificationStatus ? `<p class="classification-status" role="status">${this._esc(this._classificationStatus)}</p>` : ""}
      </section>`;
  }

  _classificationReviewItems(attributes = {}) {
    const saved = this._savedClassificationMap(attributes);
    const due = Array.isArray(attributes.classification_review_due_entities)
      ? attributes.classification_review_due_entities : [];
    return due.map(item => {
      const entityId = typeof item === "string" ? item : item?.entity_id;
      if (typeof entityId !== "string") return null;
      return {
        ...(saved.get(entityId) || {}),
        ...(typeof item === "object" && item ? item : {}),
        entity_id: entityId,
      };
    }).filter(Boolean);
  }

  _classificationReviewPanel(attributes = {}) {
    const due = this._classificationReviewItems(attributes);
    const dueById = new Map(due.map(item => [item.entity_id, item]));
    this._selectedClassificationReviews = new Set(
      [...this._selectedClassificationReviews].filter(id => dueById.has(id))
    );
    const selected = [...this._selectedClassificationReviews];
    const rows = due.map(item => {
      const id = item.entity_id;
      const friendlyName = this._hass?.states?.[id]?.attributes?.friendly_name || id;
      const classification = String(item.classification || "saved").replaceAll("_", " ");
      const reason = item.reason || item.review_reason || "No explanation recorded";
      return `<label class="classification-review-entity"><input type="checkbox" data-classification-review-entity="${this._esc(id)}" ${this._selectedClassificationReviews.has(id) ? "checked" : ""}><span><strong>${this._esc(friendlyName)}</strong><small>${this._esc(id)}</small><small>${this._esc(classification)} · ${this._esc(reason)}</small></span></label>`;
    }).join("") || '<p class="muted">No saved classifications currently need review.</p>';
    const preview = this._classificationReviewConfirmation ? `
      <div class="classification-review-confirmation">
        <strong>Confirm review</strong>
        <p>${selected.length} saved classification(s) will be marked as reviewed. Their classifications and reasons will not change.</p>
        <div class="entity-list">${selected.map(id => {
          const item = dueById.get(id);
          return `<div><code>${this._esc(id)}</code><small>${this._esc(item?.classification || "saved")} · ${this._esc(item?.reason || item?.review_reason || "No explanation recorded")}</small></div>`;
        }).join("")}</div>
        <button data-classification-review-confirm ${selected.length ? "" : "disabled"}>Confirm reviews</button>
        <button data-classification-review-edit>Edit selection</button>
      </div>` : `
      <div class="classification-review-controls">
        <button data-classification-review-select-all ${due.length ? "" : "disabled"}>Select all due</button>
        <button data-classification-review-clear ${selected.length ? "" : "disabled"}>Clear</button>
        <button data-classification-review-start ${selected.length ? "" : "disabled"}>Review ${selected.length} selected</button>
      </div>`;
    return `
      <section class="classification-review-panel">
        <h3>Review saved classifications</h3>
        <p class="muted">Confirm that existing classifications and explanations are still correct. This records a review date only; it does not change the classification or reason.</p>
        <div class="classification-review-list">${rows}</div>
        ${preview}
        ${this._classificationReviewStatus ? `<p class="classification-status" role="status">${this._esc(this._classificationReviewStatus)}</p>` : ""}
      </section>`;
  }

  _unknown(a) {
    const counts = a.entity_classification_counts || {};
    const domains = a.unknown_counts_by_domain || {};
    const due = a.classification_review_due_entities || [];
    return `
      <div class="metrics">
        ${this._metric("Raw unknown", a.unknown_entity_count)}
        ${this._metric("Actionable unknown", a.actionable_unknown_entity_count)}
        ${this._metric("Raw actionable unknown", a.raw_actionable_unknown_entity_count)}
        ${this._metric("Classified unknown", a.classified_unknown_entity_count)}
        ${this._metric("Reviews due", a.classification_review_due_count)}
      </div>
      ${this._section("Saved classification counts", `<div class="item-list">${Object.entries(counts).map(([key, value]) => `<div class="item"><strong>${this._esc(key.replaceAll("_", " "))}</strong><span>${this._number(value)}</span></div>`).join("") || '<p class="muted">No saved classification counts.</p>'}</div>`, "Raw unknown totals remain visible regardless of saved classifications.")}
      ${this._section("Unknown entities by domain", `<div class="item-list">${Object.entries(domains).sort((x,y) => Number(y[1])-Number(x[1])).map(([key, value]) => `<div class="item"><strong>${this._esc(key)}</strong><span>${this._number(value)}</span></div>`).join("") || '<p class="muted">No domain counts available.</p>'}</div>`)}
      ${this._classificationReviewPanel(a)}
      ${this._classificationPanel(a)}
    `;
  }

  _integrations(a) {
    const inventory = a.integration_inventory || {};
    const rawAttention = Array.isArray(inventory.attention_domains)
      ? inventory.attention_domains
      : a.integration_attention_domains;
    const attention = Array.isArray(rawAttention)
      ? rawAttention.filter(item => typeof item === "string" || (item && typeof item === "object" && !Array.isArray(item)))
      : [];
    const failed = a.failed_config_entry_domains && typeof a.failed_config_entry_domains === "object" && !Array.isArray(a.failed_config_entry_domains)
      ? a.failed_config_entry_domains : {};
    const states = a.config_entry_states && typeof a.config_entry_states === "object" && !Array.isArray(a.config_entry_states)
      ? a.config_entry_states : {};
    return `
      <div class="metrics">
        ${this._metric("Configured integrations", a.config_entry_count)}
        ${this._metric("Failed integrations", a.failed_config_entry_count)}
        ${this._metric("Attention domains", inventory.attention_domain_count ?? attention.length)}
        ${this._metric("Trend domains", a.integration_trend_summary?.active_attention_domain_count)}
      </div>
      ${this._section("Integration attention", this._list(attention, item => {
        const domain = typeof item === "string" ? item : (item.domain || item.name || JSON.stringify(item));
        return `<article class="record"><strong>${this._esc(domain)}</strong><div class="muted">${this._esc(typeof item === "string" ? "Needs review" : (item.reason || item.status || "Needs review"))}</div></article>`;
      }), "Attention is a triage correlation, not proof of a shared root cause.")}
      ${this._section("Failed integration domains", `<div class="item-list">${Object.entries(failed).map(([key, value]) => `<div class="item"><strong>${this._esc(key)}</strong><span>${this._esc(typeof value === "object" ? JSON.stringify(value) : value)}</span></div>`).join("") || '<p class="muted">No failed integration domains reported.</p>'}</div>`)}
      ${this._section("Integration states", `<div class="item-list">${Object.entries(states).map(([key, value]) => `<div class="item"><strong>${this._esc(key)}</strong><span>${this._esc(typeof value === "object" ? (value.state || JSON.stringify(value)) : value)}</span></div>`).join("") || '<p class="muted">No integration state details available.</p>'}</div>`)}
    `;
  }

  _investigations(a) {
    const records = Array.isArray(a.unavailable_investigations)
      ? a.unavailable_investigations.filter(item => item && typeof item === "object" && !Array.isArray(item))
      : [];
    const counts = a.unavailable_investigation_status_counts && typeof a.unavailable_investigation_status_counts === "object" && !Array.isArray(a.unavailable_investigation_status_counts)
      ? a.unavailable_investigation_status_counts : {};
    return `
      <div class="metrics">
        ${this._metric("Total", a.unavailable_investigation_count)}
        ${this._metric("Needs review", a.unavailable_investigations_needing_review)}
        ${this._metric("Investigating", a.unavailable_investigations_in_progress)}
        ${this._metric("Waiting", a.unavailable_investigations_waiting)}
        ${this._metric("Expected", a.unavailable_investigations_expected)}
        ${this._metric("Resolved", a.unavailable_investigations_resolved)}
      </div>
      ${this._section("Saved investigations", this._list(records, item => `
        <article class="record">
          <div class="record-heading"><strong>${this._esc(item.title || item.investigation_id)}</strong><span class="pill">${this._esc(item.status || "needs_review")}</span></div>
          <div class="muted">${this._esc(item.group_type || "manual")} · started ${this._date(item.outage_started_at || item.created_at)}</div>
          ${item.reason ? `<p>${this._esc(item.reason)}</p>` : ""}
          ${item.user_note ? `<p><strong>Note:</strong> ${this._esc(item.user_note)}</p>` : ""}
          ${Array.isArray(item.entity_ids) && item.entity_ids.length ? `<details><summary>${item.entity_ids.length} associated entities</summary><div class="entity-list">${item.entity_ids.filter(id => typeof id === "string").map(id => `<code>${this._esc(id)}</code>`).join("")}</div></details>` : ""}
          ${Array.isArray(item.evidence) && item.evidence.length ? `<details><summary>Evidence</summary><ul>${item.evidence.map(e => `<li>${this._esc(typeof e === "string" ? e : JSON.stringify(e))}</li>`).join("")}</ul></details>` : ""}
          <p class="muted">Status is a user-managed tracking label, not technical verification or entity suppression.</p>
        </article>`))}
      ${this._section("Status counts", `<div class="item-list">${Object.entries(counts).map(([key, value]) => `<div class="item"><strong>${this._esc(key.replaceAll("_", " "))}</strong><span>${this._number(value)}</span></div>`).join("") || '<p class="muted">No status counts.</p>'}</div>`)}
    `;
  }

  _repairHistory() {
    const entityId = this._config.repair_investigations_entity;
    const state = entityId ? this._hass?.states?.[entityId] : null;
    if (!state) {
      return '<ha-alert alert-type="warning">Repair investigation history is unavailable. Expected entity: ' +
        this._esc(entityId || "not configured") + '.</ha-alert>';
    }
    const attributes = state.attributes || {};
    const records = Array.isArray(attributes.investigations)
      ? attributes.investigations.filter(item => item && typeof item === "object" && !Array.isArray(item))
      : [];
    const counts = attributes.status_counts && typeof attributes.status_counts === "object" && !Array.isArray(attributes.status_counts)
      ? attributes.status_counts : {};
    const rows = Object.entries(counts).map(([key, value]) =>
      '<div class="item"><strong>' + this._esc(key.replaceAll("_", " ")) + '</strong><span>' + this._number(value) + '</span></div>'
    ).join("");
    const list = this._list(records, item => {
      const verification = item.prompt_verification && typeof item.prompt_verification === "object" ? item.prompt_verification : {};
      const exists = verification.exists === true ? "Yes" : verification.exists === false ? "No" : "Not reported";
      const readable = verification.readable === true ? "Yes" : verification.readable === false ? "No" : "Not reported";
      const file = verification.path || item.prompt_path;
      return '<article class="record">' +
        '<div class="record-heading"><strong>' + this._esc(item.title || item.plan_id || "Untitled investigation") + '</strong><span class="pill">' + this._esc(item.status || "unknown") + '</span></div>' +
        '<p class="muted">' + this._esc(String(item.severity || "unspecified").toUpperCase()) + ' severity · ' + this._number(item.generation_count) + ' prompt generations</p>' +
        '<div class="item-list">' +
        '<div class="item"><strong>Prompt verification</strong><span>' + this._esc(verification.status || "not reported") + '</span></div>' +
        '<div class="item"><strong>File exists</strong><span>' + exists + '</span></div>' +
        '<div class="item"><strong>Readable</strong><span>' + readable + '</span></div>' +
        '<div class="item"><strong>Last generated</strong><span>' + this._date(item.last_generated_at) + '</span></div>' +
        '<div class="item"><strong>First generated</strong><span>' + this._date(item.first_generated_at) + '</span></div></div>' +
        (item.plan_id ? '<p>Plan ID: <code>' + this._esc(item.plan_id) + '</code></p>' : '') +
        (file ? '<p>Prompt file: <code>' + this._esc(file) + '</code></p>' : '') +
        (verification.error ? '<p class="muted">' + this._esc(verification.error) + '</p>' : '') +
        '<p class="muted">Status is a user-managed tracking label. Prompt verification confirms file availability/readability, not that the underlying issue is fixed.</p></article>';
    });
    return '<div class="metrics">' +
      this._metric("Retained investigations", records.length) +
      this._metric("Retention limit", attributes.retained_limit) + '</div>' +
      this._section("Focused repair-prompt history", list,
        "These locally stored focused-prompt records are separate from unavailable-entity investigations. No repairs are executed.") +
      this._section("Status counts", '<div class="item-list">' + (rows || '<p class="muted">No status counts reported.</p>') + '</div>');
  }

  _history(a) {
    const historyState = this._config.history_entity ? this._hass?.states?.[this._config.history_entity] : null;
    const historyEvents = historyState?.attributes?.events;
    const overviewEvents = a.availability_observation_events;
    const useHistoryEvents = Array.isArray(historyEvents) && historyEvents.length > 0;
    const rawEvents = useHistoryEvents
      ? historyEvents
      : Array.isArray(overviewEvents)
        ? overviewEvents
        : Array.isArray(historyEvents)
          ? historyEvents
          : [];
    const events = rawEvents;
    const reportedEventCounts = [historyState?.state, a.availability_observation_event_count]
      .filter(value => value !== undefined && value !== null && value !== "")
      .map(Number)
      .filter(Number.isFinite);
    const eventCount = Math.max(events.length, ...reportedEventCounts);
    const explanations = {
      became_unavailable: "The entity changed to unavailable.",
      recovered: "The entity returned to an available state.",
      availability_changed_to_unknown: "The entity changed from unavailable to unknown; this is not confirmed recovery.",
      entity_missing: "The entity was absent from the latest Home Assistant entity snapshot. This is not treated as recovery.",
      entity_returned: "The entity appeared again in the latest Home Assistant entity snapshot.",
      source_changed: "The entity's source integration or device association changed.",
      investigation_started: "A user started tracking an unavailable-entity investigation.",
      investigation_status_needs_review: "The user marked this investigation as needing review.",
      investigation_status_investigating: "The user marked this investigation as in progress.",
      investigation_status_waiting: "The user marked this investigation as waiting; a reminder is scheduled.",
      investigation_status_resolved: "The user marked this investigation resolved for tracking; this does not verify that the underlying issue is fixed.",
      investigation_status_expected: "The user marked this investigation as expected for tracking; it does not suppress or classify the entities.",
    };
    const content = this._list(events.slice().reverse(), event => {
      const record = event && typeof event === "object" && !Array.isArray(event) ? event : {};
      const action = String(record.action || record.event_type || "Event");
      const label = action.replaceAll("_", " ");
      const ids = Array.isArray(record.entity_ids)
        ? record.entity_ids.filter(id => typeof id === "string" && id.trim())
        : [];
      if (!ids.length && typeof record.entity_id === "string" && record.entity_id.trim()) {
        ids.push(record.entity_id);
      }
      const timestamp = record.occurred_at || record.timestamp;
      const detailsKey = JSON.stringify([action, timestamp || "", ids]);
      return `<details class="record history-event" name="availability-history" data-details-key="${this._esc(detailsKey)}">
        <summary><div class="record-heading"><strong>${this._esc(label)}</strong><span class="muted">${this._date(timestamp)}</span></div></summary>
        <div class="history-event-details">
          <p>${this._esc(explanations[action] || "Availability history event recorded by Home Assistant Health Manager.")}</p>
          <div class="muted">Recorded: ${this._esc(timestamp || "—")}</div>
          <div class="muted">Affected entities (${this._number(ids.length)})</div>
          <div class="entity-list">${ids.length ? ids.map(id => `<code>${this._esc(id)}</code>`).join("") : '<span class="muted">No entity IDs recorded.</span>'}</div>
          ${record.note ? `<p>${this._esc(record.note)}</p>` : ""}
        </div>
      </details>`;
    });
    const totalRetained = Number(eventCount);
    const eventWindowHint = Number.isFinite(totalRetained) && totalRetained > events.length
      ? `Showing the ${events.length} most recent of ${this._number(totalRetained)} retained events. `
      : `Showing ${events.length} recent events. `;
    const historyHint = events.length
      ? `${eventWindowHint}Tap an event to view its details. A missing entity is not automatically treated as recovered.`
      : Number.isFinite(totalRetained) && totalRetained > 0
        ? `The integration reports ${this._number(totalRetained)} retained events, but no event records are available from the configured sources. Check the dedicated History sensor's events attribute and the Health Overview fallback. A missing entity is not automatically treated as recovered.`
        : historyState
          ? "No retained availability events are currently available. A missing entity is not automatically treated as recovered."
          : "No events are available from the Health Overview data. If the dedicated Unavailable Entity History Events sensor has a different entity ID on your installation, set history_entity to that ID. A missing entity is not automatically treated as recovered.";
    return `<div class="muted">Total retained events: ${this._number(eventCount)}</div>` +
      this._section("Recent history", content, historyHint);
  }

  _render() {
    if (!this.shadowRoot || !this._config) return;
    const state = this._state();
    const attrs = this._attributes();
    const overflow = attrs.recorder_attribute_overflow_entities || [];
    const verification = attrs.report_verification || {};
    const overflowGroups = new Map();
    for (const item of overflow) {
      let message;
      let reportPath = "";
      if (item.preserved) {
        message = "full details are preserved in the verified diagnostic report";
        reportPath = item.report || "";
      } else if (verification.exists === true) {
        message = `a report file exists, but verification failed (${verification.status || "unknown"}); preservation is unconfirmed`;
        reportPath = verification.path || item.report || "";
      } else if (verification.status === "invalid_path") {
        message = "the recorded report path is invalid; preservation is unconfirmed";
      } else if (verification.status === "missing" || verification.exists === false) {
        message = "the recorded report file is missing; preservation is unconfirmed";
        reportPath = verification.path || item.report || "";
      } else {
        message = "report verification is unavailable; preservation is unconfirmed";
        reportPath = item.report || "";
      }
      const key = JSON.stringify([message, reportPath]);
      if (!overflowGroups.has(key)) {
        overflowGroups.set(key, { message, reportPath, entities: new Set() });
      }
      overflowGroups.get(key).entities.add(item.entityKey);
    }
    const overflowNotice = overflowGroups.size
      ? '<ha-alert alert-type="warning">' +
        'Some detailed attributes exceeded Home Assistant Recorder’s safe size. ' +
        [...overflowGroups.values()].map((group) =>
          this._esc([...group.entities].join(", ")) + ' — ' +
          this._esc(group.message) +
          (group.reportPath ? ': ' + this._esc(group.reportPath) : "")
        ).join('<br>') +
        '</ha-alert>'
      : '';
    const body = !this._hass
      ? '<p class="muted">Waiting for Home Assistant…</p>'
      : !state
        ? `<ha-alert alert-type="warning">Entity not found: ${this._esc(this._config.entity)}</ha-alert>`
        : ({
          overview: () => this._overview(attrs, state),
          unavailable: () => this._unavailable(attrs),
          unknown: () => this._unknown(attrs),
          integrations: () => this._integrations(attrs),
          investigations: () => this._investigations(attrs),
          repair_history: () => this._repairHistory(),
          history: () => this._history(attrs),
        }[this._tab] || (() => this._overview(attrs, state)))();

    const interactionState = this._captureInteractionState();
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color);font-family:var(--paper-font-body1_-_font-family, sans-serif)}
        ha-card{padding:16px;overflow:hidden}
        header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
        h2{font-size:1.15rem;font-weight:600;margin:0}
        .version{font-size:11px;color:var(--secondary-text-color)}
        nav{display:flex;gap:6px;overflow-x:auto;padding:2px 0 12px;border-bottom:1px solid var(--divider-color)}
        button{border:0;border-radius:18px;padding:8px 12px;background:var(--secondary-background-color);color:var(--primary-text-color);white-space:nowrap;font:inherit;cursor:pointer}
        button.active{background:var(--primary-color);color:var(--text-primary-color,#fff)}
        .content{padding-top:14px}
        .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;margin:12px 0}
        .metric{background:var(--secondary-background-color);border-radius:10px;padding:12px;min-width:0}
        .metric-value{font-size:1.5rem;font-weight:650;line-height:1.3;overflow-wrap:anywhere}
        .metric-label{font-size:.82rem;color:var(--secondary-text-color)}
        .metric-detail,.muted{font-size:.8rem;color:var(--secondary-text-color)}
        .metric-detail{margin-top:4px}
        section{margin-top:18px}
        h3{font-size:1rem;font-weight:600;margin:0 0 8px}
        .status-row{display:flex;align-items:center;gap:10px;padding:8px 0}
        .status-dot{width:11px;height:11px;border-radius:50%;background:var(--warning-color)}
        .status-dot.good{background:var(--success-color)}
        .item-list{display:grid;gap:6px}
        .item{display:flex;justify-content:space-between;gap:12px;padding:9px 10px;border-radius:8px;background:var(--secondary-background-color);align-items:start}.item span{overflow-wrap:anywhere;text-align:right;min-width:0}
        .record{border:1px solid var(--divider-color);border-radius:10px;padding:12px}
        .record-heading{display:flex;justify-content:space-between;gap:10px;align-items:center}
        .pill{border-radius:20px;background:var(--secondary-background-color);padding:4px 8px;font-size:.75rem;white-space:nowrap}
        .entity-list{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
        .classification-panel{border:1px solid var(--divider-color);border-radius:12px;padding:12px;margin-top:18px}
        .classification-list{max-height:320px;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border:1px solid var(--divider-color);border-radius:8px;margin:10px 0}
        .classification-list-heading{position:sticky;top:0;background:var(--card-background-color);padding:9px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
        .classification-filters{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:8px;padding:0 9px 9px}
        .classification-filters label{display:grid;gap:5px;font-size:.82rem;color:var(--secondary-text-color);min-width:0}
        .classification-filters input,.classification-filters select{box-sizing:border-box;width:100%;min-width:0;padding:9px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
        .classification-entity{display:flex;gap:10px;align-items:flex-start;padding:10px;border-top:1px solid var(--divider-color);cursor:pointer}
        .classification-entity input{width:20px;height:20px;flex:0 0 auto;margin-top:2px}
        .classification-entity span{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
        .classification-entity small{color:var(--secondary-text-color);overflow-wrap:anywhere}
        .classification-controls{display:grid;gap:12px}
        .classification-controls label{display:grid;gap:6px;font-size:.9rem}
        .classification-controls select,.classification-controls textarea{box-sizing:border-box;width:100%;padding:10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
        .classification-controls button,.classification-review button,.classification-list-heading button{min-height:40px}
        .classification-review{border:1px solid var(--divider-color);border-radius:8px;padding:10px;margin-top:12px}
        .classification-status{padding:8px;border-radius:8px;background:var(--secondary-background-color);overflow-wrap:anywhere}
        .classification-review-panel{border:1px solid var(--divider-color);border-radius:12px;padding:12px;margin-top:18px}
        .classification-review-list{max-height:280px;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border:1px solid var(--divider-color);border-radius:8px;margin:10px 0}
        .classification-review-entity{display:flex;gap:10px;align-items:flex-start;padding:10px;border-top:1px solid var(--divider-color);cursor:pointer}
        .classification-review-entity input{width:20px;height:20px;flex:0 0 auto;margin-top:2px}
        .classification-review-entity span{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
        .classification-review-entity small,.classification-review-confirmation small{color:var(--secondary-text-color);overflow-wrap:anywhere;display:block}
        .classification-review-controls{display:flex;gap:8px;flex-wrap:wrap}
        .classification-review-controls button,.classification-review-confirmation button{min-height:40px}
        .classification-review-confirmation{border:1px solid var(--divider-color);border-radius:8px;padding:10px;margin-top:12px}
        .classification-review-confirmation .entity-list>div{min-width:100%;overflow-wrap:anywhere}

        code{font-size:.78rem;overflow-wrap:anywhere;background:var(--secondary-background-color);padding:3px 5px;border-radius:4px}
        details{margin-top:9px} summary{cursor:pointer;color:var(--primary-color)}
        ul{padding-left:20px} li{margin:5px 0}
        @media(max-width:420px){ha-card{padding:12px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.metric{padding:10px}}
      </style>
      <ha-card>
        <header><h2>${this._esc(this._config.title)}</h2><span class="version">${CARD_VERSION}</span></header>
        ${this._tabs()}
        <div class="content">${overflowNotice}${body}</div>
      </ha-card>
    `;
    this._restoreInteractionState(interactionState);
    this.shadowRoot.querySelectorAll("input[data-classification-entity]").forEach(input => {
      input.addEventListener("change", () => {
        if (input.checked) this._selectedUnknown.add(input.dataset.classificationEntity);
        else this._selectedUnknown.delete(input.dataset.classificationEntity);
        this._classificationReview = false;
        this._render();
      });
    });
    this.shadowRoot.querySelector?.("[data-classification-search]")?.addEventListener("input", event => {
      this._classificationSearch = event.target.value;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-filter]")?.addEventListener("change", event => {
      this._classificationFilter = event.target.value;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-select-all]")?.addEventListener("click", () => {
      const attributes = this._attributes();
      const saved = this._savedClassificationMap(attributes);
      const search = this._classificationSearch.trim().toLocaleLowerCase();
      for (const [entityId, state] of Object.entries(this._hass?.states || {})) {
        if (entityId.split(".", 1)[0] === "button" || state?.state !== "unknown" || saved.has(entityId)) continue;
        if (this._classificationFilter === "classified") continue;
        if (search) {
          const name = state.attributes?.friendly_name || entityId;
          if (!`${name} ${entityId}`.toLocaleLowerCase().includes(search)) continue;
        }
        this._selectedUnknown.add(entityId);
      }
      this._classificationReview = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-clear]")?.addEventListener("click", () => {
      this._selectedUnknown.clear();
      this._classificationReview = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-choice]")?.addEventListener("change", event => {
      this._classificationChoice = event.target.value;
    });
    this.shadowRoot.querySelector?.("[data-classification-reason]")?.addEventListener("input", event => {
      this._classificationReason = event.target.value;
      const reviewButton = this.shadowRoot.querySelector?.("[data-classification-review]");
      if (reviewButton) reviewButton.disabled = !this._selectedUnknown.size || !this._classificationReason.trim();
    });
    this.shadowRoot.querySelector?.("[data-classification-review]")?.addEventListener("click", () => {
      this._classificationReview = true;
      this._classificationStatus = "";
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-edit]")?.addEventListener("click", () => {
      this._classificationReview = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-save]")?.addEventListener("click", async () => {
      const unclassifiedIds = new Set(this._unclassifiedUnknownIds());
      const ids = [...this._selectedUnknown].filter(id => unclassifiedIds.has(id));
      if (!ids.length || !this._classificationReason.trim()) return;
      const saveButton = this.shadowRoot.querySelector?.("[data-classification-save]");
      if (saveButton) saveButton.disabled = true;
      try {
        await this._hass.callService("home_assistant_health_manager", "set_entity_classification", {
          entity_ids: ids,
          classification: this._classificationChoice,
          reason: this._classificationReason.trim(),
        });
        this._classificationStatus = `Successfully saved classification for ${ids.length} entities in one bulk operation. Home Assistant is updating the summary.`;
        this._selectedUnknown.clear();
        this._classificationReview = false;
      } catch (error) {
        this._classificationStatus = `Save failed; no success was reported. ${error?.message || "Check the Home Assistant service error and try again."}`;
        this._classificationReview = true;
      }
      this._render();
    });
    this.shadowRoot.querySelectorAll("input[data-classification-review-entity]").forEach(input => {
      input.addEventListener("change", () => {
        if (input.checked) this._selectedClassificationReviews.add(input.dataset.classificationReviewEntity);
        else this._selectedClassificationReviews.delete(input.dataset.classificationReviewEntity);
        this._classificationReviewConfirmation = false;
        this._render();
      });
    });
    this.shadowRoot.querySelector?.("[data-classification-review-select-all]")?.addEventListener("click", () => {
      for (const item of this._classificationReviewItems(this._attributes())) {
        this._selectedClassificationReviews.add(item.entity_id);
      }
      this._classificationReviewConfirmation = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-review-clear]")?.addEventListener("click", () => {
      this._selectedClassificationReviews.clear();
      this._classificationReviewConfirmation = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-review-start]")?.addEventListener("click", () => {
      this._classificationReviewConfirmation = true;
      this._classificationReviewStatus = "";
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-review-edit]")?.addEventListener("click", () => {
      this._classificationReviewConfirmation = false;
      this._render();
    });
    this.shadowRoot.querySelector?.("[data-classification-review-confirm]")?.addEventListener("click", async () => {
      const dueIds = new Set(this._classificationReviewItems(this._attributes()).map(item => item.entity_id));
      const ids = [...this._selectedClassificationReviews].filter(id => dueIds.has(id));
      if (!ids.length) return;
      const confirmButton = this.shadowRoot.querySelector?.("[data-classification-review-confirm]");
      if (confirmButton) confirmButton.disabled = true;
      try {
        await this._hass.callService("home_assistant_health_manager", "review_entity_classifications", {
          entity_ids: ids,
        });
        this._classificationReviewStatus = `Successfully confirmed review of ${ids.length} ${ids.length === 1 ? "classification" : "classifications"}. Home Assistant is updating the review summary.`;
        this._selectedClassificationReviews.clear();
        this._classificationReviewConfirmation = false;
      } catch (error) {
        this._classificationReviewStatus = `Review failed; no success was reported. ${error?.message || "Check the Home Assistant service error and try again."}`;
        this._classificationReviewConfirmation = true;
      }
      this._render();
    });
    this.shadowRoot.querySelectorAll("button[data-tab]").forEach(button => {
      button.addEventListener("click", () => {
        this._tab = button.dataset.tab;
        this._render();
      });
    });
  }
}

customElements.define("home-assistant-health-manager-card", HomeAssistantHealthManagerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "home-assistant-health-manager-card",
  name: "Home Assistant Health Manager Card",
  description: "At-a-glance health overview, unavailable entities, classifications, integrations, investigations, and history.",
  preview: true,
});
