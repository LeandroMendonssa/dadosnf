// 32-auditoria-retroativa.js — Auditoria retroativa das NFs do ERP (2.11.0)
// Parte do script do app. Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// Duas peças:
//  C) Reavaliação automática: o código do produto da cotação gravado em cada item do ERP é uma "foto" do momento da importação.
//     Quando uma associação SP Data nova aparece, os itens antigos ficam defasados. reavaliarItensErp() completa esses itens sozinha.
//     Só PREENCHE ou CORRIGE para um código existente; nunca apaga um código (dados ainda carregando não podem zerar nada).
//  B) Tela "Auditoria Retroativa": mostra, por NF do ERP, o que o app entendeu (pedido e itens), o que ligou sozinho e o que está pendente.

let reavaliandoItensErp = false;
let retroFiltro = 'todas';
let retroLimite = 60;

// 2.96.54: determinístico. Se o SP Data tem mais de uma associação, mantém o código que o item já tem (se ainda for válido);
// senão usa a confirmada mais recentemente. Antes, dois aparelhos podiam escolher códigos diferentes e reescrever um ao outro sem parar.
function codigoProdutoAtualDoItemErp(item) {
    if (item.codigoSpData == null || item.codigoSpData === '') return null;
    const as = listaAssociacoesSpData.filter(x => x.spDataCodigo === item.codigoSpData && !ehChaveDiretaSpData(x.codigoSmartCompras));
    if (!as.length) return null;
    const atual = item.codigoSmartComprasRelacionado;
    if (atual && as.some(x => String(x.codigoSmartCompras) === String(atual))) return String(atual);
    as.sort((a, b) => String(b.confirmadoEm || '').localeCompare(String(a.confirmadoEm || '')) || String(a.codigoSmartCompras).localeCompare(String(b.codigoSmartCompras)));
    return as[0].codigoSmartCompras;
}
// Entradas do ERP com itens cujo código gravado difere do que as associações atuais indicam (só quando hoje existe um código).
function entradasErpComItensDefasados() {
    const r = [];
    listaEntradasErp.forEach(e => {
        let n = 0;
        const itens = (e.itens || []).map(it => {
            const novo = codigoProdutoAtualDoItemErp(it);
            if (novo && it.codigoSmartComprasRelacionado !== novo) { n++; return { ...it, codigoSmartComprasRelacionado: novo }; }
            return it;
        });
        if (n) r.push({ entrada: e, itens, n });
    });
    return r;
}
const reavaliacoesFeitasErp = new Set(); // 2.96.54: assinatura (entrada + códigos) já gravada nesta sessão — nunca grava nem avisa duas vezes a mesma coisa
async function reavaliarItensErp(manual) {
    if (reavaliandoItensErp) return;
    if (!manual && (!dadosAppInscritos || !listaAssociacoesSpData.length || !listaEntradasErp.length)) return; // ainda carregando
    let defasadas = entradasErpComItensDefasados();
    const assinatura = d => d.entrada.id + '|' + d.itens.map(i => i.codigoSmartComprasRelacionado || '').join(',');
    if (!manual) defasadas = defasadas.filter(d => !reavaliacoesFeitasErp.has(assinatura(d)));
    if (!defasadas.length) { if (manual) toast('Nenhum item defasado: tudo já está atualizado.'); return; }
    reavaliandoItensErp = true;
    try {
        let total = 0;
        for (const d of defasadas) {
            reavaliacoesFeitasErp.add(assinatura(d));
            await entradasErpCollection.doc(d.entrada.id).update({ itens: d.itens, itensReavaliadosEm: new Date().toISOString() });
            total += d.n;
        }
        toast(`✓ ${total} item(ns) do ERP atualizado(s) com as associações mais recentes.`);
    } catch (e) { console.error('Erro ao reavaliar itens do ERP:', e); if (manual) toast('✕ Erro ao atualizar os itens.'); }
    finally { reavaliandoItensErp = false; }
}

