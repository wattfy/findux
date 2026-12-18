// Guarda a "casca" do app para abrir rápido e funcionar mesmo com sinal fraco.
// Os dados (Supabase) sempre vêm da rede.
const V = 'findux-v1';
const SHELL = ['./', './index.html', './styles.css', './app.js', './config.js', './icon.svg', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k != V).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method != 'GET') return;
  if (u.origin == location.origin) { // rede primeiro, para receber atualizações; cache se estiver sem sinal
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
  } else if (u.hostname == 'cdn.jsdelivr.net' || u.hostname.endsWith('gstatic.com') || u.hostname == 'fonts.googleapis.com') { // bibliotecas e fontes com versão fixa
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res })));
  }
});
