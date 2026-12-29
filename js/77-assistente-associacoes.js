// 58-assistente-associacoes.js — Assistente de entrada de NF em tela cheia, um item por vez em formato de conversa (2.86.0)
// Mesmas funcionalidades e gravações da entrada normal (fator, cotação com itens do fornecedor primeiro, já associados escondidos,
// produto trocado / aceito / devolvido / compra direta, SP Data), numa roupagem de uma pergunta por tela.
// Nada é gravado por conta própria: tudo passa pelas funções da entrada (confirmarAssociacaoFornecedor, definirTratamentoXml,
// marcarItemSemCotacaoXml, atualizarFatorXml, confirmarFatorXml, confirmarAssociacaoSpData).
(window.ARQ_V = window.ARQ_V || {})['js/77-assistente-associacoes.js'] = '2.96.67';

const ASST_ETAPAS = ['conv', 'cot', 'sp'];
const ASST_ROTULO = { conv: 'Conversão', cot: 'Cotação', sp: 'SP Data' };
const ASST_PERGUNTA = { conv: 'A conversão confere?', cot: 'Qual item do pedido é este?', sp: 'Qual é o produto no SP Data?' };
let asstAtivo = false, asstOcupado = false;
let asstFase = 'pedido';              // 'pedido' | 'item' | 'fim'
let asstPos = { i: 0 };
let asstEdit = null;                  // etapa que o usuário pediu para alterar ('conv' | 'cot' | 'sp')
let asstPilha = [];
let asstPulou = new Set();            // "i:etapa" puladas
let asstRevisao = false, asstVisto = new Set();   // revisão: percorre todos os itens, mesmo os já resolvidos
let asstTotalInicial = 0;
let asstBusca = null;                 // { tipo:'cot'|'trat'|'sp', i, trat, todos }
let asstFiltroPedido = '';

const asstEsc = s => (typeof onbEsc === 'function' ? onbEsc(s) : escRel(s));
const asstSemTags = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// ---------- estado ----------
function asstSt(i) { return statusItemXml(itensXmlDetectados[i]); }
function asstSpCode(i) {
    const it = itensXmlDetectados[i], st = asstSt(i);
    if (it.semCotacao || (it.tratamentoXml && it.tratamentoXml.tipo === 'trocado')) return st.chaveDireta;
    return st.associacao && st.associacao.codigoSmartCompras ? st.associacao.codigoSmartCompras : null;
}
function asstPrecisa(i, e) {
    const it = itensXmlDetectados[i]; if (!it) return false;
    if (asstPulou.has(i + ':' + e)) return false;
    const st = asstSt(i);
    if (e === 'conv') return !!it.suspeito;
    if (e === 'cot') return !it.semCotacao && !it.tratamentoXml && !(st.associacao && st.associacao.codigoSmartCompras);
    if (!asstSpCode(i)) return false;
    return !st.produtoSpData;
}
function asstAplicavel(i, e) { return e === 'sp' ? !!asstSpCode(i) : true; }
function asstEtapaAtiva(i) { return asstEdit || ASST_ETAPAS.find(e => asstPrecisa(i, e)) || null; }
function asstItemPendente(i) { return ASST_ETAPAS.some(e => asstPrecisa(i, e)); }
function asstRestantes() {
    if (asstRevisao) return Math.max(0, itensXmlDetectados.length - asstVisto.size);
    let n = 0; itensXmlDetectados.forEach((_, i) => ASST_ETAPAS.forEach(e => { if (asstPrecisa(i, e)) n++; })); return n;
}
function asstProximoItem(i) {
    for (let a = i + 1; a < itensXmlDetectados.length; a++) if (asstRevisao || asstItemPendente(a)) return a;
    return -1;
}
function asstPrecisaPedido() { return !pedidoSelecionadoXml && !semCotacaoNfXml; }

// ---------- abrir / fechar ----------
function abrirAssistenteAssociacoes() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) { toast('Carregue uma NF primeiro.'); return; }
    asstAtivo = true; asstRevisao = false; asstVisto = new Set(); asstPulou = new Set(); asstPilha = []; asstBusca = null; asstFiltroPedido = ''; asstEdit = null;
    filtroItensXml = 'todos';
    asstTotalInicial = Math.max(1, asstRestantes());
    asstFase = 'pedido';              // o pedido é sempre a primeira tela: confirmar o reconhecido ou trocar
    const primeiro = itensXmlDetectados.findIndex((_, i) => asstItemPendente(i));
    asstPos = { i: primeiro >= 0 ? primeiro : 0 };
    let root = document.getElementById('asst-root');
    if (!root) { root = document.createElement('div'); root.id = 'asst-root'; root.innerHTML = '<div id="asst-main" class="onb-app"></div><div id="asst-busca" class="px-busca"></div>'; document.body.appendChild(root); }
    root.style.display = 'block';
    document.body.classList.add('onb-aberto');
    renderAssociacaoCotacaoXml();     // o gancho desenha o assistente
}
function fecharAssistenteAssociacoes() {
    asstAtivo = false; asstBusca = null;
    const root = document.getElementById('asst-root');
    if (root) root.style.display = 'none';
    document.body.classList.remove('onb-aberto');
    renderAssociacaoCotacaoXml();
}
function asstAposRender() { if (asstAtivo && !asstOcupado) asstRender(false); }

