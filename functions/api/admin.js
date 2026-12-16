// Cloudflare Pages Function: /api/admin  (cần gắn D1 "DB" và đặt secret "ADMIN_KEY")
// Chỉ Ban tổ chức: danh sách người đi kèm số điện thoại và điểm xuất phát để sắp xếp xe.
// Gửi mã trong header "x-admin-key". Mặc định chỉ trả các buổi từ hôm nay; thêm ?all=1 để lấy tất cả.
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

export async function onRequestGet({ request, env }) {
  if (!env.ADMIN_KEY) return json({ error: "Chưa cài mã Ban tổ chức trên Cloudflare." }, 503);
  const key = request.headers.get("x-admin-key") || "";
  const [a, b] = await Promise.all([sha256(key), sha256(env.ADMIN_KEY)]);
  if (a !== b) return json({ error: "Mã không đúng." }, 401);
  const all = new URL(request.url).searchParams.get("all") === "1";
  const from = all ? "0000-00-00" : todayVN();
  const [ev, pa] = await env.DB.batch([
    env.DB.prepare("SELECT date, name, thon, area, time, wish FROM registrations WHERE date >= ? ORDER BY date").bind(from),
    env.DB.prepare(
      "SELECT date, name, thon, phone, origin FROM participants WHERE date >= ? ORDER BY date, created_at"
    ).bind(from),
  ]);
  return json({ events: ev.results, participants: pa.results });
}
