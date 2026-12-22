const http = require('node:http');
const PORT = process.env.PORT || 3000;
const BASE = 'https://data.commoncrawl.org/';
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/health') { res.writeHead(200, {'content-type':'application/json'}); return res.end('{"ok":true}'); }
    if (!u.pathname.startsWith('/cc/')) { res.writeHead(404, {'content-type':'text/plain'}); return res.end('not found'); }
    const p = u.pathname.slice(4) + (u.search || '');
    if (!/^cc-index\/table\/cc-main\/warc\/crawl=CC-MAIN-[0-9-]+\/subset=warc\/[A-Za-z0-9._\/=-]+$/.test(p)) { res.writeHead(400); return res.end('bad path'); }
    if (req.method === 'HEAD') {
      const r0 = await fetch(BASE + p, { method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; pine-relay/1.0)', Range: 'bytes=0-0' }, signal: AbortSignal.timeout(30000) });
      const cr = r0.headers.get('content-range') || '';
      const m = cr.match(/\/(\d+)$/);
      const total = m ? m[1] : (r0.headers.get('content-length') || '0');
      try { r0.body && r0.body.cancel(); } catch {}
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'accept-ranges': 'bytes', 'content-length': total, 'cache-control': 'no-store', 'x-up-status': String(r0.status), 'x-up-cr': cr.slice(0,80), 'x-up-cl': String(r0.headers.get('content-length')) });
      return res.end();
    }
    const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; pine-relay/1.0)' };
    if (req.headers['range']) headers['Range'] = req.headers['range'];
    const r = await fetch(BASE + p, { headers, signal: AbortSignal.timeout(60000) });
    const h = { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'accept-ranges': r.headers.get('accept-ranges') || 'bytes', 'cache-control': 'no-store' };
    for (const k of ['content-range', 'content-length']) { const v = r.headers.get(k); if (v) h[k] = v; }
    res.writeHead(r.status, h);
    if (!r.body) return res.end();
    const reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(value); }
    res.end();
  } catch (e) {
    try { res.writeHead(502, {'content-type':'text/plain'}); res.end('relay error: ' + String((e && e.message) || e)); } catch {}
  }
});
server.listen(PORT, '0.0.0.0', () => console.log('relay listening on ' + PORT));