// ---------- navegação ----------
function asstAvancar() {
    asstPilha.push({ fase: asstFase, i: asstPos.i });
    asstEdit = null;
    if (asstFase === 'pedido') {
        asstTotalInicial = Math.max(1, asstRestantes());
        const primeiro = itensXmlDetectados.findIndex((_, i) => asstRevisao || asstItemPendente(i));
        if (primeiro >= 0) { asstFase = 'item'; asstPos = { i: primeiro }; } else asstFase = 'fim';
    } else {
        if (asstRevisao) asstVisto.add(String(asstPos.i));
        const n = asstProximoItem(asstPos.i);
        if (n >= 0) { asstPos = { i: n }; asstFase = 'item'; } else asstFase = 'fim';
    }
    asstRender(true);
}
function asstVoltar() {
    if (asstEdit) { asstEdit = null; asstRender(false); return; }
    const a = asstPilha.pop();
    if (!a) { fecharAssistenteAssociacoes(); return; }
    asstFase = a.fase; asstPos = { i: a.i }; asstRender(true);
}
function asstIrParaItem(i) {
    asstFecharBusca(); asstPilha.push({ fase: asstFase, i: asstPos.i }); asstEdit = null;
    asstPos = { i }; asstFase = 'item'; asstRender(true);
}
function asstIniciarRevisao() {
    asstPilha.push({ fase: asstFase, i: asstPos.i });
    asstRevisao = true; asstVisto = new Set(); asstEdit = null; asstTotalInicial = Math.max(1, asstRestantes());
    asstPos = { i: 0 }; asstFase = 'item'; asstRender(true);
}
function asstEditar(i, e) { asstEdit = e; asstRender(false, true); }
function asstCancelarEdicao() { asstEdit = null; asstRender(false, true); }
function asstPular() { const e = asstEtapaAtiva(asstPos.i); if (e) asstPulou.add(asstPos.i + ':' + e); asstEdit = null; asstRender(false, true); }
async function asstComGravacao(fn) {
    asstOcupado = true;
    try { await fn(); } catch (e) { console.error('Assistente:', e); }
    asstOcupado = false; asstEdit = null;
    asstRender(false, true);          // a próxima pergunta aparece logo abaixo, na mesma conversa
}

