// 会「出故障」的假 AI 服务：GET /mode?m=... 切换故障类型；GET /count 看收到几次请求
import http from 'http';
let mode = 'ok'; let count = 0;
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/mode') { mode = u.searchParams.get('m'); count = 0; res.end('ok ' + mode); return; }
  if (u.pathname === '/count') { res.end(String(count)); return; }
  let body = ''; req.on('data', (c) => (body += c));
  req.on('end', () => {
    count++;
    const j = JSON.parse(body || '{}');
    const pacing = j.messages?.[1]?.content ?? '';
    const send = (code, obj, raw) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(raw ?? JSON.stringify(obj)); };
    const ok = (t) => send(200, { choices: [{ message: { role: 'assistant', content: t } }] });
    const reply = /最后一句|last message/.test(pacing) ? '好的宝贝，拜拜！' : '我听到啦。你想买什么菜呀？';
    switch (mode) {
      case '429': return send(429, { error: { code: 'limit_requests' } });
      case '500': return send(500, { error: 'boom' });
      case 'garbage': return send(200, null, '<html>not json');
      case 'empty': return ok('   ');
      case 'nocontent': return send(200, { choices: [] });
      case 'long': return ok('**好的！** 🎉🎉 ' + '我们一起去买菜吧，'.repeat(200) + ' # 标题 `code`');
      case 'timeout': return setTimeout(() => ok(reply), 25000);
      case 'slow': return setTimeout(() => ok(reply), 6000);
      default: return setTimeout(() => ok(reply), 300);
    }
  });
}).listen(8125, '127.0.0.1', () => console.log('chaos on 8125'));
