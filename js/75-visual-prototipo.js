// 75-visual-prototipo.js — Layout do protótipo na tela Início, só no tema Protótipo (2.96.31).
// Segue o padrão do tema Operacional (js/64): o tema liga a classe e este módulo
// reestrutura a tela. O visual atual não é tocado: tudo aqui só roda quando o
// tema é prototipo / prototipo-escuro. Os dados são os mesmos que o app já usa
// (montarControleNfs, notasParadasComigo, Resumo de pendências) — nenhum número
// do protótipo (128, 23, 4, R$ 486 mil, NF 963713/928914/744) entra como dado fixo.
// Definições dos KPIs (dados reais): "Notas no mês" = NFs com entrada no mês;
// "Aguardando ERP" = NFs sem lançamento no ERP (sem par) e sem decisão final
// (direta/arquivada/cancelada); "Divergências" = ocorrências do cruzamento
// (valor_diferente + quantidade_diferente/quantidade_fisica + outros tipos);
// "Valor auditado" = soma do valor das NFs do mês com par no ERP, sem divergência
// e não canceladas. Chips das notas: Divergência (vermelho) > Enviada ao
// financeiro > Direta > Em espera > Não importada (sem par no ERP) > Conferida
// (com par no ERP e sem divergência) — o rótulo "Conferida" é o do protótipo
// para a NF cruzada sem divergência. A sidebar do protótipo (menu lateral com
// selos e cartão de leituras do Firebase) NÃO entra nesta versão: a navegação
// do app continua a mesma; só o conteúdo do Início muda. Atalhos e "Próximos
// vencimentos" não existem no Início do protótipo e por isso não aparecem no
// tema Protótipo (continuam no tema atual e nas telas próprias).
function protoVisualOn() { const t = document.body && document.body.getAttribute('data-theme'); return !!t && t.indexOf('prototipo') === 0; }
function pvAplicar() {
    try {
        const on = protoVisualOn(); document.body.classList.toggle('pv', on);
        if (typeof renderInicio === 'function') renderInicio();
    } catch (e) { }
}
// 2.96.31: o renderInicio original desenha o Início atual; com o tema Protótipo,
// o conteúdo é refeito no layout do protótipo (cabeçalho + KPIs + grid + resumo).
(function () {
    if (typeof renderInicio !== 'function') return;
    const pvOrigRenderInicio = renderInicio;
    renderInicio = function () {
        const r = pvOrigRenderInicio.apply(this, arguments);
        try { if (protoVisualOn()) pvRenderInicio(); } catch (e) { console.error('Início Protótipo', e); }
        return r;
    };
})();
try { document.body.classList.toggle('pv', protoVisualOn()); } catch (e) { }
try { new MutationObserver(() => { try { if (document.body.classList.contains('pv') !== protoVisualOn()) pvAplicar(); } catch (e) { } }).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); } catch (e) { }

