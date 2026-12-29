// 2.89.1 — Novos pedidos finalizados (SmartCompras). Abre na página leve (importar.html), como o histórico; o app inteiro só abre para adicionar a cotação.
// Um favorito no SmartCompras lê a lista Pedidos > Finalizados (número, categorias, comprador, início e fim) e manda para o app pelo endereço
// (#smartFin=...). O app compara com as cotações que já existem, mostra do mais recente para o mais antigo (pela data de FINALIZAÇÃO, não pelo
// número) e leva direto para adicionar a cotação do pedido novo. Nada é gravado aqui: a cotação entra pelo mesmo caminho de sempre (XML).
let finDados = null, finAtivo = false, finMostrarJa = false, finEsperando = null;
const FIN_IGNORADOS = 'finIgnorados';

(function finReceberHash() {
    const h = location.hash || '';
    if (h.indexOf('#smartFin=') === 0) {
        try { sessionStorage.setItem('smartFinPendente', decodeURIComponent(escape(atob(h.slice(10))))); }
        catch (e) { console.error('Novos finalizados: link inválido', e); }
        history.replaceState(null, '', location.pathname + location.search);
    } else if (h.indexOf('#verificar=') === 0) {   // favorito "Varrer novos": pergunta quais pedidos ainda não têm cotação (resposta volta por postMessage)
        try { sessionStorage.setItem('smartVerificar', decodeURIComponent(escape(atob(h.slice(11))))); }
        catch (e) { console.error('Verificar pedidos: link inválido', e); }
        history.replaceState(null, '', location.pathname + location.search);
    } else if (h.indexOf('#addCotacao=') === 0) {
        try { sessionStorage.setItem('smartFinAdd', h.slice(12).replace(/\D/g, '')); } catch (e) { }
        history.replaceState(null, '', location.pathname + location.search);
    }
})();

