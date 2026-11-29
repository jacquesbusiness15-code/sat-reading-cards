// Serves the newest APK in ../dist so the phone can download it on the home network.
// GET /app.apk downloads it; GET / shows a page with the link.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const port = Number(process.env.PORT || 8788);

function latest() {
  if (!fs.existsSync(dist)) return null;
  const apks = fs.readdirSync(dist).filter((f) => f.endsWith('.apk')).sort();
  return apks.length ? path.join(dist, apks[apks.length - 1]) : null;
}

http
  .createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    const file = latest();
    if (url === '/app.apk' || url === '/install') {
      if (!file) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No APK has been built yet.');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': fs.statSync(file).size,
        'Content-Disposition': 'attachment; filename="sat-reading.apk"',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(file).pipe(res);
      return;
    }
    if (url === '/') {
      const built = file ? `${path.basename(file)}, ${(fs.statSync(file).size / 1e6).toFixed(0)} MB` : 'No APK has been built yet.';
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(
        `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SAT Reading</title>
<body style="font-family:system-ui;background:#121212;color:#ededed;padding:32px 20px;max-width:480px;margin:auto">
<h1 style="font-size:28px">SAT Reading</h1><p style="color:#a1a1a6">${built}</p>
${file ? '<p><a href="/app.apk" style="display:inline-block;background:#ededed;color:#121212;padding:14px 22px;border-radius:24px;font-weight:700;text-decoration:none">Download for Android</a></p>' : ''}
</body>`,
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  })
  .listen(port, '0.0.0.0', () => {
    const addresses = Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${port}/app.apk`);
    console.log(`Serving ${dist} on port ${port}\n${addresses.join('\n')}`);
  });