function pvFmtData(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
}
function pvFormatarMilhar(v) {
    if (!v || v <= 0) return 'R$ 0';
    if (v >= 1000000) { const m = v / 1000000; return 'R$ ' + (m % 1 ? m.toFixed(2).replace('.', ',') : String(Math.round(m))) + ' mi'; }
    if (v >= 1000) return 'R$ ' + Math.round(v / 1000) + ' mil';
    return (typeof formatarValorMonetarioBR === 'function' ? formatarValorMonetarioBR(v) : 'R$ ' + Number(v).toFixed(2).replace('.', ','));
}
function pvChipStatus(it) {
    let label = 'Conferida', cls = 'green';
    if (!it) { label = 'Registrada'; cls = 'grey'; }
    else if (it.situacao === 'cancelada') { label = 'Cancelada'; cls = 'grey'; }
    else if ((it.divergenciasDaNf || []).length) { label = 'Divergência'; cls = 'red'; }
    else if (it.situacao === 'arquivada') { label = 'Enviada ao financeiro'; cls = 'green'; }
    else if (it.situacao === 'direta') { label = 'Direta'; cls = 'grey'; }
    else if (it.situacao === 'em_espera') { label = 'Em espera'; cls = 'amber'; }
    else if (!it.erp) { label = 'Não importada'; cls = 'grey'; }
    else if (it.situacao === 'na_relacao') { label = 'Na relação'; cls = 'blue'; }
    return '<span class="pv-chip ' + cls + '">' + escIni(label) + '</span>';
}
function pvChipComDevolucao(it, nfObj) {
    try { if (nfObj && typeof devolucaoPendenteDaNf === 'function' && devolucaoPendenteDaNf(nfObj)) return '<span class="pv-chip amber">' + escIni('Devolução pendente') + '</span>'; } catch (e) { }
    return pvChipStatus(it);
}
function pvKpiDados(itens, mesAtual, mesAnterior, mesAntNome, mesAtualNome) {
    const mesDe = it => String((it && it.dataISO) || '').slice(0, 7);
    const nfsMes = itens.filter(it => it.tipo === 'nf' && mesDe(it) === mesAtual);
    const nfsAnt = itens.filter(it => it.tipo === 'nf' && mesDe(it) === mesAnterior);
    const aguard = itens.filter(it => it.tipo === 'nf' && !it.erp && it.situacao !== 'cancelada' && it.situacao !== 'direta' && it.situacao !== 'arquivada').length;
    let divs = [];
    itens.forEach(it => { if (it.tipo === 'nf') (it.divergenciasDaNf || []).forEach(d => divs.push(d)); });
    const vDiv = divs.filter(d => d.tipo === 'valor_diferente').length;
    const qDiv = divs.filter(d => d.tipo === 'quantidade_diferente' || d.tipo === 'quantidade_fisica').length;
    const rDiv = divs.length - vDiv - qDiv;
    let audit = 0;
    itens.forEach(it => {
        if (it.tipo !== 'nf' || mesDe(it) !== mesAtual || !it.erp || it.situacao === 'cancelada') return;
        if ((it.divergenciasDaNf || []).length) return;
        audit += Number(it.nf && it.nf.valorTotal) || 0;
    });
    const dif = nfsMes.length - nfsAnt.length;
    const subMes = dif > 0 ? '+' + dif + ' em relação a ' + mesAntNome : dif < 0 ? dif + ' em relação a ' + mesAntNome : 'mesmo número de ' + mesAntNome;
    const partesDiv = [];
    if (vDiv) partesDiv.push(vDiv + ' de valor');
    if (qDiv) partesDiv.push(qDiv + ' de quantidade');
    if (rDiv) partesDiv.push(rDiv + ' de outro' + (rDiv > 1 ? 's' : '') + ' tipo' + (rDiv > 1 ? 's' : ''));
    const subDiv = divs.length ? partesDiv.join(' e ') + ' no cruzamento' : 'nenhuma divergência no cruzamento';
    const card = (ic, rot, val, sub, acao) => '<button type="button" class="pv-kpi" onclick="' + acao + '"><span class="pv-kpi-in"><span class="pv-kpi-ic"><i class="fa-solid ' + ic + '"></i></span><span class="pv-kpi-rot">' + escIni(rot) + '</span><strong>' + escIni(String(val)) + '</strong><small>' + escIni(sub) + '</small></span></button>';
    const html = card('fa-receipt', 'Notas no mês', nfsMes.length, subMes, "switchToScreen('screen-controle-nfs','Controle de NFs')")
        + card('fa-file-import', 'Aguardando ERP', aguard, 'Sem o relatório, ficam como NÃO IMPORTADA', "switchToScreen('screen-controle-nfs','Controle de NFs')")
        + card('fa-triangle-exclamation', 'Divergências', divs.length, subDiv, "switchToScreen('screen-reports','Relatórios')")
        + card('fa-sack-dollar', 'Valor auditado', pvFormatarMilhar(audit), 'em notas conferidas em ' + mesAtualNome, "switchToScreen('screen-reports','Relatórios')");
    return { html, aguard, divTotal: divs.length };
}
function pvNotasRecentes(itens) {
    const lista = itens.filter(it => it.tipo === 'nf').sort((a, b) => String(b.dataISO || '').localeCompare(String(a.dataISO || ''))).slice(0, 4);
    if (!lista.length) return '<div class="pv-vazio">Nenhuma NF registrada ainda.</div>';
    return lista.map(it => {
        const nomeF = it.nomeFornecedor || '(sem fornecedor)';
        const meta = (it.pedido ? 'Pedido ' + it.pedido : 'Compra direta, sem pedido') + ((it.nf && it.nf.emissao) ? ' • Emissão ' + pvFmtData(it.nf.emissao) : '');
        const valor = it.valorTxt ? it.valorTxt : '—';
        return '<button type="button" class="pv-note-row" data-nf="' + escIni(it.numeroNf || '') + '" onclick="iniAbrirNf(this.dataset.nf)"><span class="pv-sym">' + avatarFornConteudo(nomeF) + '</span><span class="pv-main"><b>' + escIni(nomeF) + ' — NF ' + escIni(it.numeroNf || '—') + '</b><small>' + escIni(meta) + '</small></span><span class="pv-valor"><b>' + escIni(valor) + '</b>' + pvChipComDevolucao(it, it.nf) + '</span></button>';
    }).join('');
}
function pvAtividadeHtml(itens) {
    const nfs = ((typeof listaNfsProcessadas !== 'undefined' ? listaNfsProcessadas : []) || []).filter(n => n && n.processadoEm && !isNaN(new Date(n.processadoEm)));
    if (!nfs.length) return '<div class="pv-vazio">Nenhuma NF registrada ainda.</div>';
    nfs.sort((a, b) => String(b.processadoEm).localeCompare(String(a.processadoEm)));
    const mapa = new Map(); (itens || []).forEach(it => { if (it.nf && it.nf.id) mapa.set(it.nf.id, it); });
    const hojeISO = dataLocalISO(), ontemISO = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
    const diaDe = n => new Date(n.processadoEm).toLocaleDateString('en-CA');
    const ehUtil = iso => { const w = new Date(iso + 'T12:00:00').getDay(); return w !== 0 && w !== 6; };
    const diaUtil = (nfs.map(diaDe).find(d => d < hojeISO && ehUtil(d))) || hojeISO;
    const extra = (typeof iniAtivExtra !== 'undefined' ? iniAtivExtra : 0);
    const base = nfs.filter(n => diaDe(n) >= diaUtil).length, limite = base + extra;
    let html = '';
    nfs.slice(0, limite).forEach(n => {
        const dt = new Date(n.processadoEm), dia = dt.toLocaleDateString('en-CA');
        let nomeF = n.fornecedor || ''; try { nomeF = nomeExibicaoFornecedor(n.fornecedor, n.cnpjFornecedor || '') || nomeF; } catch (e) { }
        const it = mapa.get(n.id);
        const chip = pvChipComDevolucao(it || null, n);
        const hoje = dia === hojeISO, hora = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const quando = hoje ? 'Hoje,' : (dia === ontemISO ? 'Ontem,' : dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ',');
        html += '<button type="button" class="pv-act" data-nf="' + escIni(n.nf || '') + '" onclick="iniAbrirNf(this.dataset.nf)"><span class="pv-sym">' + avatarFornConteudo(nomeF) + '</span><span class="pv-main"><b>' + escIni(nomeF || '(sem fornecedor)') + ' ' + escIni(n.nf || '—') + ' ' + chip + '</b><small>' + (n.pedido ? 'Pedido ' + escIni(n.pedido) : 'Sem pedido') + '</small></span><span class="pv-time"><small>' + quando + '</small><b>' + hora + '</b><i>›</i></span></button>';
    });
    const mais = nfs.length > limite ? '<button type="button" class="pv-more" onclick="iniMaisAtividade()">Carregar mais (' + Math.min(12, nfs.length - limite) + ' de ' + (nfs.length - limite) + ')</button>' : '';
    return html + mais;
}
function pvResumoDados() {
    let todos = [];
    try { todos = dadosResumoTodos(); } catch (e) { }
    let texto = '';
    try { texto = textoResumoPendencias(todos, (typeof rpOpcoes === 'function' ? rpOpcoes() : {})); } catch (e) { }
    let b = { pedidos: [] };
    try { b = blocosResumoPendencias(texto) || b; } catch (e) { }
    const pedidos = (b.pedidos || []).filter(p => p && (p.toks || []).length);
    if (!pedidos.length) return { html: '<div class="pv-vazio">Nada pendente — tudo conferido.</div>', total: 0 };
    const mostrar = pedidos.slice(0, 5);
    const resto = pedidos.length - mostrar.length;
    const lin = t => {
        if (t.k === 'rotulo') return '<div class="pv-pend-rot">' + escIni(t.t) + '</div>';
        if (t.k === 'forn') return '<div class="pv-pend-forn">' + escIni(t.t) + '</div>';
        if (t.k === 'item') return '<div class="pv-pend-item-lin">' + escIni(t.t) + '</div>';
        return '<div class="pv-pend-lin">' + escIni(t.t) + '</div>';
    };
    const html = mostrar.map(p => '<div class="pv-pend-item"><div class="pv-pend-tit"><b>Pedido ' + escIni(p.num) + (p.origem ? ' — ' + escIni(p.origem) : '') + '</b></div>' + (p.toks || []).map(lin).join('') + '</div>').join('')
        + (resto > 0 ? '<div class="pv-pend-mais">+ ' + resto + ' pedido' + (resto === 1 ? '' : 's') + ' no resumo completo</div>' : '');
    return { html, total: pedidos.length };
}
// Entrada rápida pela chave: o mesmo fluxo da tela "Buscar XML pela chave"
// (validar, copiar, abrir o Meu Danfe), mas lendo o campo deste cartão.
function pvAtualizarDecodificado() {
    const el = document.getElementById('pv-chave'), nota = document.getElementById('pv-chave-nota');
    if (!el || !nota) return;
    const v = (typeof validarChaveAcesso === 'function') ? validarChaveAcesso(el.value) : { ok: false };
    if (!v.ok) { nota.textContent = 'O botão de escanear lê o código de barras da DANFE e já joga a chave aqui.'; return; }
    const d = decodificarChave(v.chave);
    nota.innerHTML = 'NF <b>' + escIni(d.numero) + '</b> · série ' + escIni(d.serie) + ' · ' + escIni(d.uf) + ' · ' + escIni(d.emissao) + ' · CNPJ ' + escIni(d.cnpjFormatado) + (v.semDv ? ' · (chave com CNPJ alfanumérico: dígito não conferido)' : '');
}
function pvBuscarChave() {
    const campo = document.getElementById('pv-chave');
    const v = (typeof validarChaveAcesso === 'function') ? validarChaveAcesso(campo ? campo.value : '') : { ok: false, erro: 'função de validação indisponível' };
    if (!v.ok) { toast('✕ ' + (v.erro || 'Chave inválida.')); return; }
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(v.chave).then(function () { toast('✓ Chave copiada. Abrindo o Meu Danfe…'); }, function () { toast('Toque na chave abaixo para copiar.'); });
        }
    } catch (e) { }
    window.open('https://meudanfe.com.br', '_blank');
}
function pvEscanearChave() {
    try { if (typeof montarOuMostrarEquipamentos === 'function') montarOuMostrarEquipamentos(); } catch (e) { }
    const eqp = window.EQP;
    if (!eqp || typeof eqp.scan !== 'function') { toast('✕ O leitor não está disponível agora. Digite a chave.'); return; }
    eqp.scan(function (valor) {
        if (!valor) return;
        const el = document.getElementById('pv-chave');
        if (el) { el.value = String(valor).replace(/[\s\-\.]/g, ''); pvAtualizarDecodificado(); }
        try { if (typeof enviarChaveParaComputador === 'function') enviarChaveParaComputador(valor); } catch (e) { }
    });
}
function pvImportarCotacao() {
    try { switchToScreen('screen-cotacoes', 'Cotações'); } catch (e) { }
    try { if (typeof abrirImportarCotacaoXml === 'function') abrirImportarCotacaoXml(); } catch (e) { }
}
function pvRenderInicio() {
    const el = document.getElementById('inicio-conteudo'); if (!el) return;
    const agora = new Date();
    const nome = (typeof inicioPrimeiroNome === 'function' ? inicioPrimeiroNome() : '');
    let itens = [];
    try { itens = (typeof montarControleNfs === 'function' ? montarControleNfs() : []) || []; } catch (e) { itens = []; }
    const mesAtual = dataLocalISO().slice(0, 7);
    const dAnt = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
    const mesAnterior = dAnt.getFullYear() + '-' + String(dAnt.getMonth() + 1).padStart(2, '0');
    const mesAntNome = MESES_INI[dAnt.getMonth()], mesAtualNome = MESES_INI[agora.getMonth()];
    let np = [], nAv = 0;
    try { np = notasParadasComigo() || []; } catch (e) { }
    try { nAv = (pendenciasAvulsasParadas() || {}).total || 0; } catch (e) { }
    const pend = np.length + nAv;
    const kpi = pvKpiDados(itens, mesAtual, mesAnterior, mesAntNome, mesAtualNome);
    const resumo = pvResumoDados();
    const partes = [];
    if (pend > 0) partes.push(pend + ' pendência' + (pend === 1 ? '' : 's') + ' com você');
    if (kpi.aguard > 0) partes.push(kpi.aguard + ' nota' + (kpi.aguard === 1 ? '' : 's') + ' aguardando o relatório do ERP');
    if (kpi.divTotal > 0) partes.push(kpi.divTotal + ' com divergência no cruzamento');
    const desc = partes.length ? partes.join(' · ') + '.' : 'Nada pendente — tudo conferido.';
    const dataTxt = DIAS_INI[agora.getDay()] + ', ' + String(agora.getDate()).padStart(2, '0') + ' de ' + MESES_INI[agora.getMonth()];
    let extraTxt = '';
    try { const c = LING.saudacaoExtra(); if (c) extraTxt = ' · ' + c; } catch (e) { }
    const resumoSub = resumo.total > 0 ? resumo.total + ' pedido' + (resumo.total === 1 ? '' : 's') + ' com entrega pendente' : 'Nenhum pedido com pendência';
    el.innerHTML = '<div class="pv-wrap">'
        + '<div class="pv-pagehead"><div class="pv-pagehead-tit"><h1>' + escIni(inicioSaudacao()) + (nome ? ', ' + escIni(nome) : '') + '.</h1>'
        + '<p class="pv-desc">' + escIni(desc) + '</p>'
        + '<p class="pv-data">' + escIni(dataTxt) + escIni(extraTxt) + '</p></div>'
        + '<div class="pv-acoes"><button type="button" class="actions-button is-neutral" onclick="pvImportarCotacao()">Importar cotação</button>'
        + '<button type="button" class="actions-button is-primary" onclick="abrirNotasPendentesResumo()">Ver pendências</button></div></div>'
        + '<form class="ini-busca" onsubmit="event.preventDefault(); inicioEnviarBusca(this.q.value)"><i class="fa-solid fa-magnifying-glass"></i><input name="q" type="search" placeholder="Buscar NF, fornecedor, pedido ou produto" autocomplete="off" enterkeyhint="search" oninput="inicioBuscarProdutos(this.value)"></form>'
        + '<div id="ini-busca-res"></div>'
        + '<div class="pv-kpis">' + kpi.html + '</div>'
        + '<div class="pv-grid"><div class="pv-col">'
        + '<div class="card"><div class="pv-head"><div><h3>Notas recentes</h3><p>Últimas entradas, já com o status do cruzamento com o ERP</p></div><button type="button" class="pv-link" onclick="switchToScreen(\'screen-reports\',\'Relatórios\')">Ver todas →</button></div>' + pvNotasRecentes(itens) + '</div>'
        + '</div><div class="pv-col">'
        + '<div class="card"><div class="pv-head"><div><h3>Entrada rápida pela chave</h3><p>44 dígitos da DANFE em papel — sem certificado, sem pedir XML pra fornecedor</p></div></div>'
        + '<form class="pv-chave" onsubmit="event.preventDefault(); pvBuscarChave();"><input id="pv-chave" type="text" autocomplete="off" placeholder="Cole ou digite a chave de acesso…" aria-label="Chave de acesso da NF-e" oninput="pvAtualizarDecodificado()"><button type="submit" class="actions-button is-primary">Buscar</button><button type="button" class="actions-button is-ghost" onclick="pvEscanearChave()" aria-label="Escanear código de barras da DANFE"><i class="fa-solid fa-barcode"></i></button></form>'
        + '<div class="pv-chave-nota" id="pv-chave-nota">O botão de escanear lê o código de barras da DANFE e já joga a chave aqui.</div></div>'
        + '<div class="card"><div class="pv-head"><div><h3>Atividade</h3><p>NFs de hoje e do último dia útil, da mais recente para a mais antiga.</p></div></div>' + pvAtividadeHtml(itens) + '</div>'
        + '</div></div>'
        + '<div class="card"><div class="pv-head"><div><h3>Resumo de pendências</h3><p>' + escIni(resumoSub) + '</p></div><button type="button" class="pv-link" onclick="abrirResumoPendencias()">Abrir completo →</button></div>' + resumo.html + '</div>'
        + '</div>';
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/75-visual-prototipo.js'] = '2.96.31';
