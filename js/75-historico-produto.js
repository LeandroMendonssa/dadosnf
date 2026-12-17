// 75-historico-produto.js — Histórico do produto + preço fora da média na entrada (2.96.41)
// Tela aberta pelo botão "Histórico" na lista de Produtos SP Data. Tudo é montado SÓ quando a tela abre, com dados que o app já tem
// em memória (NFs processadas, cotações, associações SP Data): nenhuma leitura nova no Firestore e nenhum cálculo na lista de produtos.
// Aviso de preço: mediana das últimas 6 entradas do produto; desvio de 30% ou mais vira aviso (nunca bloqueia nada).
const HIST_PROD_N_BASE = 6, HIST_PROD_MIN_BASE = 3, HIST_PROD_LIMITE = 30;
let histProdCodigo = null, histProdAba = 'entradas', histProdEditando = false;
// leandromendonssa

function medianaHistProd(a) { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }

// Função pura: precosAnteriores = preços das entradas anteriores, da mais recente para a mais antiga.
function precoVsHistorico(precosAnteriores, preco) {
    const base = (precosAnteriores || []).filter(v => Number.isFinite(v) && v > 0).slice(0, HIST_PROD_N_BASE);
    if (base.length < HIST_PROD_MIN_BASE || !(preco > 0)) return { ok: false, base };
    const med = medianaHistProd(base), desvio = (preco - med) / med * 100;
    return { ok: true, base, med, desvio, fora: Math.abs(desvio) >= HIST_PROD_LIMITE, min: Math.min(...base), max: Math.max(...base) };
}

// Entradas (itens de NFs processadas, não canceladas) por código SP Data, da mais recente para a mais antiga. "excluir(nf)" tira uma NF (a que está sendo lançada).
function entradasPorProdutoSp(excluir) {
    const mapa = new Map(), apel = new Map();
    const forn = nf => { const k = nf.cnpjFornecedor || nf.fornecedor || ''; if (!apel.has(k)) apel.set(k, (nf.cnpjFornecedor && apelidoAtualDoCnpj(nf.cnpjFornecedor)) || nf.fornecedor || ''); return apel.get(k); };
    (listaNfsProcessadas || []).forEach(nf => {
        if (nf.cancelada || (excluir && excluir(nf))) return;
        (nf.itens || []).forEach(it => {
            if (!it.codigoSpData) return;
            const preco = Number(it.valorUnitario), qtd = Number(it.quantidade);
            if (!(preco > 0)) return;
            const k = String(it.codigoSpData);
            if (!mapa.has(k)) mapa.set(k, []);
            mapa.get(k).push({ nfId: nf.id, nf: nf.nf, serie: nf.serie, data: dataISOSimples(nf.emissao) || dataISOSimples(nf.processadoEm), quando: String(nf.processadoEm || ''), forn: forn(nf), cnpj: nf.cnpjFornecedor || '', qtd, preco, xProd: it.xProd || '', lote: it.lote || '', validade: it.validade || '', pedido: String(it.pedidoItem || nf.pedido || '') });
        });
    });
    mapa.forEach(l => l.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (a.quando < b.quando ? 1 : -1))));
    return mapa;
}

// 2.96.45: item da cotação (do pedido da entrada) ligado ao produto: dá a marca (fabricante) e a descrição que o fornecedor/SmartCompras mostra. Só olha dados já carregados.
function itemCotacaoDaEntradaSp(codigoSp, e) {
    if (!e || !e.pedido) return null;
    const cods = new Set((listaAssociacoesSpData || []).filter(a => String(a.spDataCodigo) === String(codigoSp)).map(a => String(a.codigoSmartCompras)));
    if (!cods.size) return null;
    const c = (listaCotacoes || []).find(x => String(x.pedido) === String(e.pedido)); if (!c) return null;
    const its = (c.itens || []).filter(i => cods.has(String(i.codProduto)));
    return its.find(i => e.cnpj && i.cnpjFornecedor && mesmoCnpj(i.cnpjFornecedor, e.cnpj)) || its[0] || null;
}

function cotacoesDoProdutoSp(codigo) {
    const cods = new Set((listaAssociacoesSpData || []).filter(a => String(a.spDataCodigo) === String(codigo)).map(a => String(a.codigoSmartCompras)));
    const out = [];
    if (!cods.size) return out;
    (listaCotacoes || []).forEach(c => (c.itens || []).forEach(i => {
        if (!cods.has(String(i.codProduto))) return;
        const f = (c.fornecedores || []).find(x => mesmoCnpj(x.cnpj, i.cnpjFornecedor));
        const rel = (listaRelatorioGanhadores || []).find(r => String(r.pedido) === String(c.pedido));
        const ri = rel && (rel.itens || []).find(x => String(x.codigo) === String(i.codProduto));
        out.push({ pedido: String(c.pedido), data: dataISOSimples(c.criadoEm), preco: numeroBrOuPonto(i.precoUnitario), forn: (i.cnpjFornecedor && apelidoAtualDoCnpj(i.cnpjFornecedor)) || (f && (f.nome || f.razaoSocial)) || '', participantes: ri ? ri.participantes : null });
    }));
    return out.sort((a, b) => (a.data < b.data ? 1 : -1));
}

