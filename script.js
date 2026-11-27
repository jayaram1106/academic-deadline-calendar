/**
 * Academic Deadline Calendar - Application Script (script.js)
 * Built using pure ES6 JavaScript and browser DOM / localStorage APIs.
 *
 * Main Modules:
 * 1. State & Storage Management (loadFromLocalStorage, saveToLocalStorage)
 * 2. Date Helpers (formatDateString, getCountdownInfo, formatReadableDate)
 * 3. Core CRUD Actions (addDeadline, toggleComplete, deleteDeadline)
 * 4. UI Rendering (renderStats, renderCalendar, renderTasks, renderApp)
 * 5. Event Listeners & Initialization
 */

/* ==========================================================================
   1. Constants, Application State & Sample Seed Data
   ========================================================================== */

const STORAGE_KEY = "academic_deadline_calendar_v1";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Central state object that drives the entire UI
const state = {
  deadlines: [], // Array of deadline objects
  currentDate: new Date(), // Tracks the month & year visible in the calendar
  selectedDate: null, // Holds 'YYYY-MM-DD' string when a user clicks a date cell
  activeFilter: "all", // 'all' | 'pending' | 'completed' | 'high'
};

// Priority weight used when sorting two deadlines that share the same due date
const PRIORITY_WEIGHT = {
  High: 1,
  Medium: 2,
  Low: 3,
};

/* ==========================================================================
   2. DOM Element References
   ========================================================================== */

const todayLabelEl = document.getElementById("today-label");
const jumpToFormBtn = document.getElementById("jump-to-form-btn");

// Stats Elements
const statTotalEl = document.getElementById("stat-total");
const statPendingEl = document.getElementById("stat-pending");
const statCompletedEl = document.getElementById("stat-completed");
const statHighEl = document.getElementById("stat-high");

// Calendar Elements
const calendarMonthYearEl = document.getElementById("calendar-month-year");
const calendarGridEl = document.getElementById("calendar-grid");
const prevMonthBtn = document.getElementById("prev-month-btn");
const nextMonthBtn = document.getElementById("next-month-btn");
const todayBtn = document.getElementById("today-btn");

// Form Elements
const deadlineForm = document.getElementById("deadline-form");
const titleInput = document.getElementById("title-input");
const subjectInput = document.getElementById("subject-input");
const categoryInput = document.getElementById("category-input");
const dueDateInput = document.getElementById("due-date-input");
const priorityInput = document.getElementById("priority-input");
const formFeedbackEl = document.getElementById("form-feedback");

// Tracker & Filter Elements
const filterButtons = document.querySelectorAll(".filter-btn");
const dateFilterBannerEl = document.getElementById("date-filter-banner");
const dateFilterTextEl = document.getElementById("date-filter-text");
const clearDateFilterBtn = document.getElementById("clear-date-filter-btn");
const trackerSubtitleEl = document.getElementById("tracker-subtitle");
const taskListEl = document.getElementById("task-list");
const emptyStateEl = document.getElementById("empty-state");
const emptyTitleEl = document.getElementById("empty-title");
const emptyDescriptionEl = document.getElementById("empty-description");
const resetFiltersBtn = document.getElementById("reset-filters-btn");

/* ==========================================================================
   3. Date & Formatting Helper Functions
   ========================================================================== */

/**
 * Converts a JavaScript Date object into a local 'YYYY-MM-DD' string.
 * Using local year/month/day avoids UTC timezone shift bugs.
 * @param {Date} date
 * @returns {string}
 */
function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns a 'YYYY-MM-DD' string offset by a number of days from today.
 * Used to generate realistic sample deadlines on first load.
 * @param {number} offsetDays
 * @returns {string}
 */
function getRelativeDateKey(offsetDays) {
  const target = new Date();
  target.setHours(0, 0, 0, 0);
  target.setDate(target.getDate() + offsetDays);
  return toDateKey(target);
}

/**
 * Parses a 'YYYY-MM-DD' string into a local Date at midnight (00:00:00).
 * @param {string} dateKey
 * @returns {Date}
 */
function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Formats 'YYYY-MM-DD' into a readable academic date (e.g., "Nov 29, 2026").
 * @param {string} dateKey
 * @returns {string}
 */
