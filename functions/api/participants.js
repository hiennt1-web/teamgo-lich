// Cloudflare Pages Function: /api/participants  (cần gắn D1 với tên biến "DB")
// Người tham gia bấm "Tôi đi" cho một buổi TeamGo đã có chủ nhà.
// Danh sách công khai chỉ có tên và thôn. Số điện thoại và điểm xuất phát chỉ Ban tổ chức xem (/api/admin).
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

function todayVN() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function normPhone(s) {
  let d = String(s ?? "").replace(/[\s.\-()]/g, "");
  if (d.startsWith("+84")) d = "0" + d.slice(3);
  else if (d.startsWith("84") && d.length >= 11) d = "0" + d.slice(2);
  return d;
}
const makeKey = (name, phone) => name.normalize("NFC").toLowerCase() + "|" + phone;

// Danh sách người đi của một buổi: /api/participants?date=YYYY-MM-DD (chỉ tên và thôn)
export async function onRequestGet({ request, env }) {
  const date = clean(new URL(request.url).searchParams.get("date"), 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: "Thiếu ngày." }, 400);
  const { results } = await env.DB.prepare(
    "SELECT name, thon FROM participants WHERE date = ? ORDER BY created_at, name"
  ).bind(date).all();
  return json(results);
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ." }, 400); }
  const date = clean(b.date, 10), name = clean(b.name, 60), thon = clean(b.thon, 10), token = clean(b.token, 80);
  const phone = normPhone(clean(b.phone, 20)), origin = clean(b.origin, 80);
  if (!name) return json({ error: "Vui lòng nhập họ tên." }, 400);
  if (!/^0\d{9,10}$/.test(phone)) return json({ error: "Số điện thoại chưa đúng (ví dụ 0912345678)." }, 400);
  if (!origin) return json({ error: "Vui lòng nhập địa điểm xuất phát." }, 400);
  if (!THON.includes(thon)) return json({ error: "Vui lòng chọn thôn." }, 400);
  if (token.length < 16) return json({ error: "Thiếu mã xác nhận." }, 400);
  const ev = await env.DB.prepare("SELECT 1 FROM registrations WHERE date = ?").bind(date).first();
  if (!ev) return json({ error: "Ngày này chưa có chủ nhà." }, 404);
  if (date < todayVN()) return json({ error: "Buổi này đã diễn ra." }, 400);
  try {
    await env.DB.prepare(
      "INSERT INTO participants (date, pkey, name, thon, token_hash, phone, origin) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(date, makeKey(name, phone), name, thon, await sha256(token), phone, origin).run();
  } catch (e) {
    return json({ error: "Tên và số điện thoại này đã đăng ký đi buổi này rồi." }, 409);
  }
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ." }, 400); }
  const date = clean(b.date, 10), token = clean(b.token, 80);
  if (date < todayVN()) return json({ error: "Buổi này đã diễn ra nên không thể hủy." }, 400);
  const r = await env.DB.prepare("DELETE FROM participants WHERE date = ? AND token_hash = ?")
    .bind(date, await sha256(token)).run();
  if (!r.meta.changes) return json({ error: "Không hủy được. Chỉ trình duyệt đã đăng ký mới tự hủy được." }, 403);
  return json({ ok: true });
}
