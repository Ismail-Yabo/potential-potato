const STORAGE_KEY = "paperwise-estimates-v1";
const DEFAULTS = {
  people: 42,
  packs: 2,
  pagesPerPerson: 125,
  duplexRate: 34,
  teams: [
    { name: "Operations", people: 12, pages: 150 },
    { name: "Client services", people: 16, pages: 110 },
    { name: "Finance & people", people: 8, pages: 180 },
    { name: "Studio", people: 6, pages: 80 }
  ]
};
let state = loadState();
const $ = (selector) => document.querySelector(selector);
const fmt = (number) => Math.round(number).toLocaleString("en-US");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.teams)) return { ...structuredClone(DEFAULTS), ...saved };
  } catch (_) { /* Start with the sample estimates if saved data is unavailable. */ }
  return structuredClone(DEFAULTS);
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  $(".saved-status").innerHTML = "<i></i> Estimates saved";
}

function sheetsForTeam(team, duplex = state.duplexRate / 100) {
  const pages = Math.max(0, Number(team.people) || 0) * Math.max(0, Number(team.pages) || 0);
  return pages * (1 - duplex / 2);
}

function renderTeamRows(totalUse) {
  const rows = state.teams.map((team, index) => {
    const sheets = sheetsForTeam(team);
    const share = totalUse ? sheets / totalUse * 100 : 0;
    const initials = team.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "T").join("");
    return `<tr><td><span class="team-name"><span class="team-avatar">${initials}</span>${escapeHTML(team.name || `Team ${index + 1}`)}</span></td><td>${fmt(team.people)}</td><td>${fmt(team.pages)} pages</td><td class="use-number">${fmt(sheets)}</td><td><span class="share-cell"><span class="share-track"><span style="width:${Math.min(100, share)}%"></span></span>${Math.round(share)}%</span></td></tr>`;
  }).join("");
  $("#teamRows").innerHTML = rows || `<tr><td colspan="5">Add a team to estimate where paper is used.</td></tr>`;
}

function renderTeamInputs() {
  $("#teamInputs").innerHTML = state.teams.map((team, index) => `<div class="team-input-row" data-index="${index}"><input aria-label="Team name" data-field="name" value="${escapeHTML(team.name)}" maxlength="35"><input aria-label="Team people" data-field="people" type="number" min="0" value="${Math.max(0, Number(team.people) || 0)}"><input aria-label="Pages per person" data-field="pages" type="number" min="0" value="${Math.max(0, Number(team.pages) || 0)}"><button type="button" aria-label="Remove ${escapeHTML(team.name || "team")}" data-remove="${index}">×</button></div>`).join("");
}

