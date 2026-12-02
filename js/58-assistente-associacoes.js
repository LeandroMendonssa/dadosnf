// 58-assistente-associacoes.js — Assistente de entrada de NF, em tela cheia (2.82.0)
// Refeito para NÃO reinventar nada: cada etapa de item mostra o MESMO cartão da entrada normal (seletor com busca, sugestões pelo nome,
// itens do fornecedor primeiro com "mostrar outros", já associados escondidos, produto trocado / aceito / devolvido, SP Data, fator).
// O que o assistente acrescenta é a condução: pedido primeiro (com as observações do XML à vista), um item por vez e, no fim,
// as divergências já com o texto pronto para compartilhar. Toda gravação continua nas funções da entrada normal.
(window.ARQ_V = window.ARQ_V || {})['js/58-assistente-associacoes.js'] = '2.82.0';

let asstAtivo = false;
let asstIdx = 0;              // índice do item em foco (itensXmlDetectados)
let asstFase = 'pedido';      // 'pedido' | 'item' | 'fim'
let asstFiltroPedido = '';

function asstEstaProntoItem(i) { const it = itensXmlDetectados[i]; return !!it && statusItemXml(it).pronto; }
function asstPrecisaPedido() { return !pedidoSelecionadoXml && !semCotacaoNfXml; }

function abrirAssistenteAssociacoes() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) { toast('Carregue uma NF primeiro.'); return; }
    asstAtivo = true;
    filtroItensXml = 'todos'; // o assistente precisa de todos os cartões na tela para pegar o do item em foco
    asstFiltroPedido = '';
    const primeiro = itensXmlDetectados.findIndex((_, i) => !asstEstaProntoItem(i));
    asstIdx = primeiro >= 0 ? primeiro : 0;
    asstFase = asstPrecisaPedido() ? 'pedido' : (primeiro >= 0 ? 'item' : 'fim');
    let root = document.getElementById('asst-root');
    if (!root) { root = document.createElement('div'); root.id = 'asst-root'; document.body.appendChild(root); }
    root.style.display = 'block';
    document.body.classList.add('onb-aberto');
    renderAssociacaoCotacaoXml(); // o gancho abaixo desenha o assistente
}

function fecharAssistenteAssociacoes() {
    asstAtivo = false;
    const root = document.getElementById('asst-root');
    if (root) { root.style.display = 'none'; root.innerHTML = ''; }
    document.body.classList.remove('onb-aberto');
    renderAssociacaoCotacaoXml();
}

// Chamado no fim de renderAssociacaoCotacaoXml (a cada mudança de estado na entrada).
function asstAposRender() {
    if (!asstAtivo) return;
    const root = document.getElementById('asst-root');
    if (!root) return;
    if (asstFase === 'pedido' && !asstPrecisaPedido()) { asstFase = 'item'; }
    if (asstFase === 'item' && asstPrecisaPedido()) { asstFase = 'pedido'; }
    const antes = root.querySelector('.onb-stage');
    const rolagem = antes ? antes.scrollTop : 0;
    const corpo = asstFase === 'pedido' ? asstTelaPedido() : asstFase === 'fim' ? asstTelaFim() : asstTelaItem();
    root.innerHTML = `<div class="onb-app">
        <div class="onb-top">
            <button type="button" class="onb-back on" onclick="asstVoltar()" aria-label="Voltar">‹</button>
            <div class="onb-dots">${itensXmlDetectados.map((_, i) => `<i class="${asstEstaProntoItem(i) ? 'f' : ''}"></i>`).join('')}</div>
            <button type="button" class="onb-skip" onclick="fecharAssistenteAssociacoes()">Sair</button>
        </div>
        <div class="onb-stage"><div class="onb-step">${corpo.html}</div></div>
        ${corpo.rodape ? `<div class="onb-foot">${corpo.rodape}</div>` : ''}
    </div>`;
    const stage = root.querySelector('.onb-stage .onb-step');
    if (stage && corpo.manterRolagem) stage.scrollTop = rolagem;
}

