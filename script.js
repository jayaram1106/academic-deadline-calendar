const STORAGE_KEY = "academic_deadline_calendar_v1";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PRIORITY_ORDER = { High: 1, Medium: 2, Low: 3 };
let deadlines = [];
let currentDate = new Date();
let selectedDate = null;
let activeFilter = "all";

function toDateKey(date) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return date.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
}

function getRelativeDate(days) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

function parseDateKey(key) { const p = key.split("-"); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
function formatDate(key) { const d = parseDateKey(key); return SHORT_MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); }
function escapeHtml(text) { const div = document.createElement("div"); div.textContent = text; return div.innerHTML; }
function saveToLocalStorage() { localStorage.setItem(STORAGE_KEY, JSON.stringify(deadlines)); }

function getCountdown(dueDateKey, done) {
  if (done) return { label: "Completed", cls: "countdown-done" };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((parseDateKey(dueDateKey).getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { label: "Overdue (" + Math.abs(diff) + "d)", cls: "countdown-overdue" };
  if (diff === 0) return { label: "Due Today", cls: "countdown-today" };
  if (diff === 1) return { label: "Due Tomorrow", cls: "countdown-soon" };
  return { label: "In " + diff + " days", cls: diff <= 3 ? "countdown-soon" : "countdown-upcoming" };
}

function loadFromLocalStorage() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    deadlines = [
      { id: "sample-1", title: "Python Assignment", subject: "CSE101", category: "Assignment", dueDate: getRelativeDate(0), priority: "High", completed: false },
      { id: "sample-2", title: "Maths Test", subject: "MTH165", category: "Exam", dueDate: getRelativeDate(2), priority: "Medium", completed: false },
      { id: "sample-3", title: "CSE326 Project", subject: "CSE326", category: "Project", dueDate: getRelativeDate(3), priority: "Low", completed: false }
    ];
    saveToLocalStorage();
  } else {
    deadlines = JSON.parse(raw);
  }
}

function addDeadline(event) {
  event.preventDefault();
  const title = document.getElementById("title-input").value.trim();
  const subject = document.getElementById("subject-input").value.trim().toUpperCase();
  const dueDate = document.getElementById("due-date-input").value;
  const feedback = document.getElementById("form-feedback");
  if (!title || !subject || !dueDate) {
    feedback.textContent = "Please fill in Title, Subject Code, and Due Date.";
    feedback.className = "form-feedback is-error";
    return;
  }
  deadlines.push({ id: "dl-" + Date.now(), title: title, subject: subject, category: document.getElementById("category-input").value, dueDate: dueDate, priority: document.getElementById("priority-input").value, completed: false });
  saveToLocalStorage();
  const d = parseDateKey(dueDate);
  currentDate = new Date(d.getFullYear(), d.getMonth(), 1);
  document.getElementById("title-input").value = "";
  document.getElementById("subject-input").value = "";
  feedback.textContent = "Added \"" + title + "\" (" + subject + ").";
  feedback.className = "form-feedback is-success";
  renderAll();
}

function toggleComplete(id) {
  for (let i = 0; i < deadlines.length; i++) {
    if (deadlines[i].id === id) { deadlines[i].completed = !deadlines[i].completed; break; }
  }
  saveToLocalStorage();
  renderAll();
}

function deleteDeadline(id) {
  for (let i = 0; i < deadlines.length; i++) {
    if (deadlines[i].id === id) { deadlines.splice(i, 1); break; }
  }
  saveToLocalStorage();
  renderAll();
}

function renderStats() {
  let completed = 0;
  let high = 0;
  for (let i = 0; i < deadlines.length; i++) {
    if (deadlines[i].completed) completed++;
    if (deadlines[i].priority === "High" && !deadlines[i].completed) high++;
  }
  document.getElementById("stat-total").textContent = deadlines.length;
  document.getElementById("stat-pending").textContent = deadlines.length - completed;
  document.getElementById("stat-completed").textContent = completed;
  document.getElementById("stat-high").textContent = high;
}

function renderCalendar() {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  document.getElementById("calendar-month-year").textContent = MONTHS[month] + " " + year;
  const startDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const todayKey = toDateKey(new Date());
  let html = "";
  for (let i = 0; i < 42; i++) {
    let cellDate;
    let outside = false;
    if (i < startDay) { cellDate = new Date(year, month - 1, daysInPrev - startDay + i + 1); outside = true; }
    else if (i >= startDay + daysInMonth) { cellDate = new Date(year, month + 1, i - (startDay + daysInMonth) + 1); outside = true; }
    else { cellDate = new Date(year, month, i - startDay + 1); }
    const key = toDateKey(cellDate);
    const cls = "calendar-day" + (outside ? " is-outside-month" : "") + (key === todayKey ? " is-today" : "") + (key === selectedDate ? " is-selected" : "");
    const dayTasks = deadlines.filter(function (d) { return d.dueDate === key; }).sort(function (a, b) { return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]; });
    let dots = "";
    for (let j = 0; j < dayTasks.length && j < 3; j++) dots += `<span class="priority-dot dot-${dayTasks[j].priority.toLowerCase()}${dayTasks[j].completed ? " is-completed-dot" : ""}"></span>`;
    if (dayTasks.length > 3) dots += `<span class="dot-overflow">+${dayTasks.length - 3}</span>`;
    html += `<button type="button" class="${cls}" data-date="${key}"><span>${cellDate.getDate()}</span><div class="day-dots">${dots}</div></button>`;
  }
  document.getElementById("calendar-grid").innerHTML = html;
}