// ---------------- conferência da sugestão de pedido (2.11.3) ----------------
// Reúne num lugar só o que você conferiria olhando a cotação: valor total, datas e itens da NF dentro do pedido sugerido.
function diasEntreISO(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); }
function dataBRdeISO(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'; }
function conferenciaPedidoSugerido(e, pedido) {
    const cot = listaCotacoes.find(c => String(c.pedido) === String(pedido)); if (!cot) return null;
    const v = e.vinculo || {};
    const cnpj = v.cnpjFornecedor || e.cnpjFornecedor || '';
    const entidade = cnpjsDaMesmaEntidadeFornecedor(cnpj);
    const doForn = i => mesmoCnpj(i.cnpjFornecedor, cnpj) || cnpjEmLista(entidade, i.cnpjFornecedor);
    const checks = [];
    // valor total
    const vNf = e.financeiro && e.financeiro.totalNota != null ? e.financeiro.totalNota : numeroFlexivel(e.valor);
    const vCot = (cot.itens || []).filter(doForn).reduce((sm, i) => { const t = numeroFlexivel(i.precoTotal); if (t !== null) return sm + t; const q = numeroFlexivel(i.quantidade), u = numeroFlexivel(i.precoUnitario); return sm + (q !== null && u !== null ? q * u : 0); }, 0);
    if (vNf != null && vCot > 0) {
        const dif = (vNf - vCot) / vCot * 100;
        checks.push({ ok: Math.abs(dif) <= 5 ? 'ok' : (Math.abs(dif) <= 15 ? 'aviso' : 'erro'), rotulo: 'Valor total', texto: `NF R$ ${formatValorBR(vNf)} × cotado R$ ${formatValorBR(vCot)} (${dif > 0 ? '+' : ''}${dif.toFixed(1).replace('.', ',')}%)` });
    } else checks.push({ ok: 'aviso', rotulo: 'Valor total', texto: 'Sem valor para comparar.' });
    // datas
    const dNf = converterDataBRparaISO(e.data) || '', dPed = dataISOSimples(cot.dataPedido), dLim = dataISOSimples(cot.dataLimite);
    if (dNf && dPed) {
        const apos = diasEntreISO(dPed, dNf), aposLim = dLim ? diasEntreISO(dLim, dNf) : null;
        const ok = apos < 0 ? 'erro' : (aposLim !== null && aposLim > 45 ? 'aviso' : 'ok');
        checks.push({ ok, rotulo: 'Datas', texto: `Pedido em ${dataBRdeISO(dPed)}${dLim ? ' (limite ' + dataBRdeISO(dLim) + ')' : ''} · NF em ${dataBRdeISO(dNf)} — ${apos < 0 ? Math.abs(apos) + ' dia(s) ANTES do pedido' : apos + ' dia(s) depois do pedido'}${aposLim !== null && aposLim > 0 ? ', ' + aposLim + ' depois do limite' : ''}` });
    } else checks.push({ ok: 'aviso', rotulo: 'Datas', texto: 'Sem data para comparar.' });
    // itens
    const itensCot = (cot.itens || []).filter(doForn);
    const linhas = (e.itens || []).map(it => {
        const cod = it.codigoSmartComprasRelacionado || codigoProdutoAtualDoItemErp(it);
        let ci = cod ? itensCot.find(i => i.codProduto === cod) : null, via = ci ? 'produto' : '';
        let outro = null;
        if (!ci && cod) outro = (cot.itens || []).find(i => i.codProduto === cod);
        if (!ci && !outro) { ci = itensCot.find(i => nomesProdutoCombinam(it.nome, i.nomeOficial || i.descricao || '')); if (ci) via = 'nome'; }
        let st = ci ? 'ok' : (outro ? 'aviso' : (cod ? 'erro' : 'aviso'));
        let det = '';
        if (ci) {
            const q = numeroFlexivel(ci.quantidade), u = numeroFlexivel(ci.precoUnitario);
            const mesmoPreco = u !== null && Math.abs((it.valorUnitario || 0) - u) < 0.01;
            det = `cotado ${q !== null ? numeroLimpo(q) : '?'} × R$ ${u !== null ? formatValorBR(u) : '?'} · NF ${numeroLimpo(it.quantidade)} × R$ ${formatValorBR(it.valorUnitario || 0)}`;
            if (via === 'nome') det += ' (casou pelo nome)';
            if (!mesmoPreco && via === 'produto') { st = 'aviso'; det += ' — valor unitário difere (pode ser unidade diferente)'; }
        } else if (outro) det = 'está no pedido, mas ganho por outro fornecedor';
        else if (cod) det = 'o produto não está neste pedido';
        else det = 'sem produto da cotação ligado';
        return { nome: it.nome, st, det };
    });
    const nOk = linhas.filter(l => l.st === 'ok').length;
    checks.push({ ok: !linhas.length ? 'aviso' : (nOk / linhas.length >= 0.6 ? 'ok' : (nOk ? 'aviso' : 'erro')), rotulo: 'Itens', texto: `${nOk} de ${linhas.length} item(ns) da NF estão na cotação deste fornecedor` });
    const bate = checks.every(c => c.ok === 'ok');
    const grave = checks.some(c => c.ok === 'erro');
    return { cot, checks, linhas, veredito: bate ? 'bate' : (grave ? 'nao' : 'conferir') };
}
function htmlConferenciaSugestao(e, pedido) {
    const c = conferenciaPedidoSugerido(e, pedido);
    if (!c) return `<div class="xml-item-meta">Pedido ${escRel(pedido)} não encontrado nas cotações.</div>`;
    const ic = { ok: '✓', aviso: '⚠', erro: '✕' };
    return `<div class="retro-conf"><div class="retro-conf-tit">Pedido ${escRel(pedido)}${c.cot.origem ? ' — ' + escRel(c.cot.origem) : ''}</div>
        ${c.checks.map(k => `<div class="retro-ck ${k.ok}"><span class="retro-ck-i">${ic[k.ok]}</span><span><b>${k.rotulo}:</b> ${escRel(k.texto)}</span></div>`).join('')}
        <details class="retro-det"><summary>Itens da NF × cotação</summary>${c.linhas.map(l => `<div class="retro-linha"><span>${escRel(l.nome)}<br><small>${escRel(l.det)}</small></span><span class="retro-it ${l.st === 'ok' ? 'ok' : (l.st === 'erro' ? 'err' : 'm')}">${l.st === 'ok' ? '✓' : (l.st === 'erro' ? '✕' : '⚠')}</span></div>`).join('')}</details>
        <div class="nfe-acoes"><button type="button" class="central-status-toggle" onclick="abrirCentralPedido('${escRel(pedido)}')">Abrir o pedido ${escRel(pedido)}</button>
            <button type="button" class="central-status-toggle" onclick="confirmarVinculoErpComPedido('${escRel(e.id)}', '${escRel(pedido)}')">Confirmar ${escRel(pedido)}</button></div></div>`;
}
function candidatosPedidoErp(e) {
    const v = e.vinculo || {};
    const lista = (v.candidatos || []).map(c => String(c.pedido)).filter(Boolean);
    if (v.pedido && !lista.includes(String(v.pedido))) lista.unshift(String(v.pedido));
    return lista;
}

// ---------------- análise por NF ----------------
function analiseRetroativaErp() {
    const defas = new Map(entradasErpComItensDefasados().map(d => [d.entrada.id, d.n]));
    const temXml = new Set(listaNfsProcessadas.map(n => n.id));
    // 2.55.9: NF marcada como compra direta (no XML ou no ERP, "Esta NF não tem pedido") não fica como "sem pedido"
    const marcadaDireta = new Set(listaEntradasErp.filter(e => e.semPedido).map(e => e.id));
    try { Object.values(parearNfsEErps(listaNfsProcessadas, listaEntradasErp, (nf, erp) => { const r = nf || erp; return String(r.nf) + '_' + String(r.serie || ''); })).forEach(p => { if (p.nf && p.nf.semCotacaoSmartCompras) [p.erp, ...(p.erpExtras || [])].filter(Boolean).forEach(x => marcadaDireta.add(x.id)); }); } catch (err) { console.warn('compra direta retro', err); }
    return listaEntradasErp.map(e => {
        const itens = e.itens || [];
        const ligados = itens.filter(i => i.codigoSmartComprasRelacionado || codigoProdutoAtualDoItemErp(i)).length;
        const v = e.vinculo || {};
        // 2.56.1: fornecedor com recurso fixo (Fornecedores) é compra direta por definição
        const cnpjFixo = String(e.cnpjFornecedor || '').replace(/\D/g, '');
        const fornecedorFixo = !!(cnpjFixo && recursosFixosCnpj[cnpjFixo]) || fornecedorSemCotacao(cnpjFixo);   // 2.96.78: fornecedor marcado "não cota no SmartCompras" também
        const direta = e.statusFluxo === 'historico_direto' || marcadaDireta.has(e.id) || fornecedorFixo;
        // 2.16.2: a NF/XML já associada a um pedido no app vale mais que a sugestão gravada no ERP (antes seguia sugerindo o pedido errado)
        const pedidoDaNf = direta ? null : (mapaPedidoErpPelaNf().get(e.id) || null);
        const pedidoSt = direta ? 'direta' : (pedidoDaNf ? 'confirmado' : (v.status || 'sem_associacao'));
        const ver = (pedidoSt === 'sugerido' && v.pedido) ? ((conferenciaPedidoSugerido(e, v.pedido) || {}).veredito || null) : null;
        return { e, itens, ligados, semProduto: itens.length - ligados, defasados: defas.get(e.id) || 0, pedidoSt, pedido: pedidoDaNf || (v.pedido ? String(v.pedido) : ''), motivo: v.motivo || '', xml: temXml.has(e.id), veredito: ver };
    });
}
function resumoRetroativo(an) {
    const c = { total: an.length, confirmado: 0, sugerido: 0, sem: 0, direta: 0, itens: 0, ligados: 0, defasados: 0 };
    an.forEach(a => {
        if (a.pedidoSt === 'confirmado') c.confirmado++; else if (a.pedidoSt === 'sugerido') c.sugerido++; else if (a.pedidoSt === 'direta') c.direta++; else c.sem++;
        c.itens += a.itens.length; c.ligados += a.ligados; c.defasados += a.defasados;
    });
    return c;
}
const RETRO_FILTROS = [['todas', 'Todas'], ['sugerido', 'Pedido sugerido'], ['sem', 'Sem pedido'], ['direta', 'Compra direta'], ['semproduto', 'Itens sem produto'], ['defasados', 'Itens defasados']];
function passaFiltroRetro(a) {
    if (retroRecemConfirmadas.has(a.e.id)) return true;
    if (retroFiltro === 'direta') return a.pedidoSt === 'direta';
    if (retroFiltro === 'todas') return a.pedidoSt !== 'direta';   // 2.55.9: compra direta sai da lista geral (fica no filtro próprio)
    if (retroFiltro === 'sugerido') return a.pedidoSt === 'sugerido';
    if (retroFiltro === 'sem') return a.pedidoSt === 'sem_associacao';
    if (retroFiltro === 'semproduto') return a.semProduto > 0;
    if (retroFiltro === 'defasados') return a.defasados > 0;
    return true;
}
const retroRecemConfirmadas = new Set(); // NFs confirmadas nesta visita: ficam no lugar, marcadas, para você não ficar na dúvida
function prepararAuditoriaRetroativa() { retroFiltro = 'todas'; retroSub = retroSub || 'pedido'; retroLimite = 60; retroRecemConfirmadas.clear(); renderAuditoriaRetroativa(); }
// 2.16.2: ao VOLTAR para esta tela (por exemplo, depois de associar a NF ao pedido certo no editor), ela se redesenha sozinha.
// Antes só era redesenhada se já estivesse aberta no momento da mudança, e por isso mostrava a sugestão antiga.
(function observarRetroativaAtiva() {
    const t = document.getElementById('screen-auditoria-central'); if (!t) return;   // 2.45.0: a Retroativa é uma aba da Auditoria
    let estavaAtiva = t.classList.contains('active');
    new MutationObserver(() => {
        const ativa = t.classList.contains('active');
        if (ativa && !estavaAtiva && typeof audAba !== 'undefined' && audAba === 'retro') { try { renderAuditoriaRetroativa(); } catch (e) { console.warn('retroativa', e); } }
        estavaAtiva = ativa;
    }).observe(t, { attributes: true, attributeFilter: ['class'] });
})();
function renderAuditoriaRetroSeAtiva() {
    const t = document.getElementById('screen-auditoria-central');
    if (t && t.classList.contains('active') && audAba === 'retro') renderAuditoriaRetroativa();
}
// leandromendonssa
function filtrarRetro(f) { retroFiltro = f; retroLimite = 60; renderAuditoriaRetroativa(); }
function maisRetro() { retroLimite += 60; renderAuditoriaRetroativa(); }

function renderAuditoriaRetroativa() {
    const el = document.getElementById('retro-conteudo'); if (!el) return;
    if (retroSub === 'xmlerp') { el.innerHTML = retroAbasHtml() + htmlRetroXmlErp(); return; }
    const an = analiseRetroativaErp();
    const c = resumoRetroativo(an);
    const sug = an.filter(a => a.pedidoSt === 'sugerido' && a.pedido && a.veredito === 'bate');
    const apr = typeof propostasAprendizadoRetro === 'function' ? propostasAprendizadoRetro() : { sp: [], fornecedor: [], conflitos: 0 }; // js/35 ausente: a tela abre mesmo assim
    const pct = c.itens ? Math.round(c.ligados * 100 / c.itens) : 0;
    const naAbaItens = retroSub === 'itens';
    const grade = naAbaItens
        ? `<div><b>${c.ligados}/${c.itens}</b><span>itens com produto (${pct}%)</span></div><div><b>${c.itens - c.ligados}</b><span>itens sem produto</span></div><div><b>${c.defasados}</b><span>itens defasados</span></div>`
        : `<div><b>${c.total}</b><span>NFs do ERP</span></div><div><b>${c.confirmado}</b><span>pedido confirmado</span></div><div><b>${c.sugerido}</b><span>pedido sugerido</span></div><div><b>${c.sem}</b><span>sem pedido</span></div>`;
    const resumo = `<div class="card"><div class="xml-item-meta"><strong>${naAbaItens ? 'Itens das NFs do ERP' : 'Pedido das NFs do ERP'}</strong></div>
        <div class="retro-grade">${grade}</div>
        ${naAbaItens ? '' : '<div class="xml-item-meta">Você não precisa associar NF por NF: os itens se ligam ao produto da cotação pelo código SP Data, e o pedido é encontrado pelo CNPJ, pelos itens e pelo valor. O que depende de você aparece abaixo como sugestão ou pendência.</div>'}
        ${(naAbaItens && (apr.sp.length || apr.fornecedor.length)) ? `<div class="xml-item-meta" style="margin-top:12px"><span><strong>Aprender com os pedidos confirmados.</strong> Em NFs cujo pedido já está confirmado e cujos itens batem com a cotação (mesma quantidade e valor), o app pode preencher sozinho: ${apr.fornecedor.length} código(s) do fornecedor → produto da cotação e ${apr.sp.length} produto(s) → código SP Data. Assim as próximas NFs desse fornecedor já vêm associadas. Nada é gravado agora: ao tocar você vê o resumo e só então confirma.</span></div>` : ''}
        <div class="nfe-acoes">${(naAbaItens && c.defasados) ? `<button type="button" class="central-status-toggle" onclick="reavaliarItensErp(true)">Atualizar ${c.defasados} item(ns) defasado(s)</button>` : ''}
            ${(!naAbaItens && sug.length) ? `<button type="button" class="central-status-toggle" onclick="confirmarSugestoesRetro()">Confirmar as ${sug.length} que batem em tudo</button>` : ''}
            ${(naAbaItens && (apr.sp.length || apr.fornecedor.length)) ? `<button type="button" class="central-status-toggle" onclick="aprenderRetroativoConfirmar()">Ver o que seria aprendido (${apr.fornecedor.length + apr.sp.length})</button>` : ''}</div></div>`;
    const chips = `<div class="retro-chips">${(naAbaItens ? [['todas', 'Todos'], ['semproduto', 'Itens sem produto'], ['defasados', 'Itens defasados']] : RETRO_FILTROS.slice(0, 4)).map(([k, t]) => `<button type="button" class="retro-chip${retroFiltro === k ? ' on' : ''}" onclick="filtrarRetro('${k}')">${t}</button>`).join('')}</div>`;
    const ordem = { sugerido: 0, sem_associacao: 1, confirmado: 2, direta: 3 };
    const lista = (naAbaItens ? an.filter(a => (a.semProduto > 0 || a.defasados > 0) && (retroFiltro === 'defasados' ? a.defasados > 0 : (retroFiltro === 'semproduto' ? a.semProduto > 0 : true))) : an.filter(passaFiltroRetro)).sort((x, y) => (y.defasados > 0) - (x.defasados > 0) || (ordem[x.pedidoSt] - ordem[y.pedidoSt]) || (y.semProduto - x.semProduto));
    const cards = lista.slice(0, retroLimite).map(a => {
        const e = a.e;
        const nome = tituloFornNf(e.fornecedorNomeEditado || nomeExibicaoFornecedor(e.fornecedorNomeRelatorio || '', e.cnpjFornecedor) || e.fornecedorNomeRelatorio || '(sem fornecedor)', e.cnpjFornecedor, e.nf);
        const rot = retroRecemConfirmadas.has(e.id) ? ['ok', '✓ Confirmado: pedido ' + a.pedido] : { confirmado: ['ok', 'Pedido ' + a.pedido], sugerido: ['', 'Sugerido ' + a.pedido], sem_associacao: ['m', 'Sem pedido'], direta: ['m', 'Direta'] }[a.pedidoSt] || ['m', a.pedidoSt];
        const motivo = a.pedidoSt === 'sugerido' ? `Evidências: ${((e.vinculo && e.vinculo.evidencias) || []).map(escRel).join(' ')}` : (a.pedidoSt === 'sem_associacao' ? escRel(a.motivo) : (a.pedidoSt === 'direta' ? 'Marcada como "Não vai ao financeiro": não precisa de pedido.' : ''));
        const itensHtml = a.itens.map(it => {
            const cod = it.codigoSmartComprasRelacionado, novo = codigoProdutoAtualDoItemErp(it);
            const st = !cod && !novo ? '<span class="retro-it m">sem produto</span>' : (!cod && novo ? '<span class="retro-it err">defasado</span>' : '<span class="retro-it ok">produto ' + escRel(cod) + '</span>');
            return `<div class="retro-linha"><span>${escRel(it.nome)} · ${escRel(qdtFmt(it.quantidade))}</span>${st}</div>`;
        }).join('');
        return `<div class="ctl-card">
            <div class="ctl-top"><div class="ctl-av">${avatarFornConteudo(e.fornecedorNomeRelatorio || '')}</div>
                <div class="ctl-nm"><b>${escRel(nome)}</b><small>${escRel(e.data || '—')} · ${a.xml ? 'XML no app' : 'só ERP'}</small></div>
                <span class="ctl-st ${rot[0]}">${escRel(rot[1])}</span></div>
            <div class="ctl-inf">${a.ligados}/${a.itens.length} item(ns) com produto${a.defasados ? ` · <strong>${a.defasados} defasado(s)</strong>` : ''}</div>
            ${motivo ? `<div class="ctl-inf retro-motivo">${motivo}</div>` : ''}
            ${a.pedidoSt === 'sugerido' ? `<details class="retro-det retro-conf-det"><summary>Conferir a sugestão${a.veredito ? ' — ' + ({ bate: '✓ bate em tudo', conferir: '⚠ conferir', nao: '✕ não parece' }[a.veredito]) : ''}</summary>${candidatosPedidoErp(e).map(p => htmlConferenciaSugestao(e, p)).join('')}</details>` : ''}
            <details class="retro-det"><summary>Ver itens</summary>${itensHtml || '<div class="xml-item-meta">Sem itens.</div>'}</details>
            <div class="ctl-bar" style="grid-template-columns:repeat(${a.pedidoSt === 'sugerido' && a.pedido ? 2 : 1},1fr)">
                ${a.pedidoSt === 'sugerido' && a.pedido ? `<button type="button" onclick="confirmarVinculoErpComPedido('${escRel(e.id)}', '${escRel(a.pedido)}')">${ICONES_CTRL.fin}<span>Confirmar ${escRel(a.pedido)}</span></button>` : ''}
                <button type="button" onclick="abrirEditorNf('${escRel(e.id)}')">${ICONES_CTRL.ed}<span>Abrir NF</span></button></div>
        </div>`;
    }).join('');
    el.innerHTML = retroAbasHtml() + resumo + chips + (cards || '<div class="empty-state">Nenhuma NF neste filtro.</div>')
        + (lista.length > retroLimite ? `<div class="nfe-acoes"><button type="button" class="central-status-toggle" onclick="maisRetro()">Mostrar mais (${lista.length - retroLimite})</button></div>` : '');
}
function confirmarSugestoesRetro() {
    const sug = analiseRetroativaErp().filter(a => a.pedidoSt === 'sugerido' && a.pedido && a.veredito === 'bate');
    if (!sug.length) return toast('Nenhuma sugestão bate em tudo (valor, datas e itens): confira as demais uma a uma.');
    showConfirmModal({
        title: 'Confirmar sugestões de pedido',
        message: `Confirmar o pedido sugerido para ${sug.length} NF(s) do ERP? Só entram as que batem em tudo: valor total até 5% de diferença, data da NF depois do pedido (e até 45 dias após o limite) e pelo menos 60% dos itens na cotação do fornecedor. As demais ficam para você conferir uma a uma. Dá para desfazer em cada NF depois.`,
        confirmText: 'Confirmar todas', confirmClass: 'warning',
        onConfirm: async () => { for (const a of sug) await confirmarVinculoErpComPedido(a.e.id, a.pedido); toast(`✓ ${sug.length} vínculo(s) confirmado(s).`); }
    });
}

// =====================================================================================================
// 2.80.0 — A Retroativa em 3 abas: Pedido e vínculos · XML × ERP · Itens.
// A aba XML × ERP compara, NF por NF, o que o XML diz com o que foi lançado no ERP: valor total, parcelas (número, vencimento e valor de cada uma),
// CNPJ e itens (quantidade e valor unitário, já com o fator de conversão aplicado ao item do XML). Só lê dados que o app já carregou.
// =====================================================================================================
let retroCorrigirAberto = '';   // 2.96.85: seletor de SP Data aberto no cartão ("id|k")
let retroSub = 'pedido', retroXmlConferidas = false, retroXmlJust = false, retroXmlLimite = 40;
let _xeCache = { sig: '', dados: null };
function retroAbasHtml() {
    const n = (typeof xmlErpContagem === 'function') ? xmlErpContagem() : 0;
    const b = (id, t, extra) => `<button type="button" class="xml-filtro-btn${retroSub === id ? ' active' : ''}" onclick="mudarSubRetro('${id}')">${t}${extra || ''}</button>`;
    // 2.96.109: o relatório do ERP é o que alimenta esta auditoria — o botão de subir fica aqui (antes ficava no "+" do Repasse de NF)
    const importar = `<div class="actions-row" style="margin:0 0 10px"><button type="button" class="actions-button is-neutral" id="retro-importar-erp" onclick="switchToScreen('screen-import','Importar relatório (ERP)')"><span class="icon-wrapper"><i class="fa-solid fa-file-import"></i></span> Importar relatório (ERP)</button></div>`;
    return importar + `<div class="xml-filtro-toggle" style="margin-bottom:10px">${b('pedido', 'Pedido e vínculos')}${b('xmlerp', 'XML × ERP', n ? `<span class="central-aba-n">${n}</span>` : '')}${b('itens', 'Itens')}</div>`;
}
function mudarSubRetro(s) {
    if (s === retroSub) return;
    retroSub = s; retroLimite = 60; retroXmlLimite = 40;
    retroFiltro = 'todas';
    renderAuditoriaRetroativa();
}
function irParaRetroXmlErp() { retroSub = 'xmlerp'; retroXmlConferidas = false; retroXmlJust = false; switchToScreen('screen-auditoria-central', 'Auditoria'); if (typeof prepararAuditoriaUnificada === 'function') prepararAuditoriaUnificada('retro'); }
function xeFmt(v) { return (v == null || !Number.isFinite(Number(v))) ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function xeData(s) { s = String(s || '').trim(); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : s.slice(0, 10); }
function xeHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); }
function xeAssinatura() {
    const mx = (l, ...ks) => (l || []).reduce((m, x) => { for (const k of ks) { const v = x && x[k]; if (v && String(v) > m) m = String(v); } return m; }, '');
    return [(listaNfsProcessadas || []).length, (listaEntradasErp || []).length, mx(listaNfsProcessadas, 'processadoEm', 'atualizadoEm'), mx(listaEntradasErp, 'atualizadoEm'), (listaEntradasErp || []).filter(e => e.xmlErpConferido).length, xeHash((listaNfsProcessadas || []).map(n => (n.itens || []).map(i => i.codigoSpData || '').join(',')).join(';'))].join('|');   // 2.96.85: corrigir o SP Data de um item invalida o cálculo
}
// 2.96.34: função pura (testável). itensDif = [{ par, dif: ERP − XML }]; totais = totais da NF no XML (vIPI, vST, vOutro, vSeg, vDesc).
function xeJustificarItens(itensDif, tt) {
    if (!itensDif || !itensDif.length || !itensDif.every(i => i.par)) return { explicada: false, texto: '' };
    const num = k => { const v = parseFloat(String(tt && tt[k] != null ? tt[k] : '0').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
    const comp = [['IPI', num('vIPI')], ['ICMS ST', num('vST')], ['frete', num('vFrete')], ['outras despesas', num('vOutro')], ['seguro', num('vSeg')]].filter(c => c[1] > 0.004);   // 2.96.88: frete também
    const desc = num('vDesc'), ajuste = comp.reduce((m, c) => m + c[1], 0) - desc;
    const soma = itensDif.reduce((m, i) => m + i.dif, 0);
    if (Math.abs(ajuste) <= 0.004 || Math.abs(soma - ajuste) > 0.015) return { explicada: false, texto: '' };
    const nomes = comp.map(c => `${c[0]} ${xeFmt(c[1])}`).concat(desc > 0.004 ? [`desconto ${xeFmt(desc)}`] : []);
    const alvo = comp.some(c => c[0] === 'IPI') ? 'IPI' : 'esses valores';
    return { explicada: true, texto: ajuste > 0 ? `Justificada: ${nomes.join(' + ')} (destacado na NF) somado no ERP — o SP Data não tem campo de ${alvo}.` : `Justificada: ${nomes.join(' − ')} (destacado na NF) abatido no ERP — o SP Data não tem campo de desconto.` };
}
// 2.96.88: itens IGUAIS no XML e no ERP, e só o total diferente: se (vNF do XML − total do ERP) for EXATAMENTE IPI + ST + frete + outras despesas + seguro − desconto
// destacados na NF, a diferença é justificada (ex.: MEDICAL HOSP 13651: produtos 8,10 + frete 0,86 = 8,96; ERP 8,10). Função pura, testável. // leandromendonssa
function xeJustificarTotal(difXmlMenosErp, tt) {
    const num = k => { const v = parseFloat(String(tt && tt[k] != null ? tt[k] : '0').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
    const comp = [['IPI', num('vIPI')], ['ICMS ST', num('vST')], ['frete', num('vFrete')], ['outras despesas', num('vOutro')], ['seguro', num('vSeg')]].filter(c => c[1] > 0.004);
    const desc = num('vDesc'), ajuste = comp.reduce((m, c) => m + c[1], 0) - desc;
    if (Math.abs(ajuste) <= 0.004 || Math.abs(difXmlMenosErp - ajuste) > 0.015) return { explicada: false, texto: '' };
    const nomes = comp.map(c => `${c[0]} ${xeFmt(c[1])}`).concat(desc > 0.004 ? [`desconto ${xeFmt(desc)}`] : []);
    return { explicada: true, totalJustificado: true, texto: ajuste > 0 ? `Justificada: ${nomes.join(' + ')} (destacado na NF) não entra no total lançado no ERP.` : `Justificada: ${nomes.join(' − ')} (destacado na NF) já abatido no total do ERP.` };
}
// 2.96.77: vários LOTES do mesmo item (o SP Data conta cada lote como uma linha) somam antes de comparar: mesmo código SP Data + mesmo produto
// (ERP: mesmo nome; XML: mesmo cProd). Produtos diferentes ligados ao mesmo código NÃO se somam (é associação suspeita). // leandromendonssa
function xeSomarLotes(itens, chaveProduto, totalDe) {
    const mapa = new Map(), saida = [];
    itens.forEach(x => {
        if (!x.codigoSpData) { saida.push(x); return; }
        const k = x.codigoSpData + '|' + chaveProduto(x);
        if (!mapa.has(k)) { const base = { ...x, _linhas: 1, _idxs: [x._idx], valorTotal: totalDe(x) }; mapa.set(k, base); saida.push(base); return; }
        const b = mapa.get(k);
        b._idxs.push(x._idx); b._linhas++; b.quantidade = Number(b.quantidade) + Number(x.quantidade); b.valorTotal = Number(b.valorTotal) + totalDe(x);
        b.valorUnitario = b.quantidade ? b.valorTotal / b.quantidade : b.valorUnitario;
    });
    return saida;
}
// Tolerância de arredondamento: o preço unitário do ERP vem com 2 casas (erro de até meio centavo por unidade).
function xeTolArredondamento(qtd) { return 0.005 * Math.abs(Number(qtd) || 0) + 0.01; }
// Pistas de nome para "associação errada": medidas/dimensões/concentrações (75X75, 250ML, 50G) que existem num lado e não no outro.
function xeTokensMedida(nome) {
    const t = String(nome || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/,/g, '.');
    return new Set((t.match(/\d+(?:\.\d+)?(?:\s?X\s?\d+(?:\.\d+)?)+|\d+(?:\.\d+)?\s?(?:ML|MG|MCG|G|KG|L|CM|MM|UI|%)\b/g) || []).map(x => x.replace(/\s+/g, '')));
}
function xeMedidasDiferem(nomeA, nomeB) {
    const a = xeTokensMedida(nomeA), b = xeTokensMedida(nomeB);
    if (!a.size || !b.size) return false;
    const soA = [...a].filter(x => !b.has(x)), soB = [...b].filter(x => !a.has(x));
    return soA.length > 0 && soB.length > 0;
}
// Compara o par XML + ERP de cada NF. Devolve { todos: [achados com divergência], comparadas }.
function analiseXmlErp() {
    const sig = xeAssinatura();
    if (_xeCache.sig === sig && _xeCache.dados) return _xeCache.dados;
    const todos = []; let comparadas = 0;
    let itensCtrl = []; try { itensCtrl = montarControleNfs(); } catch (e) { console.warn('XML × ERP', e); }
    itensCtrl.forEach(it => {
        if (it.tipo !== 'nf' || !it.nf || !it.erp) return;
        const nf = it.nf, erp = it.erp; comparadas++;
        const linhas = [], itensDif = [];
        const L = (grupo, campo, a, b, dif) => linhas.push({ grupo, campo, a: String(a), b: String(b), dif: !!dif });
        // valor total
        const pErp = Array.isArray(erp.parcelas) ? erp.parcelas : [];
        const totErp = pErp.length ? pErp.reduce((s, p) => s + (Number(p.valor) || 0), 0) : (erp.financeiro && erp.financeiro.totalNota != null ? Number(erp.financeiro.totalNota) : (typeof valorNfNumerico === 'function' ? valorNfNumerico(erp.valor) : null));
        const totXml = typeof valorNfNumerico === 'function' ? valorNfNumerico(nf.valorTotal) : Number(nf.valorTotal);
        if (totErp != null && totXml != null && Number.isFinite(totErp) && Number.isFinite(totXml)) L('resumo', 'Valor total', xeFmt(totErp), xeFmt(totXml), Math.abs(totErp - totXml) > 0.05);
        // parcelas (todas, não só a primeira)
        const dups = (nf.xmlDados && nf.xmlDados.cobranca && Array.isArray(nf.xmlDados.cobranca.duplicatas)) ? nf.xmlDados.cobranca.duplicatas : [];
        const pXml = dups.length ? dups.map(d => ({ data: xeData(d.dVenc), valor: parseFloat(String(d.vDup || '').replace(',', '.')) }))
            : (Array.isArray(nf.vencimentos) ? nf.vencimentos.map(v => ({ data: xeData(v), valor: NaN })) : []);
        if (pErp.length && pXml.length) {
            L('resumo', 'Nº de parcelas', pErp.length, pXml.length, pErp.length !== pXml.length);
            for (let i = 0; i < Math.max(pErp.length, pXml.length); i++) {
                const e = pErp[i], x = pXml[i];
                const dataDif = !e || !x || xeData(e.data) !== x.data;
                const valDif = e && x && Number.isFinite(x.valor) && Math.abs((Number(e.valor) || 0) - x.valor) > 0.05;
                L('parcela', `Parcela ${i + 1}`, e ? `${xeData(e.data)}\n${xeFmt(e.valor)}` : '—', x ? `${x.data}${Number.isFinite(x.valor) ? '\n' + xeFmt(x.valor) : ''}` : '—', dataDif || valDif);
            }
        }
        // CNPJ
        const ce = String(erp.cnpjFornecedor || '').replace(/\D/g, ''), cx = String(nf.cnpjFornecedor || '').replace(/\D/g, '');
        if (ce && cx && ce !== cx) L('resumo', ce.slice(0, 8) === cx.slice(0, 8) ? 'CNPJ (mesma raiz: matriz/filial)' : 'CNPJ', ce, cx, true);
        // itens (2.80.1): 1) liga pelo código SP Data; 2) o que sobra casa pelo valor total (qtd × unit.) e, em empate, pelas palavras do nome;
        // só vira divergência o que não casa de jeito nenhum. Casados com valor igual não aparecem (podem ter código ou unidade diferentes).
        const _tE = y => { const v = Number(y.valorTotal); return (Number.isFinite(v) && v > 0) ? v : Number(y.quantidade) * Number(y.valorUnitario); };
        const _tX = x => { const v = Number(x.valorTotal); return (Number.isFinite(v) && v > 0) ? v : Number(x.quantidade) * Number(x.valorUnitario); };
        const itE = xeSomarLotes((erp.itens || []).map(x => ({ ...x })), y => xeNormTxt(y.nome), _tE).map(x => ({ ...x, _u: false }));
        const itX = xeSomarLotes(xeSomarLotes((nf.itens || []).map((x, k) => ({ ...x, _idx: k })), x => String(x.cProd || xeNormTxt(x.xProd || x.nome)), _tX), x => xeNormTxt(x.xProd || x.nome), _tX).map(x => ({ ...x, _u: false, _fator: Number(x.fatorAplicado) || 1 }));
        // 2.96.80: marcas/nomes diferentes ligados ao MESMO código SP Data (Emenalli 24174: luva Medix 5000 + Descarpack 1000; Diskmed 813145: eletrodo 550 + 450):
        // se a soma deles fecha com o item do ERP daquele código, é uma entrada só. Se NÃO fecha, continuam separados (aí vale a suspeita de associação errada).
        { const grupos = {}; itX.forEach(x => { if (x.codigoSpData) (grupos[x.codigoSpData] = grupos[x.codigoSpData] || []).push(x); });
          Object.keys(grupos).forEach(cod => {
            const g = grupos[cod]; if (g.length < 2) return;
            const e = itE.find(y => String(y.codigoSpData) === cod); if (!e) return;   // 2.96.81: a chave do objeto é texto; o código no ERP pode ser número
            const soma = g.reduce((m, x) => m + _tX(x), 0);
            if (Math.abs(_tE(e) - soma) > Math.max(0.05, xeTolArredondamento(e.quantidade))) return;   // 2.96.82: o preço do ERP tem 2 casas, então o total pode diferir uns centavos (Emenalli 24174: R$ 0,20) e depois vira "arredondamento"
            const base = { ...g[0], nome: g.map(x => x.nome || x.xProd).filter(Boolean).join(' + ').slice(0, 80), quantidade: g.reduce((m, x) => m + Number(x.quantidade), 0), valorTotal: soma, _linhas: g.reduce((m, x) => m + (x._linhas || 1), 0), _idxs: g.flatMap(x => x._idxs || []) };
            base.valorUnitario = base.quantidade ? soma / base.quantidade : base.valorUnitario;
            const pos = itX.indexOf(g[0]); g.forEach(x => itX.splice(itX.indexOf(x), 1)); itX.splice(Math.min(pos, itX.length), 0, base);
          }); }
        const codigosVariosProdutosX = new Set(); { const c = {}; itX.forEach(x => { if (x.codigoSpData) (c[x.codigoSpData] = c[x.codigoSpData] || []).push(x); }); Object.keys(c).forEach(k => { if (c[k].length > 1) codigosVariosProdutosX.add(k); }); }
        const nomeIt = x => String(x.nome || x.xProd || x.descricao || x.codigoSpData || 'Item').slice(0, 60);
        // 2.80.2: usa o TOTAL real de cada lado (coluna do relatório / vProd do XML). O preço unitário do relatório vem com 2 casas
        // (0,93 pode ser 0,925), então multiplicar qtd × unit. errava centavos × quantidade (600 × 0,93 = 558 em vez de 555).
        const totalX = x => { const v = Number(x.valorTotal); return (Number.isFinite(v) && v > 0) ? v : Number(x.quantidade) * Number(x.valorUnitario); };
        const totalE = y => { const v = Number(y.valorTotal); return (Number.isFinite(v) && v > 0) ? v : Number(y.quantidade) * Number(y.valorUnitario); };
        // tolerância só de centavos: o total já é exato até o centavo, então nada de percentual que esconda diferença
        const difTotal = (a, b) => Math.abs(a - b) > 0.05;
        const origem = x => x._fator !== 1 ? ` (XML ${numeroLimpo(Number(x.quantidade) / x._fator)} × fator ${numeroLimpo(x._fator)})` : '';
        const descE = y => `${numeroLimpo(Number(y.quantidade))} × ${xeFmt(Number(y.valorUnitario))} = ${xeFmt(totalE(y))}${y._linhas > 1 ? ' (soma de ' + y._linhas + ' lotes)' : ''}`;   // total real do relatório
        const descX = x => `${numeroLimpo(Number(x.quantidade))} × ${xeFmt(Number(x.valorUnitario))} = ${xeFmt(totalX(x))}${origem(x)}${x._linhas > 1 ? ' (soma de ' + x._linhas + ' linhas)' : ''}`;
        const palavras = s => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Z0-9]+/).filter(q => q.length >= 4);
        const pares = [];
        let semLigacao = 0;
        itX.forEach(x => {
            if (!x.codigoSpData) return;
            const e = itE.find(y => !y._u && y.codigoSpData === x.codigoSpData);
            if (!e) return;
            e._u = true; x._u = true;
            if (difTotal(totalE(e), totalX(x))) {
                const dif = totalE(e) - totalX(x), item = { nome: nomeIt(x), a: descE(e), b: descX(x), par: true, dif };
                // 2.96.77: associação SP Data suspeita (NÃO é erro de lançamento no ERP): o valor deste item do XML bate com OUTRO item do ERP,
                // as medidas do nome diferem, ou há vários produtos do XML ligados ao mesmo código. Só sinaliza; nada é gravado.
                const outro = itE.find(y => !y._u && y !== e && !difTotal(totalE(y), totalX(x)));
                if (outro) { outro._u = true; item.assoc = `O valor deste item do XML bate com «${nomeIt(outro)}» do ERP (código ${outro.codigoSpData}): provável associação SP Data errada (o XML está ligado ao código ${x.codigoSpData}), não erro de lançamento.`; }
                else if (codigosVariosProdutosX.has(x.codigoSpData)) item.assoc = `Há mais de um produto do XML ligado ao mesmo código SP Data (${x.codigoSpData}): provável associação errada, não erro de lançamento.`;
                else if (xeMedidasDiferem(nomeIt(x), nomeIt(e))) item.assoc = `As medidas do produto do XML e do item do ERP são diferentes (${nomeIt(x)} × ${nomeIt(e)}): provável associação SP Data errada, não erro de lançamento.`;
                else if (Math.abs(dif) <= xeTolArredondamento(x.quantidade)) { item.arredondamento = true; item.justificativa = 'Arredondamento do preço unitário (o ERP guarda 2 casas): diferença de centavos.'; }
                if (item.assoc && x._idxs && x._idxs.length === 1 && x._idxs[0] != null) item.corrigir = { nfId: nf.id, idx: x._idxs[0], de: x.codigoSpData, para: outro ? outro.codigoSpData : null, xProd: nomeIt(x) };   // 2.96.85
                itensDif.push(item);
            }
        });
        itX.filter(x => !x._u).forEach(x => {
            const cands = itE.filter(y => !y._u && !difTotal(totalE(y), totalX(x)));
            if (!cands.length) return;
            const pX = palavras(nomeIt(x));
            const score = y => palavras(nomeIt(y)).filter(q => pX.includes(q)).length;
            const e = cands.slice().sort((a, b) => score(b) - score(a))[0];
            e._u = true; x._u = true;
            pares.push({ nome: nomeIt(x), erpNome: nomeIt(e), a: descE(e), b: descX(x) });
        });
        itX.filter(x => !x._u).forEach(x => {
            if (!x.codigoSpData) { semLigacao++; return; }
            itensDif.push({ nome: nomeIt(x), a: '— (não está no ERP)', b: descX(x) });
        });
        itE.filter(y => !y._u).forEach(y => itensDif.push({ nome: nomeIt(y), a: descE(y), b: '— (não está no XML)' }));

        // 2.96.34: o SP Data não tem campo de IPI/desconto, então quem lança no ERP soma o IPI (ou abate o desconto) em UM produto à escolha.
        // Se a soma das diferenças dos itens for EXATAMENTE o IPI + ST + outras despesas + seguro − desconto destacados na NF, a diferença é justificada
        // (continua aparecendo, mas não conta como divergência a resolver). Qualquer outra diferença segue como divergência. 2.96.88: o frete entra na conta. — leandromendonssa
        let just = xeJustificarItens(itensDif, (nf.xmlDados && nf.xmlDados.totais) || {});
        // 2.96.77: só centavos de arredondamento: itens dentro da tolerância e (se houver) o valor total dentro da soma delas. Continua aparecendo em "Justificadas".
        if (!just.explicada) {
            const difLin = linhas.filter(l => l.dif);
            const tolTot = itensDif.reduce((m, i) => m + (i.arredondamento ? xeTolArredondamento(0) + Math.abs(i.dif) : 0), 0);
            const totalLinha = difLin.find(l => l.campo === 'Valor total');
            const soTotal = difLin.length === difLin.filter(l => l.campo === 'Valor total').length;
            const qtdTot = itE.reduce((m, y) => m + Math.abs(Number(y.quantidade) || 0), 0);
            const difTot = (totErp != null && totXml != null) ? Math.abs(totErp - totXml) : 0;
            const itensOk = itensDif.every(i => i.arredondamento);
            if (soTotal && itensOk && (itensDif.length || totalLinha) && (!totalLinha || difTot <= Math.max(tolTot, xeTolArredondamento(qtdTot))))
                just = { explicada: true, texto: 'Justificada: só centavos de arredondamento do preço unitário (o ERP guarda o unitário com 2 casas).' };
        }
        if (!just.explicada && !itensDif.length && totErp != null && totXml != null) {   // 2.96.88: itens iguais, só o total difere
            const difL = linhas.filter(l => l.dif);
            if (difL.length && difL.every(l => l.campo === 'Valor total')) just = xeJustificarTotal(totXml - totErp, (nf.xmlDados && nf.xmlDados.totais) || {});
        }
        const explicada = just.explicada, motivoExpl = just.texto;
        if (explicada) itensDif.forEach(i => { i.justificativa = motivoExpl; });
        if (!(linhas.some(l => l.dif) || itensDif.length)) return;
        const assin = xeHash(JSON.stringify([linhas.filter(l => l.dif), itensDif]));
        todos.push({ explicada: explicada && (!linhas.some(l => l.dif) || just.totalJustificado || /arredondamento/.test(motivoExpl)), motivoExpl, id: erp.id, nfId: nf.id, nfNum: it.numeroNf, forn: it.nomeFornecedor || erp.fornecedorNomeRelatorio || '', usuario: nomeUsuarioExibido(erp.usuarioConsolidacao) || '', pedido: String(nf.pedido || ''), emissao: xeData(nf.emissao || ''), dataErp: String(erp.data || ''), linhas, itensDif, semLigacao, pares, assin, conferida: erp.xmlErpConferido === assin });
    });
    const dados = { todos, comparadas };
    _xeCache = { sig, dados };
    return dados;
}
function xmlErpContagem() { try { return analiseXmlErp().todos.filter(a => !a.conferida && !a.explicada).length; } catch (e) { return 0; } }
function xeCelulas(l) {
    const st = 'padding:5px 8px;border-radius:8px;word-break:break-word;white-space:pre-line;' + (l.dif ? 'background:color-mix(in srgb,#e0a100 22%,transparent)' : 'background:rgba(0,0,0,.035)');
    return `<span class="xml-item-meta" style="align-self:center">${escRel(l.campo)}</span><span style="${st}">${escRel(l.a)}</span><span style="${st}">${escRel(l.b)}</span>`;
}
// 2.96.75: agrupamento por CAUSA (fornecedor + produto + causa). O mesmo problema repetido NF a NF vira um cartão só, com as NFs listadas.
// Funções puras (testáveis). Nada é gravado aqui. // leandromendonssa
const XE_ROTULOS_CAUSA = {
    centavos: 'Centavos de arredondamento (preço unitário ou fator)',
    valor_item: 'Valor do item diferente entre ERP e XML',
    so_xml: 'Item do XML que não casou com o ERP (nome ou código diferente)',
    so_erp: 'Item do ERP que não casou com o XML (nome ou código diferente)',
    valor_total: 'Valor total da NF diferente',
    parcela: 'Parcelas diferentes (número, vencimento ou valor)',
    cnpj: 'CNPJ diferente entre ERP e XML',
    assoc: 'Possível associação SP Data errada (não é erro de lançamento no ERP)'
};
function xeNormTxt(t) { return String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim(); }
function xeCausaItem(i) {
    if (i.assoc) return 'assoc';
    if (i.arredondamento) return 'centavos';
    if (String(i.a || '').indexOf('não está no ERP') >= 0) return 'so_xml';
    if (String(i.b || '').indexOf('não está no XML') >= 0) return 'so_erp';
    return (i.par && Math.abs(Number(i.dif) || 0) <= 0.5) ? 'centavos' : 'valor_item';
}
// Causas de UMA NF: [{ causa, produto }] sem repetição.
function xeCausasDaNf(a) {
    const v = new Map();
    (a.linhas || []).filter(l => l.dif).forEach(l => {
        const c = l.grupo === 'parcela' || l.campo === 'Nº de parcelas' ? 'parcela' : (l.campo === 'Valor total' ? 'valor_total' : 'cnpj');
        v.set(c + '|', { causa: c, produto: '' });
    });
    (a.itensDif || []).forEach(i => { const c = xeCausaItem(i), p = xeNormTxt(i.nome); v.set(c + '|' + p, { causa: c, produto: p, nomeProduto: i.nome, exemplo: i }); });
    return [...v.values()];
}
// Junta as NFs pendentes em grupos { forn, causa, rotulo, produto, nfs:[{id, nfNum, exclusiva}] }. "exclusiva" = todas as diferenças da NF estão neste grupo.
function agruparXmlErpPorCausa(lista) {
    const grupos = new Map();
    lista.forEach(a => {
        const causas = xeCausasDaNf(a);
        causas.forEach(c => {
            const k = xeNormTxt(a.forn) + '#' + c.causa + '#' + c.produto;
            if (!grupos.has(k)) grupos.set(k, { forn: a.forn, causa: c.causa, rotulo: XE_ROTULOS_CAUSA[c.causa] || c.causa, produto: c.nomeProduto || '', exemplo: c.exemplo || null, nfs: [] });
            grupos.get(k).nfs.push({ id: a.id, nfNum: a.nfNum, data: a.emissao || a.dataErp || '', exclusiva: causas.length === 1 });
        });
    });
    return [...grupos.values()].sort((x, y) => (y.nfs.length - x.nfs.length) || String(x.forn).localeCompare(String(y.forn)));
}
// 2.96.76: só vira cartão de causa o que se repete (2+ NFs). NF cujas causas são todas únicas aparece UMA vez, como cartão da NF (sem espalhar em vários cartões).
function dividirGruposXmlErp(pend) {
    const todos = agruparXmlErpPorCausa(pend);
    const grupos = todos.filter(g => g.nfs.length >= 2);
    const emGrupo = new Set(); grupos.forEach(g => g.nfs.forEach(n => emGrupo.add(n.id)));
    const comUnica = new Set(); todos.filter(g => g.nfs.length < 2).forEach(g => g.nfs.forEach(n => comUnica.add(n.id)));
    return { grupos, avulsas: pend.filter(a => comUnica.has(a.id)), emGrupo };
}
let retroXmlAgrupar = true;
function retroXmlModo(g) { retroXmlAgrupar = !!g; retroXmlLimite = 40; renderAuditoriaRetroativa(); }
// Marca como conferidas (mesma marca por NF de sempre) só as NFs do grupo cuja ÚNICA causa é esta: assim nada fica escondido.
async function xmlErpConferirGrupo(chaveGrupo) {
    const d = analiseXmlErp();
    const g = agruparXmlErpPorCausa(d.todos.filter(a => !a.conferida && !a.explicada)).find(x => xeNormTxt(x.forn) + '#' + x.causa + '#' + xeNormTxt(x.produto) === chaveGrupo);
    if (!g) return;
    const ids = g.nfs.filter(n => n.exclusiva).map(n => n.id);
    if (!ids.length) { toast('Nenhuma NF deste grupo tem só esta causa: confira uma a uma.'); return; }
    try {
        const batch = firestore.batch(), agora = new Date().toISOString();
        ids.forEach(id => { const a = d.todos.find(x => x.id === id); if (a) batch.update(entradasErpCollection.doc(id), { xmlErpConferido: a.assin, xmlErpConferidoEm: agora }); });
        await batch.commit();
        toast(`✓ ${ids.length} NF(s) marcada(s) como conferida(s).`);
    } catch (e) { console.error('conferir grupo XML × ERP', e); toast('✕ Não consegui salvar agora.'); }
}
function htmlRetroXmlErpAgrupado(pend) {
    const { grupos, avulsas } = dividirGruposXmlErp(pend);
    if (!grupos.length && !avulsas.length) return '<div class="empty-state">✓ Nenhuma divergência entre XML e ERP.</div>';
    const cartoes = grupos.slice(0, retroXmlLimite).map(g => {
        const chave = xeNormTxt(g.forn) + '#' + g.causa + '#' + xeNormTxt(g.produto);
        const excl = g.nfs.filter(n => n.exclusiva).length;
        const ex = g.exemplo ? `<div class="xml-item-meta" style="margin-top:6px">Exemplo: ERP ${escRel(g.exemplo.a)} × XML ${escRel(g.exemplo.b)}</div>` : '';
        const nfs = g.nfs.map(n => `<button type="button" class="central-status-toggle" onclick="abrirEditorNf('${escRel(n.id).replace(/'/g, '')}')">NF ${escRel(n.nfNum)}${n.data ? ' · ' + escRel(String(n.data).slice(0, 5)) : ''}</button>`).join(' ');
        return `<div class="ctl-card">
            <div class="ctl-top"><div class="ctl-av">${avatarFornConteudo(g.forn)}</div>
                <div class="ctl-nm"><b>${escRel(g.forn || '(sem fornecedor)')}</b><small>${escRel(g.rotulo)}${g.produto ? ' · ' + escRel(g.produto) : ''}</small></div>
                <span class="ctl-st">${g.nfs.length} NF${g.nfs.length === 1 ? '' : 's'}</span></div>
            ${ex}<div class="xml-item-acao" style="margin-top:8px;flex-wrap:wrap">${nfs}</div>
            ${excl ? `<div class="xml-item-acao" style="margin-top:8px"><button type="button" class="central-status-toggle" onclick="xmlErpConferirGrupo('${escRel(chave).replace(/'/g, '&#39;')}')">${excl === 1 ? 'Conferir a 1 que só tem esta causa' : 'Conferir as ' + excl + ' que só têm esta causa'}</button></div>` : ''}
        </div>`;
    }).join('');
    const titulo = t => `<div class="xml-item-meta" style="margin:12px 0 6px"><strong>${t}</strong></div>`;
    return (grupos.length ? titulo('Mesma causa em 2 ou mais NFs') + cartoes : '') + (avulsas.length ? titulo(`Casos sem repetição (${avulsas.length} NF${avulsas.length === 1 ? '' : 's'})`) + htmlRetroXmlErpNfs(avulsas) : '') + (grupos.length > retroXmlLimite ? `<div class="nfe-acoes"><button type="button" class="central-status-toggle" onclick="retroXmlLimite += 40; renderAuditoriaRetroativa()">Mostrar mais (${grupos.length - retroXmlLimite})</button></div>` : '');
}
function htmlRetroXmlErpNfs(lista) {
    return lista.map(a => {
        const resumoL = a.linhas.filter(l => l.grupo === 'resumo'), parc = a.linhas.filter(l => l.grupo === 'parcela');
        const grade = rows => `<div style="display:grid;grid-template-columns:auto 1fr 1fr;gap:4px 8px;margin-top:8px;font-size:var(--fs-aux)"><span></span><span class="xml-item-meta"><b>ERP</b></span><span class="xml-item-meta"><b>XML</b></span>${rows.map(xeCelulas).join('')}</div>`;
        const itens = a.itensDif.length ? `<details class="retro-det" open><summary>Itens com diferença (${a.itensDif.length})</summary>${a.itensDif.map(i => `<div class="retro-linha" style="display:block"><b style="font-size:var(--fs-aux)">${escRel(i.nome)}</b>${i.justificativa ? `<div class="xml-item-meta" style="margin-top:4px">${escRel(i.justificativa)}</div>` : ''}${i.assoc ? `<div class="xml-item-meta" style="margin-top:4px"><b>Possível associação errada.</b> ${escRel(i.assoc)}</div>${htmlRetroCorrigir(a, i, a.itensDif.indexOf(i))}` : ''}${grade([{ campo: 'Qtd × unit.', a: i.a, b: i.b, dif: true }])}</div>`).join('')}</details>` : '';
        const nDif = a.linhas.filter(l => l.dif).length + a.itensDif.length;
        const id = escRel(a.id).replace(/'/g, '');
        return `<div class="ctl-card">
            <div class="ctl-top"><div class="ctl-av">${avatarFornConteudo(a.forn)}</div>
                <div class="ctl-nm"><b>${escRel(a.forn || '(sem fornecedor)')}</b><small>NF ${escRel(a.nfNum)} · ${a.pedido ? 'Pedido ' + escRel(a.pedido) : 'sem pedido'}${a.emissao ? ' · emissão ' + escRel(a.emissao) : ''}${a.dataErp ? ' · ERP ' + escRel(a.dataErp) : ''}${a.usuario ? ' · lançada no ERP por ' + escRel(a.usuario) : ''}</small></div>
                <span class="ctl-st ${(a.conferida || a.explicada) ? 'ok' : ''}">${a.conferida ? 'Conferida' : (a.explicada ? 'Justificada' : nDif + ' diferença' + (nDif === 1 ? '' : 's'))}</span></div>
            ${resumoL.length ? grade(resumoL) : ''}${parc.length ? `<details class="retro-det" ${parc.some(l => l.dif) ? 'open' : ''}><summary>Parcelas (${parc.length})</summary>${grade(parc)}</details>` : ''}${itens}
            ${a.semLigacao ? `<div class="xml-item-meta" style="margin-top:6px">${a.semLigacao} item(ns) do XML sem ligação ao SP Data: não foram comparados.</div>` : ''}
            ${a.pares.length ? `<div class="xml-item-meta" style="margin-top:6px">${a.pares.length} item(ns) com código ou nome diferente entre ERP e XML, mas mesmo valor total (casados pelo valor): não contam como divergência.</div>` : ''}
            <div class="ctl-bar" style="grid-template-columns:repeat(3,1fr)">
                <button type="button" onclick="abrirEditorNf('${id}')">${ICONES_CTRL.ed}<span>Abrir NF</span></button>
                <button type="button" onclick="xmlErpConferir('${id}', ${a.conferida ? 'false' : 'true'})">${ICONES_CTRL.fin}<span>${a.conferida ? 'Reabrir' : 'Conferida'}</span></button>
                <button type="button" onclick="relatarXmlErp('${id}')">${ICONES_CTRL.dvg}<span>Divergência</span></button></div>
        </div>`;
    }).join('');
}
function htmlRetroXmlErp() {
    let d; try { d = analiseXmlErp(); } catch (e) { console.error('XML × ERP', e); return '<div class="xml-item-meta">Não consegui comparar agora. Os dados podem estar carregando; tente de novo.</div>'; }
    const pend = d.todos.filter(a => !a.conferida && !a.explicada), conf = d.todos.filter(a => a.conferida), just = d.todos.filter(a => !a.conferida && a.explicada);
    const lista = retroXmlJust ? just : (retroXmlConferidas ? conf : pend);
    const resumo = `<div class="card"><div class="xml-item-meta"><strong>XML × ERP da mesma NF</strong></div>
        <div class="retro-grade"><div><b>${d.comparadas}</b><span>NFs com XML e ERP</span></div><div><b>${pend.length}</b><span>com divergência</span></div><div><b>${just.length}</b><span>justificadas</span></div><div><b>${conf.length}</b><span>conferidas</span></div></div>
        <div class="xml-item-meta">Compara valor total, parcelas (número, vencimento e valor de cada uma), CNPJ e itens (quantidade e valor unitário, já com o fator de conversão do item). Em amarelo está o que difere. Justificada é a diferença que o app explica sozinho pelo IPI, desconto ou outras despesas da NF (conta exata, até o centavo). Marque como conferida a NF que você já verificou: ela só volta se algum dado mudar.</div></div>`;
    const chips = `<div class="retro-chips"><button type="button" class="retro-chip${(retroXmlConferidas || retroXmlJust) ? '' : ' on'}" onclick="retroXmlVer(false)">Com divergência (${pend.length})</button><button type="button" class="retro-chip${retroXmlJust ? ' on' : ''}" onclick="retroXmlVerJust()">Justificadas (${just.length})</button><button type="button" class="retro-chip${retroXmlConferidas ? ' on' : ''}" onclick="retroXmlVer(true)">Conferidas (${conf.length})</button></div>`;
    const verAgrupado = retroXmlAgrupar && !retroXmlJust && !retroXmlConferidas;
    const modo = (!retroXmlJust && !retroXmlConferidas) ? `<div class="retro-chips"><button type="button" class="retro-chip${retroXmlAgrupar ? ' on' : ''}" onclick="retroXmlModo(true)">Por causa (${(() => { const d = dividirGruposXmlErp(pend); return d.grupos.length + ' grupo' + (d.grupos.length === 1 ? '' : 's') + (d.avulsas.length ? ' + ' + d.avulsas.length + ' avulsa' + (d.avulsas.length === 1 ? '' : 's') : ''); })()})</button><button type="button" class="retro-chip${retroXmlAgrupar ? '' : ' on'}" onclick="retroXmlModo(false)">NF a NF (${pend.length})</button></div>` : '';
    if (verAgrupado) return resumo + chips + modo + htmlRetroXmlErpAgrupado(pend);
    const cards = htmlRetroXmlErpNfs(lista.slice(0, retroXmlLimite));
    return resumo + chips + modo + (cards || `<div class="empty-state">${retroXmlJust ? 'Nenhuma diferença justificada.' : (retroXmlConferidas ? 'Nenhuma NF conferida ainda.' : '✓ Nenhuma divergência entre XML e ERP.')}</div>`)
        + (lista.length > retroXmlLimite ? `<div class="nfe-acoes"><button type="button" class="central-status-toggle" onclick="retroXmlLimite += 40; renderAuditoriaRetroativa()">Mostrar mais (${lista.length - retroXmlLimite})</button></div>` : '');
}
// 2.96.85: botão "Corrigir associação" do cartão. Com sugestão segura (valor bate com outro item do ERP) vai direto à confirmação;
// sem sugestão, abre a busca de produto SP Data no próprio item. Quem grava é corrigirAssociacaoNfItem (js/20). // leandromendonssa
function retroCorrigirItem(erpId, k) {
    const a = analiseXmlErp().todos.find(x => x.id === erpId), i = a && a.itensDif[k], c = i && i.corrigir;
    if (!c) return toast('Para este item, corrija pelo Editor da NF (Abrir NF).');
    if (c.para) return corrigirAssociacaoNfItem(c.nfId, c.idx, c.para, () => renderAuditoriaRetroativa());
    retroCorrigirAberto = retroCorrigirAberto === erpId + '|' + k ? '' : erpId + '|' + k;
    renderAuditoriaRetroativa();
}
function htmlRetroCorrigir(a, i, k) {
    const c = i.corrigir; if (!c) return '';
    const idBruto = String(a.id).replace(/'/g, '');
    const rot = c.para ? `Corrigir associação: usar ${escRel(c.para)}` : (retroCorrigirAberto === a.id + '|' + k ? 'Cancelar' : 'Corrigir associação');
    const seletor = (!c.para && retroCorrigirAberto === a.id + '|' + k)
        ? htmlSeletorBusca('retro-sp-' + a.id + '-' + k, {
            placeholder: 'Buscar produto SP Data por nome ou código…', minimo: 2,
            fonte: texto => buscarSugestoesSpData(texto).map(p => ({ valor: p.codigo, titulo: `${p.codigo} — ${p.nome}`, sub: p.unidade ? 'un. ' + p.unidade : '' })),
            sugestoes: () => buscarSugestoesSpData(c.xProd).slice(0, 8).map(p => ({ valor: p.codigo, titulo: `${p.codigo} — ${p.nome}`, sub: 'sugestão pelo nome do item' })),
            aoEscolher: valor => { retroCorrigirAberto = ''; corrigirAssociacaoNfItem(c.nfId, c.idx, valor, () => renderAuditoriaRetroativa()); }
        }) : '';
    return `<div class="xml-item-acao" style="margin-top:8px"><button type="button" class="central-status-toggle" onclick="event.stopPropagation(); retroCorrigirItem('${idBruto}', ${k})">${rot}</button></div>${seletor}`;
}
function retroXmlVerJust() { retroXmlJust = true; retroXmlConferidas = false; retroXmlLimite = 40; renderAuditoriaRetroativa(); }
function retroXmlVer(conf) { retroXmlJust = false; retroXmlConferidas = !!conf; retroXmlLimite = 40; renderAuditoriaRetroativa(); }
// Marcar como conferida grava só uma assinatura da divergência no documento do ERP (1 escrita): se o dado mudar, a NF volta sozinha.
async function xmlErpConferir(erpId, marcar) {
    const a = analiseXmlErp().todos.find(x => x.id === erpId); if (!a) return;
    try {
        await entradasErpCollection.doc(erpId).update({ xmlErpConferido: marcar ? a.assin : '', xmlErpConferidoEm: marcar ? new Date().toISOString() : '' });
        toast(marcar ? '✓ NF marcada como conferida.' : 'NF reaberta.');
    } catch (e) { console.error('conferir XML × ERP', e); toast('✕ Não consegui salvar agora.'); }
}
// Abre a Nova Auditoria já com a divergência XML × ERP descrita; ao salvar, volta para esta aba.
function relatarXmlErp(erpId) {
    const a = analiseXmlErp().todos.find(x => x.id === erpId); if (!a) return;
    const txt = [`NF ${a.nfNum}: o XML e o lançamento no ERP não conferem.`].concat(
        a.linhas.filter(l => l.dif).map(l => `${l.campo}: ERP ${l.a} × XML ${l.b}`), a.itensDif.map(i => `${i.nome}: ERP ${i.a} × XML ${i.b}`)).join('\n');
    abrirNovaAuditoria();
    const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    if (a.pedido) { set('aud-pedido', a.pedido); try { buscarCotacaoParaAuditoria(); } catch (e) { } }
    set('aud-nf', a.nfNum); set('aud-fornecedor', a.forn);
    divergenciasAuditoria.forEach(d => { d.aberto = false; });
    divergenciasAuditoria.push({ id: ++contadorDivergenciaId, tipo: 'outro', aberto: true, materiais: [], observacao: txt, campos: { observacao: txt } });
    renderDivergenciasAuditoria();
    switchToScreen('screen-auditoria-nova', 'Nova Auditoria');
    toast('Divergência XML × ERP preparada: confira e salve.');
}
window.retroCorrigirItem = retroCorrigirItem; window.retroXmlModo = retroXmlModo; window.xmlErpConferirGrupo = xmlErpConferirGrupo; window.mudarSubRetro = mudarSubRetro; window.irParaRetroXmlErp = irParaRetroXmlErp; window.retroXmlVer = retroXmlVer; window.retroXmlVerJust = retroXmlVerJust; window.xmlErpConferir = xmlErpConferir; window.relatarXmlErp = relatarXmlErp; window.xmlErpContagem = xmlErpContagem; window.analiseXmlErp = analiseXmlErp;

/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/32-auditoria-retroativa.js'] = '2.96.109';
