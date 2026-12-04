// ===== Dashboard =====
// Uses the habit tracker's data from script.js (data, fmt, addDays, mondayOf, DAY_NAMES, MONTH_NAMES).
// A day's score = habits checked ✅ that day ÷ number of habits.
// Days before you started tracking don't count against you. Future days are skipped.

const GRADES = [
  { min: 90, letter: "A" },
  { min: 80, letter: "B" },
  { min: 70, letter: "C" },
  { min: 60, letter: "D" },
  { min: 0, letter: "F" },
];
const gradeOf = (pct) => GRADES.find((g) => pct >= g.min).letter;
const badge = (pct) => `<span class="grade g-${gradeOf(pct)}">${gradeOf(pct)}</span>`;
const pctText = (p) => `${Math.round(p)}%`;

// What's in one box: "y", "n" or "-"
function markOn(habit, date) {
  const week = data.weeks[fmt(mondayOf(date))];
  if (!week || !week[habit]) return "-";
  return week[habit][(date.getDay() + 6) % 7] || "-";
}

// The first day you ever clicked a box
function firstTrackedDay() {
  let first = null;
  for (const [key, week] of Object.entries(data.weeks)) {
    for (const marks of Object.values(week)) {
      const i = marks.search(/[yn]/);
      if (i < 0) continue;
      const [y, m, d] = key.split("-").map(Number);
      const day = new Date(y, m - 1, d + i);
      if (!first || day < first) first = day;
    }
  }
  return first;
}

const todayDate = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };

// Returns a 0-100 score for a day, or null if that day doesn't count
function dayScore(date, start) {
  if (!start || date < start || date > todayDate() || data.habits.length === 0) return null;
  const done = data.habits.filter((h) => markOn(h, date) === "y").length;
  return (done / data.habits.length) * 100;
}

// Average score over a range of days (inclusive), or null if none count
function rangeScore(from, to, start) {
  let sum = 0, n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = dayScore(d, start);
    if (s !== null) { sum += s; n++; }
  }
  return n ? sum / n : null;
}

function level(score) {
  if (score === null) return "none";
  if (score === 0) return "l0";
  if (score < 34) return "l1";
  if (score < 67) return "l2";
  if (score < 100) return "l3";
  return "l4";
}

// Current streak counts back from today. If today isn't checked yet, it starts from yesterday
// so your streak doesn't look broken in the morning.
function streaks(habit, start) {
  const today = todayDate();
  let current = 0;
  let d = markOn(habit, today) === "y" ? today : addDays(today, -1);
  while (d >= start && markOn(habit, d) === "y") { current++; d = addDays(d, -1); }
  let best = 0, run = 0;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    run = markOn(habit, day) === "y" ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best };
}

// ---------- rendering ----------
const $ = (id) => document.getElementById(id);
let view = "week";
let offset = 0; // 0 = this week/month/year, -1 = the one before, etc.

function renderDashboard() {
  const start = firstTrackedDay();
  $("dash-empty").hidden = !!start;
  $("dash-body").hidden = !start;
  if (!start) return;

  const today = todayDate();
  const thisMon = mondayOf(today);

  // stat tiles
  const wk = rangeScore(thisMon, addDays(thisMon, 6), start);
  const lastWk = rangeScore(addDays(thisMon, -7), addDays(thisMon, -1), start);
  $("stat-week").textContent = wk === null ? "–" : pctText(wk);
  $("stat-week-grade").outerHTML = `<span id="stat-week-grade">${wk === null ? "" : badge(wk)}</span>`;
  if (wk !== null && lastWk !== null) {
    const diff = Math.round(wk - lastWk);
    $("stat-change").innerHTML = diff >= 0
      ? `<span class="up">▲ ${diff}%</span> vs last week`
      : `<span class="down">▼ ${Math.abs(diff)}%</span> vs last week`;
  } else {
    $("stat-change").textContent = "first week tracked";
  }

  const all = rangeScore(start, today, start);
  $("stat-overall").textContent = all === null ? "–" : pctText(all);
  $("stat-overall-grade").outerHTML = `<span id="stat-overall-grade">${all === null ? "" : badge(all)}</span>`;
  let checks = 0;
  for (const week of Object.values(data.weeks)) for (const m of Object.values(week)) checks += (m.match(/y/g) || []).length;
  $("stat-total").textContent = `${checks} ✅ since ${MONTH_NAMES[start.getMonth()]} ${start.getDate()}`;

  // streaks
  const rows = data.habits.map((h) => ({ h, ...streaks(h, start) }));
  const top = rows.reduce((a, b) => (b.current > (a ? a.current : -1) ? b : a), null);
  $("stat-streak").textContent = top ? `${top.current} day${top.current === 1 ? "" : "s"}` : "–";
  $("stat-streak-habit").textContent = top && top.current > 0 ? top.h : "check a habit today to start one";

  const table = $("streaks");
  table.innerHTML = "<tr><th>habit</th><th>current</th><th>best</th></tr>";
  rows.forEach((r) => {
    const tr = document.createElement("tr");
    const name = document.createElement("td");
    name.textContent = r.h; // textContent so typed names can't break the page
    tr.appendChild(name);
    tr.insertAdjacentHTML("beforeend",
      `<td class="${r.current > 0 ? "fire" : ""}">${r.current > 0 ? "🔥 " : ""}${r.current}</td><td>${r.best}</td>`);
    table.appendChild(tr);
  });

  renderTrend(start, thisMon);
  renderBars(start, today);
  renderView(start, today);
}

