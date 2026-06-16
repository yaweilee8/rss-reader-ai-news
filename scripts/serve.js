const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const root = path.resolve(__dirname, '..');
const port = 4173;
const host = '0.0.0.0';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.opml': 'text/xml; charset=utf-8',
  '.xml': 'text/xml; charset=utf-8'
};

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://127.0.0.1:${port}`);

  if (requestUrl.pathname === '/proxy') {
    const target = requestUrl.searchParams.get('url');
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Missing url');
      return;
    }

    const client = target.startsWith('https') ? https : http;
    const proxyReq = client.get(target, (proxyRes) => {
      const timeout = setTimeout(() => {
        proxyReq.destroy();
        res.writeHead(504, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Proxy timeout');
      }, 8000);

      proxyRes.on('end', () => clearTimeout(timeout));
      proxyRes.on('error', () => clearTimeout(timeout));

      res.writeHead(proxyRes.statusCode || 200, {
        'Content-Type': proxyRes.headers['content-type'] || 'text/xml; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      });
      proxyRes.pipe(res);
    });

    proxyReq.on('error', () => {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Proxy error');
    });

    req.on('close', () => {
      proxyReq.destroy();
    });

    return;
  }

  const urlPath = decodeURIComponent(requestUrl.pathname);
  const rel = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = path.join(root, rel);

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(port, host, () => {
  console.log(`Static server running at http://127.0.0.1:${port}`);
  console.log(`LAN access: http://<your-mac-ip>:${port}`);
});