function dataBrHistProd(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || ''); }
function validadeBrHistProd(v) { const m = String(v || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/); return m ? (m[3] ? `${m[3]}/${m[2]}/${m[1]}` : `${m[2]}/${m[1]}`) : (v || ''); }
function brlHistProd(v) { return 'R$ ' + formatValorBR(v); }
function pctHistProd(d) { return (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(0) + '%'; }

// ---------------- tela ----------------
function abrirHistoricoProdutoSp(codigo, aba) {   // 2.96.47: uma tela só para cadastro (editar) e histórico
    histProdCodigo = String(codigo); histProdAba = aba || 'entradas'; histProdEditando = false;
    switchToScreen('screen-historico-produto', 'Produto');
    renderHistoricoProdutoSp();
    // os dados do app podem estar chegando agora: redesenha enquanto a tela estiver aberta e sem edição
    [500, 1800, 4500].forEach(ms => setTimeout(() => { if (histProdAba !== 'cadastro' && telaAtivaId() === 'screen-historico-produto') renderHistoricoProdutoSp(); }, ms));
}
function aoSalvarProdutoSpData(codigo) { if (String(codigo) === histProdCodigo) { if (telaAtivaId() === 'screen-historico-produto') renderHistoricoProdutoSp(); } }
function histProdAlternarEdicao() { histProdEditando = !histProdEditando; renderHistoricoProdutoSp(); }
function histProdAba_(a) { histProdAba = a; renderHistoricoProdutoSp(); }
// 2.96.47: se o cadastro está aberto e você está digitando, uma atualização de dados vinda do banco não apaga o que foi digitado
function histProdDigitando() { const el = document.getElementById('historico-produto-conteudo'); return !!(el && histProdAba === 'cadastro' && el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)); }

