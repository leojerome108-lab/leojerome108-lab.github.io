// ===== Visitor profiles, stored in Supabase =====
// Talks to Supabase's REST API with plain fetch (no extra libraries).
// Your own profile's id + secret edit key are saved in YOUR browser, so only you can edit it.

const MY_KEY = "leo-my-profile"; // localStorage: { id, token }
const LIMITS = { highlights: 8, interests: 12, projects: 8, habits: 12 };

const configured = typeof SUPABASE_URL === "string" && SUPABASE_URL.startsWith("https://");
const headers = () => {
  const h = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };
  if (SUPABASE_KEY.startsWith("eyJ")) h.Authorization = `Bearer ${SUPABASE_KEY}`; // older-style keys
  return h;
};

async function api(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const COLUMNS = "id,created_at,name,bio,highlights,interests,projects,habits";
const listProfiles = () => api(`profiles?select=${COLUMNS}&order=created_at.desc&limit=200`);
const getProfile = async (id) => (await api(`profiles?select=${COLUMNS}&id=eq.${encodeURIComponent(id)}`))[0];

function getMine() {
  try { return JSON.parse(localStorage.getItem(MY_KEY)); } catch (e) { return null; }
}
function setMine(v) {
  try { v ? localStorage.setItem(MY_KEY, JSON.stringify(v)) : localStorage.removeItem(MY_KEY); } catch (e) { /* ignore */ }
}

// ---------- small helpers to build HTML safely ----------
// Everything visitors type goes in with textContent, never innerHTML, so nobody can inject code.
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const $ = (id) => document.getElementById(id);
const ACCENTS = ["var(--cyan)", "var(--magenta)", "var(--lime)", "var(--orange)", "var(--violet)", "var(--yellow)"];

// ---------- views ----------
function show(viewId) {
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== viewId));
  window.scrollTo(0, 0);
}

async function renderList() {
  show("view-list");
  const box = $("profile-list");
  box.textContent = "loading…";

  const mine = getMine();
  const bar = $("my-profile-bar");
  bar.hidden = !mine;
  if (mine) {
    bar.innerHTML = "";
    bar.append("You have a profile. ");
    const a = el("a", "", "view it"); a.href = `#p/${mine.id}`;
    const b = el("a", "", "edit it"); b.href = "#edit";
    bar.append(a, " · ", b);
  }

  try {
    const people = await listProfiles();
    box.textContent = "";
    if (!people.length) { box.append(el("div", "dash-empty", "No profiles yet. Be the first!")); return; }
    people.forEach((p, i) => {
      const card = el("a", "profile-card");
      card.href = `#p/${p.id}`;
      card.style.setProperty("--accent", ACCENTS[i % ACCENTS.length]);
      card.append(el("div", "avatar", p.name.trim().charAt(0).toUpperCase() || "?"));
      const info = el("div", "pc-info");
      info.append(el("h3", "", p.name));
      if (p.bio) info.append(el("p", "", p.bio.length > 90 ? p.bio.slice(0, 90) + "…" : p.bio));
      const counts = [
        p.highlights.length && `${p.highlights.length} highlight${p.highlights.length === 1 ? "" : "s"}`,
        p.projects.length && `${p.projects.length} project${p.projects.length === 1 ? "" : "s"}`,
        p.habits.length && `${p.habits.length} habit${p.habits.length === 1 ? "" : "s"}`,
      ].filter(Boolean).join(" · ");
      if (counts) info.append(el("div", "pc-meta", counts));
      card.append(info);
      box.append(card);
    });
  } catch (e) {
    box.textContent = "";
    box.append(el("div", "dash-empty", "Couldn't load profiles right now. Try again in a minute."));
    console.error(e);
  }
}

