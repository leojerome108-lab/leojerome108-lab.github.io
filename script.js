// Typing effect in the terminal: edit these lines to change what it types
const lines = [
  "Leo: student, coder, builder.",
  "11th grader at Lane Tech, Chicago.",
  "founder of Nodefront.",
  "building something new every week.",
];

const typed = document.getElementById("typed");
let line = 0;
let char = 0;
let deleting = false;

function tick() {
  const current = lines[line];
  if (!deleting) {
    char++;
    typed.textContent = current.slice(0, char);
    if (char === current.length) {
      deleting = true;
      return setTimeout(tick, 1800); // pause before deleting
    }
  } else {
    char--;
    typed.textContent = current.slice(0, char);
    if (char === 0) {
      deleting = false;
      line = (line + 1) % lines.length;
    }
  }
  setTimeout(tick, deleting ? 35 : 70);
}
tick();

// Fade sections in as you scroll down to them
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, { threshold: 0.15 });

document.querySelectorAll(".section").forEach((el) => {
  el.classList.add("reveal");
  observer.observe(el);
});

// ===== Habit tracker =====
// Same idea as the Habit Grid plugin in my Obsidian vault:
// each day is "-" (empty), "y" (✅) or "n" (❌), and a click moves to the next one.
const NEXT = { "-": "y", y: "n", n: "-" };
const SHOW = { "-": "", y: "✅", n: "❌" };
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEFAULT_HABITS = ["Gym", "Lacrosse", "Friends", "Reading", "Spent money"];
const STORAGE_KEY = "leo-habit-tracker";

const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function mondayOf(d) {
  const back = (d.getDay() + 6) % 7; // days since Monday
  return addDays(d, -back);
}

// Saved data looks like: { habits: [...], weeks: { "2026-11-30": { Gym: "yyn----" } } }
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.habits)) return saved;
  } catch (e) { /* storage blocked or empty: start fresh */ }
  return { habits: [...DEFAULT_HABITS], weeks: {} };
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  document.dispatchEvent(new Event("habits-changed")); // tells the dashboard to update
}

const data = load();

// Goals for each habit. Types:
//   "daily"  - aim for every day (the default)
//   "weekly" - aim for `target` times a week; going over earns extra credit
//   "avoid"  - something you DON'T want to do: each ✅ takes points away
if (!data.settings) {
  data.settings = { Gym: { type: "weekly", target: 4 }, "Spent money": { type: "avoid" } };
}
const goalOf = (habit) => data.settings[habit] || { type: "daily" };
const goalLabel = (g) => (g.type === "weekly" ? `${g.target}×/wk` : g.type === "avoid" ? "avoid" : "");
let openSettings = null; // which habit's ⚙ panel is open
let weekStart = mondayOf(new Date());

const grid = document.getElementById("habit-grid");
const weekTitle = document.getElementById("week-title");