// Last 8 weeks as bars, colored by grade
function renderTrend(start, thisMon) {
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const mon = addDays(thisMon, -7 * i);
    weeks.push({ mon, score: rangeScore(mon, addDays(mon, 6), start) });
  }
  let bars = "", labels = "";
  weeks.forEach((w, i) => {
    const label = `${w.mon.getMonth() + 1}/${w.mon.getDate()}`;
    const isLast = i === weeks.length - 1;
    if (w.score === null) {
      bars += `<div class="trend-col" data-tip="Week of ${label}\nno data"><div class="trend-bar" style="height:2px;background:var(--border)"></div></div>`;
    } else {
      const g = gradeOf(w.score);
      bars += `<div class="trend-col" data-tip="Week of ${label}\n${pctText(w.score)} · grade ${g}">` +
        `${isLast ? `<div class="trend-val">${pctText(w.score)}</div>` : ""}` +
        `<div class="trend-bar g-${g}" style="height:${Math.max(2, w.score)}%"></div></div>`;
    }
    labels += `<span>${label}</span>`;
  });
  $("trend").innerHTML = bars;
  $("trend").insertAdjacentHTML("afterend", "");
  let lab = $("trend").nextElementSibling;
  if (!lab || !lab.classList.contains("trend-labels")) {
    lab = document.createElement("div");
    lab.className = "trend-labels";
    $("trend").after(lab);
  }
  lab.innerHTML = labels;

  const scored = weeks.filter((w) => w.score !== null);
  if (scored.length >= 2) {
    const first = scored[0].score, last = scored[scored.length - 1].score;
    const diff = Math.round(last - first);
    $("trend-note").innerHTML = diff >= 0
      ? `<span class="up">▲ ${diff}%</span> since week of ${scored[0].mon.getMonth() + 1}/${scored[0].mon.getDate()}`
      : `<span class="down">▼ ${Math.abs(diff)}%</span> since week of ${scored[0].mon.getMonth() + 1}/${scored[0].mon.getDate()}`;
  } else {
    $("trend-note").textContent = "keep going: your trend shows up after 2 weeks";
  }
}

