// Cloudflare Worker：保管 API Key，帮网页转发请求
// Secrets：API_KEY、ACCESS_CODE
// 可选变量：API_URL、MODEL（换别家 OpenAI 兼容接口时用）
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Access-Code",
};
const json = (obj, status = 200) => Response.json(obj, { status, headers: cors });

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST") return json({ error: "只接受 POST" }, 405);
    const code = decodeURIComponent(req.headers.get("X-Access-Code") || "");
    if (!env.ACCESS_CODE || code !== env.ACCESS_CODE) return json({ error: "口令错误" }, 401);

    try {
      const { task, floor, team } = await req.json();
      const members = team.map((m) => `${m.name}（${m.role}）`).join("、").slice(0, 800);
      const res = await fetch(env.API_URL || "https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.API_KEY}` },
        body: JSON.stringify({
          model: env.MODEL || "deepseek-flash",
          max_tokens: 2000,
          messages: [
            { role: "system", content: `你是虚拟办公室 ${String(floor).slice(0, 4)} 组的组长。组员：${members}。收到老板任务后，用中文简短回复：分工和第一步成果，200 字以内。` },
            { role: "user", content: String(task).slice(0, 1000) },
          ],
        }),
      });
      if (!res.ok) return json({ error: "AI 接口返回 " + res.status }, 502);
      const data = await res.json();
      return json({ reply: data.choices?.[0]?.message?.content || "（没有内容）" });
    } catch {
      return json({ error: "请求处理失败" }, 500);
    }
  },
};
