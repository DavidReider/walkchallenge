const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function handleIcons(req, store, familyCode, adminCode) {
  const id = new URL(req.url).searchParams.get("id");
  // Single images have random ids and never change, so browsers can cache them
  if (req.method === "GET" && id) {
    const icon = await store.get(id, { type: "json" });
    if (!icon) return json({ error: "Not found" }, 404);
    const [, type, data] = icon.data.match(/^data:(.+?);base64,(.+)$/);
    return new Response(Buffer.from(data, "base64"), { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" } });
  }
  const isAdmin = !!adminCode && req.headers.get("x-admin") === adminCode;
  if (req.method === "GET") {
    if (!isAdmin && req.headers.get("x-code") !== familyCode) return json({ error: "Wrong code." }, 401);
    const { blobs } = await store.list();
    return json(blobs.map(b => b.key).sort());
  }
  if (!isAdmin) return json({ error: "Wrong admin code." }, 401);
  if (req.method === "DELETE" && id) { await store.delete(id); return json({ ok: true }); }
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  const { data } = await req.json().catch(() => ({}));
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 80000) return json({ error: "That image couldn’t be used." }, 400);
  await store.setJSON(Date.now().toString(36), { data });
  return json({ ok: true });
}
