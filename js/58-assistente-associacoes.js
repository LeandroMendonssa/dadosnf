// 58-assistente-associacoes.js — Assistente de associações da entrada de NF (2.81.0)
// Tela cheia, um item por vez, só para as associações: cotação e código do SP Data.
// Não grava nada por conta própria: usa as mesmas funções da entrada atual
// (confirmarAssociacaoFornecedor, marcarItemSemCotacaoXml, confirmarAssociacaoSpData),
// então o resultado é idêntico ao da tela normal. A conferência de valores continua no fim, filtrada.
// Escopo: não mexe em conversão de unidade (fator), que continua na tela normal.
(window.ARQ_V = window.ARQ_V || {})['js/58-assistente-associacoes.js'] = '2.81.0';

let asstPuladosSp = new Set(); // chaves de item que o usuário escolheu deixar para depois (SP Data)

// Próxima etapa pendente, lida do estado atual. null = nada a fazer.
function asstEtapaAtual() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) return null;
    for (let i = 0; i < itensXmlDetectados.length; i++) {
        const item = itensXmlDetectados[i];
        const st = statusItemXml(item);
        if (st.pronto) continue;
        const cotOk = !!item.semCotacao || !!(st.associacao && st.associacao.codigoSmartCompras);
        if (!cotOk) return { idx: i, item, st, etapa: 'cot' };
        const spCode = item.semCotacao ? st.chaveDireta : st.associacao.codigoSmartCompras;
        const spOk = !!listaAssociacoesSpData.find(a => a.codigoSmartCompras === spCode);
        if (!spOk && !asstPuladosSp.has(st.chave)) return { idx: i, item, st, etapa: 'sp', spCode };
    }
    return null;
}

// Opções de cotação: mesma montagem da tela normal (pedido principal + adicionais), com as sugestões pelo nome do XML no topo.
function asstOpcoesCotacao(item) {
    const cotacaoAtual = listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml);
    if (!cotacaoAtual) return { disponivel: false, opcoes: [] };
    const adic = pedidosAdicionaisXml.map(p => listaCotacoes.find(c => c.pedido === p)).filter(Boolean);
    const multi = adic.length > 0;
    const itens = [
        ...(cotacaoAtual.itens || []).map(it => ({ ...it, _pedido: cotacaoAtual.pedido, _cotacao: cotacaoAtual })),
        ...adic.flatMap(c => (c.itens || []).map(it => ({ ...it, _pedido: c.pedido, _cotacao: c })))
    ];
    const opcoes = itens.map(it => {
        const valor = multi ? `${it._pedido}::${it.codProduto}` : String(it.codProduto);
        const forn = ((it._cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, it.cnpjFornecedor)) || {}).razaoSocial || it.cnpjFornecedor || '';
        const sub = [forn, it.embalagem || '', it.quantidade ? 'Qtd ' + it.quantidade : ''].filter(Boolean).join(' · ');
        return { valor, titulo: `${multi ? '[' + it._pedido + '] ' : ''}${it.codProduto} — ${it.nomeOficial || it.descricao || 'sem nome'}`, sub };
    });
    let sugeridos = new Set();
    try { sugeridos = new Set(((sugestoesItemCotacao(item.xProd || '', itens) || {}).itens || []).map(x => String(multi ? `${x._pedido}::${x.codProduto}` : x.codProduto))); } catch (e) { /* sem sugestão */ }
    const ordenadas = [...opcoes.filter(o => sugeridos.has(o.valor)), ...opcoes.filter(o => !sugeridos.has(o.valor))];
    return { disponivel: true, opcoes: ordenadas, sugeridos };
}

function abrirAssistenteAssociacoes() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) { toast('Carregue uma NF primeiro.'); return; }
    asstPuladosSp = new Set();
    let root = document.getElementById('asst-root');
    if (!root) { root = document.createElement('div'); root.id = 'asst-root'; document.body.appendChild(root); }
    root.style.display = 'block';
    document.body.classList.add('onb-aberto');
    asstRender(true);
}

