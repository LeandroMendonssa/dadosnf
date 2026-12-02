// 58-assistente-associacoes.js — Assistente de entrada de NF, etapa por etapa, em tela cheia (2.83.0)
// Mesmas funcionalidades e gravações da entrada normal (fator, cotação com itens do fornecedor primeiro, já associados escondidos,
// produto trocado / aceito / devolvido / compra direta, SP Data), numa roupagem de uma pergunta por tela.
// Nada é gravado por conta própria: tudo passa pelas funções da entrada (confirmarAssociacaoFornecedor, definirTratamentoXml,
// marcarItemSemCotacaoXml, atualizarFatorXml, confirmarFatorXml, confirmarAssociacaoSpData).
(window.ARQ_V = window.ARQ_V || {})['js/58-assistente-associacoes.js'] = '2.84.0';

const ASST_ETAPAS = ['conv', 'cot', 'sp'];
const ASST_ROTULO = { conv: 'Conversão', cot: 'Cotação', sp: 'SP Data' };
let asstAtivo = false, asstOcupado = false;
let asstFase = 'pedido';              // 'pedido' | 'etapa' | 'fim'
let asstPos = { i: 0, e: 'conv' };
let asstPilha = [];                   // passos já visitados (para o Voltar)
let asstPulou = new Set();            // "i:etapa" que o usuário pulou
let asstTotalInicial = 0;
let asstBusca = null;                 // { tipo:'cot'|'trat'|'sp', i, trat, todos }
let asstFiltroPedido = '';
let asstRevisao = false, asstVisto = new Set();   // modo revisão: percorre todas as etapas, mesmo as já resolvidas

const asstEsc = s => (typeof onbEsc === 'function' ? onbEsc(s) : escRel(s));

// ---------- estado ----------
function asstSt(i) { return statusItemXml(itensXmlDetectados[i]); }
function asstSpCode(i) {
    const it = itensXmlDetectados[i], st = asstSt(i);
    if (it.semCotacao || (it.tratamentoXml && it.tratamentoXml.tipo === 'trocado')) return st.chaveDireta;
    return st.associacao && st.associacao.codigoSmartCompras ? st.associacao.codigoSmartCompras : null;
}
function asstPrecisa(i, e) {
    const it = itensXmlDetectados[i]; if (!it) return false;
    if (asstRevisao) { if (asstVisto.has(i + ':' + e)) return false; return e === 'sp' ? !!asstSpCode(i) : true; }
    if (asstPulou.has(i + ':' + e)) return false;
    const st = asstSt(i);
    if (e === 'conv') return !!it.suspeito;
    if (e === 'cot') return !it.semCotacao && !it.tratamentoXml && !(st.associacao && st.associacao.codigoSmartCompras);
    if (!asstSpCode(i)) return false;
    return !st.produtoSpData;
}
function asstRestantes() { let n = 0; itensXmlDetectados.forEach((_, i) => ASST_ETAPAS.forEach(e => { if (asstPrecisa(i, e)) n++; })); return n; }
function asstProxima(i, e) { // próxima etapa pendente depois de (i, e); null = acabou
    let ei = ASST_ETAPAS.indexOf(e) + 1;
    for (let a = i; a < itensXmlDetectados.length; a++, ei = 0) for (let b = ei; b < 3; b++) if (asstPrecisa(a, ASST_ETAPAS[b])) return { i: a, e: ASST_ETAPAS[b] };
    return null;
}
function asstPrecisaPedido() { return !pedidoSelecionadoXml && !semCotacaoNfXml; }