// ---------------- Etapa 1: pedido ----------------
function asstTextoObservacao() {
    try { const e = xmlDocAtual && xmlDocAtual.querySelector('infAdic infCpl'); return e ? e.textContent.trim() : ''; } catch (e) { return ''; }
}
function asstTelaPedido() {
    const obs = asstTextoObservacao();
    const citados = new Set((obs.match(/\d{3,6}/g) || []));
    const cots = ordenarCotacoes(listaCotacoes);
    const doFornecedor = c => (c.fornecedores || []).some(f => mesmoCnpj(f.cnpj, nfeInfoAtual.cnpjEmit));
    const t = String(asstFiltroPedido || '').toLowerCase();
    const lista = cots.filter(c => !t || (String(c.pedido) + ' ' + (c.origem || '')).toLowerCase().includes(t))
        .map(c => ({ c, citado: citados.has(String(c.pedido)), forn: doFornecedor(c) }))
        .sort((a, b) => (b.citado - a.citado) || (b.forn - a.forn));
    const sug = (pedidoSugestaoXmlInfo && pedidoSugestaoXmlInfo.candidatos) || [];
    const sugHTML = sug.length ? `<div class="onb-peq">Sugestão pelo valor da NF:</div>` + sug.map(c => `<button type="button" class="asst-linha" onclick="asstEscolherPedido('${escRel(c.pedido)}')"><b>Pedido ${escRel(c.pedido)} <span class="asst-sug">sugerido</span></b><small>cotado R$ ${formatValorBR(c.valorCotado)}</small></button>`).join('') : '';
    const linhas = lista.map(({ c, citado, forn }) => `<button type="button" class="asst-linha" onclick="asstEscolherPedido('${escRel(c.pedido)}')">
        <b>Pedido ${escRel(c.pedido)}${citado ? ' <span class="asst-sug">citado na NF</span>' : forn ? ' <span class="asst-sug">deste fornecedor</span>' : ''}</b>${c.origem ? `<small>${escRel(c.origem)}</small>` : ''}</button>`).join('');
    return {
        html: `<div class="onb-peq">NF ${escRel(nfeInfoAtual.nNF || '')} · ${escRel(nfeInfoAtual.fornecedor || '')}</div>
            <h2>Qual é o pedido?</h2>
            ${obs ? `<div class="asst-obs"><b>Observações da NF</b><p>${escRel(obs)}</p></div>` : '<p class="onb-l">A NF não traz observações. Escolha o pedido abaixo.</p>'}
            ${sugHTML}
            <input class="asst-busca" type="search" placeholder="Buscar pedido" value="${escRel(asstFiltroPedido)}" oninput="asstFiltroPedido=this.value; asstAposRender()">
            ${linhas || '<p class="onb-peq">Nenhum pedido encontrado.</p>'}`,
        rodape: `<button type="button" class="onb-btn asst-secundario" onclick="alternarSemCotacaoNfXml(true)">Esta NF não tem cotação</button>`
    };
}
function asstEscolherPedido(p) { selecionarPedidoAssociacaoXml(p); }

// ---------------- Etapa 2: item (o cartão real da entrada) ----------------
function asstTelaItem() {
    const it = itensXmlDetectados[asstIdx];
    const container = document.getElementById('xml-associacao-container');
    const no = container ? container.querySelector(`[data-xml-idx="${asstIdx}"]`) : null;
    if (!it || !no) return { html: '<p class="onb-l">Item não encontrado.</p>', rodape: `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button>` };
    no.classList.add('aberto');
    const html = no.outerHTML;
    no.remove(); // evita ids repetidos (o seletor de busca usa ids) enquanto o cartão está na tela cheia
    const pronto = asstEstaProntoItem(asstIdx);
    const ultimo = asstProximoPendente(asstIdx) < 0 && asstIdx >= itensXmlDetectados.length - 1;
    return {
        html: `<div class="onb-peq">Item ${asstIdx + 1} de ${itensXmlDetectados.length}${pronto ? ' · ✓ pronto' : ''}</div>${html}`,
        rodape: pronto
            ? `<button type="button" class="onb-btn" onclick="asstProximo()">${ultimo ? 'Concluir' : 'Próximo item'}</button>`
            : `<button type="button" class="onb-btn asst-secundario" onclick="asstProximo()">Pular por enquanto</button>`,
        manterRolagem: true
    };
}
function asstProximoPendente(depoisDe) {
    for (let i = depoisDe + 1; i < itensXmlDetectados.length; i++) if (!asstEstaProntoItem(i)) return i;
    return -1;
}
function asstProximo() {
    if (asstIdx < itensXmlDetectados.length - 1) { asstIdx++; } else { asstFase = 'fim'; }
    renderAssociacaoCotacaoXml();
}
function asstVoltar() {
    if (asstFase === 'fim') { asstFase = 'item'; asstIdx = itensXmlDetectados.length - 1; }
    else if (asstFase === 'item' && asstIdx > 0) { asstIdx--; }
    else if (asstFase === 'item' && !semCotacaoNfXml) { asstFase = 'pedido'; }
    else { fecharAssistenteAssociacoes(); return; }
    renderAssociacaoCotacaoXml();
}

