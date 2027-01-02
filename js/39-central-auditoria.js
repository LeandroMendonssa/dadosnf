// 39-central-auditoria.js — Central de auditoria (2.19.0)
// Uma lista única de ocorrências, UMA por item, vinda de compararFontesPedido (mesma fonte da Central do pedido, da Entrada de NF,
// da Central de notificações e dos relatórios). Aqui você relata, aplica o fator de unidade, exclui (e restaura). Nada é calculado
// por conta própria: o estado vem de estadoOcorrenciaItem (detectada = em aberto · relatada · resolvida · excluída = descartada).

let audFiltro = 'detectada';
let audBusca = '';
let audAbertos = new Set();
let audLimite = 40;

function prepararCentralAuditoria() { audFiltro = 'detectada'; audBusca = ''; audAbertos = new Set(); audLimite = 40; audAba = 'central'; aplicarAbaAuditoria(); renderCentralAuditoria(); }
function renderCentralAuditoriaSeAtiva() { const t = document.getElementById('screen-auditoria-central'); if (t && t.classList.contains('active') && audAba === 'central') renderCentralAuditoria(); }

// 2.45.0: Auditoria e Auditoria Retroativa numa tela só, com abas. Cada aba guarda o seu próprio estado (filtro, busca, itens abertos, rolagem) e nunca se misturam.
let audAba = 'central', _audIniciada = false;
const _audRolagem = { central: 0, retro: 0, pend: 0 };
function aplicarAbaAuditoria() {
    const c = document.getElementById('aud-pane-central'), r = document.getElementById('aud-pane-retro'), pn = document.getElementById('aud-pane-pend'); if (!c || !r) return;
    c.style.display = audAba === 'central' ? '' : 'none'; r.style.display = audAba === 'retro' ? '' : 'none'; if (pn) pn.style.display = audAba === 'pend' ? '' : 'none';   // 2.76.0: aba Pendências (NF pendente / cotação pendente)
    document.querySelectorAll('#aud-abas .xml-filtro-btn').forEach(b => b.classList.toggle('active', b.dataset.aba === audAba));
}
function mudarAbaAuditoria(a) {
    if (a === audAba) return;
    const tela = document.getElementById('screen-auditoria-central');
    if (tela) _audRolagem[audAba] = tela.scrollTop;
    if (audAba === 'pend' && typeof dvcSelSair === 'function' && dvcSelAtivo) dvcSelSair();
    audAba = a; aplicarAbaAuditoria();
    auditoriaRenderAba();
    if (tela) tela.scrollTop = _audRolagem[a] || 0;
}
function prepararAuditoriaUnificada(aba) {
    if (!_audIniciada) { _audIniciada = true; prepararCentralAuditoria(); prepararAuditoriaRetroativa(); }
    if (aba) audAba = aba;
    aplicarAbaAuditoria();
    auditoriaRenderAba();
}
function auditoriaRenderAba() {
    if (typeof dvcModo !== 'undefined') dvcModo = audAba === 'pend' ? 'avulsa' : 'pedido';
    if (audAba === 'retro') renderAuditoriaRetroativa();
    else if (audAba === 'pend') { if (typeof dvcRender === 'function') dvcRender(); }
    else { renderCentralAuditoria(); if (typeof dvcRender === 'function') { const m = dvcModo; dvcModo = 'pedido'; dvcRender(); dvcModo = m; } }   // atualiza só o selo da aba Pendências
}