// ---------- abrir / fechar ----------
function abrirAssistenteAssociacoes() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) { toast('Carregue uma NF primeiro.'); return; }
    asstAtivo = true; asstRevisao = false; asstVisto = new Set(); asstPulou = new Set(); asstPilha = []; asstBusca = null; asstFiltroPedido = '';
    filtroItensXml = 'todos';
    asstTotalInicial = Math.max(1, asstRestantes());
    asstFase = asstPrecisaPedido() ? 'pedido' : 'etapa';
    const p = asstProxima(0, 'conv') || (asstPrecisa(0, 'conv') ? { i: 0, e: 'conv' } : null);
    const primeira = ASST_ETAPAS.map(e => asstPrecisa(0, e) ? { i: 0, e } : null).find(Boolean) || p;
    if (primeira) asstPos = primeira; else if (asstFase === 'etapa') asstFase = 'fim';
    let root = document.getElementById('asst-root');
    if (!root) { root = document.createElement('div'); root.id = 'asst-root'; root.innerHTML = '<div id="asst-main" class="onb-app"></div><div id="asst-busca" class="px-busca"></div>'; document.body.appendChild(root); }
    root.style.display = 'block';
    document.body.classList.add('onb-aberto');
    asstRender(true);
}
function fecharAssistenteAssociacoes() {
    asstAtivo = false; asstBusca = null;
    const root = document.getElementById('asst-root');
    if (root) root.style.display = 'none';
    document.body.classList.remove('onb-aberto');
    renderAssociacaoCotacaoXml();
}
// Gancho no fim de renderAssociacaoCotacaoXml: redesenha a etapa atual sem animação (enquanto uma gravação está em curso, espera).
function asstAposRender() { if (asstAtivo && !asstOcupado) asstRender(false); }

// ---------- navegação ----------
function asstAvancar() {
    if (asstFase === 'etapa' && asstRevisao) asstVisto.add(asstPos.i + ':' + asstPos.e);
    asstPilha.push({ fase: asstFase, pos: { ...asstPos } });
    if (asstFase === 'pedido') {
        if (asstPrecisaPedido()) return;
        const a = ASST_ETAPAS.map(e => asstPrecisa(0, e) ? { i: 0, e } : null).find(Boolean) || asstProxima(0, 'conv');
        if (a) { asstFase = 'etapa'; asstPos = a; } else asstFase = 'fim';
    } else {
        const n = asstProxima(asstPos.i, asstPos.e);
        if (n) { asstPos = n; asstFase = 'etapa'; } else asstFase = 'fim';
    }
    asstRender(true);
}
function asstVoltar() {
    const a = asstPilha.pop();
    if (!a) { fecharAssistenteAssociacoes(); return; }
    asstFase = a.fase; asstPos = a.pos; asstRender(true);
}
function asstIrParaItem(i) {
    asstFecharBusca();
    asstPilha.push({ fase: asstFase, pos: { ...asstPos } });
    asstPos = { i, e: ASST_ETAPAS.find(e => asstPrecisa(i, e)) || 'cot' }; asstFase = 'etapa'; asstRender(true);
}
function asstIniciarRevisao() {
    asstPilha.push({ fase: asstFase, pos: { ...asstPos } });
    asstRevisao = true; asstVisto = new Set(); asstTotalInicial = Math.max(1, asstRestantes());
    asstPos = { i: 0, e: 'conv' }; asstFase = 'etapa'; asstRender(true);
}
function asstPular() { asstPulou.add(asstPos.i + ':' + asstPos.e); asstAvancar(); }
async function asstComGravacao(fn) {
    asstOcupado = true;
    try { await fn(); } catch (e) { console.error('Assistente:', e); }
    asstOcupado = false;
    asstAvancar();
}

// ---------- moldura ----------
function asstRender(animar) {
    const main = document.getElementById('asst-main'); if (!main) return;
    const corpo = asstFase === 'pedido' ? asstTelaPedido() : asstFase === 'fim' ? asstTelaFim() : asstTelaEtapa();
    const feitas = Math.max(0, asstTotalInicial - asstRestantes());
    const pct = asstFase === 'fim' ? 100 : Math.min(100, Math.round(100 * feitas / asstTotalInicial));
    const n = itensXmlDetectados.length;
    const rotuloPos = asstFase === 'etapa' ? `${asstPos.i + 1}/${n}` : asstFase === 'fim' ? 'Fim' : 'Pedido';
    const antes = main.querySelector('.onb-step'), y = antes && !animar ? antes.scrollTop : 0;
    main.innerHTML = `<div class="onb-top">
            <button type="button" class="onb-back on" onclick="asstVoltar()" aria-label="Voltar">‹</button>
            <div class="asst-bar" title="${pct}% concluído"><span style="width:${pct}%"></span></div>
            <button type="button" class="asst-cont" onclick="asstAbrirLista()" aria-label="Lista de itens">${rotuloPos}</button>
            <button type="button" class="asst-x" onclick="fecharAssistenteAssociacoes()" aria-label="Sair">✕</button>
        </div>
        <div class="onb-stage"><div class="onb-step" ${animar ? '' : 'style="animation:none"'}>${corpo.html}</div></div>${corpo.rodape ? `<div class="onb-foot">${corpo.rodape}</div>` : ''}`;
    const novo = main.querySelector('.onb-step'); if (novo && y) novo.scrollTop = y;
}
function asstCab(i, e) {
    const it = itensXmlDetectados[i];
    const un = it.uComEl && it.uComEl.textContent ? ' ' + it.uComEl.textContent : '';
    const faltam = ASST_ETAPAS.filter(x => asstPrecisa(i, x)).length;
    return `<div class="px-prod"><small>Item ${i + 1} de ${itensXmlDetectados.length}</small><b>${asstEsc(it.xProd)}</b><span>Cód. fornecedor ${asstEsc(it.cProdNovo || it.cProd)} · ${asstEsc(it.qComOriginal)}${asstEsc(un)} na NF${it.ncm ? ' · NCM ' + asstEsc(it.ncm) : ''}</span></div>
        <div class="px-etapa">${ASST_ROTULO[e]}${faltam > 1 ? ` · ${faltam} etapas neste item` : ''}</div>`;
}

