// 2.89.0 — Novos pedidos finalizados (SmartCompras)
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
    location.href = 'https://leandromendonssa.github.io/dadosnf/#smartFin=' + b;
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
    const c = document.getElementById('fin-favorito-celular'); if (c && typeof smartHistCodigo === 'function') c.value = smartHistCodigo(smartFinBookmarklet);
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
function finTemCotacao(p) { return (typeof listaCotacoes !== 'undefined' ? listaCotacoes : []).some(c => String(c.pedido) === String(p)); }
function finSeparar() {
    const lista = [...(finDados && finDados.lista || [])].sort((a, b) => (finTs(b.fim) - finTs(a.fim)) || (Number(b.pedido) - Number(a.pedido)));
    const ign = finIgnorados();
    return { novos: lista.filter(x => !finTemCotacao(x.pedido) && !ign.has(x.pedido)), ja: lista.filter(x => finTemCotacao(x.pedido)), ign: lista.filter(x => !finTemCotacao(x.pedido) && ign.has(x.pedido)) };
}

// ---------- tela ----------
function finProcessarPendentes() {
    let pend = null;
    try { pend = sessionStorage.getItem('smartFinPendente'); sessionStorage.removeItem('smartFinPendente'); } catch (e) { }
    if (!pend) return;
    let dados; try { dados = JSON.parse(pend); } catch (e) { return toast('✕ Não consegui ler a lista recebida.'); }
    finAbrir(dados);
}
function finAbrir(dados) {
    if (dados) finDados = dados;
    if (!finDados || !(finDados.lista || []).length) return toast('Nenhum pedido recebido.');
    finMostrarJa = false;
    if (typeof garantirDadosDaTela === 'function') garantirDadosDaTela('screen-cotacoes');
    let tent = 0;
    const esperar = () => { if ((typeof listaCotacoes !== 'undefined' && listaCotacoes.length) || ++tent > 20) finDesenhar(true); else setTimeout(esperar, 300); };
    esperar();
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
            ${hero ? '' : `<div class="fin-acoes"><button type="button" class="onb-btn onb-peq" onclick="finAdicionar('${finEsc(x.pedido)}')">Adicionar cotação</button><button type="button" class="fin-link" onclick="finIgnorar('${finEsc(x.pedido)}')">Ignorar</button></div>`}
        </div>`;
    const primeiro = novos[0], outros = novos.slice(1);
    const corpo = `<h1 class="fin-h1">${novos.length ? (novos.length === 1 ? '1 pedido novo finalizado' : novos.length + ' pedidos novos finalizados') : 'Tudo em dia'}</h1>
        <p class="fin-lead">${novos.length ? 'Do mais recente para o mais antigo, pela data em que o pedido foi finalizado (não pelo número).' : 'Todos os pedidos finalizados que li já têm cotação no app.'}</p>
        ${primeiro ? card(primeiro, true) : ''}
        ${outros.length ? `<div class="fin-sec">Outros novos</div>${outros.map(x => card(x, false)).join('')}` : ''}
        ${ja.length ? `<button type="button" class="fin-link fin-ja" onclick="finMostrarJa=!finMostrarJa;finDesenhar(false)">${finMostrarJa ? 'Esconder' : 'Ver'} os ${ja.length} que já estão no app</button>${finMostrarJa ? ja.map(x => `<div class="fin-linha"><b>#${finEsc(x.pedido)}</b><span>${finEsc(x.categorias)}</span><em>${finEsc(finDataCurta(x.fim))}</em></div>`).join('') : ''}` : ''}
        ${ign.length ? `<button type="button" class="fin-link fin-ja" onclick="finRestaurarIgnorados()">Voltar a mostrar ${ign.length} ignorado${ign.length > 1 ? 's' : ''}</button>` : ''}`;
    const rodape = primeiro
        ? `<button type="button" class="onb-btn" onclick="finAdicionar('${finEsc(primeiro.pedido)}')">Adicionar cotação do pedido #${finEsc(primeiro.pedido)}</button><button type="button" class="onb-l fin-sec-btn" onclick="finIgnorar('${finEsc(primeiro.pedido)}')">Ignorar este pedido</button>`
        : `<button type="button" class="onb-btn" onclick="finFechar()">Fechar</button>`;
    main.innerHTML = `<div class="onb-top"><span class="fin-titulo">Pedidos finalizados</span><button type="button" class="asst-x" onclick="finFechar()" aria-label="Sair">✕</button></div>
        <div class="onb-stage"><div class="onb-step" ${animar ? '' : 'style="animation:none"'}>${corpo}</div></div><div class="onb-foot">${rodape}</div>`;
}
function finFechar() { finAtivo = false; const r = document.getElementById('fin-root'); if (r) r.style.display = 'none'; document.body.classList.remove('onb-aberto'); }
function finIgnorar(p) { const s = finIgnorados(); s.add(String(p)); try { localStorage.setItem(FIN_IGNORADOS, JSON.stringify([...s])); } catch (e) { } finDesenhar(false); }
function finRestaurarIgnorados() { try { localStorage.removeItem(FIN_IGNORADOS); } catch (e) { } finDesenhar(false); }
// Leva direto para adicionar a cotação: abre o seletor do XML (no mesmo toque, como o botão da tela de Cotações) e já deixa a tela de Cotações atrás.
function finAdicionar(p) {
    finEsperando = String(p);
    const input = document.getElementById('cotacao-xml-file-input'); if (input) input.click();
    finFechar();
    switchToScreen('screen-cotacoes', 'Cotações');
    toast('Escolha o XML do pedido #' + p);
}
// Chamado quando as cotações mudam: se a que estava esperando chegou, volta para a lista (com os próximos).
function finAposCotacoes() {
    if (!finEsperando || !finTemCotacao(finEsperando)) return;
    const p = finEsperando; finEsperando = null;
    toast('✓ Cotação do pedido #' + p + ' adicionada.');
    if (finDados) setTimeout(() => finDesenhar(true), 600);
}

if (!window.SMART_HIST_NEUTRO && window.firebase) {
    firebase.auth().onAuthStateChanged(u => { if (u) setTimeout(finProcessarPendentes, 1800); });
    window.addEventListener('hashchange', () => { if ((location.hash || '').indexOf('#smartFin=') === 0) { try { sessionStorage.setItem('smartFinPendente', decodeURIComponent(escape(atob(location.hash.slice(10))))); } catch (e) { } history.replaceState(null, '', location.pathname + location.search); finProcessarPendentes(); } });
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/60-novos-finalizados.js'] = '2.89.0';
