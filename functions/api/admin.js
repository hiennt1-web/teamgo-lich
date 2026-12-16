// Cloudflare Pages Function: /api/admin  (cần gắn D1 "DB" và đặt secret "ADMIN_KEY")
// Chỉ quản trị viên: xem toàn bộ đăng ký (kèm số điện thoại), sửa/xóa chủ nhà, xóa người đi.
// Gửi mật khẩu trong header "x-admin-key".
const THON = ["HN01", "HN02", "HN03", "SG01", "DN01"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

async function authorized(request, env) {
  if (!env.ADMIN_KEY) return { error: json({ error: "Chưa cài mật khẩu Admin trên Cloudflare." }, 503) };
  const key = request.headers.get("x-admin-key") || "";
  const [a, b] = await Promise.all([sha256(key), sha256(env.ADMIN_KEY)]);
  if (a !== b) {
    await new Promise((r) => setTimeout(r, 800)); // làm chậm việc dò mật khẩu
    return { error: json({ error: "Mật khẩu không đúng." }, 401) };
  }
  return {};
}

export async function onRequestGet({ request, env }) {
  const g = await authorized(request, env);
  if (g.error) return g.error;
  const [ev, pa] = await env.DB.batch([
    env.DB.prepare("SELECT date, name, thon, area, time, wish FROM registrations ORDER BY date"),
    env.DB.prepare("SELECT date, pkey, name, thon, phone, origin FROM participants ORDER BY date, created_at"),
  ]);
  return json({ events: ev.results, participants: pa.results });
}

export async function onRequestPost({ request, env }) {
  const g = await authorized(request, env);
  if (g.error) return g.error;
  let b;
  try { b = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ." }, 400); }
  const date = clean(b.date, 10);

  if (b.action === "updateEvent") {
    const name = clean(b.name, 60), thon = clean(b.thon, 10), area = clean(b.area, 80);
    const time = clean(b.time, 30), wish = clean(b.wish, 300);
    if (!name || !area || !time) return json({ error: "Cần đủ họ tên, khu vực và giờ đến." }, 400);
    if (!THON.includes(thon)) return json({ error: "Thôn không hợp lệ." }, 400);
    const r = await env.DB.prepare(
      "UPDATE registrations SET name = ?, thon = ?, area = ?, time = ?, wish = ? WHERE date = ?"
    ).bind(name, thon, area, time, wish, date).run();
    if (!r.meta.changes) return json({ error: "Không tìm thấy buổi này." }, 404);
    return json({ ok: true });
  }

  if (b.action === "deleteEvent") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM participants WHERE date = ?").bind(date),
      env.DB.prepare("DELETE FROM registrations WHERE date = ?").bind(date),
    ]);
    return json({ ok: true });
  }

  if (b.action === "deleteParticipant") {
    const pkey = String(b.pkey ?? "").slice(0, 200);
    await env.DB.prepare("DELETE FROM participants WHERE date = ? AND pkey = ?").bind(date, pkey).run();
    return json({ ok: true });
  }

  return json({ error: "Thao tác không hợp lệ." }, 400);
}