// ---------- lista de itens (para notas grandes) ----------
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

// ---------- pedido ----------
function asstObservacao() { try { const e = xmlDocAtual && xmlDocAtual.querySelector('infAdic infCpl'); return e ? e.textContent.trim() : ''; } catch (e) { return ''; } }
function asstTelaPedido() {
    const obs = asstObservacao();
    const nums = new Set(obs.match(/\d{3,6}/g) || []);
    const cots = ordenarCotacoes(listaCotacoes);
    const doForn = c => (c.fornecedores || []).some(f => mesmoCnpj(f.cnpj, nfeInfoAtual.cnpjEmit));
    const t = String(asstFiltroPedido || '').toLowerCase();
    const lista = cots.filter(c => !t || (String(c.pedido) + ' ' + (c.origem || '')).toLowerCase().includes(t))
        .map(c => ({ c, citado: nums.has(String(c.pedido)), forn: doForn(c) })).sort((a, b) => (b.citado - a.citado) || (b.forn - a.forn));
    const sug = (pedidoSugestaoXmlInfo && pedidoSugestaoXmlInfo.candidatos) || [];
    const topo = lista.find(x => x.citado) || null;
    const obsHTML = obs ? asstEsc(obs).replace(/\d{3,6}/g, m => cots.some(c => String(c.pedido) === m) ? `<mark>${m}</mark>` : m) : '';
    const hero = topo ? `<button type="button" class="px-hero" onclick="asstEscolherPedido('${asstEsc(topo.c.pedido)}')"><span class="tag">Citado na NF</span><b>Pedido ${asstEsc(topo.c.pedido)}</b><small>${asstEsc(topo.c.origem || '')}${topo.forn ? ' · deste fornecedor' : ''}</small><span class="px-conf">Usar este pedido</span></button>`
        : (sug[0] ? `<button type="button" class="px-hero" onclick="asstEscolherPedido('${asstEsc(sug[0].pedido)}')"><span class="tag">Sugerido pelo valor da NF</span><b>Pedido ${asstEsc(sug[0].pedido)}</b><small>cotado R$ ${formatValorBR(sug[0].valorCotado)}</small><span class="px-conf">Usar este pedido</span></button>` : '');
    const demais = lista.filter(x => !topo || x.c !== topo.c).slice(0, 40);
    return {
        html: `<div class="px-prod"><small>NF ${asstEsc(nfeInfoAtual.nNF || '')}</small><b>${asstEsc(nfeInfoAtual.fornecedor || '')}</b></div>
            <div class="px-etapa">Pedido</div><h2 class="px-q">Qual é o pedido desta NF?</h2>
            ${obs ? `<div class="px-obs"><b>Observações do XML</b><br>${obsHTML}</div>` : ''}
            ${hero}
            <input class="asst-busca" type="search" placeholder="Buscar pedido" value="${asstEsc(asstFiltroPedido)}" oninput="asstFiltroPedido=this.value; asstRender(false)">
            <div class="px-sec">${hero ? 'Outros pedidos' : 'Pedidos'}</div>
            ${demais.map(({ c, forn }) => `<button type="button" class="px-op" onclick="asstEscolherPedido('${asstEsc(c.pedido)}')"><span><b>Pedido ${asstEsc(c.pedido)}</b><small>${asstEsc(c.origem || '')}${forn ? ' · deste fornecedor' : ''}</small></span><i>›</i></button>`).join('') || '<p class="onb-peq">Nenhum pedido encontrado.</p>'}`,
        rodape: `<button type="button" class="onb-btn asst-secundario" onclick="asstSemCotacaoNf()">Esta NF não tem cotação</button>`
    };
}
function asstEscolherPedido(p) { asstOcupado = true; selecionarPedidoAssociacaoXml(p); asstOcupado = false; asstAvancar(); }
function asstSemCotacaoNf() { asstOcupado = true; alternarSemCotacaoNfXml(true); asstOcupado = false; asstAvancar(); }

