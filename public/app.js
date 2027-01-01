const $ = id => document.getElementById(id);
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const COLORS = ["#f2c94c","#5fc4a0","#a88ff0","#ee86a8","#f0a061","#6ea8e8"];
const now = new Date(), pad = n => String(n).padStart(2, "0");
const today = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
const sum = a => a.reduce((x, y) => x + y, 0), fmt = n => n.toLocaleString();
let people = [], chart, code = "";
try { code = localStorage.code || ""; $("name").value = localStorage.name || ""; } catch {}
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
  try { people = await api(); render(); }
  catch (e) { $("total").textContent = "Couldn’t load steps. Refresh to try again."; toast(e.message); }
}

const entries = (p, prefix) => Object.entries(p.days).filter(([d]) => d.startsWith(prefix));

function render() {
  const y = $("year").value, m = $("month").value, prefix = m ? `${y}-${m}` : y;
  const rows = people.map((p, i) => {
    const vals = entries(p, prefix).map(e => e[1]);
    return { ...p, color: COLORS[i % COLORS.length], total: sum(vals), n: vals.length, best: Math.max(0, ...vals), big: vals.filter(v => v >= 10000).length };
  }).sort((a, b) => b.total - a.total);
  const top = rows[0]?.total || 1;
  $("total").textContent = `${fmt(sum(rows.map(r => r.total)))} steps together`;
  $("names").replaceChildren(...people.map(p => new Option(p.name)));
  $("board").innerHTML = rows.length ? "" : "<li>No runners yet. Tap Log to add the first steps.</li>";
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
  $("chartTitle").textContent = m ? "Running total this month" : "Steps by month";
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
if (now.getFullYear() > 2027) for (let y = 2028; y <= now.getFullYear(); y++) years.push(y);
$("year").append(...years.map(y => new Option(y)));
$("year").value = Math.max(2027, now.getFullYear());
$("month").append(new Option("Whole year", ""), ...MONTHS.map((n, i) => new Option(n, pad(i+1))));
$("date").value = today;
$("year").onchange = $("month").onchange = render;

document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== b.dataset.tab);
  document.querySelectorAll("nav button").forEach(x => x === b ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  render();
});

$("form").onsubmit = async e => {
  e.preventDefault();
  const days = {}, bad = [];
  if ($("steps").value) days[$("date").value] = $("steps").value;
  for (const line of $("bulk").value.split("\n").filter(l => l.trim())) {
    const x = line.trim().match(/^(?:(\d{4})-(\d\d?)-(\d\d?)|(\d\d?)\/(\d\d?)\/(\d{4}))[\s,;]+([\d,]+)$/);
    if (x) days[`${x[1] || x[6]}-${pad(x[2] || x[4])}-${pad(x[3] || x[5])}`] = x[7];
    else bad.push(line);
  }
  if (bad.length) return toast(`Fix this line: ${bad[0]}`);
  if (!Object.keys(days).length) return toast("Enter your steps first.");
  const button = e.submitter; button.disabled = true;
  try {
    const name = $("name").value.trim();
    const { saved } = await api({ code, name, emoji: $("emoji").value, entries: days });
    try { localStorage.name = name; } catch {}
    $("steps").value = $("bulk").value = "";
    window.confetti?.({ particleCount: 160, spread: 90, origin: { y: .7 }, disableForReducedMotion: true });
    toast(`Saved ${saved} day${saved > 1 ? "s" : ""}. Nice moving!`);
    await load();
  } catch (err) { toast(err.message); }
  button.disabled = false;
};
load();
