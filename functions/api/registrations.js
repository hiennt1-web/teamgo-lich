// Cloudflare Pages Function: /api/registrations  (cần gắn D1 với tên biến "DB")
// Chủ nhà đăng ký / hủy buổi TeamGo.
const THON = ["HN01", "HN02", "HN03", "SG01", "DN01"];
const LAST_DAY = "2027-12-31";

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

// Chủ nhật tuần thứ 2 hoặc thứ 4 của tháng
function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  if (isNaN(d) || d.toISOString().slice(0, 10) !== s) return false;
  if (d.getUTCDay() !== 0) return false;
  const nth = Math.ceil(d.getUTCDate() / 7);
  return nth === 2 || nth === 4;
}

const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT r.date, r.name, r.thon, r.area, r.time,
            (SELECT COUNT(*) FROM participants p WHERE p.date = r.date) AS going
     FROM registrations r ORDER BY r.date`
  ).all();
  return json(results);
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ." }, 400); }
  const date = clean(b.date, 10), name = clean(b.name, 60), thon = clean(b.thon, 10);
  const area = clean(b.area, 80), time = clean(b.time, 30), token = clean(b.token, 80);
  if (!validDate(date)) return json({ error: "Chỉ nhận Chủ nhật tuần thứ 2 và thứ 4 của tháng." }, 400);
  if (date < todayVN() || date > LAST_DAY) return json({ error: "Ngày nằm ngoài thời gian mở đăng ký." }, 400);
  if (!name || !area || !time) return json({ error: "Vui lòng nhập đủ họ tên, khu vực và giờ đến." }, 400);
  if (!THON.includes(thon)) return json({ error: "Thôn không hợp lệ." }, 400);
  if (token.length < 16) return json({ error: "Thiếu mã xác nhận." }, 400);
  try {
    await env.DB.prepare(
      "INSERT INTO registrations (date, name, thon, area, time, token_hash) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(date, name, thon, area, time, await sha256(token)).run();
  } catch (e) {
    return json({ error: "Ngày này đã có chủ nhà đăng ký." }, 409);
  }
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: "Dữ liệu không hợp lệ." }, 400); }
  const date = clean(b.date, 10), token = clean(b.token, 80);
  const hash = await sha256(token);
  const own = await env.DB.prepare("SELECT 1 FROM registrations WHERE date = ? AND token_hash = ?")
    .bind(date, hash).first();
  if (!own) return json({ error: "Không hủy được. Chỉ trình duyệt đã đăng ký mới tự hủy được." }, 403);
  if (date < todayVN()) return json({ error: "Buổi này đã diễn ra nên không thể hủy." }, 400);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM registrations WHERE date = ? AND token_hash = ?").bind(date, hash),
    env.DB.prepare("DELETE FROM participants WHERE date = ?").bind(date),
  ]);
  return json({ ok: true });
}
