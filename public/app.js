const $ = id => document.getElementById(id);
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const COLORS = ["#f2c94c","#5fc4a0","#a88ff0","#ee86a8","#f0a061","#6ea8e8"];
const now = new Date(), pad = n => String(n).padStart(2, "0");
let today = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
const sum = a => a.reduce((x, y) => x + y, 0), fmt = n => n.toLocaleString();
let people = [], chart, code = "", who = null, month = now.getMonth() + 1, year = Math.max(2026, now.getFullYear()), view = "day", day = today;
const GOAL = 10000;
let icons = [];
const picture = id => { const img = new Image(); img.src = `/api/icons?id=${id}`; img.alt = ""; img.className = "face"; return img; };
const face = p => p.icon ? picture(p.icon) : p.emoji;
try { code = localStorage.code || ""; } catch {}
const invite = location.hash.slice(1);
if (invite) { code = invite; try { localStorage.code = invite; } catch {} }

const toast = msg => { $("toast").textContent = msg; clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").textContent = "", 4000); };

async function api(body) {
  const res = await fetch("/api/steps", { method: body ? "POST" : "GET", headers: { "x-code": code }, body: body && JSON.stringify(body) });
  if (res.status === 401) {
    code = prompt("Enter the family code") || "";
    if (code) return api(body);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  try { localStorage.code = code; } catch {}
  return data;
}

async function load() {
  try { people = await api();
    const res = await fetch("/api/icons", { headers: { "x-code": code } }).catch(() => null);
    icons = res?.ok ? await res.json() : [];
    people.forEach((p, i) => {
      const chosen = p.emoji.replace("icon:", "");
      p.icon = icons.includes(chosen) ? chosen : icons[i % icons.length];
    });
    render(); picker(); }
  catch (e) { $("total").textContent = "Couldn’t load steps. Refresh to try again."; toast(e.message); }
}

const entries = (p, prefix) => Object.entries(p.days).filter(([d]) => d.startsWith(prefix));

function render() {
  const y = String(year), m = pad(month);
  const prefix = view === "day" ? day : view === "month" ? `${y}-${m}` : y;
  const length = view === "month" ? new Date(year, month, 0).getDate() : (new Date(year, 1, 29).getDate() === 29 ? 366 : 365);
  const label = view === "day" ? new Date(`${day}T12:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : view === "month" ? `${MONTHS[month - 1]} ${y}` : `all of ${y}`;
  $("showing").textContent = `📅 Showing ${label}`;
  document.querySelectorAll("#views button").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === view));
  $("dayNav").hidden = view !== "day";
  $("day").value = day;
  $("years").hidden = view === "day";
  $("month").hidden = view !== "month";
  $("month").value = month;
  $("years").replaceChildren(...years.map(n => chip(n, n === year, () => { year = n; render(); })));
  const rows = people.map((p, i) => {
    const vals = entries(p, prefix).map(e => e[1]);
    return { ...p, color: COLORS[i % COLORS.length], total: sum(vals), hits: vals.filter(v => v >= GOAL).length };
  }).sort((a, b) => view === "day" ? b.total - a.total : b.hits - a.hits || b.total - a.total);
  const latest = people.flatMap(p => Object.keys(p.days)).sort().at(-1);
  $("jump").hidden = !latest || rows.some(r => r.total);
  $("jump").textContent = `No steps for ${label}. Show the latest (${latest}) →`;
  $("jump").onclick = () => showDate(latest);
  $("total").textContent = view === "day"
    ? `${rows.filter(r => r.hits).length} of ${rows.length} hit 10k 🎯`
    : `${fmt(sum(rows.map(r => r.total)))} steps together`;
  $("boardTitle").textContent = view === "day" ? "Daily 10k goal" : "Goal days";
  $("board").innerHTML = rows.length ? "" : "<li>No challengers yet. Tap Log to join.</li>";
  rows.forEach(r => {
    const li = document.createElement("li");
    li.innerHTML = `<div class="row"><span></span><span></span></div><div class="lane"><div class="fill" style="--c:${r.color}"><button class="runner" aria-label="Cheer"></button></div></div><small></small>`;
    const [name, score] = li.querySelectorAll(".row span");
    name.textContent = r.name;
    score.textContent = view === "day" ? `${fmt(r.total)}${r.hits ? " ✅" : ""}` : `🎯 ${r.hits} day${r.hits === 1 ? "" : "s"}`;
    li.querySelector("small").textContent = view === "day"
      ? (r.hits ? "Goal smashed!" : `${fmt(GOAL - r.total)} steps to go`)
      : `${fmt(r.total)} total steps. 10k on ${r.hits} of ${length} days.`;
    const buddy = li.querySelector(".runner");
    buddy.append(face(r));
    buddy.onclick = () => { buddy.classList.remove("hop"); void buddy.offsetWidth; buddy.classList.add("hop"); toast(`Go ${r.name}! 🎉`); };
    $("board").append(li);
    const share = view === "day" ? r.total / GOAL : r.hits / length;
    setTimeout(() => li.querySelector(".fill").style.width = `max(36px, ${Math.min(share, 1) * 100}%)`, 50);
  });
  scene(rows);
  if (!$("stats").hidden) draw(rows);
}

let focus = null;
const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th","st","nd","rd"][n % 10] || "th");

// daily view: one week of rankings for one person, then everyone on a shared track
function scene(rows) {
  $("daily").hidden = view !== "day" || !rows.length;
  if ($("daily").hidden) return;
  let saved; try { saved = localStorage.name; } catch {}
  const me = rows.find(r => r.name === (focus || saved)) || rows[0];

  const monday = new Date(`${day}T12:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  $("week").replaceChildren(...[..."MTWTFSS"].map((letter, i) => {
    const d = new Date(monday); d.setUTCDate(d.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10), steps = me.days[date] || 0;
    const rank = 1 + rows.filter(r => (r.days[date] || 0) > steps).length;
    const b = chip("", date === day, () => showDate(date));
    const ring = document.createElement("span");
    ring.textContent = steps ? ordinal(rank) : "–";
    ring.style.setProperty("--p", `${Math.min(steps / GOAL, 1) * 100}%`);
    b.append(letter, ring);
    b.setAttribute("aria-label", `${date}: ${fmt(steps)} steps`);
    return b;
  }));
  $("me").replaceChildren(face(me), ` ${me.name}: ${fmt(me.days[day] || 0)}`);

  const scale = Math.max(GOAL * 1.2, ...rows.map(r => r.total));
  const at = steps => `calc((100% - 84px) * ${steps / scale})`;
  const flag = document.createElement("div");
  flag.className = "goal"; flag.textContent = "🏁 10k";
  flag.style.left = `calc(42px + ${at(GOAL)})`;
  $("scene").style.height = `${34 + rows.length * 60}px`;
  $("scene").replaceChildren(flag, ...rows.map((r, i) => {
    const b = chip("", r === me, () => { focus = r.name; render(); toast(`Go ${r.name}! 🎉`); });
    b.className = "walker";
    b.style.left = at(r.total);
    b.style.top = `${34 + people.findIndex(p => p.name === r.name) * 60}px`;
    const icon = document.createElement("i"), tag = document.createElement("small");
    icon.append(face(r));
    icon.style.animationDelay = `${-i * .17}s`;
    tag.textContent = `${r.name} ${r.total >= 1000 ? (Math.floor(r.total / 100) / 10) + "k" : r.total}`;
    b.append(icon, tag);
    return b;
  }));
}

function draw(rows) {
  if (!window.Chart) return;
  let labels, datasets;
  const y = String(year), m = pad(month);
  if (view === "day") {
    labels = rows.map(r => r.name);
    datasets = [{ label: "Steps", data: rows.map(r => r.total), backgroundColor: rows.map(r => r.color), borderColor: "#111", borderWidth: 1.5 }];
  } else {
    labels = view === "month" ? Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => i + 1) : MONTHS.map(x => x.slice(0, 3));
    datasets = rows.map(r => ({ label: r.name, backgroundColor: r.color, borderColor: view === "month" ? r.color : "#111", borderWidth: view === "month" ? 3 : 1.5, pointRadius: 0,
      data: labels.map((_, i) => view === "month" ? r.days[`${y}-${m}-${pad(i+1)}`] || 0 : sum(entries(r, `${y}-${pad(i+1)}`).map(e => e[1]))) }));
    if (view === "month") datasets.push({ label: "10k goal", data: labels.map(() => GOAL), borderColor: "#111", borderDash: [6, 4], pointRadius: 0 });
  }
  $("chartTitle").textContent = view === "day" ? "Steps this day" : view === "month" ? "Daily steps this month" : `Steps by month, ${y}`;
  chart?.destroy();
  chart = new Chart($("chart"), { type: view === "month" ? "line" : "bar", data: { labels, datasets }, options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } } } });
}