function formatReadableDate(dateKey) {
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Computes the countdown label and CSS badge class for a deadline.
 * @param {string} dueDateKey - Due date in 'YYYY-MM-DD' format
 * @param {boolean} isCompleted - Whether the task is already finished
 * @returns {{ label: string, className: string }}
 */
function getCountdownInfo(dueDateKey, isCompleted) {
  if (isCompleted) {
    return { label: "Completed", className: "countdown-done" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = parseDateKey(dueDateKey);
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.round((dueDate - today) / msPerDay);

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      label: overdueDays === 1 ? "Overdue · 1 day" : `Overdue · ${overdueDays} days`,
      className: "countdown-overdue",
    };
  }
  if (diffDays === 0) {
    return { label: "Due Today", className: "countdown-today" };
  }
  if (diffDays === 1) {
    return { label: "Due Tomorrow", className: "countdown-soon" };
  }
  if (diffDays <= 3) {
    return { label: `In ${diffDays} days`, className: "countdown-soon" };
  }
  return { label: `In ${diffDays} days`, className: "countdown-upcoming" };
}

/**
 * Escapes HTML special characters to prevent XSS when inserting user text.
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ==========================================================================
   4. LocalStorage Persistence Functions
   ========================================================================== */

/**
 * Saves the current deadlines array to browser localStorage as JSON.
 */
function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.deadlines));
}

/**
 * Loads deadlines from localStorage.
 * If this is the user's first visit (key does not exist), seeds 3 sample deadlines.
 */
function loadFromLocalStorage() {
  const savedRaw = localStorage.getItem(STORAGE_KEY);

  if (savedRaw === null) {
    // Pre-populate 3 realistic first-year B.Tech CSE sample deadlines
    state.deadlines = [
      {
        id: "sample-1",
        title: "Python Assignment",
        subject: "CSE101",
        category: "Assignment",
        dueDate: getRelativeDateKey(0),
        priority: "High",
        completed: false,
      },
      {
        id: "sample-2",
        title: "Maths Test",
        subject: "MTH165",
        category: "Exam",
        dueDate: getRelativeDateKey(2),
        priority: "Medium",
        completed: false,
      },
      {
        id: "sample-3",
        title: "CSE326 Project",
        subject: "CSE326",
        category: "Project",
        dueDate: getRelativeDateKey(3),
        priority: "Low",
        completed: false,
      },
    ];
    saveToLocalStorage();
    return;
  }

  try {
    const parsed = JSON.parse(savedRaw);
    state.deadlines = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to parse saved deadlines from localStorage:", error);
    state.deadlines = [];
  }
}

/* ==========================================================================
   5. Core CRUD Operations (Add, Toggle Complete, Delete)
   ========================================================================== */

/**
 * Handles form submission, validates inputs, adds a new deadline to state,
 * persists it to localStorage, and re-renders the UI.
 * @param {SubmitEvent} event
 */
function addDeadline(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const subject = subjectInput.value.trim().toUpperCase();
  const category = categoryInput.value;
  const dueDate = dueDateInput.value;
  const priority = priorityInput.value;

  // Validate required fields and show accessible inline feedback
  if (!title || !subject || !dueDate) {
    showFormFeedback("Please fill in Title, Subject Code, and Due Date.", true);
    return;
  }

  const newDeadline = {
    id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    subject,
    category,
    dueDate,
    priority,
    completed: false,
  };

  state.deadlines.push(newDeadline);
  saveToLocalStorage();

  // Navigate calendar smoothly to the month of the newly added deadline
  const addedDate = parseDateKey(dueDate);
  state.currentDate = new Date(addedDate.getFullYear(), addedDate.getMonth(), 1);

  // Reset text inputs while keeping today's or selected date handy
  titleInput.value = "";
  subjectInput.value = "";
  showFormFeedback(`Added "${title}" (${subject}).`, false);

  renderApp();
}

/**
 * Toggles the completed/pending status of a deadline by its unique ID.
 * @param {string} id
 */
function toggleComplete(id) {
  const target = state.deadlines.find((item) => item.id === id);
  if (!target) return;

  target.completed = !target.completed;
  saveToLocalStorage();
  renderApp();
}