// ---------- moldura ----------
function asstRender(animar, rolar) {
    const main = document.getElementById('asst-main'); if (!main) return;
    const corpo = asstFase === 'pedido' ? asstTelaPedido() : asstFase === 'fim' ? asstTelaFim() : asstTelaItem(asstPos.i);
    const feitas = Math.max(0, asstTotalInicial - asstRestantes());
    const pct = asstFase === 'fim' ? 100 : (asstFase === 'pedido' ? 0 : Math.min(100, Math.round(100 * feitas / asstTotalInicial)));
    const n = itensXmlDetectados.length;
    const rotuloPos = asstFase === 'item' ? `${asstPos.i + 1}/${n}` : asstFase === 'fim' ? 'Fim' : 'Pedido';
    const s0 = main.querySelector('.onb-stage'), s1 = main.querySelector('.onb-step');
    const y0 = s0 && !animar ? s0.scrollTop : 0, y1 = s1 && !animar ? s1.scrollTop : 0;
    main.innerHTML = `<div class="onb-top">
            <button type="button" class="onb-back on" onclick="asstVoltar()" aria-label="Voltar">‹</button>
            <div class="asst-bar" title="${pct}% concluído"><span style="width:${pct}%"></span></div>
            <button type="button" class="asst-cont" onclick="asstAbrirLista()" aria-label="Lista de itens">${rotuloPos}</button>
            <button type="button" class="asst-x" onclick="fecharAssistenteAssociacoes()" aria-label="Sair">✕</button>
        </div>
        <div class="onb-stage"><div class="onb-step" ${animar ? '' : 'style="animation:none"'}>${corpo.html}</div></div>${corpo.rodape ? `<div class="onb-foot">${corpo.rodape}</div>` : ''}`;
    const n0 = main.querySelector('.onb-stage'), n1 = main.querySelector('.onb-step');
    if (rolar) { const alvo = main.querySelector('.px-ativo') || main.querySelector('.px-fimitem'); if (alvo) alvo.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else if (!animar) { if (n0) n0.scrollTop = y0; if (n1) n1.scrollTop = y1; }
}
function asstCab(i) {
    const it = itensXmlDetectados[i];
    const un = it.uComEl && it.uComEl.textContent ? ' ' + it.uComEl.textContent : '';
    const faltam = ASST_ETAPAS.filter(x => asstPrecisa(i, x)).length;
    const sp = asstSt(i).produtoSpData; // 2.88.0: código do SP Data sempre visível no card
    return `<div class="px-prod"><small>Item ${i + 1} de ${itensXmlDetectados.length}${faltam ? ` · ${faltam} ${faltam === 1 ? 'etapa' : 'etapas'} a resolver` : ' · resolvido'}</small><b>${asstEsc(it.xProd)}</b><span>Cód. fornecedor ${asstEsc(it.cProdNovo || it.cProd)} · ${asstEsc(it.qComOriginal)}${asstEsc(un)} na NF${it.ncm ? ' · NCM ' + asstEsc(it.ncm) : ''}</span>${sp ? `<span class="px-spcod">SP Data <b>${asstEsc(sp.codigo)}</b></span>` : ''}</div>`;
}

// ---------- lista de itens ----------
function asstAbrirLista() {
    const b = document.getElementById('asst-busca'); if (!b) return;
    const linhas = itensXmlDetectados.map((it, i) => {
        const falta = ASST_ETAPAS.filter(e => asstPrecisa(i, e)).length, pulado = ASST_ETAPAS.some(e => asstPulou.has(i + ':' + e));
        const sit = falta ? `${falta} ${falta === 1 ? 'etapa' : 'etapas'}` : (asstSt(i).pronto ? '✓ pronto' : (pulado ? 'pulado' : '✓ associado'));
        return `<button type="button" class="px-op" onclick="asstIrParaItem(${i})"><span><b>${i + 1}. ${asstEsc(it.xProd)}</b><small>${sit}</small></span><i>›</i></button>`;
    }).join('');
    b.className = 'px-busca on';
    b.innerHTML = `<header><b style="flex:1;font-size:17px">Itens da nota</b><button type="button" onclick="asstFecharBusca()">Fechar</button></header><div class="px-lista">${linhas}</div>`;
}
function asstFecharBusca() { asstBusca = null; const b = document.getElementById('asst-busca'); if (b) { b.className = 'px-busca'; b.innerHTML = ''; } }

// ---------- pedido (sempre a primeira tela) ----------
function asstObservacao() { try { const e = xmlDocAtual && xmlDocAtual.querySelector('infAdic infCpl'); return e ? e.textContent.trim() : ''; } catch (e) { return ''; } }
function asstTelaPedido() {
    const obs = asstObservacao();
    const nums = new Set(obs.match(/\d{3,6}/g) || []);
    const cots = ordenarCotacoes(listaCotacoes);
    const doForn = c => (c.fornecedores || []).some(f => mesmoCnpj(f.cnpj, nfeInfoAtual.cnpjEmit));
    const t = String(asstFiltroPedido || '').toLowerCase();
    const atual = pedidoSelecionadoXml ? cots.find(c => c.pedido === pedidoSelecionadoXml) : null;
    const lista = cots.filter(c => c !== atual && (!t || (String(c.pedido) + ' ' + (c.origem || '')).toLowerCase().includes(t)))
        .map(c => ({ c, citado: nums.has(String(c.pedido)), forn: doForn(c) })).sort((a, b) => (b.citado - a.citado) || (b.forn - a.forn));
    const sug = (pedidoSugestaoXmlInfo && pedidoSugestaoXmlInfo.candidatos) || [];
    const obsHTML = obs ? asstEsc(obs).replace(/\d{3,6}/g, m => cots.some(c => String(c.pedido) === m) ? `<mark>${m}</mark>` : m) : '';
    let hero = '';
    if (semCotacaoNfXml) hero = `<button type="button" class="px-hero" onclick="asstAvancar()"><span class="tag">Sem cotação</span><b>Esta NF está marcada sem cotação</b><small>Compra direta: só o SP Data é associado.</small><span class="px-conf">Continuar</span></button>`;
    else if (atual) hero = `<button type="button" class="px-hero" onclick="asstAvancar()"><span class="tag">${nums.has(String(atual.pedido)) ? 'Citado na NF' : 'Pedido atual'}</span><b>Pedido ${asstEsc(atual.pedido)}</b><small>${asstEsc(atual.origem || '')}${doForn(atual) ? ' · deste fornecedor' : ''}</small><span class="px-conf">Continuar com este pedido</span></button>`;
    else { const top = lista.find(x => x.citado); hero = top ? `<button type="button" class="px-hero" onclick="asstEscolherPedido('${asstEsc(top.c.pedido)}')"><span class="tag">Citado na NF</span><b>Pedido ${asstEsc(top.c.pedido)}</b><small>${asstEsc(top.c.origem || '')}${top.forn ? ' · deste fornecedor' : ''}</small><span class="px-conf">Usar este pedido</span></button>`
        : (sug[0] ? `<button type="button" class="px-hero" onclick="asstEscolherPedido('${asstEsc(sug[0].pedido)}')"><span class="tag">Sugerido pelo valor da NF</span><b>Pedido ${asstEsc(sug[0].pedido)}</b><small>cotado R$ ${formatValorBR(sug[0].valorCotado)}</small><span class="px-conf">Usar este pedido</span></button>` : ''); }
    const demais = lista.slice(0, 40);
    return {
        html: `<div class="px-centro"><div class="px-prod"><small>NF ${asstEsc(nfeInfoAtual.nNF || '')}</small><b>${asstEsc(nfeInfoAtual.fornecedor || '')}</b></div>
            <div class="px-etapa">Pedido</div><h2 class="px-q">Qual é o pedido desta NF?</h2>
            ${obs ? `<div class="px-obs"><b>Observações do XML</b><br>${obsHTML}</div>` : ''}
            ${hero}
            <input class="asst-busca" type="search" placeholder="Buscar outro pedido" value="${asstEsc(asstFiltroPedido)}" oninput="asstFiltroPedido=this.value; asstRender(false)">
            <div class="px-sec">${hero ? 'Trocar de pedido' : 'Pedidos'}</div>
            <div class="px-ops">${demais.map(({ c, forn }) => `<button type="button" class="px-op" onclick="asstEscolherPedido('${asstEsc(c.pedido)}')"><span><b>Pedido ${asstEsc(c.pedido)}</b><small>${asstEsc(c.origem || '')}${forn ? ' · deste fornecedor' : ''}</small></span><i>›</i></button>`).join('') || '<p class="onb-peq">Nenhum pedido encontrado.</p>'}</div></div>`,
        rodape: semCotacaoNfXml ? '' : `<button type="button" class="onb-btn asst-secundario" onclick="asstSemCotacaoNf()">Esta NF não tem cotação</button>`
    };
}
function asstEscolherPedido(p) {
    asstOcupado = true;
    if (semCotacaoNfXml) alternarSemCotacaoNfXml(false);
    if (p !== pedidoSelecionadoXml) selecionarPedidoAssociacaoXml(p);
    asstOcupado = false; asstAvancar();
}
function asstSemCotacaoNf() { asstOcupado = true; alternarSemCotacaoNfXml(true); asstOcupado = false; asstAvancar(); }

// ---------- dados de apresentação (descrição e unidade do SmartCompras / SP Data) ----------
const asstDesc = x => (x && x.descricao && x.descricao !== x.nomeOficial) ? x.descricao : '';
const asstUn = u => u ? `<span class="px-un">${asstEsc(String(u).toUpperCase())}</span>` : '';
function asstAcharCot(cod, ped) { for (const c of listaCotacoes) { if (ped && c.pedido !== ped) continue; const a = (c.itens || []).find(x => x.codProduto === cod); if (a) return { a, c }; } return null; }
function asstSubCot(x) { return [asstNomeForn(x), x.fabricante && x.fabricante !== '---' ? x.fabricante : '', x.quantidade ? 'Qtd ' + x.quantidade : ''].filter(Boolean).join(' · '); }

// ---------- item em formato de conversa ----------
function asstRespostaConv(i) { const it = itensXmlDetectados[i]; return `Fator ${asstEsc(asstFmtFator(it.fator))}<small>${asstEsc(asstSemTags(formatarPreviewXml(it)))}</small>`; }
function asstRespostaCot(i) {
    const it = itensXmlDetectados[i], st = asstSt(i);
    if (asstPulou.has(i + ':cot')) return 'Pulada por enquanto';
    if (it.tratamentoXml) {
        const t = it.tratamentoXml, r = asstAcharCot(t.codigo, t.pedido);
        return `${t.devolver ? 'Será devolvido' : t.tipo === 'trocado' ? 'Produto trocado' : 'Aceito como outro produto'}<small>${asstEsc(r ? `${t.codigo} — ${r.a.nomeOficial || r.a.descricao || ''}` : t.codigo)}</small>`;
    }
    if (it.semCotacao) return 'Compra direta<small>Sem cotação do SmartCompras</small>';
    if (st.associacao && st.associacao.codigoSmartCompras) {
        const r = asstAcharCot(st.associacao.codigoSmartCompras, st.associacao.pedido);
        if (!r) return `${asstEsc(st.associacao.codigoSmartCompras)} — item não encontrado na cotação`;
        const d = asstDesc(r.a);
        return `${asstEsc(r.a.codProduto)} — ${asstEsc(r.a.nomeOficial || r.a.descricao || '')} ${asstUn(r.a.embalagem)}${d ? `<small>${asstEsc(d)}</small>` : ''}${asstCmpCot(i, r.a)}`;
    }
    return '—';
}
function asstRespostaSp(i) {
    if (asstPulou.has(i + ':sp')) return 'Deixado para depois';
    const p = asstSt(i).produtoSpData;
    return p ? `${asstEsc(p.codigo)} — ${asstEsc(p.nome)} ${asstUn(p.unidade)}` : '—';
}
function asstTelaItem(i) {
    const it = itensXmlDetectados[i];
    if (!it) return { html: '<p class="onb-l">Item não encontrado.</p>', rodape: `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button>` };
    const ativa = asstEtapaAtiva(i);
    let secoes = '';
    for (const e of ASST_ETAPAS) {
        if (!asstAplicavel(i, e) && e !== ativa) continue;
        if (e === ativa) {
            const p = e === 'conv' ? asstPainelConv(i) : e === 'cot' ? asstPainelCot(i) : asstPainelSp(i);
            secoes += `<section class="px-secao px-ativo"><div class="px-secao-t"><span>${ASST_ROTULO[e]}</span></div><h2 class="px-q">${ASST_PERGUNTA[e]}</h2>${p}</section>`;
        } else if (!asstPrecisa(i, e) || asstPulou.has(i + ':' + e)) {
            const resp = e === 'conv' ? asstRespostaConv(i) : e === 'cot' ? asstRespostaCot(i) : asstRespostaSp(i);
            secoes += `<section class="px-secao feita"><div class="px-secao-t"><span>${ASST_ROTULO[e]}</span><button type="button" class="px-alt" onclick="asstEditar(${i}, '${e}')">Alterar</button></div><div class="px-resp">✓ ${resp}</div></section>`;
        }
    }
    const prox = asstProximoItem(i);
    let rodape;
    if (!ativa) {
        secoes += `<div class="px-fimitem">Item ${i + 1} resolvido.${prox >= 0 ? ' Toque em Próximo item para continuar.' : ' Era o último: toque em Ver resumo.'}</div>`;
        rodape = `<button type="button" class="onb-btn" onclick="asstAvancar()">${prox >= 0 ? 'Próximo item' : 'Ver resumo'}</button>`;
    } else if (ativa === 'conv') rodape = `<button type="button" class="onb-btn" onclick="asstConfirmarFator(${i})">Confirmar conversão</button>`;
    else if (asstEdit) rodape = `<button type="button" class="onb-btn asst-secundario" onclick="asstCancelarEdicao()">Cancelar alteração</button>`;
    else rodape = `<button type="button" class="onb-btn asst-secundario" onclick="asstPular()">${ativa === 'sp' ? 'Deixar para depois' : 'Pular esta etapa'}</button>`;
    return { html: `<div class="px-grade"><aside class="px-lado">${asstCab(i)}<div class="px-lado-lista">${asstLateralItens()}</div></aside><div class="px-col">${secoes}</div></div>`, rodape };
}
// A lista de itens fica sempre visível: ao lado na tela larga, abaixo do card do produto no celular.
function asstLateralItens() {
    return itensXmlDetectados.map((it, i) => {
        const falta = ASST_ETAPAS.filter(e => asstPrecisa(i, e)).length;
        return `<button type="button" class="px-li${i === asstPos.i ? ' on' : ''}" onclick="asstIrParaItem(${i})"><i class="${falta ? '' : 'ok'}">${falta ? i + 1 : '✓'}</i><span>${asstEsc(it.xProd)}${asstSt(i).produtoSpData ? ' · SP ' + asstEsc(asstSt(i).produtoSpData.codigo) : ''}</span></button>`;
    }).join('');
}
const asstFmtFator = f => (f > 0 && f < 1 && Math.abs(1 / f - Math.round(1 / f)) < 1e-6) ? '1/' + Math.round(1 / f) : String(f);

// ---------- valores finais e comparação NF × cotação ----------
const asstMoeda = n => n == null || !Number.isFinite(n) ? '—' : 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
function asstFinais(it) {
    const f = Number(it.fator) || 1, q = asstNum(it.qComOriginal), vu = Number(it.vUnComOriginal);
    let un = it.uComEl && it.uComEl.textContent ? it.uComEl.textContent : '';
    if (f !== 1) { const d = document.getElementById('xml-unidade-destino'); if (d && d.value) un = d.value; }
    return { qtd: q != null ? q * f : null, vun: Number.isFinite(vu) ? vu / f : null, total: q != null && Number.isFinite(vu) ? q * vu : null, un };
}
function asstCmpCot(i, x) {
    const fi = asstFinais(itensXmlDetectados[i]), qc = asstNum(x.quantidade), pc = parseFloat(x.precoUnitario);
    const qOk = qc != null && fi.qtd != null && Math.abs(qc - fi.qtd) < 1e-6;
    const pOk = Number.isFinite(pc) && fi.vun != null && Math.abs(pc - fi.vun) < 0.005;
    const dq = qc != null && fi.qtd != null ? fi.qtd - qc : null;
    const msgQ = qc == null || fi.qtd == null ? '' : qOk ? 'Quantidade igual' : dq < 0 ? `Faltam ${numeroLimpo(-dq)} para completar a cotação` : `A NF traz ${numeroLimpo(dq)} a mais que a cotação`;
    const msgP = !Number.isFinite(pc) || fi.vun == null ? '' : pOk ? 'Valor unitário igual' : 'Valor unitário diferente';
    return `<div class="px-cmp"><div class="px-cmp-l h"><span></span><span>XML (após conversão)</span><span>Cotação</span></div>
        <div class="px-cmp-l"><span>Quantidade</span><b>${asstEsc(fi.qtd != null ? numeroLimpo(fi.qtd) : '—')} ${asstEsc(fi.un)}</b><b>${asstEsc(qc != null ? numeroLimpo(qc) : '—')}</b></div>
        ${msgQ ? `<div class="px-cmp-s ${qOk ? 'ok' : 'aten'}">${qOk ? '✓' : '⚠'} ${asstEsc(msgQ)}</div>` : ''}
        <div class="px-cmp-l"><span>Valor unitário</span><b>${asstMoeda(fi.vun)}</b><b>${asstMoeda(pc)}</b></div>
        ${msgP ? `<div class="px-cmp-s ${pOk ? 'ok' : 'aten'}">${pOk ? '✓' : '⚠'} ${msgP}</div>` : ''}</div>`;
}

// ---------- painel: conversão ----------
function asstPainelConv(i) {
    const it = itensXmlDetectados[i];
    return `<div class="px-conv"><div><small>Na NF</small><b>${asstEsc(it.qComOriginal)}${it.uComEl && it.uComEl.textContent ? ' ' + asstEsc(it.uComEl.textContent) : ''}</b></div><span class="seta">× ${asstEsc(asstFmtFator(it.fator))} →</span><div><small>Quantidade final</small><b>${asstEsc(asstFinais(it).qtd != null ? numeroLimpo(asstFinais(it).qtd) : '—')} ${asstEsc(asstFinais(it).un)}</b></div></div>
        <div class="px-final"><div class="px-final-t">O app vai considerar no final</div><div class="px-final-g"><div><small>Quantidade</small><b>${asstEsc(asstFinais(it).qtd != null ? numeroLimpo(asstFinais(it).qtd) : '—')} ${asstEsc(asstFinais(it).un)}</b></div><div><small>Valor unitário</small><b>${asstMoeda(asstFinais(it).vun)}</b></div><div><small>Total do item</small><b>${asstMoeda(asstFinais(it).total)}</b></div></div></div>
        <p class="onb-peq" style="margin:12px 2px">${it.deFatorFixo ? 'Fator fixo deste produto.' : it.deExcecao ? 'Fator lembrado de uma entrada anterior.' : 'O fator multiplica a quantidade da NF. Para dividir, use 1/100 ou 0,01.'}</p>
        <div class="px-fator"><button type="button" onclick="asstFator(${i},-1)">−</button><input class="asst-fator-in" inputmode="decimal" value="${asstEsc(asstFmtFator(it.fator))}" onchange="asstFatorTexto(${i}, this.value)"><button type="button" onclick="asstFator(${i},1)">+</button></div>`;
}
function asstFator(i, d) { asstEdit = 'conv'; const f = Number(itensXmlDetectados[i].fator) || 1; atualizarFatorXml(i, String(f >= 1 ? Math.max(1, Math.round(f) + d) : (d > 0 ? 1 : f))); }
function asstFatorTexto(i, v) { asstEdit = 'conv'; atualizarFatorXml(i, v); }
function asstConfirmarFator(i) { asstComGravacao(async () => { if (itensXmlDetectados[i].suspeito) confirmarFatorXml(i); }); }

// ---------- painel: cotação ----------
function asstCtx() {
    const cot = listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml);
    const adic = pedidosAdicionaisXml.map(p => listaCotacoes.find(c => c.pedido === p)).filter(Boolean);
    const multi = adic.length > 0;
    const todos = [...(cot ? (cot.itens || []).map(x => ({ ...x, _pedido: cot.pedido, _cotacao: cot })) : []), ...adic.flatMap(c => (c.itens || []).map(x => ({ ...x, _pedido: c.pedido, _cotacao: c })))];
    let cnpjs = [nfeInfoAtual.cnpjEmit];
    try { const v = validarFornecedorSpData(nfeInfoAtual.cnpjEmit); if (v.encontrado) cnpjs = [nfeInfoAtual.cnpjEmit, ...v.cnpjsRelacionados]; } catch (e) { }
    const doForn = todos.filter(x => cnpjEmLista(cnpjs, x.cnpjFornecedor) || mesmaRaizCnpj(nfeInfoAtual.cnpjEmit, x.cnpjFornecedor));
    return { multi, todos, doForn: doForn.length ? doForn : todos, cnpjs };
}
function asstValor(ctx, x) { return ctx.multi ? `${x._pedido}::${x.codProduto}` : String(x.codProduto); }
function asstUsado(ctx, x, idx) {
    return itensXmlDetectados.some((o, j) => { if (j === idx) return false; const a = associacaoEfetivaXml(o); return !!(a && a.codigoSmartCompras === x.codProduto && (!ctx.multi || !a.pedido || a.pedido === x._pedido)); });
}
function asstNomeForn(x) { const f = (x._cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, x.cnpjFornecedor)); return f ? nomeExibicaoFornecedor(f.razaoSocial, f.cnpj) : (x.cnpjFornecedor || ''); }
const asstNum = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