function fireworks(name) {
  $("party").textContent = `🎆 ${name} hit 10k! 🎆`;
  setTimeout(() => $("party").textContent = "", 3500);
  for (let i = 0; i < 7; i++) setTimeout(() => window.confetti?.({ particleCount: 90, spread: 360, startVelocity: 30, ticks: 70, origin: { x: .15 + Math.random() * .7, y: .15 + Math.random() * .4 }, disableForReducedMotion: true }), i * 300);
}

const years = [2026, 2027];
for (let y = 2028; y <= now.getFullYear(); y++) years.push(y);
$("month").append(...MONTHS.map((n, i) => new Option(n, i + 1)));
$("month").onchange = () => { month = +$("month").value; render(); };
$("day").onchange = () => { if ($("day").value) showDate($("day").value); };
document.querySelectorAll("#views button").forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
const shift = n => { const d = new Date(`${day}T12:00Z`); d.setUTCDate(d.getUTCDate() + n); showDate(d.toISOString().slice(0, 10)); };
$("prev").onclick = () => shift(-1);
$("next").onclick = () => shift(1);
$("date").value = today;

function chip(text, on, click) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text; b.onclick = click;
  b.setAttribute("aria-pressed", on);
  return b;
}
function showDate(d) {
  view = "day"; day = d; year = +d.slice(0, 4); month = +d.slice(5, 7);
  if (!years.includes(year)) years.push(year);
  render();
}
function tab(id) {
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== id);
  document.querySelectorAll("nav button").forEach(b => b.dataset.tab === id ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("filters").hidden = id === "log";
  render();
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => tab(b.dataset.tab));

