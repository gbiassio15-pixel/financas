// Guarda o app no celular para abrir sem esperar a internet.
// O app em si: abre na hora com a cópia guardada e busca a versão nova por trás (a próxima abertura já vem atualizada;
// quando um sw.js novo é instalado, a tela mostra "Nova versão pronta").
// Bibliotecas e fontes: usa a cópia guardada e atualiza em segundo plano.
importScripts('./versao.js'); // VERSAO vem de um lugar só
const CACHE = 'financas-v' + VERSAO;
const LOGOS = ['nubank', 'sicredi', 'inter', 'mercado-pago', 'mercado-credito', 'caju', 'flash', 'bonuscred', 'shopee', 'riachuelo'].map(n => './logo-' + n + '.png');
const APP = ['./', './index.html', './versao.js', './estilo.css', './leitores.js', './icones.js', './dados.js', './contas.js', './telas.js', './telas-mais.js', './manifest.webmanifest', './gema-192.png', './gema-512.png', './gema-180.png', ...LOGOS];
const EXTERNOS = /^https:\/\/(cdnjs\.cloudflare\.com\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/|api\.fontshare\.com\/|cdn\.fontshare\.com\/|www\.gstatic\.com\/firebasejs\/|cdn\.jsdelivr\.net\/npm\/@?tesseract)/;

self.addEventListener('install', e => {
  // baixa direto do site (sem cache do navegador) para a versão nova vir inteira
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(APP.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok ? c.put(u, r) : null).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (/\/sw\.js$/.test(url.pathname)) return;
    const pagina = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(caches.open(CACHE).then(async c => {
      const chave = pagina ? './index.html' : req;
      const guardado = await c.match(chave, { ignoreSearch: true });
      const rede = fetch(pagina ? new Request('./index.html', { cache: 'no-cache' }) : req).then(res => { if (res.ok && res.type === 'basic') c.put(chave, res.clone()); return res; });
      if (guardado) { e.waitUntil(rede.catch(() => null)); return guardado; }
      return rede.catch(() => pagina ? c.match('./index.html') : Response.error());
    }));
    return;
  }

  if (EXTERNOS.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(guardado => {
      const rede = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => guardado);
      return guardado || rede;
    })));
  }
});