function render() {
  const people = Math.max(1, Number(state.people) || 1);
  const intake = Math.max(0, Number(state.packs) || 0) * 2500;
  const duplex = Math.min(100, Math.max(0, Number(state.duplexRate) || 0));
  const teamUse = state.teams.reduce((sum, team) => sum + sheetsForTeam(team, duplex / 100), 0);
  const fallbackUse = people * Math.max(0, Number(state.pagesPerPerson) || 0) * (1 - duplex / 200);
  const use = state.teams.length ? teamUse : fallbackUse;
  const stock = intake - use;
  const singleSidedDemand = state.teams.reduce((sum, team) => sum + (Math.max(0, Number(team.people) || 0) * Math.max(0, Number(team.pages) || 0)), 0) || people * Math.max(0, Number(state.pagesPerPerson) || 0);
  const duplexSaving = singleSidedDemand * (Math.max(0, 60 - duplex) / 200);
  const draftSaving = Math.max(0, singleSidedDemand * 0.12);
  const potential = duplexSaving + draftSaving;
  const potentialPct = singleSidedDemand ? Math.min(60, potential / singleSidedDemand * 100) : 0;
  const maxBar = Math.max(intake, use, Math.abs(stock), 1);
  $("#intakeValue").textContent = fmt(intake);
  $("#useValue").textContent = fmt(use);
  $("#useTrend").textContent = `−${Math.round(duplex / 2)}%`;
  $("#stockValue").textContent = `${stock >= 0 ? "+" : "−"}${fmt(Math.abs(stock))}`;
  $("#duplexValue").textContent = `${Math.round(duplex)}%`;
  $("#duplexGap").textContent = `${Math.max(0, 60 - Math.round(duplex))} pts to go`;
  $("#flowIntake").textContent = fmt(intake);
  $("#flowUse").textContent = fmt(use);
  $("#flowStock").textContent = `${stock >= 0 ? "+" : "−"}${fmt(Math.abs(stock))}`;
  $("#barIntakeLabel").textContent = `${(intake / 1000).toFixed(1)}k`;
  $("#barUseLabel").textContent = `${(use / 1000).toFixed(1)}k`;
  $("#barStockLabel").textContent = `${stock < 0 ? "−" : ""}${(Math.abs(stock) / 1000).toFixed(1)}k`;
  $("#barIntake").style.width = `${Math.max(1, intake / maxBar * 100)}%`;
  $("#barUse").style.width = `${Math.max(1, use / maxBar * 100)}%`;
  $("#barStock").style.width = `${Math.max(1, Math.abs(stock) / maxBar * 100)}%`;
  $("#savingValue").innerHTML = `~${fmt(potential)} <small>sheets / week</small>`;
  $("#savingPercent").textContent = `${Math.round(potentialPct)}%`;
  $("#savingProgress").style.width = `${potentialPct}%`;
  $("#duplexSuggestion").textContent = `Could save ~${fmt(duplexSaving)} sheets / week by moving toward 60% duplex`;
  $("#draftSuggestion").textContent = `Could save ~${fmt(draftSaving)} sheets / week with a 12% draft reduction`;
  $("#teamTotal").innerHTML = `${fmt(use)} <small>sheets</small>`;
  renderTeamRows(use);
  $("#peopleInput").value = people;
  $("#packsInput").value = Number(state.packs) || 0;
  $("#pagesInput").value = Number(state.pagesPerPerson) || 0;
  $("#duplexInput").value = duplex;
  renderTeamInputs();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function updateField(key, value) {
  state[key] = value;
  persist();
  render();
}

$("#assumptionsForm").addEventListener("input", (event) => {
  const input = event.target;
  const inputId = input.id;
  const row = input.closest(".team-input-row");
  const rowIndex = row ? Number(row.dataset.index) : null;
  const field = input.dataset.field;
  const selection = input.type === "text" ? input.selectionStart : null;
  if (input.id === "peopleInput") state.people = Number(input.value);
  if (input.id === "packsInput") state.packs = Number(input.value);
  if (input.id === "pagesInput") state.pagesPerPerson = Number(input.value);
  if (input.id === "duplexInput") state.duplexRate = Number(input.value);
  if (row) {
    const team = state.teams[rowIndex];
    const value = field === "name" ? input.value : Number(input.value);
    if (team) team[field] = value;
    state.people = state.teams.reduce((sum, item) => sum + (Number(item.people) || 0), 0);
    const totalPages = state.teams.reduce((sum, item) => sum + (Number(item.people) || 0) * (Number(item.pages) || 0), 0);
    state.pagesPerPerson = state.people ? Math.round(totalPages / state.people) : 0;
  } else if (inputId === "peopleInput" && state.teams.length) {
    const totalPeople = state.teams.reduce((sum, item) => sum + (Number(item.people) || 0), 0);
    if (totalPeople) {
      let assigned = 0;
      state.teams.forEach((team, index) => {
        team.people = index === state.teams.length - 1
          ? Math.max(0, state.people - assigned)
          : Math.round(state.people * team.people / totalPeople);
        assigned += team.people;
      });
    }
  } else if (inputId === "pagesInput") {
    state.teams.forEach((team) => { team.pages = state.pagesPerPerson; });
  }
  persist();
  render();
  const replacement = rowIndex !== null
    ? $(`#teamInputs .team-input-row[data-index="${rowIndex}"] input[data-field="${field}"]`)
    : inputId ? $(`#${inputId}`) : null;
  if (replacement) {
    replacement.focus();
    if (replacement.type === "text" && selection !== null) replacement.setSelectionRange(selection, selection);
  }
});

$("#teamInputs").addEventListener("click", (event) => {
  const index = event.target.dataset.remove;
  if (index === undefined) return;
  state.teams.splice(Number(index), 1);
  persist(); render(); showToast("Team removed from the estimate");
});

$("#addTeamBtn").addEventListener("click", () => {
  state.teams.push({ name: `Team ${state.teams.length + 1}`, people: 0, pages: 100 });
  persist(); render();
  const lastName = $("#teamInputs .team-input-row:last-child input[data-field='name']");
  lastName?.focus();
});

$("#resetBtn").addEventListener("click", () => {
  state = structuredClone(DEFAULTS);
  persist(); render(); showToast("Sample estimates restored");
});

$("#tuneButton").addEventListener("click", () => {
  $("#assumptions").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => $("#duplexInput").focus(), 350);
});

$("#exportBtn").addEventListener("click", () => {
  const intake = (Number(state.packs) || 0) * 2500;
  const use = state.teams.reduce((sum, team) => sum + sheetsForTeam(team), 0);
  const rows = [
    ["Paperwise weekly estimate", ""],
    ["People in office", state.people],
    ["Paper delivered (ream packs/week)", state.packs],
    ["Estimated intake (sheets/week)", Math.round(intake)],
    ["Estimated use (sheets/week)", Math.round(use)],
    ["Stock movement (sheets/week)", Math.round(intake - use)],
    ["Duplex jobs (%)", state.duplexRate],
    ["", ""],
    ["Team", "People", "Pages per person/week", "Estimated sheets/week"]
  ];
  state.teams.forEach((team) => rows.push([team.name, team.people, team.pages, Math.round(sheetsForTeam(team))]));
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = "paperwise-weekly-estimate.csv"; link.click();
  URL.revokeObjectURL(url);
  showToast("Weekly estimate exported");
});

render();