async function renderProfile(id) {
  show("view-profile");
  const page = $("profile-page");
  page.textContent = "loading…";
  try {
    const p = await getProfile(id);
    page.textContent = "";
    if (!p) { page.append(el("div", "dash-empty", "This profile doesn't exist (anymore).")); return; }

    const head = el("div", "pp-head");
    head.append(el("div", "avatar big", p.name.trim().charAt(0).toUpperCase() || "?"));
    const t = el("div");
    t.append(el("h2", "pp-name", p.name));
    if (p.bio) t.append(el("p", "about-text", p.bio));
    head.append(t);
    page.append(head);

    const mine = getMine();
    if (mine && mine.id === p.id) {
      const edit = el("a", "edit-link", "✎ edit my profile");
      edit.href = "#edit";
      page.append(edit);
    }

    const section = (title) => {
      const s = el("div", "pp-section");
      const h = el("h3");
      h.append(el("span", "hash", "# "), title);
      s.append(h);
      page.append(s);
      return s;
    };

    if (p.highlights.length) {
      const grid = el("div", "highlights");
      p.highlights.forEach((hl, i) => {
        const c = el("div", "highlight");
        c.style.setProperty("--accent", ACCENTS[i % ACCENTS.length]);
        c.append(el("div", "big", hl.value || ""), el("div", "label", hl.label || ""));
        grid.append(c);
      });
      section("highlights").append(grid);
    }
    if (p.interests.length) {
      const chips = el("div", "chips");
      p.interests.forEach((x, i) => {
        const c = el("span", "chip", x);
        c.style.setProperty("--accent", ACCENTS[i % ACCENTS.length]);
        chips.append(c);
      });
      section("interests").append(chips);
    }
    if (p.projects.length) {
      const grid = el("div", "cards projects");
      p.projects.forEach((pr, i) => {
        const c = el("article", "project");
        c.style.setProperty("--accent", ACCENTS[i % ACCENTS.length]);
        c.append(el("h3", "", pr.title || ""));
        if (pr.description) c.append(el("p", "", pr.description));
        grid.append(c);
      });
      section("projects").append(grid);
    }
    if (p.habits.length) {
      const list = el("ul", "habit-list");
      p.habits.forEach((h) => list.append(el("li", "", h)));
      section("habits").append(list);
    }
    page.append(el("p", "pp-date", `joined ${new Date(p.created_at).toLocaleDateString()}`));
  } catch (e) {
    page.textContent = "";
    page.append(el("div", "dash-empty", "Couldn't load this profile right now."));
    console.error(e);
  }
}

// ---------- the form ----------
const ROW_FIELDS = {
  highlights: [["value", "big text, e.g. 5:04", 12], ["label", "what it is, e.g. mile", 30]],
  interests: [["text", "e.g. basketball", 30]],
  projects: [["title", "project name", 40], ["description", "what it is", 140]],
  habits: [["text", "e.g. read 20 min", 30]],
};

function addRow(list, values = {}) {
  const rows = document.querySelector(`.rows[data-list="${list}"]`);
  if (rows.children.length >= LIMITS[list]) return;
  const row = el("div", "row");
  ROW_FIELDS[list].forEach(([key, placeholder, max]) => {
    const input = el("input");
    input.dataset.key = key;
    input.placeholder = placeholder;
    input.maxLength = max;
    input.value = values[key] || "";
    row.append(input);
  });
  const x = el("button", "row-x", "×");
  x.type = "button";
  x.title = "remove";
  x.addEventListener("click", () => row.remove());
  row.append(x);
  rows.append(row);
}

function readRows(list) {
  return [...document.querySelectorAll(`.rows[data-list="${list}"] .row`)]
    .map((row) => {
      const o = {};
      row.querySelectorAll("input").forEach((i) => (o[i.dataset.key] = i.value.trim()));
      return o;
    })
    .filter((o) => Object.values(o).some(Boolean));
}

function fillForm(p) {
  const f = $("profile-form");
  f.name.value = p ? p.name : "";
  f.bio.value = p ? p.bio : "";
  Object.keys(ROW_FIELDS).forEach((list) => {
    document.querySelector(`.rows[data-list="${list}"]`).textContent = "";
    const items = p ? p[list] : [];
    items.forEach((it) => addRow(list, typeof it === "string" ? { text: it } : it));
    if (!items.length) addRow(list);
  });
}