function renderTasks() {
  const filtered = deadlines.filter(function (item) {
    if (selectedDate && item.dueDate !== selectedDate) return false;
    if (activeFilter === "pending") return !item.completed;
    if (activeFilter === "completed") return item.completed;
    if (activeFilter === "high") return item.priority === "High";
    return true;
  }).sort(function (a, b) { return a.dueDate !== b.dueDate ? a.dueDate.localeCompare(b.dueDate) : PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]; });

  document.getElementById("date-filter-banner").hidden = !selectedDate;
  if (selectedDate) document.getElementById("date-filter-text").textContent = "Showing deadlines for " + formatDate(selectedDate);
  document.getElementById("tracker-subtitle").textContent = filtered.length + " deadline(s) shown · Sorted by due date";
  document.getElementById("empty-state").hidden = filtered.length > 0;

  let html = "";
  for (let i = 0; i < filtered.length; i++) {
    const item = filtered[i];
    const cd = getCountdown(item.dueDate, item.completed);
    const p = item.priority.toLowerCase();
    html += `<li class="task-item${item.completed ? " is-completed" : ""}"><div class="task-main"><input type="checkbox" class="task-checkbox" data-id="${item.id}" ${item.completed ? "checked" : ""} /><div><div class="task-title-row"><span class="task-title">${escapeHtml(item.title)}</span><span class="priority-badge priority-${p}"><span class="priority-dot dot-${p}"></span> ${item.priority}</span></div><div class="task-meta"><strong>${escapeHtml(item.subject)}</strong> · ${item.category} · Due ${formatDate(item.dueDate)}</div></div></div><div class="task-actions"><span class="countdown-badge ${cd.cls}">${cd.label}</span><button type="button" class="delete-btn" data-id="${item.id}">Delete</button></div></li>`;
  }
  document.getElementById("task-list").innerHTML = html;
}

function renderAll() { renderStats(); renderCalendar(); renderTasks(); }

function init() {
  const now = new Date();
  document.getElementById("today-label").textContent = formatDate(toDateKey(now));
  document.getElementById("due-date-input").value = toDateKey(now);
  currentDate = new Date(now.getFullYear(), now.getMonth(), 1);
  loadFromLocalStorage();
  document.getElementById("deadline-form").addEventListener("submit", addDeadline);
  document.getElementById("jump-to-form-btn").addEventListener("click", function () { document.getElementById("title-input").focus(); });
  document.getElementById("prev-month-btn").addEventListener("click", function () { currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1); renderCalendar(); });
  document.getElementById("next-month-btn").addEventListener("click", function () { currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1); renderCalendar(); });
  document.getElementById("today-btn").addEventListener("click", function () { const t = new Date(); currentDate = new Date(t.getFullYear(), t.getMonth(), 1); renderCalendar(); });
  document.getElementById("clear-date-filter-btn").addEventListener("click", function () { selectedDate = null; renderAll(); });
  document.getElementById("reset-filters-btn").addEventListener("click", function () { selectedDate = null; activeFilter = "all"; const btns = document.querySelectorAll(".filter-btn"); for (let i = 0; i < btns.length; i++) btns[i].classList.toggle("active", btns[i].getAttribute("data-filter") === "all"); renderAll(); });
  document.getElementById("calendar-grid").addEventListener("click", function (e) { const cell = e.target.closest(".calendar-day"); if (!cell) return; const key = cell.getAttribute("data-date"); selectedDate = selectedDate === key ? null : key; if (selectedDate) document.getElementById("due-date-input").value = key; const d = parseDateKey(key); currentDate = new Date(d.getFullYear(), d.getMonth(), 1); renderAll(); });
  document.getElementById("task-list").addEventListener("change", function (e) { if (e.target.classList.contains("task-checkbox")) toggleComplete(e.target.getAttribute("data-id")); });
  document.getElementById("task-list").addEventListener("click", function (e) { if (e.target.classList.contains("delete-btn")) deleteDeadline(e.target.getAttribute("data-id")); });
  const filterBtns = document.querySelectorAll(".filter-btn");
  for (let i = 0; i < filterBtns.length; i++) { filterBtns[i].addEventListener("click", function () { activeFilter = this.getAttribute("data-filter"); for (let j = 0; j < filterBtns.length; j++) filterBtns[j].classList.remove("active"); this.classList.add("active"); renderTasks(); }); }
  renderAll();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