// ---------- etapa ----------
function asstTelaEtapa() {
    const { i, e } = asstPos;
    if (!itensXmlDetectados[i]) return { html: '<p class="onb-l">Item não encontrado.</p>', rodape: `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button>` };
    return e === 'conv' ? asstTelaConv(i) : e === 'cot' ? asstTelaCot(i) : asstTelaSp(i);
}
const asstFmtFator = f => (f > 0 && f < 1 && Math.abs(1 / f - Math.round(1 / f)) < 1e-6) ? '1/' + Math.round(1 / f) : String(f);

function asstTelaConv(i) {
    const it = itensXmlDetectados[i];
    return {
        html: `${asstCab(i, 'conv')}<h2 class="px-q">A conversão confere?</h2>
            <div class="px-conv"><div><small>Na NF</small><b>${asstEsc(it.qComOriginal)}${it.uComEl && it.uComEl.textContent ? ' ' + asstEsc(it.uComEl.textContent) : ''}</b></div><span class="seta">× ${asstEsc(asstFmtFator(it.fator))} →</span><div><small>Resultado</small><b style="font-size:15px">${formatarPreviewXml(it)}</b></div></div>
            <p class="onb-peq" style="margin:12px 2px">${it.deFatorFixo ? 'Fator fixo deste produto.' : it.deExcecao ? 'Fator lembrado de uma entrada anterior.' : 'O fator multiplica a quantidade da NF. Para dividir, use 1/100 ou 0,01.'}</p>
            <div class="px-fator"><button type="button" onclick="asstFator(${i},-1)">−</button><input class="asst-fator-in" inputmode="decimal" value="${asstEsc(asstFmtFator(it.fator))}" onchange="asstFatorTexto(${i}, this.value)"><button type="button" onclick="asstFator(${i},1)">+</button></div>`,
        rodape: `<button type="button" class="onb-btn" onclick="asstConfirmarFator(${i})">Confirmar conversão</button>`
    };
}
function asstFator(i, d) { const f = Number(itensXmlDetectados[i].fator) || 1; atualizarFatorXml(i, String(f >= 1 ? Math.max(1, Math.round(f) + d) : (d > 0 ? 1 : f))); }
function asstFatorTexto(i, v) { atualizarFatorXml(i, v); }
function asstConfirmarFator(i) { asstComGravacao(async () => { if (itensXmlDetectados[i].suspeito) confirmarFatorXml(i); }); }

// ---------- cotação ----------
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