function asstPainelCot(i) {
    const it = itensXmlDetectados[i], st = asstSt(i);
    if (asstEdit === 'cot' && (it.tratamentoXml || it.semCotacao)) {
        if (it.tratamentoXml) return `<div class="px-hero" style="cursor:default"><span class="tag">${asstSemTags(asstRespostaCot(i)).split(' ')[0]}</span><b>${asstRespostaCot(i)}</b></div><div class="px-exc" style="margin:8px 0"><button type="button" onclick="asstDesfazerTrat(${i})">Desfazer</button></div>`;
        return `<div class="px-hero" style="cursor:default"><span class="tag">Compra direta</span><b>Sem cotação do SmartCompras</b></div>${semCotacaoNfXml ? '' : `<div class="px-exc" style="margin:8px 0"><button type="button" onclick="asstSemCotacaoItem(${i}, false)">Associar à cotação</button></div>`}`;
    }
    const ctx = asstCtx();
    const livres = ctx.doForn.filter(x => !asstUsado(ctx, x, i));
    let r = { itens: [], aproximado: false };
    try { r = it.xProd ? sugestoesItemCotacao(it.xProd, livres) : r; } catch (e) { }
    const heroIt = r.itens[0] || null;
    const outros = [...r.itens.slice(1), ...livres.filter(x => !r.itens.includes(x))].filter(x => x !== heroIt).slice(0, 4);
    const qtdFinal = asstNum(it.qComOriginal) != null ? asstNum(it.qComOriginal) * (Number(it.fator) || 1) : null;
    const chips = x => {
        const out = [];
        if (x.embalagem) out.push(`<span class="px-chip u">${asstEsc(String(x.embalagem).toUpperCase())}</span>`);
        if (cnpjEmLista(ctx.cnpjs, x.cnpjFornecedor) || mesmaRaizCnpj(nfeInfoAtual.cnpjEmit, x.cnpjFornecedor)) out.push('<span class="px-chip">Mesmo fornecedor</span>');
        const q = asstNum(x.quantidade);
        return out.join('');
    };
    const linha = x => `<button type="button" class="px-op" onclick="asstEscolherCot(${i}, '${asstEsc(asstValor(ctx, x))}')"><span><b>${asstEsc(x.codProduto)} — ${asstEsc(x.nomeOficial || x.descricao || 'sem nome')} ${asstUn(x.embalagem)}</b>${asstDesc(x) ? `<small>${asstEsc(asstDesc(x))}</small>` : ''}<small>${asstEsc(asstSubCot(x))}</small></span><i>›</i></button>`;
    const hero = heroIt ? `<button type="button" class="px-hero" onclick="asstEscolherCot(${i}, '${asstEsc(asstValor(ctx, heroIt))}')"><span class="tag">${r.aproximado ? 'Parecido pelo nome — confira' : 'Melhor palpite'}</span><b>${asstEsc(heroIt.codProduto)} — ${asstEsc(heroIt.nomeOficial || heroIt.descricao || 'sem nome')}</b>${asstDesc(heroIt) ? `<small>${asstEsc(asstDesc(heroIt))}</small>` : ''}<small>${asstEsc(asstSubCot(heroIt))}</small><div class="px-chips">${chips(heroIt)}</div>${asstCmpCot(i, heroIt)}<span class="px-conf">Sim, é este</span></button>` : '<p class="onb-peq" style="margin:0 2px 8px">Sem palpite automático pelo nome. Veja os itens do fornecedor ou busque.</p>';
    return `${hero}
        ${outros.length ? `<div class="px-sec">${ctx.doForn.length < ctx.todos.length ? 'Outros itens do mesmo fornecedor' : 'Outros itens do pedido'}</div><div class="px-ops">${outros.map(linha).join('')}</div>` : ''}
        <button type="button" class="px-op" onclick="asstAbrirBusca('cot', ${i})"><span><b>Buscar outro produto</b><small>Do mesmo fornecedor ou de qualquer outro</small></span><i>⌕</i></button>
        <div class="px-sec">Não é nenhum destes?</div>
        <div class="px-exc"><button type="button" onclick="asstAbrirBusca('trat', ${i}, 'trocado')">Veio produto trocado</button><button type="button" onclick="asstAbrirBusca('trat', ${i}, 'aceito')">Aceito como outro</button><button type="button" class="warn" onclick="asstAbrirBusca('trat', ${i}, 'devolver')">Será devolvido</button><button type="button" onclick="asstCompraDireta(${i})">Compra direta</button></div>`;
}
function asstDesfazerTrat(i) { desfazerTratamentoXml(asstSt(i).chave); asstEdit = null; }
function asstSemCotacaoItem(i, v) { marcarItemSemCotacaoXml(asstSt(i).chave, v); asstEdit = null; }
function asstEscolherCot(i, valor) {
    asstFecharBusca();
    const chave = asstSt(i).chave;
    const sep = valor.indexOf('::');
    const pedido = sep >= 0 ? valor.slice(0, sep) : null, cod = sep >= 0 ? valor.slice(sep + 2) : valor;
    asstComGravacao(() => confirmarAssociacaoFornecedor(chave, cod, pedido));
}
function asstCompraDireta(i) { const chave = asstSt(i).chave; asstComGravacao(async () => marcarItemSemCotacaoXml(chave, true)); }