function renderHistoricoProdutoSp() {
    const el = document.getElementById('historico-produto-conteudo');
    if (!el || histProdDigitando()) return;
    const p = (listaProdutosSpData || []).find(x => String(x.codigo) === histProdCodigo);
    if (!p) { el.innerHTML = '<div class="card"><div class="central-item-vazio">Carregando o produto…</div></div>'; return; }
    const ent = entradasPorProdutoSp().get(histProdCodigo) || [];
    const marcadas = ent.map((e, i) => ({ e, c: precoVsHistorico(ent.slice(i + 1).map(x => x.preco), e.preco) }));
    const nFora = marcadas.filter(m => m.c.ok && m.c.fora).length;
    const ult = ent[0], cu = ult ? marcadas[0].c : null;
    const precos = ent.map(e => e.preco);
    const fmtFaixa = precos.length ? `${formatValorBR(Math.min(...precos))} – ${formatValorBR(Math.max(...precos))}` : '—';
    const id = c => `histprod-${c}-input-${p.codigo}`;
    const inativo = p.ativo === false, ign = !!p.ignorarDivergenciaUnidade;
    const cab = `<div><div class="nota-info">${escRel(p.nome || '')}${inativo ? ' <span class="xml-item-badge neutro">inativo</span>' : ''}</div><div class="nota-detalhes" style="margin:4px 0 0">${escRel(p.codigo)}${p.unidade ? ' · unidade ' + escRel(p.unidade) : ''}${p.apresentacao ? ' · ' + escRel(p.apresentacao) : ''}${p.fatorFixo > 0 ? ' · fator fixo ' + p.fatorFixo : ''}</div></div>`;
    const formCad = `<div class="card">
           <div class="campo"><label>Nome</label><input type="text" class="form-field" id="${id('nome')}" value="${escRel(p.nome || '')}"></div>
           <div class="campo"><label>Unidade de medida</label><input type="text" class="form-field" id="${id('unidade')}" value="${escRel(p.unidade || '')}"></div>
           <div class="campo"><label>Apresentação (ex.: FR 100 mL, CX com 100)</label><input type="text" class="form-field" id="${id('apresentacao')}" value="${escRel(p.apresentacao || '')}"></div>
           <div class="campo"><label>Fator fixo (unidades por embalagem) — opcional</label><input type="number" min="1" step="1" class="form-field" id="${id('fator')}" value="${p.fatorFixo > 0 ? p.fatorFixo : ''}" placeholder="Deixe em branco se não se aplica"></div>
           <div class="actions-row"><button class="actions-button is-success" onclick="salvarNomeProdutoSpData('${escRel(p.codigo)}','histprod')"><span class="icon-wrapper"><i class="fa-solid fa-check"></i></span> Salvar cadastro</button></div>
        </div>
        <div class="card"><div class="nota-info">Situação do produto</div>
           <div class="nota-detalhes" style="margin:4px 0 8px">${ign ? 'A divergência de quantidade/valor unitário deste produto está sendo ignorada na entrada.' : 'A conferência de unidade segue normal na entrada.'} ${inativo ? 'Produto inativo: não é sugerido em novas associações.' : ''}</div>
           <div class="actions-row" style="margin:0;justify-content:flex-start">
             <button class="actions-button is-neutral" onclick="alternarIgnorarDivergenciaProdutoSpData('${escRel(p.codigo)}')">${ign ? 'Voltar a conferir unidade' : 'Ignorar divergência de unidade'}</button>
             <button class="actions-button ${inativo ? 'is-success' : 'is-danger'}" onclick="alternarAtivoProdutoSpData('${escRel(p.codigo)}')">${inativo ? 'Reativar produto' : 'Inativar produto'}</button>
           </div></div>`;
    const tiles = `<div class="hist-prod-tiles"><div><span>Última entrada</span><b>${ult ? brlHistProd(ult.preco) : '—'}</b></div><div><span>Mediana anterior</span><b>${cu && cu.ok ? brlHistProd(cu.med) : '—'}</b></div><div class="hp-faixa"><span>Faixa de preço</span><b>R$ ${fmtFaixa}</b></div></div>`;
    const aviso = nFora ? `<div class="nfe-alerta"><div class="nfe-alerta-txt"><b>${nFora} ${nFora > 1 ? 'entradas fora' : 'entrada fora'} da média.</b> Cada entrada é comparada com a mediana das ${HIST_PROD_N_BASE} anteriores; ${HIST_PROD_LIMITE}% ou mais vira aviso (selo vermelho abaixo).</div></div>` : '';
    const abas = [['cadastro', 'Cadastro'], ['entradas', 'Entradas'], ['fornecedores', 'Fornecedores'], ['lotes', 'Lotes'], ['cotacoes', 'Cotações']];
    const barra = `<div class="xml-filtro-toggle central-abas">${abas.map(([k, r]) => `<button type="button" class="xml-filtro-btn${histProdAba === k ? ' active' : ''}" onclick="histProdAba_('${k}')">${r}</button>`).join('')}</div>`;
    el.innerHTML = `<div class="card">${cab}${histProdAba === 'cadastro' ? '' : tiles + aviso}</div>${barra}<div id="hist-prod-corpo">${histProdAba === 'cadastro' ? formCad : corpoHistProd(p, ent, marcadas)}</div>`;
}