// who: null = nobody picked, "" = new runner, otherwise a name
function pick(name) {
  who = name;
  $("steps").value = $("bulk").value = $("name").value = "";
  $("emoji").value = name === "" ? "🦊" : "";
  picker();
}
function picker() {
  if (who === null) {
    try { who = people.find(p => p.name === localStorage.name)?.name ?? null; } catch {}
  }
  $("who").replaceChildren(
    ...people.map(p => { const b = chip("", p.name === who, () => pick(p.name)); b.append(face(p), ` ${p.name}`); return b; }),
    chip("➕ New challenger", who === "", () => pick("")));
  $("form").hidden = who === null;
  $("emoji").hidden = icons.length > 0;
  $("tiles").replaceChildren(...icons.map(id => {
    const b = chip("", $("emoji").value === `icon:${id}`, () => {
      $("emoji").replaceChildren(new Option("Keep current", ""), new Option("Picture", `icon:${id}`, true, true));
      [...$("tiles").children].forEach(t => t.setAttribute("aria-pressed", t === b));
    });
    b.append(picture(id));
    b.setAttribute("aria-label", "Choose this buddy");
    return b;
  }));
  $("newFields").hidden = who !== "";
  $("formTitle").textContent = who ? `2. Add steps for ${who}` : "2. Join the challenge";
  $("save").textContent = who ? "Save steps" : "Join the challenge";
  const days = Object.entries(people.find(p => p.name === who)?.days || {}).sort().reverse().slice(0, 7);
  $("recent").replaceChildren();
  if (!days.length) return;
  $("recent").append("Recent days (tap to edit)", ...days.map(([d, n]) => chip(`${d}: ${fmt(n)}`, false, () => { $("date").value = d; $("steps").value = n; $("steps").focus(); })));
}

// counts the letter edits between two names, to catch typos
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j-1] + 1, row[j-1] + (a[i-1] !== b[j-1]));
    row = next;
  }
  return row[b.length];
}

$("form").onsubmit = async e => {
  e.preventDefault();
  const isNew = who === "", name = isNew ? $("name").value.trim().replace(/\s+/g, " ") : who;
  if (!name) return toast("Enter your name first.");
  if (isNew) {
    const close = people.find(p => distance(p.name.toLowerCase(), name.toLowerCase()) <= (name.length > 4 ? 2 : 1));
    if (close) {
      const same = close.name.toLowerCase() === name.toLowerCase();
      if (same || !confirm(`“${close.name}” is already in the challenge. Press OK only if you are a different person.`)) {
        who = close.name; $("emoji").value = ""; picker();
        return toast(`Switched to ${close.name}. Check and save.`);
      }
    }
  }
  const days = {}, bad = [];
  if ($("steps").value) days[$("date").value] = $("steps").value;
  for (const line of $("bulk").value.split("\n").filter(l => l.trim())) {
    const x = line.trim().match(/^(?:(\d{4})-(\d\d?)-(\d\d?)|(\d\d?)\/(\d\d?)\/(\d{4}))[\s,;]+([\d,]+)$/);
    if (x) days[`${x[1] || x[6]}-${pad(x[2] || x[4])}-${pad(x[3] || x[5])}`] = x[7];
    else bad.push(line);
  }
  if (bad.length) return toast(`Fix this line: ${bad[0]}`);
  const dates = Object.keys(days).sort();
  if (!isNew && !dates.length && !$("emoji").value) return toast("Enter your steps first.");
  if (!isNew && !dates.length) return toast("Add a day’s steps to change your icon.");
  $("save").disabled = true;
  try {
    await api({ code, name, isNew, emoji: $("emoji").value, entries: days });
    try { localStorage.name = name; } catch {}
    pick(name);
    await load();
    if (Object.values(days).some(v => +String(v).replace(/,/g, "") >= GOAL)) fireworks(name);
    if (dates.length) { showDate(dates.at(-1)); tab("race"); toast("Saved!"); }
    else toast(`Welcome, ${name}! Add your first steps.`);
  } catch (err) { toast(err.message); }
  $("save").disabled = false;
};
load();

// Pick up other people's saves, and a new day, when someone comes back to the page
let lastLoad = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  const d = new Date(), current = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  if (current !== today) {
    if ($("date").value === today) $("date").value = current;
    const wasToday = day === today;
    today = current;
    if (wasToday) showDate(current);
  }
  if (Date.now() - lastLoad > 30000) { lastLoad = Date.now(); load(); }
});
