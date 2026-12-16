// Cloudflare Pages Function: /api/summary  (cần gắn D1 với tên biến "DB")
// Dữ liệu tổng kết công khai. Không có số điện thoại hay điểm xuất phát.
const json = (data) =>
  new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function todayVN() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export async function onRequestGet({ env }) {
  const today = todayVN();
  const [ev, pa, top, uq] = await env.DB.batch([
    env.DB.prepare("SELECT date, name, thon, area, time FROM registrations ORDER BY date"),
    env.DB.prepare("SELECT date, name, thon FROM participants ORDER BY date, created_at"),
    env.DB.prepare(
      `SELECT p.name AS name, p.thon AS thon, COUNT(*) AS n
       FROM participants p JOIN registrations r ON r.date = p.date
       WHERE r.date <= ? GROUP BY p.pkey ORDER BY n DESC, p.name LIMIT 15`
    ).bind(today),
    env.DB.prepare(
      `SELECT COUNT(DISTINCT p.pkey) AS n
       FROM participants p JOIN registrations r ON r.date = p.date WHERE r.date <= ?`
    ).bind(today),
  ]);
  return json({
    events: ev.results,
    participants: pa.results,
    people: top.results,
    uniquePeople: uq.results[0]?.n ?? 0,
  });
}
