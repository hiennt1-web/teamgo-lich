// Cloudflare Pages Function: /api/summary  (cần gắn D1 với tên biến "DB")
// Dữ liệu thô để tổng kết: mọi buổi đã có chủ nhà và mọi lượt người tham gia.
const json = (data) =>
  new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export async function onRequestGet({ env }) {
  const [ev, pa] = await env.DB.batch([
    env.DB.prepare("SELECT date, name, thon, area, time FROM registrations ORDER BY date"),
    env.DB.prepare("SELECT date, name, thon FROM participants ORDER BY date, created_at"),
  ]);
  return json({ events: ev.results, participants: pa.results });
}