/**
 * Deletes a deadline by its unique ID, saves changes, and updates the view.
 * @param {string} id
 */
function deleteDeadline(id) {
  state.deadlines = state.deadlines.filter((item) => item.id !== id);
  saveToLocalStorage();
  renderApp();
}

/**
 * Displays a temporary inline validation or confirmation message below the form.
 * @param {string} message
 * @param {boolean} isError
 */
function showFormFeedback(message, isError) {
  formFeedbackEl.textContent = message;
  formFeedbackEl.className = `form-feedback ${isError ? "is-error" : "is-success"}`;

  if (!isError) {
    window.setTimeout(() => {
      if (formFeedbackEl.textContent === message) {
        formFeedbackEl.textContent = "";
        formFeedbackEl.className = "form-feedback";
      }
    }, 3000);
  }
}

/* ==========================================================================
   6. UI Rendering Functions (renderStats, renderCalendar, renderTasks)
   ========================================================================== */

/**
 * Updates the 4 summary stat cards at the top of the dashboard.
 */
function renderStats() {
  const total = state.deadlines.length;
  const completed = state.deadlines.filter((d) => d.completed).length;
  const pending = total - completed;
  const urgentHigh = state.deadlines.filter(
    (d) => d.priority === "High" && !d.completed
  ).length;

  statTotalEl.textContent = String(total);
  statPendingEl.textContent = String(pending);
  statCompletedEl.textContent = String(completed);
  statHighEl.textContent = String(urgentHigh);
}

/**
 * Builds and renders the interactive monthly calendar grid for state.currentDate.
 * Displays priority dots on dates that have deadlines and highlights today / selectedDate.
 */
function renderCalendar() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();

  // Set month and year heading (e.g., "November 2026")
  calendarMonthYearEl.textContent = `${MONTH_NAMES[month]} ${year}`;

  // Group deadlines by 'YYYY-MM-DD' for fast O(1) lookup per cell
  const deadlinesByDate = new Map();
  for (const deadline of state.deadlines) {
    if (!deadlinesByDate.has(deadline.dueDate)) {
      deadlinesByDate.set(deadline.dueDate, []);
    }
    deadlinesByDate.get(deadline.dueDate).push(deadline);
  }

  const firstDayOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 (Sun) to 6 (Sat)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const todayKey = toDateKey(new Date());
  const totalCells = 42; // 6 weeks x 7 days keeps calendar height steady across months

  calendarGridEl.innerHTML = "";

  for (let cellIndex = 0; cellIndex < totalCells; cellIndex++) {
    let cellDate;
    let isOutsideMonth = false;

    if (cellIndex < startDayOfWeek) {
      // Leading days from the previous month
      const prevDay = daysInPrevMonth - startDayOfWeek + cellIndex + 1;
      cellDate = new Date(year, month - 1, prevDay);
      isOutsideMonth = true;
    } else if (cellIndex >= startDayOfWeek + daysInMonth) {
      // Trailing days from the next month
      const nextDay = cellIndex - (startDayOfWeek + daysInMonth) + 1;
      cellDate = new Date(year, month + 1, nextDay);
      isOutsideMonth = true;
    } else {
      // Days within the currently displayed month
      const currentDay = cellIndex - startDayOfWeek + 1;
      cellDate = new Date(year, month, currentDay);
    }

    const dateKey = toDateKey(cellDate);
    const dayDeadlines = deadlinesByDate.get(dateKey) || [];

    // Create interactive date button
    const dayButton = document.createElement("button");
    dayButton.type = "button";
    dayButton.className = "calendar-day";
    dayButton.dataset.date = dateKey;

    if (isOutsideMonth) dayButton.classList.add("is-outside-month");
    if (dateKey === todayKey) dayButton.classList.add("is-today");
    if (dateKey === state.selectedDate) dayButton.classList.add("is-selected");

    // Accessible screen-reader label describing date and deadline count
    const readable = formatReadableDate(dateKey);
    const taskCountLabel =
      dayDeadlines.length > 0
        ? `, ${dayDeadlines.length} deadline${dayDeadlines.length > 1 ? "s" : ""}`
        : "";
    dayButton.setAttribute("aria-label", `${readable}${taskCountLabel}`);
    dayButton.setAttribute("aria-pressed", String(dateKey === state.selectedDate));

    // Day number label
    const dayNumberEl = document.createElement("span");
    dayNumberEl.className = "calendar-day-number";
    dayNumberEl.textContent = String(cellDate.getDate());
    dayButton.appendChild(dayNumberEl);

    // Priority dots container
    const dotsEl = document.createElement("div");
    dotsEl.className = "day-dots";

    // Sort dots so High priority appears first, up to 3 visible dots
    const sortedDayDeadlines = [...dayDeadlines].sort(
      (a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
    );
    const maxVisibleDots = 3;

    sortedDayDeadlines.slice(0, maxVisibleDots).forEach((item) => {
      const dot = document.createElement("span");
      dot.className = `priority-dot dot-${item.priority.toLowerCase()}`;
      if (item.completed) dot.classList.add("is-completed-dot");
      dot.title = `${item.title} (${item.priority} Priority)`;
      dotsEl.appendChild(dot);
    });

    if (sortedDayDeadlines.length > maxVisibleDots) {
      const overflow = document.createElement("span");
      overflow.className = "dot-overflow";
      overflow.textContent = `+${sortedDayDeadlines.length - maxVisibleDots}`;
      dotsEl.appendChild(overflow);
    }

    dayButton.appendChild(dotsEl);

    // Clicking a date toggles filtering the task list for that date
    dayButton.addEventListener("click", () => {
      if (state.selectedDate === dateKey) {
        state.selectedDate = null;
      } else {
        state.selectedDate = dateKey;
        // Pre-fill the Due Date input so adding a task for that day is one click faster
        dueDateInput.value = dateKey;
      }
      // If user clicked a leading/trailing day, switch calendar to that month too
      if (isOutsideMonth) {
        state.currentDate = new Date(cellDate.getFullYear(), cellDate.getMonth(), 1);
      }
      renderApp();
    });

    calendarGridEl.appendChild(dayButton);
  }
}