function renderHabits() {
  const key = fmt(weekStart);
  const week = data.weeks[key] || (data.weeks[key] = {});
  const end = addDays(weekStart, 6);
  weekTitle.textContent = `${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getDate()} – ${MONTH_NAMES[end.getMonth()]} ${end.getDate()}`;

  const today = fmt(new Date());
  let html = "<thead><tr><th>habit</th>";
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const cls = fmt(d) === today ? ' class="today"' : "";
    html += `<th${cls}>${DAY_NAMES[d.getDay()]}<span class="day-date">${d.getMonth() + 1}/${d.getDate()}</span></th>`;
  }
  html += "</tr></thead><tbody>";

  data.habits.forEach((habit, h) => {
    const marks = (week[habit] || "-------").padEnd(7, "-");
    const avoid = goalOf(habit).type === "avoid" ? " avoid" : "";
    html += `<tr><td class="habit-name"></td>`;
    for (let i = 0; i < 7; i++) {
      const isToday = fmt(addDays(weekStart, i)) === today ? " today" : "";
      html += `<td class="habit-cell${isToday}${avoid}" data-h="${h}" data-i="${i}">${SHOW[marks[i]]}</td>`;
    }
    html += "</tr>";
    if (openSettings === habit) html += `<tr class="settings-row"><td colspan="8" data-h="${h}"></td></tr>`;
  });
  grid.innerHTML = html + "</tbody>";

  // Put habit names in with textContent so typed names can't break the page
  grid.querySelectorAll(".habit-name").forEach((td, h) => {
    const habit = data.habits[h];
    td.textContent = habit;
    const label = goalLabel(goalOf(habit));
    if (label) {
      const tag = document.createElement("span");
      tag.className = `goal-tag ${goalOf(habit).type}`;
      tag.textContent = label;
      td.appendChild(tag);
    }
    const gear = document.createElement("button");
    gear.className = "gear";
    gear.title = "set goal";
    gear.textContent = "⚙";
    gear.addEventListener("click", () => {
      openSettings = openSettings === habit ? null : habit;
      renderHabits();
    });
    td.appendChild(gear);
    const btn = document.createElement("button");
    btn.className = "remove";
    btn.title = "remove habit";
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      if (!confirmRemove(data.habits[h])) {
        btn.textContent = "remove?";
        btn.classList.add("armed");
        setTimeout(() => { btn.textContent = "×"; btn.classList.remove("armed"); }, 2000);
        return;
      }
      delete data.settings[data.habits[h]];
      data.habits.splice(h, 1);
      save();
      renderHabits();
    });
    td.appendChild(btn);
  });

  // The ⚙ goal panel for one habit
  const panel = grid.querySelector(".settings-row td");
  if (panel) {
    const habit = data.habits[+panel.dataset.h];
    const g = goalOf(habit);
    panel.innerHTML =
      `<label>goal: <select class="goal-type">` +
      `<option value="daily">every day</option>` +
      `<option value="weekly">times a week</option>` +
      `<option value="avoid">avoid it (✅ loses points)</option></select></label>` +
      `<label class="goal-num" ${g.type === "weekly" ? "" : "hidden"}> times: <input type="number" min="1" max="7" value="${g.target || 3}"></label>` +
      `<span class="goal-hint"></span>`;
    const sel = panel.querySelector("select"), num = panel.querySelector("input"), hint = panel.querySelector(".goal-hint");
    sel.value = g.type;
    const hints = {
      daily: "each day you check it adds to your score",
      weekly: "hit the number for 100%, every extra time is extra credit",
      avoid: "days without a ✅ count as wins, each ✅ takes points away",
    };
    hint.textContent = hints[g.type];
    const update = () => {
      const type = sel.value;
      const target = Math.min(7, Math.max(1, parseInt(num.value, 10) || 1));
      if (type === "daily") delete data.settings[habit];
      else data.settings[habit] = type === "weekly" ? { type, target } : { type };
      save();
      renderHabits();
    };
    sel.addEventListener("change", update);
    num.addEventListener("change", update);
  }
}

// Removing takes two clicks: the first shows "remove?", a second within 2s removes it
let armed = null;
function confirmRemove(name) {
  if (armed === name) { armed = null; return true; }
  armed = name;
  setTimeout(() => { if (armed === name) armed = null; }, 2000);
  return false;
}

grid.addEventListener("click", (e) => {
  const cell = e.target.closest(".habit-cell");
  if (!cell) return;
  const habit = data.habits[+cell.dataset.h];
  const i = +cell.dataset.i;
  const week = data.weeks[fmt(weekStart)];
  const marks = (week[habit] || "-------").padEnd(7, "-");
  const next = NEXT[marks[i]] || "y";
  week[habit] = marks.slice(0, i) + next + marks.slice(i + 1);
  cell.textContent = SHOW[next];
  save();
});

document.getElementById("prev-week").addEventListener("click", () => { weekStart = addDays(weekStart, -7); renderHabits(); });
document.getElementById("next-week").addEventListener("click", () => { weekStart = addDays(weekStart, 7); renderHabits(); });

document.getElementById("add-habit").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("new-habit");
  const name = input.value.trim();
  if (name && !data.habits.includes(name)) {
    data.habits.push(name);
    save();
    renderHabits();
  }
  input.value = "";
});

renderHabits();
