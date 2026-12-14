/**
 * cloudflare-worker.js —— 《一起去买菜》家长站 AI 对话中转（Cloudflare Workers 版）
 *
 * 和 fc-index.cjs（阿里云函数计算版）同一套规则，只是换成 Cloudflare 的写法。
 * 部署：Cloudflare 控制台 → Workers → 新建 → 「编辑代码」→ 整个文件粘贴 → 部署。
 * 步骤见 proxy/CLOUDFLARE.md。
 *
 * 浏览器 → 本 Worker（离孩子最近的 Cloudflare 机房，加 key 转发）→ 百炼。
 * key 只存在 Cloudflare 后台的「密钥」里，网页里永远看不到。
 *
 * 在 Cloudflare 后台「变量和机密」里配置：
 * - DASHSCOPE_API_KEY（必填，类型选「密钥 / Secret」）百炼 API key
 * - LLM_BASE_URL（可选）百炼接口地址，默认北京：
 *     北京   https://dashscope.aliyuncs.com/compatible-mode/v1
 *     新加坡 https://dashscope-intl.aliyuncs.com/compatible-mode/v1
 *     香港   https://cn-hongkong.dashscope.aliyuncs.com/compatible-mode/v1
 *   注意：key 和地址必须是同一个地域的，否则会报 401。
 * - LLM_MODEL（可选，默认 qwen-flash）
 * - ALLOWED_ORIGINS（可选，逗号分隔；默认游戏网页 + 本地调试端口）
 *
 * 防滥用（和游戏端的限制叠加）：
 * - 只接受白名单网站发来的请求，其余 403；
 * - model 和 max_tokens（≤150）以这里为准，网页传什么都不算；
 * - 一次请求里孩子的话超过 20 条直接拒绝；
 * - 同一个 IP 每小时最多 60 次（每个机房各自计数，演示和课堂规模足够；
 *   真被刷还有百炼账户余额和消费提醒兜底）；
 * - 网页发来的 Authorization 一律丢弃，换成这里的 key。
 *
 * 在浏览器里直接打开 Worker 地址（GET），会看到 {"ok":true,"configured":true/false}，
 * 用来确认部署成功、key 有没有配上（不会显示 key 本身）。
 */

const DEFAULT_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const DEFAULT_ORIGINS =
  'https://46564645.github.io,http://localhost:8000,http://localhost:4173,http://localhost:5173';
const MAX_USER_TURNS = 20;
const MAX_TOKENS_CAP = 150;
const UPSTREAM_TIMEOUT_MS = 15000;

const RL_WINDOW_MS = 60 * 60 * 1000;
const RL_MAX = 60;
const ipHits = new Map();
function rateLimited(ip, now) {
  const arr = (ipHits.get(ip) || []).filter((t) => now - t < RL_WINDOW_MS);
  arr.push(now);
  ipHits.set(ip, arr);
  if (ipHits.size > 5000) ipHits.clear();
  return arr.length > RL_MAX;
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function reply(status, origin, body) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(origin ? corsHeaders(origin) : {}) },
  });
}

export default {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const origin = request.headers.get('Origin') || '';
    const method = request.method.toUpperCase();

    if (method === 'GET') {
      return reply(200, null, { ok: true, configured: Boolean(env.DASHSCOPE_API_KEY) });
    }
    if (method === 'OPTIONS') {
      if (!allowed.includes(origin)) return reply(403, null, { error: 'origin not allowed' });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (method !== 'POST') return reply(405, null, { error: 'POST only' });
    if (!allowed.includes(origin)) return reply(403, null, { error: 'origin not allowed' });

    const key = env.DASHSCOPE_API_KEY;
    if (!key) return reply(500, origin, { error: 'proxy not configured' });

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(ip, Date.now())) {
      return reply(429, origin, { error: 'rate limited, try later' });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return reply(400, origin, { error: 'invalid json' });
    }
    const messages = body && body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      return reply(400, origin, { error: 'messages required' });
    }
    const userTurns = messages.filter((m) => m && m.role === 'user').length;
    if (userTurns > MAX_USER_TURNS) {
      return reply(400, origin, { error: 'round limit exceeded' });
    }

    const upstreamBody = {
      model: env.LLM_MODEL || 'qwen-flash',
      messages,
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
      max_tokens: Math.min(
        typeof body.max_tokens === 'number' ? body.max_tokens : MAX_TOKENS_CAP,
        MAX_TOKENS_CAP,
      ),
    };

    const base = (env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(upstreamBody),
      });
      return reply(res.status, origin, await res.text());
    } catch {
      return reply(502, origin, { error: 'upstream failed' });
    }
  },
};