// ---------- favorito (roda dentro do SmartCompras, na lista Finalizados) ----------
function smartFinBookmarklet() {
    var rows = [].slice.call(document.querySelectorAll('tr.pedidoListagemComprador'));
    if (!rows.length) { alert('Abra Pedidos > Finalizados no SmartCompras antes de tocar aqui.'); return; }
    var lista = rows.map(function (r) {
        var n = r.querySelector('.numeroPedido'), c = r.querySelector('.instituicao .text'), u = r.querySelector('.nomeUsuario'), d = r.querySelectorAll('.dataFinalizado');
        var cat = c ? (c.getAttribute('title') || c.textContent || '') : '';
        return {
            pedido: (n ? n.textContent : '').replace(/\D/g, ''),
            categorias: cat.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join(', '),
            usuario: u ? u.textContent.trim() : '',
            inicio: d[0] ? d[0].textContent.trim() : '',
            fim: d[1] ? d[1].textContent.trim() : ''
        };
    }).filter(function (x) { return x.pedido; });
    var b = btoa(unescape(encodeURIComponent(JSON.stringify({ lista: lista }))));
    var url = 'https://leandromendonssa.github.io/dadosnf/importar.html#smartFin=' + b;
    if (window.__finCelular) { location.href = url; return; }
    var aw = (window.screen && window.screen.availWidth) || 560, ah = (window.screen && window.screen.availHeight) || 720;
    var W = Math.min(560, Math.max(320, Math.floor(aw * 0.92))), H = Math.min(720, Math.max(420, Math.floor(ah * 0.90)));
    var x = Math.max(0, (window.screenX || 0) + Math.max(0, ((window.outerWidth || W) - W) / 2));
    var y = Math.max(0, (window.screenY || 0) + Math.max(0, ((window.outerHeight || H) - H) / 2));
    if (x + W > aw) x = Math.max(0, aw - W); if (y + H > ah) y = Math.max(0, ah - H);
    var w = window.open(url, 'dadosnfImportar', 'width=' + W + ',height=' + H + ',left=' + Math.round(x) + ',top=' + Math.round(y));
    if (!w) alert('O navegador bloqueou a janela. Permita pop-ups para este site.');
}
function finCopiarFavorito() {
    const campo = document.getElementById('fin-favorito-celular'); if (!campo) return;
    campo.focus(); campo.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(() => toast('✓ Código copiado.')).catch(() => toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.'));
    else toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.');
}
(function finPreparaFavorito() {
    const a = document.getElementById('fin-favorito-link'); if (a && typeof smartHistCodigo === 'function') a.setAttribute('href', smartHistCodigo(smartFinBookmarklet));
    const c = document.getElementById('fin-favorito-celular'); if (c && typeof smartHistCodigo === 'function') c.value = 'javascript:window.__finCelular=1;' + smartHistCodigo(smartFinBookmarklet).slice(11);
})();

// ---------- dados ----------
const finEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function finTs(t) { const m = /(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(t || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : 0; }
function finQuando(t) {
    const ts = finTs(t); if (!ts) return '';
    const d = Math.floor((Date.now() - ts) / 86400000);
    return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias';
}
function finDataCurta(t) { const m = /(\d{2}\/\d{2})\/\d{4}(?:\s+(\d{2}:\d{2}))?/.exec(t || ''); return m ? m[1] + (m[2] ? ' às ' + m[2] : '') : (t || ''); }
function finIgnorados() { try { return new Set(JSON.parse(localStorage.getItem(FIN_IGNORADOS) || '[]')); } catch (e) { return new Set(); } }
// Pedidos que já têm cotação. No app vem da lista de cotações; na página leve (popup) vem de uma lembrança local + conferência pontual no servidor
// (um get por pedido ainda desconhecido; o que já foi achado nunca é lido de novo).
function finConhecidos() { try { return new Set(JSON.parse(localStorage.getItem('finConhecidos') || '[]')); } catch (e) { return new Set(); } }
function finGuardarConhecidos(set) { try { localStorage.setItem('finConhecidos', JSON.stringify([...set].slice(-400))); } catch (e) { } }
function finTemCotacao(p) {
    if (typeof listaCotacoes !== 'undefined' && !window.SMART_HIST_NEUTRO) return listaCotacoes.some(c => String(c.pedido) === String(p));
    return finConhecidos().has(String(p));
}
async function finVerificarServidor() {
    const conh = finConhecidos(), ign = finIgnorados();
    const faltam = (finDados.lista || []).map(x => String(x.pedido)).filter(p => !conh.has(p) && !ign.has(p));
    if (!faltam.length) return true;
    const ok = await smartHistPreparaSalvar();
    if (!ok) return false;
    try {
        const docs = await Promise.all(faltam.map(p => firestore.collection('cotacoes').doc(p).get()));
        docs.forEach((d, i) => { if (d.exists) conh.add(faltam[i]); });
        finGuardarConhecidos(conh);
        return true;
    } catch (e) { console.error('Novos finalizados: erro ao conferir', e); toast('Não consegui conferir as cotações.'); return false; }
}
function finSeparar() {
    const lista = [...(finDados && finDados.lista || [])].sort((a, b) => (finTs(b.fim) - finTs(a.fim)) || (Number(b.pedido) - Number(a.pedido)));
    const ign = finIgnorados();
    return { novos: lista.filter(x => !finTemCotacao(x.pedido) && !ign.has(x.pedido)), ja: lista.filter(x => finTemCotacao(x.pedido)), ign: lista.filter(x => !finTemCotacao(x.pedido) && ign.has(x.pedido)) };
}

// ---------- tela ----------
// Responde ao favorito "Varrer novos" (que roda no SmartCompras): confere no servidor quais pedidos ainda não têm cotação e devolve a lista por postMessage.
// Mesma conferência da varredura simples: um get por pedido ainda desconhecido; o que já tem cotação fica lembrado e não é lido de novo.
async function finVerificarRemoto(d) {
    // 2.96.90: qualquer erro volta ao favorito como { ok:false, erro } (antes a janelinha ficava muda e o favorito esperava os 30 s); leandromendonssa
    const responder = resp => { try { if (window.opener && !window.opener.closed) { window.opener.postMessage(resp, '*'); return true; } } catch (e) { } return false; };
    try {
        const lista = (d.lista || []).map(String);
        finDados = { lista: lista.map(p => ({ pedido: p })) };
        finMensagem('Conferindo os pedidos…');
        const ok = await finVerificarServidor();
        const conh = finConhecidos(), ign = finIgnorados();
        const enviou = responder({ tipo: 'dadosnf-faltam', ok: !!ok, faltam: ok ? lista.filter(p => !conh.has(p) && !ign.has(p)) : [], tem: ok ? lista.filter(p => conh.has(p)) : [], ignorados: ok ? lista.filter(p => ign.has(p)) : [] });
        // 2.96.96: só fecha se a resposta foi enviada de fato; sem ligação com o SmartCompras a janela fica aberta dizendo isso; leandromendonssa
        if (ok && enviou) { finMensagem('Resposta enviada ao SmartCompras.'); setTimeout(() => { try { window.close(); } catch (e) { } }, 1200); }
        else if (ok) finMensagem('Conferi, mas esta janela perdeu a ligação com o SmartCompras (o navegador isolou a janela), então não consegui entregar a resposta. Pedidos sem cotação: ' + lista.filter(p => !conh.has(p) && !ign.has(p)).join(', ') + '. Pode fechar.');
        else finMensagem('Não consegui conferir. Abra o app e entre antes, depois tente de novo.');
    } catch (e) {
        console.error('Varrer novos (conferência):', e);
        responder({ tipo: 'dadosnf-faltam', ok: false, faltam: [], tem: [], ignorados: [], erro: String(e && e.message ? e.message : e) });
        finMensagem('Deu erro ao conferir: ' + String(e && e.message ? e.message : e));
    }
}
function finProcessarPendentes() {
    let ver = null; try { ver = sessionStorage.getItem('smartVerificar'); sessionStorage.removeItem('smartVerificar'); } catch (e) { }
    if (ver) { try { finVerificarRemoto(JSON.parse(ver)); } catch (e) { console.error(e); } return; }
    let pend = null;
    try { pend = sessionStorage.getItem('smartFinPendente'); sessionStorage.removeItem('smartFinPendente'); } catch (e) { }
    if (!pend) return;
    let dados; try { dados = JSON.parse(pend); } catch (e) { return toast('✕ Não consegui ler a lista recebida.'); }
    finAbrir(dados);
}
async function finAbrir(dados) {
    if (dados) finDados = dados;
    if (!finDados || !(finDados.lista || []).length) return toast('Nenhum pedido recebido.');
    finMostrarJa = false;
    if (window.SMART_HIST_NEUTRO) { finMensagem('Conferindo os pedidos…'); await finVerificarServidor(); finDesenhar(true); return; }
    if (typeof garantirDadosDaTela === 'function') garantirDadosDaTela('screen-cotacoes');
    let tent = 0;
    const esperar = () => { if ((typeof listaCotacoes !== 'undefined' && listaCotacoes.length) || ++tent > 20) finDesenhar(true); else setTimeout(esperar, 300); };
    esperar();
}
// 2.95.2: a tela de finalizados usa o visual do histórico (importar.html, .imp-*): coluna estreita, marca com ícone, cartões brancos e barra de ação fixa.
const FIN_ICONE_ETIQUETA = '<svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2"/></svg>';
function finMensagem(t) {
    const root = finRaiz(); root.style.display = 'block'; finAtivo = true;
    document.getElementById('fin-main').innerHTML = `<div class="fin-topo"><div class="fin-mark">${FIN_ICONE_ETIQUETA}</div><div class="fin-topo-txt"><b>Pedidos finalizados</b><span>Verificador de cotações</span></div></div><div class="fin-corpo"><p class="fin-lead">${finEsc(t)}</p></div>`;
}
function finRaiz() {
    let root = document.getElementById('fin-root');
    if (!root) { root = document.createElement('div'); root.id = 'fin-root'; root.innerHTML = '<div id="fin-main" class="onb-app"></div>'; document.body.appendChild(root); }
    return root;
}
function finDesenhar(animar) {
    const root = finRaiz(); root.style.display = 'block'; finAtivo = true; document.body.classList.add('onb-aberto');
    const main = document.getElementById('fin-main'); const { novos, ja, ign } = finSeparar();
    const card = (x, hero) => `<div class="fin-card ${hero ? 'fin-hero' : ''}">
            <div class="fin-num">#${finEsc(x.pedido)}</div>
            <div class="fin-cat">${finEsc(x.categorias || 'Sem categoria')}</div>
            <div class="fin-meta"><span>Finalizado <b>${finEsc(finDataCurta(x.fim))}</b>${finQuando(x.fim) ? ' · ' + finQuando(x.fim) : ''}</span>${x.usuario ? `<span>Comprador: ${finEsc(x.usuario)}</span>` : ''}${x.inicio ? `<span>Iniciado em ${finEsc(finDataCurta(x.inicio))}</span>` : ''}</div>
            ${hero ? '' : `<div class="fin-acoes"><button type="button" class="fin-link" onclick="finIgnorar('${finEsc(x.pedido)}')">Ignorar</button></div>`}
        </div>`;
    const primeiro = novos[0], outros = novos.slice(1);
    const listaJa = `${ja.length ? `<button type="button" class="fin-link fin-ja" onclick="finMostrarJa=!finMostrarJa;finDesenhar(false)">${finMostrarJa ? 'Esconder' : 'Ver'} os ${ja.length} que já têm cotação</button>${finMostrarJa ? `<div class="fin-jalista">${ja.map(x => `<div class="fin-linha"><b>#${finEsc(x.pedido)}</b><span>${finEsc(x.categorias)}</span><em>${finEsc(finDataCurta(x.fim))}</em></div>`).join('')}</div>` : ''}` : ''}
        ${ign.length ? `<button type="button" class="fin-link fin-ja" onclick="finRestaurarIgnorados()">Voltar a mostrar ${ign.length} ignorado${ign.length > 1 ? 's' : ''}</button>` : ''}`;
    const corpo = primeiro
        ? `<h1 class="fin-h1">${novos.length === 1 ? '1 pedido novo finalizado' : novos.length + ' pedidos novos finalizados'}</h1>
        <p class="fin-lead">Conferência rápida: só informa quais pedidos ainda não têm cotação no app, do mais recente para o mais antigo (pela data de finalização). Para trazer XML, relatório e origem, use o favorito "Varrer novos".</p>
        ${card(primeiro, true)}
        ${outros.length ? `<div class="fin-sec">Outros novos</div><div class="fin-cards">${outros.map(x => card(x, false)).join('')}</div>` : ''}
        ${listaJa}`
        : `<div class="fin-vazio"><div class="fin-hero-icone"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></div>
        <h1 class="fin-h1">Tudo em dia</h1>
        <p class="fin-lead">Todos os pedidos finalizados que li já têm cotação.</p></div>
        ${listaJa}`;
    const barra = primeiro
        ? `<button type="button" class="fin-chip" onclick="${window.SMART_HIST_NEUTRO ? 'window.close()' : 'finFechar()'}">Fechar</button><button type="button" class="fin-sec-btn" onclick="finIgnorar('${finEsc(primeiro.pedido)}')">Ignorar este pedido</button>`
        : `<button type="button" class="fin-chip" onclick="finFechar()">Fechar</button>`;
    const fecha = window.SMART_HIST_NEUTRO ? 'window.close()' : 'finFechar()';
    main.innerHTML = `<div class="fin-topo"><div class="fin-mark">${FIN_ICONE_ETIQUETA}</div><div class="fin-topo-txt"><b>Pedidos finalizados</b><span>Verificador de cotações</span></div><button type="button" class="asst-x" onclick="${fecha}" aria-label="Sair">✕</button></div>
        <div class="fin-corpo">${corpo}</div><div class="fin-barra">${barra}</div>`;
}
function finFechar() { finAtivo = false; const r = document.getElementById('fin-root'); if (r) r.style.display = 'none'; document.body.classList.remove('onb-aberto'); }
function finIgnorar(p) { const s = finIgnorados(); s.add(String(p)); try { localStorage.setItem(FIN_IGNORADOS, JSON.stringify([...s])); } catch (e) { } finDesenhar(false); }
function finRestaurarIgnorados() { try { localStorage.removeItem(FIN_IGNORADOS); } catch (e) { } finDesenhar(false); }
// Leva direto para adicionar a cotação: abre o seletor do XML (no mesmo toque, como o botão da tela de Cotações) e já deixa a tela de Cotações atrás.
function finAdicionar(p) {
    if (window.SMART_HIST_NEUTRO) { flEscolher(String(p)); return; }   // 2.90.0: a cotação é criada aqui mesmo, sem abrir o app
    const input = document.getElementById('cotacao-xml-file-input'); if (input) input.click();
    finFechar();
    switchToScreen('screen-cotacoes', 'Cotações');
    toast('Escolha o XML do pedido #' + p);
}
// No app: chegou do popup pedindo para adicionar a cotação de um pedido. O seletor de arquivo só abre com um toque, então há um botão.
function finMostrarAdd(p) {
    const root = finRaiz(); root.style.display = 'block'; finAtivo = true; document.body.classList.add('onb-aberto');
    document.getElementById('fin-main').innerHTML = `<div class="fin-topo"><div class="fin-mark">${FIN_ICONE_ETIQUETA}</div><div class="fin-topo-txt"><b>Adicionar cotação</b><span>Pedido #${finEsc(p)}</span></div><button type="button" class="asst-x" onclick="finFechar()" aria-label="Sair">✕</button></div>
        <div class="fin-corpo"><div class="fin-card fin-hero"><div class="fin-num">#${finEsc(p)}</div><div class="fin-cat">Escolha o arquivo XML deste pedido para criar a cotação.</div></div></div>
        <div class="fin-barra"><button type="button" class="fin-chip" onclick="finAdicionar('${finEsc(p)}')">Escolher o XML do pedido #${finEsc(p)}</button></div>`;
}
// Chamado quando as cotações mudam: se a que estava esperando chegou, volta para a lista (com os próximos).
function finAposCotacoes() {
    if (!finEsperando || !finTemCotacao(finEsperando)) return;
    const p = finEsperando; finEsperando = null;
    toast('✓ Cotação do pedido #' + p + ' adicionada.');
    if (finDados) setTimeout(() => finDesenhar(true), 600);
}

function finAdicionarPendente() {
    let p = null; try { p = sessionStorage.getItem('smartFinAdd'); sessionStorage.removeItem('smartFinAdd'); } catch (e) { }
    if (p) { finEsperando = p; if (typeof switchToScreen === 'function') switchToScreen('screen-cotacoes', 'Cotações'); finMostrarAdd(p); }
}
function finReceberNovoHash() {
    const h = location.hash || '';
    if (h.indexOf('#smartFin=') === 0) { try { sessionStorage.setItem('smartFinPendente', decodeURIComponent(escape(atob(h.slice(10))))); } catch (e) { } history.replaceState(null, '', location.pathname + location.search); finProcessarPendentes(); }
}
window.addEventListener('hashchange', finReceberNovoHash);
if (!window.SMART_HIST_NEUTRO && window.firebase) {
    firebase.auth().onAuthStateChanged(u => { if (u) setTimeout(() => { finProcessarPendentes(); finAdicionarPendente(); }, 1800); });
}
// Na página leve: ao voltar para esta janela depois de adicionar a cotação no app, confere de novo só o que faltava.
window.addEventListener('focus', () => { if (window.SMART_HIST_NEUTRO && finEsperando && finDados) { finEsperando = null; finVerificarServidor().then(() => finDesenhar(false)); } });
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/60-novos-finalizados.js'] = '2.96.96';