function fecharAssistenteAssociacoes() {
    const root = document.getElementById('asst-root');
    if (root) root.style.display = 'none';
    document.body.classList.remove('onb-aberto');
    renderAssociacaoCotacaoXml();
}

function asstRender(intro) {
    const root = document.getElementById('asst-root');
    if (!root || root.style.display === 'none') return;
    const e = asstEtapaAtual();
    let corpo;
    if (intro && e) corpo = asstTelaIntro();
    else if (!e) corpo = asstTelaFim();
    else if (e.etapa === 'cot') corpo = asstTelaCotacao(e);
    else corpo = asstTelaSp(e);
    root.innerHTML = `<div class="onb-app">
        <div class="onb-top">
            <button type="button" class="onb-back" onclick="fecharAssistenteAssociacoes()" style="opacity:1;pointer-events:auto" aria-label="Fechar">‹</button>
            <div class="onb-dots">${asstPontos(e)}</div>
            <button type="button" class="onb-skip" onclick="fecharAssistenteAssociacoes()">Depois</button>
        </div>
        <div class="onb-stage"><div class="onb-step">${corpo}</div></div>
    </div>`;
}

function asstPontos(e) {
    const total = itensXmlDetectados.length;
    const feitos = itensXmlDetectados.map((it, i) => statusItemXml(it).pronto ? i : -1).filter(i => i >= 0).length;
    return Array.from({ length: total }, (_, i) => `<i class="${i < feitos ? 'f' : ''}"></i>`).join('');
}

function asstTelaIntro() {
    const pendentes = itensXmlDetectados.filter(it => !statusItemXml(it).pronto).length;
    return `<div class="onb-peq">NF ${onbEsc(nfeInfoAtual.nNF || '')} · ${onbEsc(nfeInfoAtual.fornecedor || '')}</div>
        <h1>Associar itens</h1>
        <p class="onb-l">Vamos passar pelos ${pendentes} ${pendentes === 1 ? 'item pendente' : 'itens pendentes'}: primeiro a cotação, depois o código do SP Data. Valores e divergências você confere no final, filtrados, como sempre.</p>
        <div class="onb-foot"><button type="button" class="onb-btn" onclick="asstRender()">Começar</button></div>`;
}

function asstTelaCotacao(e) {
    const dados = asstOpcoesCotacao(e.item);
    if (!dados.disponivel) return `<h2>${onbEsc(e.item.xProd || 'Item da NF')}</h2>
        <p class="onb-l">Escolha o Pedido/Cotação na tela de entrada antes de associar os itens.</p>
        <div class="onb-foot"><button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à entrada</button></div>`;
    const sugeridos = dados.sugeridos || new Set();
    const lista = dados.opcoes.map(o => `<button type="button" class="asst-linha" data-valor="${onbEsc(o.valor)}" data-txt="${onbEsc((o.titulo + ' ' + o.sub).toLowerCase())}" onclick="asstEscolherCotacao(this.dataset.valor)">
        <b>${onbEsc(o.titulo)}${sugeridos.has(o.valor) ? ' <span class="asst-sug">sugerido</span>' : ''}</b><small>${onbEsc(o.sub)}</small></button>`).join('');
    return `<div class="onb-peq">Item ${e.idx + 1} de ${itensXmlDetectados.length} · cotação</div>
        <h2>${onbEsc(e.item.xProd || 'Item da NF')}</h2>
        <p class="onb-l">${onbEsc(e.item.quantidade ? 'Qtd ' + e.item.quantidade + ' · ' : '')}Escolha o item da cotação. Ao escolher, ele também fica vinculado ao cadastro.</p>
        <input class="asst-busca" type="search" placeholder="Buscar por código ou nome" oninput="asstFiltrar(this.value)">
        <div id="asst-lista">${lista || '<p class="onb-peq">Nenhum item nesta cotação.</p>'}</div>
        <div class="onb-foot"><button type="button" class="onb-btn asst-secundario" onclick="asstEscolherCotacao('${SEM_COTACAO_VALOR}')">Sem cotação (compra direta)</button></div>`;
}

