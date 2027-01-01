const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function handle(req, store, secret) {
  if (!secret) return json({ error: "Set FAMILY_CODE in Netlify, then redeploy." }, 500);
  let body = {};
  if (req.method === "POST") body = await req.json().catch(() => ({}));
  if ((req.headers.get("x-code") || body.code) !== secret) return json({ error: "Wrong family code." }, 401);

  if (req.method === "GET") {
    const { blobs } = await store.list();
    const people = await Promise.all(blobs.map(b => store.get(b.key, { type: "json" })));
    return json(people.filter(Boolean));
  }
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);

  const name = String(body.name || "").trim().slice(0, 24).replace(/\s+/g, " ");
  if (!/^[\p{L}\p{N} .'-]+$/u.test(name)) return json({ error: "Use letters and numbers in your name." }, 400);
  const entries = body.entries || { [body.date]: body.steps };
  const key = encodeURIComponent(name.toLowerCase());
  const existing = await store.get(key, { type: "json" });
  if (body.isNew && existing) return json({ error: "That name is taken. Tap it in the list instead." }, 409);
  const person = existing || { name, emoji: "👟", days: {} };
  if (body.emoji) person.emoji = String(body.emoji).slice(0, 24);
  let saved = 0;
  for (const [date, raw] of Object.entries(entries)) {
    const steps = Math.round(Number(String(raw).replace(/,/g, "")));
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !(steps >= 0 && steps <= 200000)) continue;
    if (steps) person.days[date] = steps; else delete person.days[date];
    saved++;
  }
  if (!saved && !body.isNew) return json({ error: "No valid days found. Check the date and steps." }, 400);
  if (!body.isNew && !Object.keys(person.days).length) await store.delete(key);
  else await store.setJSON(key, person);
  return json({ saved });
}