// ---------- painel: SP Data ----------
function asstNomeBaseSp(i) {
    const st = asstSt(i), it = itensXmlDetectados[i];
    const cod = st.associacao && st.associacao.codigoSmartCompras;
    if (cod) { const r = asstAcharCot(cod); if (r) return r.a.nomeOficial || r.a.descricao || it.xProd; }
    return it.xProd;
}
function asstPainelSp(i) {
    const lista = (buscarSugestoesSpData(asstNomeBaseSp(i)) || []).slice(0, 4);
    const heroP = lista[0], outros = lista.slice(1);
    const hero = heroP ? `<button type="button" class="px-hero" onclick="asstEscolherSp(${i}, '${asstEsc(heroP.codigo)}')"><span class="tag">Sugestão pelo nome</span><b>${asstEsc(heroP.codigo)} — ${asstEsc(heroP.nome)}</b><div class="px-chips">${heroP.unidade ? `<span class="px-chip u">${asstEsc(String(heroP.unidade).toUpperCase())}</span>` : ''}</div><span class="px-conf">Usar este código</span></button>` : '<p class="onb-peq" style="margin:0 2px 8px">Nenhuma sugestão automática. Busque pelo nome ou código.</p>';
    return `${hero}
        ${outros.length ? `<div class="px-sec">Parecidos</div>${outros.map(p => `<button type="button" class="px-op" onclick="asstEscolherSp(${i}, '${asstEsc(p.codigo)}')"><span><b>${asstEsc(p.codigo)} — ${asstEsc(p.nome)} ${asstUn(p.unidade)}</b></span><i>›</i></button>`).join('')}` : ''}
        <button type="button" class="px-op" onclick="asstAbrirBusca('sp', ${i})"><span><b>Buscar no SP Data</b><small>Por nome ou código</small></span><i>⌕</i></button>`;
}
function asstEscolherSp(i, codigo) { asstFecharBusca(); const sc = asstSpCode(i); if (!sc) return; asstComGravacao(() => confirmarAssociacaoSpData(sc, codigo, { silencioso: true })); }