function asstAtualCot(i) {
    const it = itensXmlDetectados[i], st = asstSt(i), chave = st.chave;
    const achar = (cod, ped) => { for (const c of listaCotacoes) { if (ped && c.pedido !== ped) continue; const a = (c.itens || []).find(x => x.codProduto === cod); if (a) return { a, c }; } return null; };
    const card = (rot, tit, sub, botoes) => `<div class="px-hero" style="cursor:default"><span class="tag">${rot}</span><b>${asstEsc(tit)}</b><small>${asstEsc(sub || '')}</small></div><div class="px-exc" style="margin:8px 0">${botoes}</div>`;
    if (it.tratamentoXml) {
        const t = it.tratamentoXml, r = achar(t.codigo, t.pedido);
        const rot = t.devolver ? 'Será devolvido' : t.tipo === 'trocado' ? 'Produto trocado' : 'Aceito como outro produto';
        return card(rot, r ? `${t.codigo} — ${r.a.nomeOficial || r.a.descricao || ''}` : t.codigo, t.devolver || t.tipo === 'trocado' ? 'Era o item pedido na cotação' : 'Vale para este item só nesta NF', `<button type="button" onclick="asstDesfazerTrat(${i})">Desfazer</button>`);
    }
    if (it.semCotacao) return card('Compra direta', 'Sem cotação do SmartCompras', semCotacaoNfXml ? 'A NF inteira está marcada sem cotação.' : '', semCotacaoNfXml ? '' : `<button type="button" onclick="asstSemCotacaoItem(${i}, false)">Associar à cotação</button>`);
    if (st.associacao && st.associacao.codigoSmartCompras) {
        const r = achar(st.associacao.codigoSmartCompras, st.associacao.pedido);
        return card('Associado', `${st.associacao.codigoSmartCompras} — ${r ? (r.a.nomeOficial || r.a.descricao || '') : 'item não encontrado na cotação'}`, r ? [r.a.embalagem || '', r.a.quantidade ? 'Qtd ' + r.a.quantidade : ''].filter(Boolean).join(' · ') : '', `<button type="button" onclick="asstAbrirBusca('cot', ${i})">Trocar</button>`);
    }
    return null;
}
function asstDesfazerTrat(i) { desfazerTratamentoXml(asstSt(i).chave); }
function asstSemCotacaoItem(i, v) { marcarItemSemCotacaoXml(asstSt(i).chave, v); }
function asstTelaCot(i) {
    const atual = asstAtualCot(i);
    if (atual) return { html: `${asstCab(i, 'cot')}<h2 class="px-q">Cotação deste item</h2>${atual}`, rodape: `<button type="button" class="onb-btn" onclick="asstAvancar()">Manter e continuar</button>` };
    const it = itensXmlDetectados[i], ctx = asstCtx(), chave = asstSt(i).chave;
    const livres = ctx.doForn.filter(x => !asstUsado(ctx, x, i));
    let r = { itens: [], aproximado: false };
    try { r = it.xProd ? sugestoesItemCotacao(it.xProd, livres) : r; } catch (e) { }
    const heroIt = r.itens[0] || null;
    const outros = [...r.itens.slice(1), ...livres.filter(x => !r.itens.includes(x))].filter(x => x !== heroIt).slice(0, 4);
    const qtdFinal = asstNum(it.qComOriginal) != null ? asstNum(it.qComOriginal) * (Number(it.fator) || 1) : null;
    const chips = x => {
        const out = [];
        if (cnpjEmLista(ctx.cnpjs, x.cnpjFornecedor) || mesmaRaizCnpj(nfeInfoAtual.cnpjEmit, x.cnpjFornecedor)) out.push('<span class="px-chip">Mesmo fornecedor</span>');
        const q = asstNum(x.quantidade);
        if (q != null && qtdFinal != null) out.push(Math.abs(q - qtdFinal) < 1e-6 ? `<span class="px-chip">Qtd igual (${numeroLimpo(q)})</span>` : `<span class="px-chip w">Qtd cotada ${numeroLimpo(q)} × ${numeroLimpo(qtdFinal)} na NF</span>`);
        return out.join('');
    };
    const linha = x => `<button type="button" class="px-op" onclick="asstEscolherCot(${i}, '${asstEsc(asstValor(ctx, x))}')"><span><b>${asstEsc(x.codProduto)} — ${asstEsc(x.nomeOficial || x.descricao || 'sem nome')}</b><small>${asstEsc([asstNomeForn(x), x.embalagem || '', x.quantidade ? 'Qtd ' + x.quantidade : ''].filter(Boolean).join(' · '))}</small></span><i>›</i></button>`;
    const hero = heroIt ? `<button type="button" class="px-hero" onclick="asstEscolherCot(${i}, '${asstEsc(asstValor(ctx, heroIt))}')"><span class="tag">${r.aproximado ? 'Parecido pelo nome — confira' : 'Melhor palpite'}</span><b>${asstEsc(heroIt.codProduto)} — ${asstEsc(heroIt.nomeOficial || heroIt.descricao || 'sem nome')}</b><small>${asstEsc([asstNomeForn(heroIt), heroIt.embalagem || ''].filter(Boolean).join(' · '))}</small><div class="px-chips">${chips(heroIt)}</div><span class="px-conf">Sim, é este</span></button>` : '<p class="onb-peq" style="margin:0 2px 8px">Sem palpite automático pelo nome. Veja os itens do fornecedor ou busque.</p>';
    return {
        html: `${asstCab(i, 'cot')}<h2 class="px-q">Qual item do pedido é este?</h2>${hero}
            ${outros.length ? `<div class="px-sec">${ctx.doForn.length < ctx.todos.length ? 'Outros itens do mesmo fornecedor' : 'Outros itens do pedido'}</div>${outros.map(linha).join('')}` : ''}
            <button type="button" class="px-op" onclick="asstAbrirBusca('cot', ${i})"><span><b>Buscar outro produto</b><small>Do mesmo fornecedor ou de qualquer outro</small></span><i>⌕</i></button>
            <div class="px-sec">Não é nenhum destes?</div>
            <div class="px-exc"><button type="button" onclick="asstAbrirBusca('trat', ${i}, 'trocado')">Veio produto trocado</button><button type="button" onclick="asstAbrirBusca('trat', ${i}, 'aceito')">Aceito como outro</button><button type="button" class="warn" onclick="asstAbrirBusca('trat', ${i}, 'devolver')">Será devolvido</button><button type="button" onclick="asstCompraDireta(${i})">Compra direta</button></div>`,
        rodape: `<button type="button" class="onb-btn asst-secundario" onclick="asstPular()">Pular esta etapa</button>`
    };
}
function asstEscolherCot(i, valor) {
    asstFecharBusca();
    const chave = asstSt(i).chave;
    const sep = valor.indexOf('::');
    const pedido = sep >= 0 ? valor.slice(0, sep) : null, cod = sep >= 0 ? valor.slice(sep + 2) : valor;
    asstComGravacao(() => confirmarAssociacaoFornecedor(chave, cod, pedido));
}
function asstCompraDireta(i) { const chave = asstSt(i).chave; asstComGravacao(async () => marcarItemSemCotacaoXml(chave, true)); }