/**
 * Filters, sorts, and renders the Task & Deadline Tracker list.
 */
function renderTasks() {
  // 1. Apply status/priority filter and optional selected calendar date filter
  const filtered = state.deadlines.filter((item) => {
    if (state.selectedDate && item.dueDate !== state.selectedDate) {
      return false;
    }
    if (state.activeFilter === "pending") return !item.completed;
    if (state.activeFilter === "completed") return item.completed;
    if (state.activeFilter === "high") return item.priority === "High";
    return true;
  });

  // 2. Sort chronologically by due date, then by priority (High -> Medium -> Low)
  const sorted = [...filtered].sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
  });

  // 3. Update active date filter banner visibility
  if (state.selectedDate) {
    dateFilterBannerEl.hidden = false;
    dateFilterTextEl.textContent = `Showing deadlines for ${formatReadableDate(
      state.selectedDate
    )}`;
  } else {
    dateFilterBannerEl.hidden = true;
  }

  // Update subtitle count
  trackerSubtitleEl.textContent = `${sorted.length} deadline${
    sorted.length === 1 ? "" : "s"
  } shown · Sorted by due date`;

  // 4. Handle empty state vs populated list
  taskListEl.innerHTML = "";

  if (sorted.length === 0) {
    emptyStateEl.hidden = false;
    if (state.selectedDate) {
      emptyTitleEl.textContent = `No deadlines on ${formatReadableDate(state.selectedDate)}`;
      emptyDescriptionEl.textContent =
        "You have a clear schedule on this day. Click Show All Dates or add a deadline.";
    } else if (state.deadlines.length === 0) {
      emptyTitleEl.textContent = "No deadlines added yet";
      emptyDescriptionEl.textContent =
        "Use the Add New Deadline form to start tracking your coursework.";
    } else {
      emptyTitleEl.textContent = "No matching deadlines";
      emptyDescriptionEl.textContent =
        "No deadlines match the selected filter. Try switching back to All.";
    }
    return;
  }

  emptyStateEl.hidden = true;

  // 5. Render each deadline row
  sorted.forEach((deadline) => {
    const li = document.createElement("li");
    li.className = `task-item${deadline.completed ? " is-completed" : ""}`;

    const countdown = getCountdownInfo(deadline.dueDate, deadline.completed);
    const priorityClass = `priority-${deadline.priority.toLowerCase()}`;
    const dotClass = `dot-${deadline.priority.toLowerCase()}`;

    li.innerHTML = `
      <div class="task-main">
        <label class="task-checkbox-label" title="Mark as ${
          deadline.completed ? "Pending" : "Completed"
        }">
          <input
            type="checkbox"
            class="task-checkbox"
            ${deadline.completed ? "checked" : ""}
            aria-label="Mark ${escapeHtml(deadline.title)} as ${
              deadline.completed ? "pending" : "completed"
            }"
          />
        </label>

        <div class="task-content">
          <div class="task-title-row">
            <span class="task-title">${escapeHtml(deadline.title)}</span>
            <span class="priority-badge ${priorityClass}">
              <span class="priority-dot ${dotClass}" aria-hidden="true"></span>
              ${escapeHtml(deadline.priority)}
            </span>
          </div>

          <div class="task-meta">
            <span class="task-course">${escapeHtml(deadline.subject)}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span>${escapeHtml(deadline.category)}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span>Due ${formatReadableDate(deadline.dueDate)}</span>
          </div>
        </div>
      </div>

      <div class="task-actions">
        <span class="countdown-badge ${countdown.className}">
          ${escapeHtml(countdown.label)}
        </span>
        <button
          type="button"
          class="delete-btn"
          aria-label="Delete ${escapeHtml(deadline.title)}"
          title="Delete deadline"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          </svg>
        </button>
      </div>
    `;

    // Attach event listeners directly to the checkbox and delete button
    const checkbox = li.querySelector(".task-checkbox");
    checkbox.addEventListener("change", () => toggleComplete(deadline.id));

    const deleteBtn = li.querySelector(".delete-btn");
    deleteBtn.addEventListener("click", () => deleteDeadline(deadline.id));

    taskListEl.appendChild(li);
  });
}