async function renderForm(editing) {
  show("view-form");
  $("form-msg").textContent = "";
  const mine = getMine();
  if (editing && mine) {
    $("form-title").textContent = "edit your profile";
    $("delete-btn").hidden = false;
    try { fillForm(await getProfile(mine.id)); } catch (e) { fillForm(null); }
  } else if (mine) {
    // only one profile per browser
    location.hash = "#edit";
  } else {
    $("form-title").textContent = "make your profile";
    $("delete-btn").hidden = true;
    fillForm(null);
  }
}

document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => addRow(b.dataset.add)));

// Pull habit names from the habit tracker on the home page (same browser)
$("import-habits").addEventListener("click", () => {
  let habits = [];
  try { habits = JSON.parse(localStorage.getItem("leo-habit-tracker")).habits || []; } catch (e) { /* none */ }
  if (!habits.length) { $("form-msg").textContent = "no habits found in your tracker yet"; return; }
  const have = new Set(readRows("habits").map((h) => h.text));
  const rows = document.querySelector('.rows[data-list="habits"]');
  [...rows.children].forEach((r) => { if (![...r.querySelectorAll("input")].some((i) => i.value.trim())) r.remove(); });
  habits.filter((h) => !have.has(h)).forEach((h) => addRow("habits", { text: h }));
});

$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = $("form-msg");
  const body = {
    name: f.name.value.trim(),
    bio: f.bio.value.trim(),
    highlights: readRows("highlights").map((h) => ({ value: h.value, label: h.label })),
    interests: readRows("interests").map((x) => x.text),
    projects: readRows("projects").map((p) => ({ title: p.title, description: p.description })),
    habits: readRows("habits").map((x) => x.text),
  };
  if (!body.name) { msg.textContent = "add a name first"; return; }
  $("save-btn").disabled = true;
  msg.textContent = "saving…";
  try {
    const mine = getMine();
    if (mine) {
      const ok = await api("rpc/update_profile", {
        method: "POST",
        body: JSON.stringify({
          p_id: mine.id, p_token: mine.token, p_name: body.name, p_bio: body.bio,
          p_highlights: body.highlights, p_interests: body.interests, p_projects: body.projects, p_habits: body.habits,
        }),
      });
      if (!ok) throw new Error("edit key didn't match");
      location.hash = `#p/${mine.id}`;
    } else {
      const id = crypto.randomUUID();
      const token = crypto.randomUUID();
      await api("profiles", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ id, edit_token: token, ...body }),
      });
      setMine({ id, token });
      location.hash = `#p/${id}`;
    }
  } catch (err) {
    msg.textContent = "couldn't save. Check your entries and try again";
    console.error(err);
  } finally {
    $("save-btn").disabled = false;
  }
});

// Delete takes two clicks
let deleteArmed = false;
$("delete-btn").addEventListener("click", async () => {
  const btn = $("delete-btn");
  if (!deleteArmed) {
    deleteArmed = true;
    btn.textContent = "click again to delete for good";
    setTimeout(() => { deleteArmed = false; btn.textContent = "delete my profile"; }, 3000);
    return;
  }
  const mine = getMine();
  try {
    await api("rpc/delete_profile", { method: "POST", body: JSON.stringify({ p_id: mine.id, p_token: mine.token }) });
    setMine(null);
    location.hash = "#list";
  } catch (e) {
    $("form-msg").textContent = "couldn't delete right now";
    console.error(e);
  }
});

// ---------- routing ----------
function route() {
  if (!configured) {
    document.querySelectorAll(".view").forEach((v) => (v.hidden = true));
    $("not-set-up").hidden = false;
    return;
  }
  const h = location.hash;
  if (h.startsWith("#p/")) renderProfile(h.slice(3));
  else if (h === "#new") renderForm(false);
  else if (h === "#edit") renderForm(true);
  else renderList();
}
window.addEventListener("hashchange", route);
route();