// ---------- SP Data ----------
function asstNomeBaseSp(i) {
    const st = asstSt(i), it = itensXmlDetectados[i];
    const cod = st.associacao && st.associacao.codigoSmartCompras;
    if (cod) for (const c of listaCotacoes) { const a = (c.itens || []).find(x => x.codProduto === cod); if (a) return a.nomeOficial || a.descricao || it.xProd; }
    return it.xProd;
}
function asstTelaSp(i) {
    const atualP = asstSt(i).produtoSpData;
    if (atualP) return { html: `${asstCab(i, 'sp')}<h2 class="px-q">Produto no SP Data</h2><div class="px-hero" style="cursor:default"><span class="tag">Associado</span><b>${asstEsc(atualP.codigo)} — ${asstEsc(atualP.nome)}</b><small>${asstEsc(atualP.unidade || '')}</small></div><div class="px-exc" style="margin:8px 0"><button type="button" onclick="asstAbrirBusca('sp', ${i})">Trocar</button></div>`, rodape: `<button type="button" class="onb-btn" onclick="asstAvancar()">Manter e continuar</button>` };
    const lista = (buscarSugestoesSpData(asstNomeBaseSp(i)) || []).slice(0, 4);
    const heroP = lista[0], outros = lista.slice(1);
    const hero = heroP ? `<button type="button" class="px-hero" onclick="asstEscolherSp(${i}, '${asstEsc(heroP.codigo)}')"><span class="tag">Sugestão pelo nome</span><b>${asstEsc(heroP.codigo)} — ${asstEsc(heroP.nome)}</b><small>${asstEsc(heroP.unidade || '')}</small><span class="px-conf">Usar este código</span></button>` : '<p class="onb-peq" style="margin:0 2px 8px">Nenhuma sugestão automática. Busque pelo nome ou código.</p>';
    return {
        html: `${asstCab(i, 'sp')}<h2 class="px-q">Qual é o produto no SP Data?</h2>${hero}
            ${outros.length ? `<div class="px-sec">Parecidos</div>${outros.map(p => `<button type="button" class="px-op" onclick="asstEscolherSp(${i}, '${asstEsc(p.codigo)}')"><span><b>${asstEsc(p.codigo)} — ${asstEsc(p.nome)}</b><small>${asstEsc(p.unidade || '')}</small></span><i>›</i></button>`).join('')}` : ''}
            <button type="button" class="px-op" onclick="asstAbrirBusca('sp', ${i})"><span><b>Buscar no SP Data</b><small>Por nome ou código</small></span><i>⌕</i></button>`,
        rodape: `<button type="button" class="onb-btn asst-secundario" onclick="asstPular()">Deixar para depois</button>`
    };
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
        linhas = (base || []).slice(0, 40).map(p => `<button type="button" class="px-op" onclick="asstEscolherSp(${m.i}, '${asstEsc(p.codigo)}')"><span><b>${asstEsc(p.codigo)} — ${asstEsc(p.nome)}</b><small>${asstEsc(p.unidade || '')}</small></span></button>`).join('');
    } else {
        const ctx = asstCtx(), tk = q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean);
        const base = (m.todos ? ctx.todos : ctx.doForn).filter(x => { const s = (x.codProduto + ' ' + (x.nomeOficial || x.descricao || '') + ' ' + asstNomeForn(x)).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); return tk.every(t => s.includes(t)); }).slice(0, 60);
        linhas = base.map(x => {
            const usado = m.tipo === 'cot' && asstUsado(ctx, x, m.i);
            const acao = m.tipo === 'trat' ? `asstEscolherTrat(${m.i}, '${m.trat}', '${asstEsc(asstValor(ctx, x))}')` : `asstEscolherCot(${m.i}, '${asstEsc(asstValor(ctx, x))}')`;
            return `<button type="button" class="px-op" onclick="${acao}"><span><b>${asstEsc(x.codProduto)} — ${asstEsc(x.nomeOficial || x.descricao || 'sem nome')}</b><small>${asstEsc([asstNomeForn(x), x.embalagem || '', x.quantidade ? 'Qtd ' + x.quantidade : ''].filter(Boolean).join(' · '))}${usado ? ' · já usado em outro item' : ''}</small></span></button>`;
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
        r.faltas = comp.filter(x => x.estado === 'detectada' && x.divergencias.some(d => d.tipo === 'nao_faturado'));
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
        html: `<div class="px-prod"><small>NF ${asstEsc(nfeInfoAtual.nNF || '')}</small><b>${asstEsc(nfeInfoAtual.fornecedor || '')}</b></div>
            <div class="px-etapa">Resumo da conferência</div><h1>${tudoCerto ? 'Tudo certo' : 'Confira o resumo'}</h1>
            <p class="onb-l">${pend ? `${pend} ${pend === 1 ? 'item ainda tem pendência' : 'itens ainda têm pendência'}; toque no contador no topo para voltar a eles. ` : 'Todos os itens estão prontos. '}</p>
            ${cmpHTML}${totaisHTML}${divHTML}${faltaHTML}${alertasHTML}
            ${r.linhas.length ? `<div class="px-sec">Texto pronto para compartilhar</div><div class="px-texto">${asstEsc(window._asstTexto)}</div><button type="button" class="px-link" onclick="asstCompartilhar()">Compartilhar texto</button>` : ''}
            <button type="button" class="px-link mut" onclick="asstIniciarRevisao()">Revisar item a item</button>`,
        rodape: `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Concluir</button>`
    };
}
// Gera o rascunho de auditoria com as mesmas funções do botão "Gerar auditoria" da entrada normal.
function asstGerarAuditoria(tipo) {
    const r = window._asstResumo; if (!r) return;
    const lista = (tipo === 'faltas' ? r.faltas : r.divs).map(x => ({ p: x._pedido, c: x.codProduto })).filter(x => x.c);
    if (!lista.length) { toast('Nada para gerar.'); return; }
    fecharAssistenteAssociacoes();
    lista.forEach(x => { try { registrarDivergenciaDaComparacao(x.p, x.c); } catch (e) { console.error('Assistente: auditoria', e); } });
    toast(`✓ ${lista.length} ${lista.length === 1 ? 'item' : 'itens'} no rascunho. Confira e salve.`);
}
async function asstCompartilhar() {
    const texto = window._asstTexto || ''; if (!texto) return;
    if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texto); toast('✓ Texto copiado.'); } catch (e) { toast('✕ Não consegui copiar.'); }
}
// leandromendonssa