function asstFiltrar(texto) {
    const t = String(texto || '').trim().toLowerCase();
    document.querySelectorAll('#asst-lista .asst-linha').forEach(b => { b.style.display = !t || (b.dataset.txt || '').includes(t) ? '' : 'none'; });
}

async function asstEscolherCotacao(valor) {
    const e = asstEtapaAtual();
    if (!e) return;
    const chave = e.st.chave;
    if (valor === SEM_COTACAO_VALOR) {
        marcarItemSemCotacaoXml(chave, true);
    } else {
        const sep = valor.indexOf('::');
        const pedido = sep >= 0 ? valor.slice(0, sep) : null;
        const cod = sep >= 0 ? valor.slice(sep + 2) : valor;
        await confirmarAssociacaoFornecedor(chave, cod, pedido);
    }
    asstRender();
}

function asstTelaSp(e) {
    const sugestoes = (e.item.nomeOficial ? buscarSugestoesSpData(e.item.nomeOficial) : []).slice(0, 8);
    const lista = sugestoes.map(p => `<button type="button" class="asst-linha" onclick="asstEscolherSp('${onbEsc(e.spCode)}', '${onbEsc(p.codigo)}', '${onbEsc(e.st.chave)}')">
        <b>${onbEsc(p.codigo)} — ${onbEsc(p.nome)}</b><small>${onbEsc(p.unidade || '')}</small></button>`).join('');
    return `<div class="onb-peq">Item ${e.idx + 1} de ${itensXmlDetectados.length} · código SP Data</div>
        <h2>${onbEsc(e.item.xProd || 'Item da NF')}</h2>
        <p class="onb-l">${lista ? 'Sugestões pelo nome do item:' : 'Nenhuma sugestão automática. Busque pelo nome ou código.'}</p>
        <input class="asst-busca" type="search" placeholder="Buscar no SP Data" oninput="asstBuscarSp(this.value, '${onbEsc(e.spCode)}', '${onbEsc(e.st.chave)}')">
        <div id="asst-lista-sp">${lista}</div>
        <div class="onb-foot"><button type="button" class="onb-btn asst-secundario" onclick="asstDepoisSp('${onbEsc(e.st.chave)}')">Deixar para depois</button></div>`;
}

function asstBuscarSp(texto, spCode, chave) {
    const t = String(texto || '').trim();
    const cont = document.getElementById('asst-lista-sp');
    if (!cont) return;
    const achados = t ? buscarSugestoesSpData(t).slice(0, 8) : [];
    cont.innerHTML = achados.map(p => `<button type="button" class="asst-linha" onclick="asstEscolherSp('${onbEsc(spCode)}', '${onbEsc(p.codigo)}', '${onbEsc(chave)}')">
        <b>${onbEsc(p.codigo)} — ${onbEsc(p.nome)}</b><small>${onbEsc(p.unidade || '')}</small></button>`).join('')
        || (t ? '<p class="onb-peq">Nenhum produto encontrado.</p>' : '');
}

async function asstEscolherSp(spCode, codigoSp, chave) {
    await confirmarAssociacaoSpData(spCode, codigoSp, { silencioso: true });
    asstRender();
}

function asstDepoisSp(chave) {
    asstPuladosSp.add(chave);
    asstRender();
}

function asstTelaFim() {
    const pendentes = itensXmlDetectados.filter(it => !statusItemXml(it).pronto).length;
    return `<h1>Associações revisadas</h1>
        <p class="onb-l">${pendentes
            ? `${pendentes} ${pendentes === 1 ? 'item ainda está pendente' : 'itens ainda estão pendentes'}. Você resolve na tela normal (conversão de unidade ou o que faltar).`
            : 'Todos os itens estão associados.'}</p>
        <div class="onb-foot"><button type="button" class="onb-btn" onclick="fecharAssistenteAssociacoes()">Voltar à conferência</button></div>`;
}
// leandromendonssa