// ---------- busca em tela cheia ----------
function asstAbrirBusca(tipo, i, trat) {
    asstBusca = { tipo, i, trat, todos: false };
    const b = document.getElementById('asst-busca'); if (!b) return;
    b.className = 'px-busca on';
    const ph = tipo === 'sp' ? 'Buscar no SP Data' : (tipo === 'trat' ? 'Qual item da cotação era o pedido?' : 'Buscar item da cotação');
    b.innerHTML = `<header><input id="asst-q" placeholder="${ph}" oninput="asstListar()" autocomplete="off" autocorrect="off" spellcheck="false"><button type="button" onclick="asstFecharBusca()">Cancelar</button></header>
        ${tipo !== 'sp' ? `<div class="px-esc"><button type="button" id="asst-e1" class="on" onclick="asstEscopo(false)">Deste fornecedor</button><button type="button" id="asst-e2" onclick="asstEscopo(true)">Todos os fornecedores</button></div>` : ''}
        <div class="px-lista" id="asst-lst"></div>`;
    asstListar(); setTimeout(() => { const q = document.getElementById('asst-q'); if (q) q.focus(); }, 60);
}
function asstEscopo(t) { asstBusca.todos = t; document.getElementById('asst-e1').classList.toggle('on', !t); document.getElementById('asst-e2').classList.toggle('on', t); asstListar(); }
function asstListar() {
    const m = asstBusca, el = document.getElementById('asst-lst'); if (!m || !el) return;
    const q = String(document.getElementById('asst-q').value || '').trim();
    let linhas = '';
    if (m.tipo === 'sp') {
        const base = q ? buscarSugestoesSpData(q) : buscarSugestoesSpData(asstNomeBaseSp(m.i));
        linhas = (base || []).slice(0, 40).map(p => `<button type="button" class="px-op" onclick="asstEscolherSp(${m.i}, '${asstEsc(p.codigo)}')"><span><b>${asstEsc(p.codigo)} — ${asstEsc(p.nome)} ${asstUn(p.unidade)}</b></span></button>`).join('');
    } else {
        const ctx = asstCtx(), tk = q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean);
        const base = (m.todos ? ctx.todos : ctx.doForn).filter(x => { const s = (x.codProduto + ' ' + (x.nomeOficial || x.descricao || '') + ' ' + asstDesc(x) + ' ' + asstNomeForn(x)).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); return tk.every(t => s.includes(t)); }).slice(0, 60);
        linhas = base.map(x => {
            const usado = m.tipo === 'cot' && asstUsado(ctx, x, m.i);
            const acao = m.tipo === 'trat' ? `asstEscolherTrat(${m.i}, '${m.trat}', '${asstEsc(asstValor(ctx, x))}')` : `asstEscolherCot(${m.i}, '${asstEsc(asstValor(ctx, x))}')`;
            return `<button type="button" class="px-op" onclick="${acao}"><span><b>${asstEsc(x.codProduto)} — ${asstEsc(x.nomeOficial || x.descricao || 'sem nome')} ${asstUn(x.embalagem)}</b>${asstDesc(x) ? `<small>${asstEsc(asstDesc(x))}</small>` : ''}<small>${asstEsc(asstSubCot(x))}${usado ? ' · já usado em outro item' : ''}</small></span></button>`;
        }).join('');
    }
    el.innerHTML = linhas || `<div class="px-vazio">Nada encontrado${m.tipo !== 'sp' && !m.todos ? '. Tente “Todos os fornecedores”.' : '.'}</div>`;
}
function asstEscolherTrat(i, tipo, valor) { asstFecharBusca(); const chave = asstSt(i).chave; asstComGravacao(async () => definirTratamentoXml(chave, tipo, valor)); }