function dayTip(d, s) {
  const name = `${DAY_NAMES[d.getDay()]} ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
  if (s === null) return d > todayDate() ? `${name}\nnot here yet` : `${name}\nno data`;
  const done = data.habits.filter((h) => markOn(h, d) === "y");
  return `${name}\n${pctText(s)} · ${done.length}/${data.habits.length} habits` + (done.length ? `\n✅ ${done.join(", ")}` : "");
}
const cellClass = (d, s) => (s === null && d > todayDate() ? "future" : level(s));
// escape text for use inside an HTML attribute (habit names are typed by visitors)
const esc = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function renderView(start, today) {
  const v = $("view");
  if (view === "week") {
    const mon = addDays(mondayOf(today), 7 * offset);
    const sun = addDays(mon, 6);
    const s = rangeScore(mon, sun, start);
    $("period-title").innerHTML = `${MONTH_NAMES[mon.getMonth()]} ${mon.getDate()} – ${MONTH_NAMES[sun.getMonth()]} ${sun.getDate()} ${s === null ? "" : badge(s)}`;
    let html = '<div class="week-view">';
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), sc = dayScore(d, start);
      html += `<div class="cell day-tile ${cellClass(d, sc)}" data-tip="${esc(dayTip(d, sc))}">` +
        `<span class="dname">${DAY_NAMES[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}</span>` +
        `<span class="dpct">${sc === null ? "–" : pctText(sc)}</span>` +
        `${sc === null ? "<span></span>" : badge(sc)}</div>`;
    }
    v.innerHTML = html + "</div>";
  } else if (view === "month") {
    const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const ms = rangeScore(first, last, start);
    $("period-title").innerHTML = `${MONTH_NAMES[first.getMonth()]} ${first.getFullYear()} ${ms === null ? "" : badge(ms)}`;
    let html = '<div class="month-view">';
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "week"].forEach((h) => (html += `<div class="mh">${h}</div>`));
    for (let mon = mondayOf(first); mon <= last; mon = addDays(mon, 7)) {
      for (let i = 0; i < 7; i++) {
        const d = addDays(mon, i), sc = dayScore(d, start);
        const out = d.getMonth() !== first.getMonth() ? " out" : "";
        html += `<div class="cell mday ${cellClass(d, sc)}${out}" data-tip="${esc(dayTip(d, sc))}">${d.getDate()}</div>`;
      }
      const ws = rangeScore(mon, addDays(mon, 6), start);
      html += `<div class="wgrade" data-tip="Week of ${mon.getMonth() + 1}/${mon.getDate()}\n${ws === null ? "no data" : pctText(ws) + " · grade " + gradeOf(ws)}">${ws === null ? "" : badge(ws)}</div>`;
    }
    v.innerHTML = html + "</div>";
  } else {
    const year = today.getFullYear() + offset;
    const jan1 = new Date(year, 0, 1), dec31 = new Date(year, 11, 31);
    const ys = rangeScore(jan1, dec31, start);
    $("period-title").innerHTML = `${year} ${ys === null ? "" : badge(ys)}`;
    let grid = "", months = "", col = 0, lastMonth = -1;
    for (let mon = mondayOf(jan1); mon <= dec31; mon = addDays(mon, 7), col++) {
      for (let i = 0; i < 7; i++) {
        const d = addDays(mon, i);
        if (d.getFullYear() !== year) { grid += '<div></div>'; continue; }
        const sc = dayScore(d, start);
        grid += `<div class="cell ${cellClass(d, sc)}" data-tip="${esc(dayTip(d, sc))}"></div>`;
      }
      const ws = rangeScore(mon, addDays(mon, 6), start);
      grid += ws === null
        ? '<div class="ygrade"></div>'
        : `<div class="ygrade g-${gradeOf(ws)}" data-tip="Week of ${mon.getMonth() + 1}/${mon.getDate()}\n${pctText(ws)} · grade ${gradeOf(ws)}"></div>`;
      const m = addDays(mon, 3).getMonth(); // label a month on its first full-ish week
      months += `<span>${m !== lastMonth ? MONTH_NAMES[m] : ""}</span>`;
      lastMonth = m;
    }
    v.innerHTML = `<div class="year-wrap"><div class="year-months">${months}</div>` +
      `<div class="year-body"><div class="year-days"><span></span><span>Tue</span><span></span><span>Thu</span><span></span><span>Sat</span><span></span></div>` +
      `<div class="year-grid">${grid}</div></div>` +
      `<div class="year-note">Each square is a day (brighter = more habits done). The bottom row is each week's grade.</div></div>`;
  }
}

// Bar graph: % of days each habit was checked ✅ in the chosen range
let barRange = "week";
function renderBars(start, today) {
  let from;
  if (barRange === "week") from = mondayOf(today);
  else if (barRange === "month") from = new Date(today.getFullYear(), today.getMonth(), 1);
  else from = start;
  if (from < start) from = start;
  let days = 0;
  for (let d = from; d <= today; d = addDays(d, 1)) days++;
  const rows = data.habits.map((h) => {
    let done = 0;
    for (let d = from; d <= today; d = addDays(d, 1)) if (markOn(h, d) === "y") done++;
    return { h, done, pct: days ? (done / days) * 100 : 0 };
  });
  const box = $("habit-bars");
  box.innerHTML = "";
  if (!days) { box.textContent = "no days tracked in this range yet"; return; }
  rows.forEach((r) => {
    const g = gradeOf(r.pct);
    const row = document.createElement("div");
    row.className = "hbar-row";
    row.dataset.tip = `${r.h}\n${r.done} of ${days} day${days === 1 ? "" : "s"} · grade ${g}`;
    const name = document.createElement("span");
    name.className = "hbar-name";
    name.textContent = r.h; // textContent so typed names can't break the page
    row.appendChild(name);
    row.insertAdjacentHTML("beforeend",
      `<div class="hbar-track"><div class="hbar g-${g}" style="width:${Math.max(r.pct, 1)}%"></div></div>` +
      `<span class="hbar-val">${pctText(r.pct)}</span><span class="grade g-${g}">${g}</span>`);
    box.appendChild(row);
  });
}
document.querySelectorAll("#bar-tabs .tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll("#bar-tabs .tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    barRange = tab.dataset.range;
    renderDashboard();
  })
);

// tabs + period arrows
document.querySelectorAll("#view-tabs .tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll("#view-tabs .tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    view = tab.dataset.view;
    offset = 0;
    renderDashboard();
  })
);
$("period-prev").addEventListener("click", () => { offset--; renderDashboard(); });
$("period-next").addEventListener("click", () => { offset++; renderDashboard(); });

// hover tooltips for anything with data-tip
const tip = $("tip");
document.addEventListener("mousemove", (e) => {
  const el = e.target.closest && e.target.closest("#dashboard [data-tip]");
  if (!el) { tip.hidden = true; return; }
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  tip.style.left = `${x}px`;
  tip.style.top = `${e.clientY + 14}px`;
});

document.addEventListener("habits-changed", renderDashboard);
renderDashboard();