// Todas as ocorrências (uma por item de cotação com divergência, auditoria ligada ou exclusão).
function listarOcorrenciasAuditoria() {
    const out = [];
    listaCotacoes.forEach(cot => {
        let comp = [];
        try { comp = compararFontesPedido(cot.pedido); } catch (e) { return; }
        comp.forEach(i => {
            const excluida = !!i.descartado;   // 2.96.97: excluir vale também para ocorrência só com auditoria gravada (antes só avisava o toast e o cartão ficava)
            if (!i.divergencias.length && !(i.auditorias || []).length && !excluida) return;
            const forn = (cot.fornecedores || []).find(f => mesmoCnpj(f.cnpj, i.cnpjFornecedor));
            const divs = excluida ? i.divergenciasDescartadas : i.divergencias;
            out.push({
                pedido: String(cot.pedido), codProduto: i.codProduto, nome: i.nome,
                fornecedor: forn ? nomeExibicaoFornecedor(forn.razaoSocial, forn.cnpj) : '',
                nfs: i.nfs || [], divs, estado: excluida ? 'excluida' : i.estado, naoChegou: !excluida && !!i.soNaoChegou, item: i
            });
        });
    });
    const peso = { detectada: 0, naochegou: 1, gerada: 1.5, relatada: 2, resolvida: 3, excluida: 4 };
    out.forEach(o => { o.grupo = o.estado === 'detectada' && o.naoChegou ? 'naochegou' : (o.estado === 'detectada' && (o.item.auditorias || []).length ? 'gerada' : o.estado); });   // 2.96.100: auditoria gerada e ainda não relatada tem grupo próprio
    out.sort((a, b) => (peso[a.grupo] - peso[b.grupo]) || (Number(b.pedido) - Number(a.pedido)) || String(a.fornecedor).localeCompare(String(b.fornecedor)) || String(a.nome).localeCompare(String(b.nome)));
    return out;
}
function textoOcorrenciaAud(o) { return o.divs.map(d => textoDivergenciaNatural(d)).join(' '); }
// 2.96.74: cartão sem divergência calculada agora mas COM auditoria gravada (a diferença foi corrigida, ou só existe o registro):
// em vez de ficar sem texto, mostra o que está registrado (tipo, situação e data) e avisa que o cálculo atual não vê mais a diferença. // leandromendonssa
function textoSemEvidenciaAud(o) {
    const auds = (o.item && o.item.auditorias) || [];
    if (!auds.length) return '';
    const dataBR = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v || ''); };
    const rotSt = { pendente: 'pendente', resolvida: 'resolvida', encerrada: 'encerrada' };
    const partes = [];
    auds.forEach(x => {
        const d = x.d || {}, t = (typeof TIPOS_DIVERGENCIA_AUDITORIA !== 'undefined' && TIPOS_DIVERGENCIA_AUDITORIA[d.tipo]) ? TIPOS_DIVERGENCIA_AUDITORIA[d.tipo].label : (d.tipo || 'ocorrência');
        const h = (d.historico || []).map(k => k.data).filter(Boolean).sort().pop();
        const p = `${t}, ${rotSt[d.status || 'pendente'] || d.status}${h ? ' em ' + dataBR(h) : ''}`;
        if (!partes.includes(p)) partes.push(p);   // 2.96.76: mesma auditoria repetida não repete a frase
    });
    return `Auditoria registrada: ${partes.join('; ')}. A diferença não aparece mais no cálculo atual.`;
}
function sugestaoUnidadeAud(o) {
    const d = o.divs.find(x => x.tipo === 'unidade_diferente' && !x.aplicado);
    return d ? { fator: d.fator, par: d.par } : null;
}
function seloAud(estado, o) {
    if (estado === 'excluida') return '<span class="xml-item-badge neutro">Excluída</span>';
    if (o && o.grupo === 'gerada') return '<span class="xml-item-badge pendente">Gerada, sem relatar</span>';
    const qtd = o ? o.divs.filter(d => !d.aplicado).length : 0;
    return seloEstadoOcorrencia(estado, qtd, o ? o.naoChegou : false);
}
// 2.96.100: resolver direto no cartão da Auditoria. Muda o status da auditoria ligada ao item; em cartão de lote (vários produtos) mexe só no
// produto deste item (resolvidoManual) e o cartão só fecha quando todos os produtos foram tratados. "aberta" = volta a "gerada, não relatada". Histórico só acrescenta. leandromendonssa
async function audMudarStatusItem(pedido, cod, novo) {
    const item = (compararFontesPedido(String(pedido)) || []).find(i => i.codProduto === cod);
    const nota = (listaAnotacoes || []).find(a => String(a.pedido) === String(pedido));
    if (!item || !nota || !(item.auditorias || []).length) return toast('Não achei a auditoria deste item.');
    const ocs = JSON.parse(JSON.stringify(nota.ocorrencias || []));
    const hoje = dataLocalISO(), tipoHist = { resolvida: 'resolucao', encerrada: 'encerramento', relatada: 'relato', aberta: 'reabertura' }[novo];
    item.auditorias.forEach(x => {
        const d = ((ocs[x.ocIdx] || {}).divergencias || [])[x.divIdx]; if (!d) return;
        const mats = materiaisDaDivergencia(d);
        const mat = mats.find(m => (item.codProduto && m.codProduto === item.codProduto) || nomesProdutoCombinam(m.produto || m.produtoPedido || '', item.nome));
        const tratado = m => m.resolvidoPorNf || m.resolvidoAuto || m.resolvidoManual;
        if (!d.historico) d.historico = [];
        if (novo === 'resolvida' || novo === 'encerrada') {
            if (mats.length > 1 && mat) { mat.resolvidoManual = { data: hoje, status: novo }; delete mat.reabertoManual; if (mats.every(tratado)) { d.status = novo; d.historico.push({ tipo: tipoHist, data: hoje, observacao: 'Todos os produtos do cartão tratados.' }); } else d.historico.push({ tipo: 'edicao', data: hoje, observacao: (mat.produto || '') + ': ' + (novo === 'resolvida' ? 'resolvido' : 'encerrado') + ' no cartão.' }); }
            else { d.status = novo; d.historico.push({ tipo: tipoHist, data: hoje, observacao: '' }); }
        } else if (novo === 'relatada') { d.status = 'pendente'; d.relatado = true; d.historico.push({ tipo: tipoHist, data: hoje, observacao: '' }); }
        else if (novo === 'aberta') {
            d.status = 'pendente'; d.relatado = false;
            if (mat) { delete mat.resolvidoManual; delete mat.resolvidoAuto; delete mat.resolvidoPorNf; mat.reabertoManual = true; }
            d.historico.push({ tipo: tipoHist, data: hoje, observacao: 'Voltou para em aberto.' });
        }
    });
    try {
        await anotacoesTextoCollection.doc(nota.id).update({ ocorrencias: ocs, atualizadoEm: new Date().toISOString() });
        nota.ocorrencias = ocs;
        toast(novo === 'resolvida' ? '✓ Resolvida.' : novo === 'encerrada' ? '✓ Encerrada.' : novo === 'relatada' ? '✓ Marcada como relatada.' : '✓ Voltou para em aberto.');
        refrescarTelasOcorrencias();
    } catch (e) { console.error('Erro ao mudar status:', e); toast('✕ Erro ao salvar. Tente novamente.'); }
}
function audAlternarAberto(chave) {
    const abriu = !audAbertos.has(chave); if (abriu) audAbertos.add(chave); else audAbertos.delete(chave); renderCentralAuditoria();
    // 2.96.98: ao abrir, rola até o cartão e destaca (antes ficava sem sinal nenhum)
    if (abriu && typeof destacarAlvo === 'function') destacarAlvo(() => [...document.querySelectorAll('#auditoria-central-conteudo .aud-card')].find(c => c.dataset.chave === chave) || null);
}
function audFiltrar(f) { audFiltro = f; audLimite = 40; renderCentralAuditoria(); }
function audMais() { audLimite += 40; renderCentralAuditoria(); }
function audBuscar(v) { audBusca = v || ''; audLimite = 40; renderCentralAuditoria(); const el = document.getElementById('aud-busca'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) { } } }
function audAplicarFator(pedido, cod, par, fator) { alterarFatorUnidadeItem(pedido, cod, par, fator); }
function audFatorManual(pedido, cod, par) {
    const el = document.getElementById('aud-fator-' + pedido + '-' + cod);
    const v = el ? Number(String(el.value).replace(',', '.')) : NaN;
    if (!(v > 0)) return toast('Informe um fator maior que zero.');
    alterarFatorUnidadeItem(pedido, cod, par, v);
}
// Relata de uma vez todas as ocorrências em aberto de um fornecedor+pedido (ex.: vários "não faturado").
async function audRelatarVarias(pedido, fornecedor) {
    const alvo = listarOcorrenciasAuditoria().filter(o => o.grupo === audFiltro && o.pedido === pedido && o.fornecedor === fornecedor);
    for (const o of alvo) await gravarMarcaItemCotacao(pedido, 'relatadosPorItem', o.codProduto, { data: dataLocalISO() });
    toast(`✓ ${alvo.length} ocorrência(s) marcada(s) como relatada(s).`);
    refrescarTelasOcorrencias();
}