/**
 * Re-renders all visual sections of the application in sync.
 */
function renderApp() {
  renderStats();
  renderCalendar();
  renderTasks();
}

/* ==========================================================================
   7. Event Listeners & Application Initialization
   ========================================================================== */

function setupEventListeners() {
  // Form submission to create a deadline
  deadlineForm.addEventListener("submit", addDeadline);

  // Header "Add Deadline" button scrolls to and focuses the Title input
  jumpToFormBtn.addEventListener("click", () => {
    titleInput.scrollIntoView({ behavior: "smooth", block: "center" });
    titleInput.focus();
  });

  // Calendar Month Navigation: Previous, Next, and Today
  prevMonthBtn.addEventListener("click", () => {
    state.currentDate = new Date(
      state.currentDate.getFullYear(),
      state.currentDate.getMonth() - 1,
      1
    );
    renderCalendar();
  });

  nextMonthBtn.addEventListener("click", () => {
    state.currentDate = new Date(
      state.currentDate.getFullYear(),
      state.currentDate.getMonth() + 1,
      1
    );
    renderCalendar();
  });

  todayBtn.addEventListener("click", () => {
    const now = new Date();
    state.currentDate = new Date(now.getFullYear(), now.getMonth(), 1);
    renderCalendar();
  });

  // Filter Segmented Buttons (All, Pending, Completed, High Priority)
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.activeFilter = button.dataset.filter;

      filterButtons.forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");

      renderTasks();
    });
  });

  // Clear selected date filter from banner
  clearDateFilterBtn.addEventListener("click", () => {
    state.selectedDate = null;
    renderApp();
  });

  // Reset all filters from empty state button
  resetFiltersBtn.addEventListener("click", () => {
    state.selectedDate = null;
    state.activeFilter = "all";

    filterButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === "all");
    });

    renderApp();
  });
}

/**
 * Initializes the app on page load.
 */
function init() {
  const now = new Date();

  // Display formatted current date in the top header
  todayLabelEl.textContent = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Default form Due Date input to today's date
  dueDateInput.value = toDateKey(now);

  // Set calendar starting month to current month
  state.currentDate = new Date(now.getFullYear(), now.getMonth(), 1);

  loadFromLocalStorage();
  setupEventListeners();
  renderApp();
}

// Start the application once the DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