// ---------- fim: resumo da conferência ----------
function asstResumo() {
    const r = { pedidos: cotacoesSelecionadasXml(), nfExtra: null, divs: [], faltas: [], alertas: [], totais: [], linhas: [] };
    try {
        const montada = montarNfProcessadaAtual({ soConfirmados: true });
        r.nfExtra = montada ? { id: montada.chave, ...montada.doc } : null;
        const confirmados = itensXmlDetectados
            .filter(item => !item.semCotacao && !item.suspeito)
            .map(item => associacaoEfetivaXml(item) || (item.tratamentoXml && item.tratamentoXml.tipo === 'trocado' ? { codigoSmartCompras: item.tratamentoXml.codigo } : null))
            .filter(Boolean).map(a => a.codigoSmartCompras);
        const comp = r.pedidos.flatMap(p => compararFontesPedido(p, { nfExtra: r.nfExtra }).map(x => ({ ...x, _pedido: p })));
        r.divs = comp.filter(x => confirmados.includes(x.codProduto) && x.estado === 'detectada' && x.divergencias.some(d => d.tipo !== 'nao_faturado'));
        const ctxF = asstCtx();
        r.faltas = comp.filter(x => x.estado === 'detectada' && x.divergencias.some(d => d.tipo === 'nao_faturado')).filter(x => {
            const cot = listaCotacoes.find(c => c.pedido === x._pedido), ic = cot && (cot.itens || []).find(o => o.codProduto === x.codProduto);
            return !ic || cnpjEmLista(ctxF.cnpjs, ic.cnpjFornecedor) || mesmaRaizCnpj(nfeInfoAtual.cnpjEmit, ic.cnpjFornecedor);
        });
        // total geral da cotação (todos os itens deste fornecedor) × o que esta NF trouxe
        r.pedidos.forEach(p => {
            const cot = listaCotacoes.find(c => c.pedido === p); if (!cot || !r.nfExtra) return;
            const cnpj = normalizarCnpj(r.nfExtra.cnpjFornecedor);
            const totCot = (cot.itens || []).filter(x => !cnpj || normalizarCnpj(x.cnpjFornecedor) === cnpj).reduce((s, x) => { const pu = parseFloat(x.precoUnitario), q = Number(x.quantidade); return s + (Number.isFinite(pu) && Number.isFinite(q) ? pu * q : 0); }, 0);
            const totNf = (r.nfExtra.itens || []).reduce((s, x) => s + ((Number(x.quantidade) * Number(x.valorUnitario)) || 0), 0);
            if (totCot > 0) r.totais.push({ p, totCot, totNf });
        });
    } catch (e) { console.error('Assistente: erro ao montar resumo', e); }
    try { r.alertas = verificacoesNfXml() || []; } catch (e) { }
    r.divs.forEach(x => x.divergencias.filter(d => d.tipo !== 'nao_faturado' && !d.aplicado).forEach(d => r.linhas.push(textoDivergenciaNatural(d))));
    r.faltas.forEach(x => x.divergencias.filter(d => d.tipo === 'nao_faturado').forEach(d => r.linhas.push(textoDivergenciaNatural(d))));
    r.alertas.filter(a => a.nivel === 'atencao').forEach(a => r.linhas.push(a.texto));
    r.linhas = [...new Set(r.linhas)];
    return r;
}
function asstTextoCompartilhar(linhas) {
    const pedido = cotacoesSelecionadasXml().join(', ');
    return `Divergências na NF ${nfeInfoAtual.nNF || ''} — ${nfeInfoAtual.fornecedor || ''}${pedido ? ' (Pedido ' + pedido + ')' : ''}:\n\n` + linhas.map(l => '• ' + l).join('\n');
}
function asstTelaFim() {
    const pend = itensXmlDetectados.filter(it => !statusItemXml(it).pronto).length;
    const r = asstResumo();
    window._asstTexto = r.linhas.length ? asstTextoCompartilhar(r.linhas) : '';
    window._asstResumo = r;
    const fmt = v => 'R$ ' + formatarValorMonetarioBR(Math.abs(v));
    const totaisHTML = r.totais.map(x => { const falta = x.totCot - x.totNf; return `<div class="px-card"><div class="px-card-t">Total da cotação × esta NF${r.totais.length > 1 ? ' · pedido ' + asstEsc(x.p) : ''}</div>
        <div class="px-lin"><span>Cotação (itens deste fornecedor)</span><b>${fmt(x.totCot)}</b></div><div class="px-lin"><span>Esta NF</span><b>${fmt(x.totNf)}</b></div>
        <div class="px-lin"><span>${falta > 0.5 ? 'Ainda falta faturar' : 'Diferença'}</span><b class="${Math.abs(falta) <= 0.5 ? 'ok' : 'aten'}">${fmt(falta)}</b></div></div>`; }).join('');
    let cmpHTML = ''; try { cmpHTML = htmlTotalNfContraCotacao(r.pedidos, r.nfExtra); } catch (e) { }
    const divHTML = r.divs.length ? `<div class="px-card"><div class="px-card-t">⚠ Divergências com a cotação e o ERP (${r.divs.length})</div>${r.divs.map(x => `<div class="px-it"><b>${asstEsc(x.nome)}</b>${x.divergencias.filter(d => d.tipo !== 'nao_faturado' && !d.aplicado).map(d => `<p>${asstEsc(textoDivergenciaNatural(d))}</p>`).join('')}</div>`).join('')}
        <button type="button" class="px-link" onclick="asstGerarAuditoria('div')">Gerar auditoria das divergências</button></div>` : '';
    const faltaHTML = r.faltas.length ? `<div class="px-card"><div class="px-card-t">Ainda não faturados (${r.faltas.length})</div>${r.faltas.map(x => `<div class="px-it"><b>${asstEsc(x.nome)}</b><p>Cotado: ${asstEsc(x.quantidadeCotada != null ? x.quantidadeCotada : (x.divergencias.find(d => d.tipo === 'nao_faturado') || {}).quantidadeCotada)}</p></div>`).join('')}
        <p class="onb-peq" style="margin:6px 0 0">Pode ser entrega parcial: outra NF pode complementar.</p><button type="button" class="px-link" onclick="asstGerarAuditoria('faltas')">Gerar auditoria dos não faturados</button></div>` : '';
    const atencao = r.alertas.filter(a => a.nivel === 'atencao'), info = r.alertas.filter(a => a.nivel !== 'atencao');
    const alertasHTML = r.alertas.length ? `<div class="px-card"><div class="px-card-t">Alertas da entrada (${r.alertas.length})</div>${atencao.map(a => `<p>⚠ ${asstEsc(a.texto)}</p>`).join('')}${info.map(a => `<p style="color:var(--text-light)">ℹ ${asstEsc(a.texto)}</p>`).join('')}</div>` : '';
    const tudoCerto = !r.divs.length && !r.faltas.length && !atencao.length && !pend;
    return {
        html: `<div class="px-centro"><div class="px-prod"><small>NF ${asstEsc(nfeInfoAtual.nNF || '')}</small><b>${asstEsc(nfeInfoAtual.fornecedor || '')}</b></div>
            <div class="px-etapa">Resumo da conferência</div><h1>${tudoCerto ? 'Tudo certo' : 'Confira o resumo'}</h1>
            <p class="onb-l">${pend ? `${pend} ${pend === 1 ? 'item ainda tem pendência' : 'itens ainda têm pendência'}; toque no contador no topo para voltar a eles. ` : 'Todos os itens estão prontos. '}</p>
            ${cmpHTML}${totaisHTML}${divHTML}${faltaHTML}${alertasHTML}
            ${r.linhas.length ? `<div class="px-sec">Texto pronto para compartilhar</div><div class="px-texto">${asstEsc(window._asstTexto)}</div><button type="button" class="px-link" onclick="asstCompartilhar()">Compartilhar texto</button>` : ''}
            <button type="button" class="px-link mut" onclick="asstIniciarRevisao()">Revisar item a item</button></div>`,
        rodape: `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Concluir</button>`
    };
}
// Gera o rascunho de auditoria com as mesmas funções do botão "Gerar auditoria" da entrada normal.
function asstGerarAuditoria(tipo) {
    const r = window._asstResumo; if (!r) return;
    const lista = (tipo === 'faltas' ? r.faltas : r.divs).map(x => ({ p: x._pedido, c: x.codProduto })).filter(x => x.c);
    if (!lista.length) { toast('Nada para gerar.'); return; }
    const pedido = lista[0].p, codigos = lista.filter(x => x.p === pedido).map(x => x.c);
    fecharAssistenteAssociacoes();
    try {
        if (tipo === 'faltas') gerarAuditoriaNaoFaturados(pedido, codigos, { nfs: nfeInfoAtual && nfeInfoAtual.nNF ? [nfeInfoAtual.nNF] : [] });
        else registrarDivergenciasEmLote(pedido, codigos);
    } catch (e) { console.error('Assistente: auditoria', e); }
    if (tipo !== 'faltas') toast(`✓ ${codigos.length} ${codigos.length === 1 ? 'item' : 'itens'} no rascunho. Confira e salve.`);
    if (lista.some(x => x.p !== pedido)) toast('Havia itens de outro pedido: gerei só o pedido ' + pedido + '. Repita para os demais.');
}
async function asstCompartilhar() {
    const texto = window._asstTexto || ''; if (!texto) return;
    if (usarCompartilharDoSistema()) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    await copiarTextoParaArea(texto, '✓ Texto copiado.');
}
// leandromendonssa
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/77-assistente-associacoes.js'] = '2.96.91';