function renderCentralAuditoria() {
    const el = document.getElementById('auditoria-central-conteudo'); if (!el) return;
    const todas = listarOcorrenciasAuditoria();
    const conta = e => todas.filter(o => o.grupo === e).length;
    const rot = { detectada: 'Divergentes', naochegou: STATUS_PADRAO.falta.rot, gerada: 'Geradas, sem relatar', relatada: STATUS_PADRAO.ag.rot, resolvida: 'Resolvidas', excluida: 'Excluídas' };   // 2.96.115: nomes padrão
    const dica = {
        gerada: 'Auditoria já gerada (texto pronto), mas você ainda não relatou ao responsável.',
        detectada: 'O app achou a diferença e você ainda não relatou. Conta como pendente.',
        naochegou: 'Itens da cotação que ainda não vieram em NF. Não é divergência (pode vir em outra NF), mas dá para relatar igual.',
        relatada: 'Já avisado ao responsável. Não pede mais atenção sua.',
        resolvida: 'Você viu e resolveu (ou foi só a unidade). Fica aqui para consulta.',
        excluida: 'Falsos positivos que você excluiu. Dá para restaurar.'
    };
    const termo = normalizarBuscaRel(audBusca);
    let lista = todas.filter(o => o.grupo === audFiltro);
    if (termo) lista = lista.filter(o => normalizarBuscaRel([o.pedido, o.fornecedor, o.nome, o.nfs.join(' '), o.divs.length ? textoOcorrenciaAud(o) : textoSemEvidenciaAud(o)].join(' ')).includes(termo));   // 2.96.76: a busca também acha o texto do cartão
    const chips = ['detectada', 'naochegou', 'gerada', 'relatada', 'resolvida', 'excluida'].map(k => `<button type="button" class="retro-chip${audFiltro === k ? ' on' : ''}" onclick="audFiltrar('${k}')">${rot[k]} (${conta(k)})</button>`).join('');
    const corpo = lista.slice(0, audLimite).map(o => {
        const chave = o.pedido + '::' + o.codProduto;
        const aberto = true;   // 2.96.100: sem botão Abrir/Fechar: o detalhe (Abrir o pedido, fator) fica sempre à vista
        const p = escRel(o.pedido), c = escRel(o.codProduto);
        const sug = sugestaoUnidadeAud(o);
        const aplicada = o.divs.find(d => d.tipo === 'unidade_diferente' && d.aplicado);
        const acoes = [];
        const temAud = (o.item.auditorias || []).length > 0;
        const bt = (rotulo, novo) => `<button type="button" class="central-status-toggle" onclick="audMudarStatusItem('${p}','${c}','${novo}')">${rotulo}</button>`;
        if (o.estado === 'detectada' && !temAud) acoes.push(`<button type="button" class="central-status-toggle" onclick="relatarOcorrenciaItem('${p}','${c}')">Marcar como relatada</button>`);
        // 2.96.100: com auditoria gravada, resolve ali mesmo no cartão (como nos Produtos): relatada, resolvida, encerrada ou volta para aberto
        if (temAud && o.estado !== 'excluida') {
            if (o.estado === 'detectada') acoes.push(bt('Relatada', 'relatada'));
            if (o.estado !== 'resolvida') { acoes.push(bt('Resolvida', 'resolvida')); acoes.push(bt('Encerrar', 'encerrada')); }
            if (o.estado === 'relatada' || o.estado === 'resolvida') acoes.push(bt('Voltar para em aberto', 'aberta'));
        }
        if (o.estado === 'relatada' && o.item.relatadoManual && !temAud) acoes.push(`<button type="button" class="central-status-toggle" onclick="desfazerRelatoOcorrenciaItem('${p}','${c}')">Voltar para em aberto</button>`);
        if (o.estado === 'excluida') acoes.push(`<button type="button" class="central-status-toggle" onclick="restaurarOcorrenciaItem('${p}','${c}')">Restaurar</button>`);
        else acoes.push(`<button type="button" class="central-status-toggle is-danger" onclick="descartarOcorrenciaItem('${p}','${c}')">Excluir</button>`);
        const sugHTML = sug ? `<div class="aud-sug"><b>Parece só diferença de unidade.</b> Quantidade e valor mudaram em proporção inversa e o total fecha. Se ${sug.par === 'nf_erp' ? '1 un. do ERP' : '1 un. da NF'} = ${textoFatorUnidade(sug.fator)} ${sug.par === 'nf_erp' ? 'da NF' : 'da cotação'}, não há divergência real.
            <div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="audAplicarFator('${p}','${c}','${sug.par}',${sug.fator})">Aplicar fator ${textoFatorUnidade(sug.fator)}</button></div></div>` : '';
        const aplicadaHTML = aplicada && aplicada.auto ? `<div class="aud-sug ok"><b>Só diferença de embalagem/unidade (${textoFatorUnidade(aplicada.fator)}).</b> Quantidade equivalente e valor total igual: resolvida automaticamente.</div>` : aplicada ? `<div class="aud-sug ok"><b>Fator ${textoFatorUnidade(aplicada.fator)} aplicado.</b> Vale para este produto nas próximas NFs.
            <div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="audAplicarFator('${p}','${c}','${aplicada.par}',null)">Desfazer fator</button></div></div>` : '';
        const detalhe = aberto ? `<div class="aud-detalhe">
            ${sugHTML}${aplicadaHTML}
            ${!sug && !aplicada && o.divs.some(d => d.tipo === 'quantidade_cotada_nf' || d.tipo === 'valor_cotado_nf' || d.tipo === 'quantidade_nf_erp' || d.tipo === 'valor_nf_erp') ? `<div class="xml-item-meta">Se for só diferença de unidade/embalagem, informe o fator:</div>
            <div class="xml-item-acao"><input type="number" min="0" step="any" class="form-field aud-fator" id="aud-fator-${p}-${c}" placeholder="un. por embalagem">
            ${o.divs.some(d => d.tipo === 'quantidade_cotada_nf' || d.tipo === 'valor_cotado_nf') ? `<button type="button" class="central-status-toggle" onclick="audFatorManual('${p}','${c}','cotacao_nf')">Aplicar (NF × cotação)</button>` : ''}
            ${o.divs.some(d => d.tipo === 'quantidade_nf_erp' || d.tipo === 'valor_nf_erp') ? `<button type="button" class="central-status-toggle" onclick="audFatorManual('${p}','${c}','nf_erp')">Aplicar (ERP × NF)</button>` : ''}</div>` : ''}
            <div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="abrirCentralPedido('${p}'); switchToScreen('screen-central-pedido','Central do pedido')">Abrir o pedido</button>
            ${o.estado === 'detectada' && o.divs.some(d => !d.aplicado && d.tipo !== 'unidade_diferente') ? `<button type="button" class="central-status-toggle" onclick="registrarDivergenciaDaComparacao('${p}','${c}')">Gerar texto da auditoria</button>` : ''}</div>
        </div>` : '';
        return `<div class="ctl-card aud-card" data-chave="${escRel(chave)}">
            <div class="ctl-top"><div class="ctl-nm"><b>${escRel(o.nome)}</b><small>${escRel(o.fornecedor || 'Fornecedor')} · pedido ${p}${o.nfs.length ? ' · NF ' + escRel(o.nfs.join(', ')) : ''}</small></div>${seloAud(o.estado, o)}</div>
            <div class="aud-txt">${o.divs.length ? o.divs.map(d => '• ' + escRel(textoDivergenciaNatural(d))).join('<br>') : '• ' + escRel(textoSemEvidenciaAud(o) || 'Ocorrência sem divergência calculada no momento.')}</div>
            <div class="xml-item-acao">${acoes.join('')}</div>
            ${detalhe}
        </div>`;
    }).join('');
    // atalho: relatar todas de um fornecedor+pedido quando há várias em aberto
    let lote = '';
    if (audFiltro === 'detectada' || audFiltro === 'naochegou' || audFiltro === 'gerada') {
        const grupos = new Map();
        lista.forEach(o => { const k = o.pedido + '||' + o.fornecedor; grupos.set(k, (grupos.get(k) || 0) + 1); });
        lote = [...grupos.entries()].filter(([, n]) => n > 1).map(([k, n]) => { const [ped, forn] = k.split('||'); return `<button type="button" class="central-status-toggle" onclick="audRelatarVarias('${escRel(ped)}','${escRel(forn).replace(/'/g, '&#39;')}')">Relatar as ${n} de ${escRel(forn || 'fornecedor')} (pedido ${escRel(ped)})</button>`; }).join('');
        if (lote) lote = `<div class="xml-item-acao aud-lote">${lote}</div>`;
    }
    el.innerHTML = `<div class="card"><div class="xml-item-meta">Todas as ocorrências, uma por item. Salvar uma NF só cria ocorrências em aberto: ficam "relatadas" quando você marca aqui.</div>
        <div class="retro-chips" style="margin-top:var(--space-3)">${chips}</div>
        <input type="search" class="form-field" id="aud-busca" placeholder="Buscar pedido, fornecedor ou produto" value="${escRel(audBusca)}" oninput="audBuscar(this.value)" style="margin-top:8px">
        <div class="xml-item-meta" style="margin-top:6px">${dica[audFiltro]}</div></div>`
        + lote
        + (audFiltro === 'detectada' && /^\d+$/.test(String(audBusca).trim()) && lista.length ? `<div class="xml-item-acao aud-lote"><button type="button" class="central-status-toggle" onclick="exportarDivergenciasPedido('${escRel(String(audBusca).trim())}')">Exportar as divergências do pedido ${escRel(String(audBusca).trim())}</button></div>` : '')
        + (corpo || `<div class="card"><div class="xml-item-meta">Nada neste estado.</div></div>`)
        + (lista.length > audLimite ? `<div class="actions"><button type="button" class="actions-button is-neutral" onclick="audMais()">Mostrar mais (${lista.length - audLimite})</button></div>` : '');
}

