// sw.js — avisos (push) + cache do esqueleto do app para abrir sem internet (2.96.18).
// leandromendonssa
// O nome do cache inclui a versão do app: quando uma versão nova chega, o service worker novo
// apaga o cache da antiga, então nunca fica versão velha presa. A cada versão nova, este arquivo
// precisa entrar no ZIP da atualização (o nome do cache abaixo muda junto com a versão).
// Regras (2.96.29): HTML, CSS, JS, manifest e ícones abrem pela rede e caem para o cache só quando não há internet. Pedidos com cache:'reload' (o recarregamento forçado do atualizador) sempre
// vão para a rede. Firebase, CDNs e outros sites nunca passam pelo cache.
const APP_VERSAO_SW = '2.96.105';
const CACHE_NOME = 'dadosnf-shell-' + APP_VERSAO_SW;
const SHELL_ESSENCIAL = ['./', './index.html', './style.css', './manifest.webmanifest', './icones/icone-192.png', './icones/icone-512.png'];
self.addEventListener('install', e => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE_NOME).then(c => c.addAll(SHELL_ESSENCIAL).catch(() => {})).catch(() => {}));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NOME && k.indexOf('dadosnf-shell-') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function swEhShell(url) {
    const p = url.pathname;
    // O app vive num subcaminho (/dadosnf/): a navegação é '/dadosnf/', não '/'.
    if (p.endsWith('/') || p.endsWith('/index.html') || p.endsWith('/atualizar.html') || p.endsWith('/importar.html') || p.endsWith('/lotes.html')) return 'html';
    if (/\.css$/.test(p) || /\.js$/.test(p) || p.endsWith('/manifest.webmanifest') || p.indexOf('/icones/') !== -1) return 'estatico';
    return null;
}
self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return; // Firebase, CDNs, Meu Danfe: nunca passam pelo cache
    const tipo = swEhShell(url);
    if (!tipo) return;
    // Recarregamento forçado do atualizador: sempre da rede (e renova o cache).
    if (req.cache === 'reload' || req.cache === 'no-store') {
        e.respondWith(fetch(req).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE_NOME).then(cc => cc.put(req, c)).catch(() => {}); } return r; }).catch(() => caches.match(req)));
        return;
    }
    if (tipo === 'html') {
        // Rede primeiro: a versão nova aparece na hora quando há rede; sem rede, abre do cache.
        e.respondWith(fetch(req).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE_NOME).then(cc => cc.put(req, c)).catch(() => {}); } return r; }).catch(() => caches.match(req)));
        return;
    }
    // 2.96.29: CSS/JS/manifest/ícones agora também pela REDE primeiro (cai para o cache sem internet). Antes vinham do cache
    // com nome fixo pela versão: uma correção publicada com o mesmo número de versão nunca chegava ao aparelho. — leandromendonssa
    e.respondWith(fetch(req).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE_NOME).then(cc => cc.put(req, c)).catch(() => {}); } return r; }).catch(() => caches.match(req)));
});
self.addEventListener('push', e => {
    let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { titulo: 'Aviso', corpo: e.data ? e.data.text() : '' }; }
    e.waitUntil(self.registration.showNotification(d.titulo || 'Minhas Notas', { body: d.corpo || '', tag: d.tag || undefined, data: { url: d.url || './index.html' } }));
});
self.addEventListener('notificationclick', e => {
    e.notification.close();
    const url = new URL((e.notification.data && e.notification.data.url) || './index.html', self.registration.scope).href;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
        const aberta = l.find(c => c.url.startsWith(self.registration.scope));
        if (aberta) { aberta.postMessage({ abrir: new URL(url).searchParams.get('abrir') || '' }); return aberta.focus(); }
        return self.clients.openWindow(url);
    }));
});
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['sw.js'] = '2.96.105';