// ---------------- Etapa 3: fim — divergências e texto pronto ----------------
function asstDivergencias() {
    const linhas = [];
    try {
        if (pedidoSelecionadoXml) {
            const montada = montarNfProcessadaAtual({ soConfirmados: true });
            const nfExtra = montada ? { id: montada.chave, ...montada.doc } : null;
            const confirmados = itensXmlDetectados
                .filter(item => !item.semCotacao && !item.suspeito)
                .map(item => associacaoEfetivaXml(item) || (item.tratamentoXml && item.tratamentoXml.tipo === 'trocado' ? { codigoSmartCompras: item.tratamentoXml.codigo } : null))
                .filter(Boolean).map(a => a.codigoSmartCompras);
            cotacoesSelecionadasXml()
                .flatMap(p => compararFontesPedido(p, { nfExtra }).map(item => ({ ...item, _pedido: p })))
                .filter(item => confirmados.includes(item.codProduto) && item.estado === 'detectada')
                .forEach(item => item.divergencias.filter(d => !d.aplicado).forEach(d => linhas.push(textoDivergenciaNatural(d))));
        }
    } catch (e) { console.error('Assistente: erro ao comparar', e); }
    try { verificacoesNfXml().filter(x => x.nivel === 'atencao').forEach(x => linhas.push(x.texto)); } catch (e) { }
    return [...new Set(linhas)];
}
function asstTextoCompartilhar(linhas) {
    const pedido = cotacoesSelecionadasXml().join(', ');
    return `Divergências na NF ${nfeInfoAtual.nNF || ''} — ${nfeInfoAtual.fornecedor || ''}${pedido ? ' (Pedido ' + pedido + ')' : ''}:\n\n` + linhas.map(l => '• ' + l).join('\n');
}
function asstTelaFim() {
    const pend = itensXmlDetectados.filter((_, i) => !asstEstaProntoItem(i)).length;
    const linhas = asstDivergencias();
    window._asstTexto = linhas.length ? asstTextoCompartilhar(linhas) : '';
    return {
        html: `<div class="onb-peq">NF ${escRel(nfeInfoAtual.nNF || '')} · ${escRel(nfeInfoAtual.fornecedor || '')}</div>
            <h1>${linhas.length ? 'Encontramos divergências' : 'Tudo certo'}</h1>
            <p class="onb-l">${pend ? `${pend} ${pend === 1 ? 'item ainda está pendente' : 'itens ainda estão pendentes'}; volte neles ou resolva na tela normal. ` : ''}${linhas.length ? 'Texto pronto para enviar ao fornecedor ou ao comprador:' : 'Nenhuma divergência com a cotação nem com o ERP nesta NF.'}</p>
            ${linhas.length ? `<div class="asst-obs"><p style="white-space:pre-wrap">${escRel(window._asstTexto)}</p></div>` : ''}`,
        rodape: linhas.length
            ? `<button type="button" class="onb-btn" onclick="asstCompartilhar()">Compartilhar texto</button><button type="button" class="onb-btn asst-secundario" style="margin-top:10px" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button>`
            : `<button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button>`
    };
}
async function asstCompartilhar() {
    const texto = window._asstTexto || '';
    if (!texto) return;
    if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(texto); toast('✓ Texto copiado.'); } catch (e) { toast('✕ Não consegui copiar.'); }
}
// leandromendonssa
