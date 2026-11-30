(function () {
  "use strict";

  const roles = window.INTERVIEW_ROLES || [{
    id: "senior-manager",
    label: "Senior Manager",
    title: "Senior Manager",
    positioning: "Communication + learning + measurement",
    theme: "senior-manager",
    data: window.INTERVIEW_DATA,
  }];
  let data = roles[0].data;
  const CUE_STORAGE_KEY = "interviewGuideDeliveryCues";
  const ROLE_STORAGE_KEY = "interviewGuideRole";
  const state = {
    selectedId: data.items[0].id,
    roleId: roles[0].id,
    query: "",
    activeTab: "main-answer",
    focusedNavIndex: 0,
    showCues: false,
    mapQueries: {},
  };

  const elements = {
    body: document.body,
    nav: document.getElementById("question-nav"),
    search: document.getElementById("question-search"),
    clearSearch: document.getElementById("clear-search"),
    resultCount: document.getElementById("result-count"),
    roleSelect: document.getElementById("role-select"),
    roleTitle: document.getElementById("role-title"),
    rolePositioning: document.getElementById("role-positioning"),
    title: document.getElementById("question-title"),
    meta: document.getElementById("question-meta"),
    competency: document.getElementById("question-competency"),
    points: document.getElementById("talking-points"),
    script: document.getElementById("full-script"),
    optionalNotes: document.getElementById("optional-notes"),
    followUps: document.getElementById("follow-up-list"),
    coachNote: document.getElementById("coach-note"),
    coachNoteBox: document.querySelector(".coach-note"),
    answerTabs: document.getElementById("answer-tabs"),
    guidePage: document.getElementById("guide-page"),
    answerHeading: document.querySelector(".answer-heading"),
    answerPanel: document.getElementById("answer-panel"),
    questionsMapButton: document.getElementById("questions-map-button"),
    cueToggle: document.getElementById("cue-toggle"),
    copyButton: document.getElementById("copy-button"),
    focusToggle: document.getElementById("focus-toggle"),
    menuToggle: document.getElementById("menu-toggle"),
    backdrop: document.getElementById("backdrop"),
    toast: document.getElementById("toast"),
    tabs: Array.from(document.querySelectorAll(".tab")),
    panels: Array.from(document.querySelectorAll(".tab-panel")),
  };

  function rankedResults(query) {
    return window.InterviewSearch.rank(data.items, query, Object.fromEntries(data.groups.map((group) => [group.id, group.label])));
  }

  function visibleQuestions() {
    return state.query.trim() ? rankedResults(state.query).map((result) => result.item) : data.items;
  }

  function getSelected() {
    return data.items.find((question) => question.id === state.selectedId) || data.items[0];
  }

  function getCurrentRole() {
    return roles.find((role) => role.id === state.roleId) || roles[0];
  }

  function renderNavigation() {
    const visible = visibleQuestions();
    const visibleIds = new Set(visible.map((question) => question.id));

    if (visible.length && !visibleIds.has(state.selectedId)) {
      state.selectedId = visible[0].id;
      renderAnswer();
    }

    elements.resultCount.textContent = state.query
      ? `${visible.length} closest answer${visible.length === 1 ? "" : "s"}`
      : `${data.items.filter((item) => item.type === "question").length} questions + ${data.items.filter((item) => item.type === "guide").length} guide pages`;
    elements.clearSearch.hidden = !state.query;

    if (!visible.length) {
      elements.nav.innerHTML = '<p class="no-results">No matching questions. Try a story name, competency, metric, or keyword.</p>';
      return;
    }

    const orderedGroups = [...data.groups];
    if (state.query.trim()) orderedGroups.sort((a, b) => {
      const first = (id) => { const index = visible.findIndex((item) => item.group === id); return index < 0 ? Infinity : index; };
      return first(a.id) - first(b.id);
    });
    elements.nav.innerHTML = orderedGroups.map((group) => {
      const groupQuestions = visible.filter((question) => question.group === group.id);
      if (!groupQuestions.length) return "";

      const items = groupQuestions.map((question) => {
        const active = question.id === state.selectedId;
        const marker = question.type === "guide"
          ? guideIcon(question.navIcon)
          : escapeHtml(String(question.number).padStart(2, "0"));
        return `
          <button class="question-button${active ? " active" : ""}" type="button" data-question-id="${question.id}" aria-current="${active ? "true" : "false"}">
            <span class="question-number${question.type === "guide" ? " guide-icon" : ""}">${marker}</span>
            <span class="question-label">${escapeHtml(question.title || question.question)}</span>
          </button>
        `;
      }).join("");

      return `
        <section class="question-group" data-group-id="${group.id}">
          <button class="group-toggle" type="button" aria-expanded="true">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
            <span>${escapeHtml(group.label)}</span>
            <span class="group-count">${groupQuestions.length}</span>
          </button>
          <div class="group-items">${items}</div>
        </section>
      `;
    }).join("");

    bindNavigation();
  }

  function renderRoleSelector() {
    if (!elements.roleSelect) return;
    elements.roleSelect.innerHTML = roles.map((role) => `
      <option value="${escapeAttribute(role.id)}">${escapeHtml(role.label)}</option>
    `).join("");
    elements.roleSelect.value = state.roleId;
    updateRoleChrome();
  }

  function updateRoleChrome() {
    const role = getCurrentRole();
    elements.body.dataset.role = role.theme || role.id;
    if (elements.roleTitle) {
      elements.roleTitle.textContent = role.title || role.label;
    }
    if (elements.rolePositioning) {
      elements.rolePositioning.textContent = role.positioning || "";
    }
  }

  function selectRole(roleId, preferredId) {
    const role = roles.find((item) => item.id === roleId) || roles[0];
    state.roleId = role.id;
    data = role.data;
    state.selectedId = preferredId && data.items.some((item) => item.id === preferredId)
      ? preferredId
      : data.items[0].id;
    state.query = "";
    elements.search.value = "";
    storeRolePreference();
    if (elements.roleSelect) {
      elements.roleSelect.value = state.roleId;
    }
    updateRoleChrome();
    activateTab(state.activeTab);
    renderAnswer();
  }

  function renderAnswer() {
    const question = getSelected();
    const group = data.groups.find((item) => item.id === question.group);
    elements.answerPanel.classList.remove("wide-guide-panel", "framework-guide-panel", "question-map-guide-panel");

    if (question.type === "guide") {
      renderGuidePage(question, group);
      history.replaceState(null, "", `#${question.id}`);
      renderNavigation();
      return;
    }

    elements.answerHeading.hidden = false;
    elements.answerTabs.hidden = false;
    elements.coachNoteBox.hidden = false;
    elements.cueToggle.hidden = false;
    elements.guidePage.hidden = true;
    activateTab(state.activeTab);
    elements.meta.textContent = `Question ${String(question.number).padStart(2, "0")} · ${group.label}`;
    elements.title.textContent = question.question;
    elements.competency.textContent = question.competency;
    elements.points.innerHTML = question.points.map(renderTalkingPoint).join("");
    elements.script.innerHTML = renderScript(question.script);
    renderOptionalNotes(question.optionalNotes || []);
    elements.followUps.innerHTML = question.followUps.map((followUp, index) => `
      <div class="follow-up-card">
        <div class="follow-up-heading">
          <span class="follow-up-number">${String(index + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(followUp.question)}</h3>
        </div>
        <ul>${followUp.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>
      </div>
    `).join("");
    elements.coachNote.textContent = question.note;

    history.replaceState(null, "", `#${question.id}`);
    renderNavigation();
  }

  function renderGuidePage(page, group) {
    const isFrameworkPage = page.id.includes("framework");
    const isQuestionMapPage = page.id.includes("questions-map");
    const isProjectsPage = page.id.includes("projects");
    const isMeasurementPage = page.id.includes("measurement");
    elements.answerPanel.classList.toggle("wide-guide-panel", isFrameworkPage || isQuestionMapPage || isProjectsPage || isMeasurementPage);
    elements.answerPanel.classList.toggle("framework-guide-panel", isFrameworkPage);
    elements.answerPanel.classList.toggle("question-map-guide-panel", isQuestionMapPage);
    elements.answerHeading.hidden = true;
    elements.answerTabs.hidden = true;
    elements.coachNoteBox.hidden = true;
    elements.cueToggle.hidden = true;
    elements.guidePage.hidden = false;
    elements.panels.forEach((panel) => {
      panel.hidden = true;
      panel.classList.remove("active");
    });
    elements.guidePage.innerHTML = page.html;
    if (isQuestionMapPage) initializeMapSearch();
  }

  function initializeMapSearch() {
    const grid = elements.guidePage.querySelector(".question-map-grid");
    if (!grid) return;
    grid.insertAdjacentHTML("beforebegin", `
      <div class="map-search-tools">
        <label for="map-search">Find an answer</label>
        <div class="map-search-row">
          <input id="map-search" type="search" placeholder="Type their question or a few keywords — typos are OK" autocomplete="off" aria-describedby="map-search-help map-search-status">
          <button id="map-search-clear" class="button secondary" type="button" hidden>Clear</button>
        </div>
        <p id="map-search-help">Closest matches first. Try “stakeholder pushes back” or “juggle deadlines”. Enter opens the best match.</p>
        <p id="map-search-status" role="status" aria-live="polite"></p>
      </div>
      <p id="map-search-empty" class="map-search-empty" hidden>No matching answers. Try a broader topic or a story name.</p>
    `);
    const input = elements.guidePage.querySelector("#map-search");
    const clear = elements.guidePage.querySelector("#map-search-clear");
    const status = elements.guidePage.querySelector("#map-search-status");
    const empty = elements.guidePage.querySelector("#map-search-empty");
    const groups = Array.from(grid.querySelectorAll(".question-map-group"));
    const entries = Array.from(grid.querySelectorAll("[data-question-link]")).map((link) => {
      const item = data.items.find((question) => question.id === link.dataset.questionLink);
      if (item) {
        link.title = item.question;
        if (item.mapLabel) link.querySelector("b").textContent = item.mapLabel;
      }
      return { link, item, container: link.parentElement };
    });
    let bestMatch;
    function filterMap() {
      const searching = Boolean(input.value.trim());
      const ranked = rankedResults(input.value);
      const scores = new Map(ranked.map(({ item, score }, index) => [item.id, { score, index }]));
      state.mapQueries[state.roleId] = input.value;
      let count = 0;
      entries.forEach(({ link, item }) => {
        link.hidden = searching && !scores.has(item?.id);
        if (!link.hidden) count += 1;
      });
      // Reorder within each bucket, then put the bucket with the best answer first.
      const ordered = [...entries].sort((a, b) => searching
        ? (scores.get(a.item?.id)?.index ?? Infinity) - (scores.get(b.item?.id)?.index ?? Infinity)
        : a.item.number - b.item.number);
      ordered.forEach(({ link, container }) => container.append(link));
      bestMatch = searching ? entries.find(({ item }) => item?.id === ranked[0]?.item.id) : entries[0];
      let buckets = 0;
      const orderedGroups = [...groups];
      if (searching) orderedGroups.sort((a, b) => {
        const firstRank = (group) => Math.min(...Array.from(group.querySelectorAll("[data-question-link]")).map((link) => scores.get(link.dataset.questionLink)?.index ?? Infinity));
        return firstRank(a) - firstRank(b);
      });
      orderedGroups.forEach((group) => {
        group.hidden = !Array.from(group.querySelectorAll("[data-question-link]")).some((link) => !link.hidden);
        if (!group.hidden) buckets += 1;
        grid.append(group);
      });
      clear.hidden = !input.value;
      empty.hidden = count > 0;
      status.textContent = `${count} ${searching ? "closest " : ""}answer${count === 1 ? "" : "s"} in ${buckets} bucket${buckets === 1 ? "" : "s"}${searching && bestMatch ? ` · Best match: ${bestMatch.link.querySelector("b").textContent}` : ""}`;
    }
    input.value = state.mapQueries[state.roleId] || "";
    input.addEventListener("input", filterMap);
    clear.addEventListener("click", () => { input.value = ""; filterMap(); input.focus(); });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        input.value = "";
        filterMap();
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (bestMatch) selectQuestion(bestMatch.link.dataset.questionLink);
      }
    });
    filterMap();
  }

  function renderOptionalNotes(notes) {
    elements.optionalNotes.hidden = !notes.length;
    elements.optionalNotes.innerHTML = notes.map((note) => `
      <aside class="optional-note-card">
        <p class="optional-note-label">${escapeHtml(note.label || "If probed")}</p>
        <div class="optional-note-script">${renderOptionalNoteText(note.text)}</div>
      </aside>
    `).join("");
  }

  function renderOptionalNoteText(text) {
    return text
      .split(/\n\n+/)
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  }

  function bindNavigation() {
    elements.nav.querySelectorAll(".group-toggle").forEach((button) => {
      button.addEventListener("click", () => {
        const group = button.closest(".question-group");
        const collapsed = group.classList.toggle("collapsed");
        button.setAttribute("aria-expanded", String(!collapsed));
      });
    });

    elements.nav.querySelectorAll(".question-button").forEach((button) => {
      button.addEventListener("click", () => {
        selectQuestion(button.dataset.questionId);
      });
    });

  }

  function selectQuestion(id) {
    state.selectedId = id;
    renderAnswer();
    closeMobileMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderTalkingPoint(point) {
    const text = String(point);
    const match = text.match(/^([^:–-]{2,32})\s[-:–]\s(.+)$/);
    if (!match) {
      return `<li><span class="point-content">${escapeHtml(text)}</span></li>`;
    }
    const phrases = match[2].split("|").map((item) => item.trim()).filter(Boolean);
    const content = phrases.length > 1
      ? `<ul class="point-phrase-list">${phrases.map((phrase) => `<li>${escapeHtml(phrase)}</li>`).join("")}</ul>`
      : `<span class="point-content">${escapeHtml(match[2])}</span>`;

    return `
      <li class="structured-point">
        <span class="point-label">${escapeHtml(match[1])}</span>
        ${content}
      </li>
    `;
  }

  function selectQuestionsMap() {
    const questionsMap = data.items.find((item) => item.type === "guide" && item.title === "Questions map");
    selectQuestion(questionsMap?.id || "guide-questions-map");
  }

  function activateTab(name) {
    state.activeTab = name;
    elements.tabs.forEach((tab) => {
      const active = tab.id === `${name}-tab`;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    elements.panels.forEach((panel) => {
      const active = panel.id === `${name}-panel`;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
  }

  function copyCurrentNotes() {
    const question = getSelected();
    const content = question.type === "guide"
      ? `${question.title}\n\n${question.searchText}`
      : state.activeTab === "follow-ups"
        ? `${question.question}\n\nLikely follow-ups:\n${question.followUps.map((item) => `${item.question}\n${item.points.map((point) => `- ${point}`).join("\n")}`).join("\n\n")}`
        : `${question.question}\n\n${formatScriptForCopy(question.script)}\n\nTalking points:\n${question.points.map((item) => `- ${item}`).join("\n")}`;

    navigator.clipboard.writeText(content).then(() => {
      showToast("Copied to clipboard");
    }).catch(() => {
      showToast("Copy was blocked by the browser");
    });
  }

  function renderScript(script) {
    const question = getSelected();
    const source = state.showCues && question.cueScript ? question.cueScript : script;

    return source
      .split(/\n\n+/)
      .map(renderScriptParagraph)
      .join("");
  }

  function renderScriptParagraph(paragraph) {
    const lines = paragraph.split(/\n/);
    const heading = lines.length > 1 && isScriptSectionLabel(lines[0]) ? lines.shift() : "";
    const body = lines.join("\n");
    const renderedBody = state.showCues ? renderCueParagraph(body) : escapeHtml(body).replace(/\n/g, "<br>");
    const renderedHeading = heading ? `<div class="script-section-label">${escapeHtml(heading)}</div>` : "";
    return `<section class="script-section">${renderedHeading}<p>${renderedBody}</p></section>`;
  }

  function formatScriptForCopy(script) {
    return String(script)
      .split(/\n\n+/)
      .map((paragraph) => {
        const lines = paragraph.split(/\n/);
        if (lines.length > 1 && isScriptSectionLabel(lines[0])) {
          lines.shift();
        }
        return lines.join("\n").trim();
      })
      .filter(Boolean)
      .join("\n\n");
  }

  function isScriptSectionLabel(value) {
    const label = value.trim();
    return (/^(Framework|Example): [A-Za-z0-9][A-Za-z0-9 &'’–/()-]*$/.test(label) && label.length <= 96)
      || (/^[A-Z][A-Za-z0-9 &-]+$/.test(label) && label.length <= 28);
  }

  function renderCueParagraph(paragraph) {
    let html = "";
    let index = 0;

    while (index < paragraph.length) {
      if (paragraph.startsWith("||", index)) {
        html += '<span class="pause-mark long" aria-hidden="true">||</span>';
        index += 2;
      } else if (paragraph[index] === "|") {
        html += '<span class="pause-mark short" aria-hidden="true">|</span>';
        index += 1;
      } else {
        const nextSpecial = findNextCueToken(paragraph, index);
        html += escapeHtml(paragraph.slice(index, nextSpecial));
        index = nextSpecial;
      }
    }

    return html;
  }

  function findNextCueToken(value, start) {
    const markers = ["||", "|"]
      .map((marker) => value.indexOf(marker, start))
      .filter((position) => position !== -1);
    return markers.length ? Math.min(...markers) : value.length;
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => elements.toast.classList.remove("show"), 1800);
  }

  function toggleFocusMode() {
    const active = elements.body.classList.toggle("focus-mode");
    elements.focusToggle.setAttribute("aria-pressed", String(active));
    elements.focusToggle.setAttribute("aria-label", active ? "Exit focus mode" : "Enter focus mode");
    elements.focusToggle.querySelector("span").textContent = active ? "Exit focus" : "Focus mode";
  }

  function toggleDeliveryCues() {
    state.showCues = !state.showCues;
    storeCuePreference();
    updateCueToggle();
    renderAnswer();
  }

  function updateCueToggle() {
    elements.body.classList.toggle("delivery-cues-on", state.showCues);
    elements.cueToggle.setAttribute("aria-pressed", String(state.showCues));
    elements.cueToggle.setAttribute("aria-label", state.showCues ? "Hide delivery cues" : "Show delivery cues");
    elements.cueToggle.querySelector("span").textContent = state.showCues ? "Hide cues" : "Cues";
  }

  function storeCuePreference() {
    try {
      window.localStorage.setItem(CUE_STORAGE_KEY, state.showCues ? "on" : "off");
    } catch {
      // Cues still work for the current session if browser storage is unavailable.
    }
  }

  function storeRolePreference() {
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, state.roleId);
    } catch {
      // Role switching still works for the current session if browser storage is unavailable.
    }
  }

  function loadCuePreference() {
    try {
      state.showCues = window.localStorage.getItem(CUE_STORAGE_KEY) === "on";
    } catch {
      state.showCues = false;
    }
  }

  function loadRolePreference() {
    try {
      const storedRoleId = window.localStorage.getItem(ROLE_STORAGE_KEY);
      if (roles.some((role) => role.id === storedRoleId)) {
        state.roleId = storedRoleId;
        data = getCurrentRole().data;
        state.selectedId = data.items[0].id;
      }
    } catch {
      state.roleId = roles[0].id;
      data = roles[0].data;
      state.selectedId = data.items[0].id;
    }
  }

  function openMobileMenu() {
    elements.body.classList.add("menu-open");
    elements.backdrop.hidden = false;
    elements.menuToggle.setAttribute("aria-expanded", "true");
  }

  function closeMobileMenu() {
    elements.body.classList.remove("menu-open");
    elements.backdrop.hidden = true;
    elements.menuToggle.setAttribute("aria-expanded", "false");
  }

  function handleKeyboard(event) {
    const tagName = document.activeElement?.tagName;
    const typing = tagName === "INPUT" || tagName === "TEXTAREA";
    if (event.key === "Enter" && document.activeElement === elements.search) {
      event.preventDefault();
      const best = visibleQuestions()[0];
      if (best) selectQuestion(best.id);
      return;
    }

    if ((event.key === "/" || (event.ctrlKey && event.key.toLowerCase() === "k")) && !typing) {
      event.preventDefault();
      const search = !elements.guidePage.hidden && elements.guidePage.querySelector("#map-search") || elements.search;
      search.focus();
      search.select();
      return;
    }

    if (event.key === "Escape") {
      if (state.query) {
        state.query = "";
        elements.search.value = "";
        renderNavigation();
      }
      closeMobileMenu();
      return;
    }

    if (typing || !["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;

    const visible = visibleQuestions();
    if (!visible.length) return;

    const currentIndex = Math.max(0, visible.findIndex((question) => question.id === state.selectedId));
    if (event.key === "ArrowDown") {
      event.preventDefault();
      document.activeElement?.blur();
      selectQuestion(visible[(currentIndex + 1) % visible.length].id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      document.activeElement?.blur();
      selectQuestion(visible[(currentIndex - 1 + visible.length) % visible.length].id);
    }
  }

  function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/"/g, "&quot;");
  }

  function guideIcon(name) {
    if (name === "questions") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.75 9.25a2.45 2.45 0 0 1 4.75.85c0 1.65-1.3 2.15-2.1 2.75-.55.4-.65.75-.65 1.4"/><path d="M12 17.2h.01"/></svg>';
    }
    if (name === "grid") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/><path d="M10 7.5h4M7.5 10v4M16.5 10v4M10 16.5h4"/></svg>';
    }
    if (name === "chat") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5h14v10H9l-4 4V5Z"/><path d="M8 9h8M8 12h5"/></svg>';
    }
    if (name === "flag") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 21V4"/><path d="M6 4h11l-2 4 2 4H6"/></svg>';
    }
    if (name === "compass") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></svg>';
    }
    if (name === "briefcase") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1"/><path d="M4 7h16v12H4z"/><path d="M4 12h16"/><path d="M10 12v2h4v-2"/></svg>';
    }
    if (name === "chart") {
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16V11"/><path d="M12 16V8"/><path d="M16 16v-3"/><path d="M7 7h2M11 5h2M15 10h2"/></svg>';
    }
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5v-16ZM20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5v-16Z"/></svg>';
  }

  function initialize() {
    loadCuePreference();
    loadRolePreference();
    renderRoleSelector();

    const hashId = location.hash.slice(1);
    const hashedRole = roles.find((role) => role.data.items.some((item) => item.id === hashId));
    if (hashedRole) {
      state.roleId = hashedRole.id;
      data = hashedRole.data;
      state.selectedId = hashId;
      if (elements.roleSelect) {
        elements.roleSelect.value = state.roleId;
      }
      updateRoleChrome();
    }

    elements.roleSelect?.addEventListener("change", (event) => {
      selectRole(event.target.value);
    });
    elements.search.addEventListener("input", (event) => {
      state.query = event.target.value;
      renderNavigation();
    });
    elements.clearSearch.addEventListener("click", () => {
      state.query = "";
      elements.search.value = "";
      renderNavigation();
      elements.search.focus();
    });
    elements.tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab.id.replace("-tab", "")));
    });
    elements.guidePage.addEventListener("click", (event) => {
      const link = event.target.closest("[data-question-link]");
      if (!link) return;

      event.preventDefault();
      selectQuestion(link.dataset.questionLink);
    });
    elements.questionsMapButton.addEventListener("click", selectQuestionsMap);
    elements.copyButton.addEventListener("click", copyCurrentNotes);
    elements.cueToggle.addEventListener("click", toggleDeliveryCues);
    elements.focusToggle.addEventListener("click", toggleFocusMode);
    elements.menuToggle.addEventListener("click", () => {
      elements.body.classList.contains("menu-open") ? closeMobileMenu() : openMobileMenu();
    });
    elements.backdrop.addEventListener("click", closeMobileMenu);
    document.addEventListener("keydown", handleKeyboard);

    updateCueToggle();
    activateTab(state.activeTab);
    renderAnswer();
  }

  initialize();
})();
