const $ = id => document.getElementById(id);
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const COLORS = ["#f2c94c","#5fc4a0","#a88ff0","#ee86a8","#f0a061","#6ea8e8"];
const now = new Date(), pad = n => String(n).padStart(2, "0");
const today = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
const sum = a => a.reduce((x, y) => x + y, 0), fmt = n => n.toLocaleString();
let people = [], chart, code = "", who = null, month = "", year = Math.max(2026, now.getFullYear());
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
  try { people = await api(); render(); picker(); }
  catch (e) { $("total").textContent = "Couldn’t load steps. Refresh to try again."; toast(e.message); }
}

const entries = (p, prefix) => Object.entries(p.days).filter(([d]) => d.startsWith(prefix));

function render() {
  const y = String(year), m = month, prefix = m ? `${y}-${m}` : y;
  const label = m ? `${MONTHS[m - 1]} ${y}` : `all of ${y}`;
  $("showing").textContent = `📅 Showing ${label}`;
  $("years").replaceChildren(...years.map(n => chip(n, n === year, () => { year = n; render(); })));
  const dates = people.flatMap(p => Object.keys(p.days)).sort();
  const latest = dates.at(-1);
  $("jump").hidden = !latest || dates.some(d => d.startsWith(prefix));
  $("jump").textContent = `No steps in ${label}. Show the latest (${latest?.slice(0, 4)}) →`;
  $("jump").onclick = () => showDate(latest);
  const rows = people.map((p, i) => {
    const vals = entries(p, prefix).map(e => e[1]);
    return { ...p, color: COLORS[i % COLORS.length], total: sum(vals), n: vals.length, best: Math.max(0, ...vals), big: vals.filter(v => v >= 10000).length };
  }).sort((a, b) => b.total - a.total);
  const top = rows[0]?.total || 1;
  $("total").textContent = `${fmt(sum(rows.map(r => r.total)))} steps together`;
  $("board").innerHTML = rows.length ? "" : "<li>No runners yet. Tap Log to join.</li>";
  rows.forEach((r, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<div class="row"><span></span><span>${fmt(r.total)}</span></div>
      <div class="lane"><div class="fill" style="--c:${r.color}"><button class="runner" aria-label="Cheer"></button></div></div>
      <small>${r.n ? `Average ${fmt(Math.round(r.total / r.n))} a day. Best ${fmt(r.best)}. 10k days: ${r.big}` : "Nothing logged yet"}</small>`;
    li.querySelector(".row span").textContent = `${r.total ? ["🥇","🥈","🥉"][i] || i + 1 : "–"} ${r.name}`;
    const runner = li.querySelector(".runner");
    runner.textContent = r.emoji;
    runner.onclick = () => {
      runner.classList.remove("hop"); void runner.offsetWidth; runner.classList.add("hop");
      toast(`Go ${r.name}! 🎉`);
    };
    $("board").append(li);
    setTimeout(() => li.querySelector(".fill").style.width = `max(38px, ${r.total / top * 100}%)`, 50);
  });
  if (!$("stats").hidden) draw(rows, y, m);
}

function draw(rows, y, m) {
  if (!window.Chart) return;
  const labels = m ? Array.from({ length: new Date(y, +m, 0).getDate() }, (_, i) => i + 1) : MONTHS.map(x => x.slice(0, 3));
  $("chartTitle").textContent = m ? `Running total, ${MONTHS[m - 1]} ${y}` : `Steps by month, ${y}`;
  chart?.destroy();
  chart = new Chart($("chart"), {
    type: m ? "line" : "bar",
    data: { labels, datasets: rows.map(r => {
      let run = 0;
      const data = labels.map((_, i) => m ? (run += r.days[`${y}-${m}-${pad(i+1)}`] || 0) : sum(entries(r, `${y}-${pad(i+1)}`).map(e => e[1])));
      return { label: r.name, data, backgroundColor: r.color, borderColor: m ? r.color : "#111", borderWidth: m ? 3 : 1.5, pointRadius: 0 };
    }) },
    options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
  });
}

const years = [2026, 2027];
for (let y = 2028; y <= now.getFullYear(); y++) years.push(y);
$("month").append(new Option("Whole year", ""), ...MONTHS.map((n, i) => new Option(n, pad(i+1))));
$("month").onchange = () => { month = $("month").value; render(); };
$("date").value = today;

function chip(text, on, click) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text; b.onclick = click;
  b.setAttribute("aria-pressed", on);
  return b;
}
function showDate(d) {
  year = +d.slice(0, 4); month = $("month").value = "";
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
  $("emoji").value = name === "" ? "👟" : "";
  picker();
}
function picker() {
  if (who === null) {
    try { who = people.find(p => p.name === localStorage.name)?.name ?? null; } catch {}
  }
  $("who").replaceChildren(
    ...people.map(p => chip(`${p.emoji} ${p.name}`, p.name === who, () => pick(p.name))),
    chip("➕ New runner", who === "", () => pick("")));
  $("form").hidden = who === null;
  $("newFields").hidden = who !== "";
  $("formTitle").textContent = who ? `2. Add steps for ${who}` : "2. Join the race";
  $("save").textContent = who ? "Save steps" : "Join the race";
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
      if (same || !confirm(`“${close.name}” is already racing. Press OK only if you are a different person.`)) {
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
    window.confetti?.({ particleCount: 160, spread: 90, origin: { y: .7 }, disableForReducedMotion: true });
    if (dates.length) { showDate(dates.at(-1)); tab("race"); toast(`Saved! Now showing ${year}.`); }
    else toast(`Welcome, ${name}! Add your first steps.`);
  } catch (err) { toast(err.message); }
  $("save").disabled = false;
};
load();