// 2.19.1: exporta (compartilha/copia) de uma vez as ocorrências em aberto de TODOS os fornecedores de um pedido, num texto só, agrupado por
// fornecedor. Não depende de abrir uma auditoria por vez. Depois pergunta se marca tudo como relatado (copiar/enviar não relata sozinho).
function textoDivergenciasPedido(pedido) {
    const todas = listarOcorrenciasAuditoria().filter(o => o.pedido === String(pedido) && o.estado === 'detectada');
    if (!todas.length) return { texto: '', ocorrencias: [] };
    const porForn = new Map();
    todas.forEach(o => { const k = o.fornecedor || 'Fornecedor não identificado'; if (!porForn.has(k)) porForn.set(k, []); porForn.get(k).push(o); });
    const blocos = [];
    porForn.forEach((lista, forn) => {
        const nfs = [...new Set(lista.flatMap(o => o.nfs))];
        const reais = lista.filter(o => !o.naoChegou);
        const nc = lista.filter(o => o.naoChegou);
        const linhas = [];
        reais.forEach(o => o.divs.filter(d => !d.aplicado && d.tipo !== 'unidade_diferente').forEach(d => linhas.push('• ' + textoDivergenciaNatural(d))));
        if (nc.length) linhas.push(`Itens que ainda não chegaram: ${nc.map(o => o.nome).join('; ')}.`);
        if (linhas.length) blocos.push(`*${forn}*${nfs.length ? ' — NF ' + nfs.join(', ') : ''}\n${linhas.join('\n')}`);
    });
    return { texto: blocos.length ? `*Pedido ${pedido} — divergências*\n\n` + blocos.join('\n\n———\n\n') : '', ocorrencias: todas };
}
async function exportarDivergenciasPedido(pedido) {
    if (!pedido) return;
    const { texto, ocorrencias } = textoDivergenciasPedido(pedido);
    if (!texto) return toast('Nenhuma divergência em aberto neste pedido para exportar.');
    let enviou = false;
    try {
        if (usarCompartilharDoSistema()) { await navigator.share({ title: 'Divergências do pedido ' + pedido, text: texto }); enviou = true; }
        else { enviou = await copiarTextoParaArea(texto, '✓ Texto copiado.'); }
    } catch (e) { /* cancelou o compartilhamento */ }
    if (!enviou) return;
    // 2.96.37: exportar já marca como relatada (sem perguntar): quem copia, envia.
    for (const o of ocorrencias) await gravarMarcaItemCotacao(String(pedido), 'relatadosPorItem', o.codProduto, { data: dataLocalISO() });
    toast(`✓ ${ocorrencias.length} ocorrência(s) marcada(s) como relatada(s).`);
    refrescarTelasOcorrencias();
}

// 2.19.2: as telas que comparam vários pedidos de uma vez (Cotações, Mais, Atenção, Controle, Gerenciar, Central, Auditoria) rodam dentro de
// comMemoComparacao: cada pedido é comparado uma vez só por redesenho. Isso derrubou o tempo da troca de aba de ~3 s para menos de 0,3 s nos seus dados.
['renderTelaMais', 'rebuildNotasPendentesList', 'renderListaCotacoes', 'renderControleNfs', 'itensDeAtencao', 'renderBannerAtencao', 'renderAtencao',
 'renderCentralPedidoCompleto', 'renderCentralAuditoria', 'renderHistoricoNfsAgora'].forEach(nome => {
    const orig = window[nome];
    if (typeof orig !== 'function') return;
    window[nome] = function () { return comMemoComparacao(() => orig.apply(this, arguments)); };
});

// leandromendonssa
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/39-central-auditoria.js'] = '2.96.115';