function corpoHistProd(p, ent, marcadas) {
    const vazio = '<div class="card"><div class="central-item-vazio">Nada registrado para este produto ainda.</div></div>';
    const linha = (topo, meio, extra, botoes) => `<div class="nota-item" style="flex-direction:column;align-items:stretch;gap:4px;"><div class="nota-info">${topo}</div><div class="nota-detalhes" style="margin:0">${meio}</div>${extra || ''}${botoes ? `<div class="actions-row" style="margin-top:6px;justify-content:flex-start">${botoes}</div>` : ''}</div>`;
    if (histProdAba === 'entradas') {
        if (!ent.length) return vazio;
        return marcadas.map(({ e, c }) => {
            const selo = c.ok ? (c.fora ? `<span class="xml-item-badge vencida">${pctHistProd(c.desvio)} da mediana</span>` : '<span class="xml-item-badge pronto">dentro do esperado</span>') : '<span class="xml-item-badge neutro">histórico insuficiente</span>';
            const bNf = `<button type="button" class="central-status-toggle" onclick="abrirEditorNf('${escRel(e.nfId)}')">Abrir NF ${escRel(e.nf)}</button>`;
            const bCot = e.pedido ? `<button type="button" class="central-status-toggle" onclick="abrirCentralPedido('${escRel(e.pedido)}')">Abrir cotação ${escRel(e.pedido)}</button>` : '';
            const ci = itemCotacaoDaEntradaSp(p.codigo, e);   // 2.96.45
            const marca = ci && ci.fabricante && ci.fabricante !== '---' ? ci.fabricante : '';
            const descCot = ci ? (ci.descricao || ci.nomeOficial || '') : '';
            const total = Number.isFinite(e.qtd) && e.qtd > 0 ? ` · total ${brlHistProd(e.qtd * e.preco)}` : '';
            return linha(`<span class="hp-topo"><span class="hp-data">${dataBrHistProd(e.data)} · NF ${escRel(e.nf)}</span><b class="hp-preco">${brlHistProd(e.preco)}</b></span>`, `${escRel(e.forn)} · ${formatValorBR(e.qtd).replace(/,00$/, '')} ${escRel(p.unidade || '')}${total}${marca ? '<br>Marca: ' + escRel(marca) : ''}<br>Descrição na NF: ${escRel(e.xProd)}${descCot ? '<br>Descrição na cotação: ' + escRel(descCot) : ''}`, `<div class="hp-selo">${selo}</div>`, bNf + bCot);
        }).join('');
    }
    if (histProdAba === 'fornecedores') {
        const f = new Map(); ent.forEach(e => { const k = e.forn || '—'; if (!f.has(k)) f.set(k, []); f.get(k).push(e); });
        if (!f.size) return vazio;
        return [...f].map(([nome, l]) => { const pr = l.map(x => x.preco); return linha(escRel(nome), `${l.length} ${l.length > 1 ? 'entradas' : 'entrada'} · última em ${dataBrHistProd(l[0].data)} · ${formatValorBR(Math.min(...pr))} a ${formatValorBR(Math.max(...pr))}`); }).join('');
    }
    if (histProdAba === 'lotes') {
        const l = ent.filter(e => e.lote);
        if (!l.length) return '<div class="card"><div class="central-item-vazio">Nenhuma entrada deste produto trouxe lote.</div></div>';
        return l.map(e => linha(`Lote ${escRel(e.lote)}${e.validade ? ' — val. ' + validadeBrHistProd(e.validade) : ''}`, `NF ${escRel(e.nf)} · ${dataBrHistProd(e.data)} · ${formatValorBR(e.qtd).replace(/,00$/, '')} ${escRel(p.unidade || '')}`, '', `<button type="button" class="central-status-toggle" onclick="abrirEditorNf('${escRel(e.nfId)}')">Abrir NF ${escRel(e.nf)}</button>`)).join('');
    }
    const cots = cotacoesDoProdutoSp(p.codigo);
    if (!cots.length) return '<div class="card"><div class="central-item-vazio">Nenhuma cotação ligada a este produto.</div></div>';
    return cots.map(c => {
        const nf = ent.find(e => e.pedido === c.pedido);
        const bCot = `<button type="button" class="central-status-toggle" onclick="abrirCentralPedido('${escRel(c.pedido)}')">Abrir cotação ${escRel(c.pedido)}</button>`;
        const bNf = nf ? `<button type="button" class="central-status-toggle" onclick="abrirEditorNf('${escRel(nf.nfId)}')">Abrir NF ${escRel(nf.nf)}</button>` : '';
        return linha(`Pedido ${escRel(c.pedido)}${c.preco != null ? ' — ' + brlHistProd(c.preco) : ''}`, `${dataBrHistProd(c.data)}${c.forn ? ' · ' + escRel(c.forn) : ''}${c.participantes ? ' · ' + c.participantes + ' cotações' : ''}`, '', bCot + bNf);
    }).join('');
}

// ---------------- aviso na Entrada de NF ----------------
// Mesmo formato das outras "Verificações da entrada": só avisa. Só olha os itens desta NF (dados já em memória).
function verificacoesPrecoHistoricoXml() {
    const r = [];
    if (!nfeInfoAtual || !itensXmlDetectados || !itensXmlDetectados.length) return r;
    const info = nfeInfoAtual;
    const mapa = entradasPorProdutoSp(nf => normNfNumero(nf.nf) === normNfNumero(info.nNF) && (!nf.cnpjFornecedor || mesmoCnpj(nf.cnpjFornecedor, info.cnpjEmit)));
    itensXmlDetectados.forEach(it => {
        let st; try { st = statusItemXml(it); } catch (e) { return; }
        const prod = st && st.produtoSpData; if (!prod || !prod.codigo) return;
        const preco = Number(it.vUnComOriginal) / (Number(it.fator) || 1);
        const c = precoVsHistorico((mapa.get(String(prod.codigo)) || []).map(e => e.preco), preco);
        if (!c.ok || !c.fora) return;
        r.push({ nivel: 'atencao', texto: `${String(it.xProd || it.cProd).split(' (')[0].slice(0, 38)}: ${brlHistProd(preco)} está ${pctHistProd(c.desvio)} da mediana das últimas ${c.base.length} entradas (${brlHistProd(c.med)}). Pode ser apresentação diferente, erro de cadastro ou preço novo.`, acao: { rotulo: 'Ver histórico', js: `abrirHistoricoProdutoSp('${String(prod.codigo).replace(/'/g, '')}')` } });
    });
    return r;
}

envolverComRetorno('abrirHistoricoProdutoSp'); // o "Voltar" devolve à tela de onde veio (ex.: Entrada de NF)
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/75-historico-produto.js'] = '2.96.47';
