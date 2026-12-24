// 12-recurso-lote-rastro.js — Recurso pelas cotações e lote/validade (Fase 43)
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// ===== Determinação do recurso pelas cotações (regra de negócio) =====
// Recurso público/externo (C/C) exige NO MÍNIMO 3 fornecedores disputando o
// item. Com menos (1 ou 2 cotaram), a compra é feita com Recurso Próprio.
// O número de fornecedores que cotaram cada item vem do relatório de
// fornecedores ganhadores do PRÓPRIO pedido (listaRelatorioGanhadores) — fato
// objetivo, comparado por código. Histórico de outros pedidos NÃO é base: o
// mesmo produto pode ser comprado ora com C/C, ora com Recurso Próprio.
// Sem o relatório (ou sem o item nele) o sistema não chuta: a escolha fica
// manual. Grava no MESMO lugar de sempre (cotacao.recursosPorItem).
// Mínimos: os dois campos de Configurações → Análise de cotações mandam;
// vazios, valem 3 (C/C) e 1 (Recurso Próprio).
function minimoFornecedoresCC() { const n = parseInt(appConfig.minimoCotacoesCC, 10); return n >= 1 ? n : 3; }
function minimoFornecedoresProprio() { const n = parseInt(appConfig.minimoCotacoesRecursoProprio, 10); return n >= 1 ? n : 1; }
function participantesDoItem(pedido, codigo) {
    const rel = listaRelatorioGanhadores.find(r => r.pedido === pedido);
    const item = rel && codigo ? (rel.itens || []).find(g => g.codigo === codigo) : null;
    const n = item ? Number(item.participantes) : NaN;
    return Number.isFinite(n) ? n : null;
}
// 2.19.2: resumo, por fornecedor ganhador, de quantos itens dele atingiram o mínimo de cotações (3 por padrão; abaixo disso a compra é com Recurso Próprio).
// Lê o mesmo dado do item (relatório de ganhadores do pedido); item sem dado no relatório conta à parte, nunca como "abaixo".
function resumoCotacoesDoFornecedor(pedido, produtos) {
    const minimo = minimoFornecedoresCC();
    const r = { minimo, total: 0, ok: 0, abaixo: [], semDado: 0 };
    (produtos || []).forEach(it => {
        r.total++;
        const n = participantesDoItem(pedido, it.codProduto);
        if (n === null) r.semDado++;
        else if (n >= minimo) r.ok++;
        else r.abaixo.push({ nome: it.nomeOficial || it.descricao || it.codProduto, n });
    });
    return r;
}
function htmlResumoCotacoesFornecedor(pedido, produtos) {
    const r = resumoCotacoesDoFornecedor(pedido, produtos);
    if (!r.total || r.semDado === r.total) return { curto: '', detalhe: '' };
    const conhecidos = r.total - r.semDado;
    let curto;
    if (r.abaixo.length) curto = `<div class="cf-cot3 alerta">⚠ ${r.abaixo.length} de ${r.total} ${r.total === 1 ? 'item' : 'itens'} com menos de ${r.minimo} cotações · Recurso Próprio</div>`;
    else curto = `<div class="cf-cot3 ok">✓ ${conhecidos === r.total ? (r.total === 1 ? 'O item tem' : 'Todos os ' + r.total + ' itens têm') : conhecidos + ' de ' + r.total + ' itens têm'} ${r.minimo}+ cotações</div>`;
    const detalhe = r.abaixo.length
        ? `<div class="ctl-inf cf-inf">Abaixo de ${r.minimo} cotações (Recurso Próprio): ${r.abaixo.map(x => `${escRel(x.nome)} (${x.n})`).join(', ')}${r.semDado ? ` · ${r.semDado} sem dado no relatório` : ''}</div>`
        : (r.semDado ? `<div class="ctl-inf cf-inf">${r.semDado} ${r.semDado === 1 ? 'item sem dado' : 'itens sem dado'} no relatório de cotações.</div>` : '');
    return { curto, detalhe };
}
function determinarRecursoPorCotacao(pedido, codigo) {
    const n = participantesDoItem(pedido, codigo);
    if (n === null) return null;
    const minimo = minimoFornecedoresCC();
    if (n >= minimo) return { tipo: 'cc', participantes: n, minimo };
    if (n >= minimoFornecedoresProprio()) return { tipo: 'proprio', participantes: n, minimo };
    return null;
}
// 2.16.2: recurso que as cotações indicam para um item do pedido (a mesma regra acima), SEM gravar. Serve para as telas que só leem
// (ex.: NF que veio só do ERP) mostrarem o recurso em vez de "não definido" quando a cotação não gravou o recurso desse item.
function recursoEsperadoPelaCotacao(cot, codigo) {
    if (!cot || !codigo || !cot.origem) return '';
    const det = determinarRecursoPorCotacao(cot.pedido, codigo);
    return (det && calcularRecursoOficial(cot.origem, det.tipo)) || '';
}
function codigosSmartComprasDestaNf() {
    return [...new Set(itensXmlDetectados
        .filter(item => !item.semCotacao)
        .map(item => associacaoEfetivaXml(item) || (item.tratamentoXml && item.tratamentoXml.tipo === 'trocado' ? { codigoSmartCompras: item.tratamentoXml.codigo } : null))
        .filter(Boolean)
        .map(a => a.codigoSmartCompras))];
}
// Chamado ao salvar a NF (o salvamento é a confirmação do usuário): define, de
// uma vez, o recurso dos itens desta NF que ainda não têm e que a regra acima
// consegue determinar. Os demais ficam pra escolha manual.
// 2.56.0: recurso fixo do fornecedor desta NF (pelo CNPJ do emitente), '' se não tiver.
function recursoFixoDoFornecedorNfXml() {
    const k = String((nfeInfoAtual && nfeInfoAtual.cnpjEmit) || '').replace(/\D/g, '');
    return (k && recursosFixosCnpj[k]) || '';
}
// Recurso de UM item da NF em edição (antes de salvar). Nada aqui grava.
// Null = o item ainda não tem base (sem associação).
function recursoPrevistoItemXml(item, status) {
    if (!nfeInfoAtual) return null;
    if (item.semCotacao) {
        const cotDireta = pedidoSelecionadoXml ? listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml) : null;
        const destino = (cotDireta && cotDireta.origem) || destinoSemCotacaoXml;
        const chaveRec = 'd:' + item.cProd;
        if (!destino) return { chaveRec, semDestino: true };
        const rasc = recursosRascunhoXml[chaveRec] || null;
        const proprio = calcularRecursoOficial(destino, 'proprio');
        const fixo = recursoFixoDoFornecedorNfXml(); // 2.56.0: fornecedor com recurso fixo vem com ele (editável)
        const ccDireto = calcularRecursoOficial(destino, 'cc');
        const padrao = fixo || (item.cotacaoExterna ? ccDireto : proprio);   // 2.96.33: cotação externa → C/C
        return { chaveRec, direto: true, cc: ccDireto, proprio, valor: rasc || padrao, motivo: rasc ? 'definido manualmente' : (fixo ? 'recurso fixo do fornecedor' : (item.cotacaoExterna ? 'cotação externa → C/C' : 'sem cotação do SmartCompras → Recurso Próprio')) };
    }
    const assocRec = (status && (status.associacao || status.associacaoRecurso)) || null; // 2.17.3: item trocado herda o recurso do item pedido
    if (!assocRec) return null;
    const codigo = assocRec.codigoSmartCompras;
    const temItem = c => (c.itens || []).some(i => i.codProduto === codigo);
    const cotDaAssociacao = assocRec.pedido ? listaCotacoes.find(c => c.pedido === assocRec.pedido) : null;
    const cot = (cotDaAssociacao && temItem(cotDaAssociacao)) ? cotDaAssociacao
        : listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml && temItem(c))
        || cotacoesSelecionadasXml().map(p => listaCotacoes.find(c => c.pedido === p)).find(c => c && temItem(c))
        || listaCotacoes.find(temItem);
    const chaveRec = 'c:' + codigo;
    if (!cot || !cot.origem) return { chaveRec, semOrigem: true };
    const existente = (cot.recursosPorItem || {})[codigo] || null;
    const det = determinarRecursoPorCotacao(cot.pedido, codigo);
    const esperado = det ? calcularRecursoOficial(cot.origem, det.tipo) : null;
    const detTipo = det ? det.tipo : null;
    const rasc = recursosRascunhoXml[chaveRec] || null;
    const fixo = recursoFixoDoFornecedorNfXml(); // 2.56.0: sem recurso gravado, o fixo do fornecedor vale antes da regra das cotações
    const valor = rasc || existente || fixo || esperado;
    const conforme = det ? `conforme as cotações: ${det.participantes} fornecedor(es) cotaram (C/C exige ${det.minimo} ou mais)` : 'já definido';
    let motivo = '';
    if (rasc) motivo = esperado && rasc !== esperado ? `definido manualmente (as cotações indicariam ${esperado})` : 'definido manualmente';
    else if (existente) motivo = esperado && existente !== esperado ? `já definido (as cotações indicariam ${esperado})` : conforme;
    else if (fixo) motivo = 'recurso fixo do fornecedor';
    else if (det) motivo = conforme;
    return { chaveRec, cotacao: cot, codigo, cc: calcularRecursoOficial(cot.origem, 'cc'), proprio: calcularRecursoOficial(cot.origem, 'proprio'), valor, motivo, detTipo };
}


// ===================================================================
// 2.96.78: fornecedor que não cota no SmartCompras. Não escolhe recurso (pode ser Santa Casa ou CTI): só diz que não existe pedido a vincular.
function fornecedorSemCotacao(cnpj) { const k = String(cnpj || '').replace(/\D/g, ''); return !!(k && semCotacaoCnpj[k]); }
async function definirSemCotacaoDoFornecedor(docId, marcado) {
    const doc = (typeof listaFornecedoresSpData !== 'undefined' ? listaFornecedoresSpData : []).find(d => d.id === docId);
    const chaves = ((doc && doc.cnpjs) || []).map(c => String(c.cnpj || '').replace(/\D/g, '')).filter(Boolean);
    if (!chaves.length) return toast('Este fornecedor não tem CNPJ cadastrado: a marca precisa de CNPJ.');
    const anterior = { ...semCotacaoCnpj };
    chaves.forEach(k => { if (marcado) semCotacaoCnpj[k] = true; else delete semCotacaoCnpj[k]; });
    try {
        await settingsDocRef.update({ semCotacaoCnpj: semCotacaoCnpj });
        toast(marcado ? '✓ Fornecedor marcado: não cota no SmartCompras.' : '✓ Marca removida.');
        if (typeof renderListaFornecedoresUnificada === 'function') renderListaFornecedoresUnificada();
        if (typeof renderAuditoriaRetroativa === 'function') try { renderAuditoriaRetroativa(); } catch (e) { }
    } catch (e) {
        semCotacaoCnpj = anterior;
        console.error('Erro ao salvar fornecedor sem cotação:', e);
        toast('✕ Erro ao salvar a marca.');
    }
}
// 2.56.0: grava (ou tira, com valor vazio) o recurso fixo de um fornecedor, pelo CNPJ dos documentos dele. Só afeta NFs novas (Entrada de NF); as já salvas mantêm o recurso que têm.
async function definirRecursoFixoDoFornecedor(docId, valor) {
    const doc = (typeof listaFornecedoresSpData !== 'undefined' ? listaFornecedoresSpData : []).find(d => d.id === docId);
    const chaves = ((doc && doc.cnpjs) || []).map(c => String(c.cnpj || '').replace(/\D/g, '')).filter(Boolean);
    if (!chaves.length) return toast('Este fornecedor não tem CNPJ cadastrado: o recurso fixo precisa de CNPJ.');
    const anterior = { ...recursosFixosCnpj };
    chaves.forEach(k => { if (valor) recursosFixosCnpj[k] = valor; else delete recursosFixosCnpj[k]; });
    try {
        await settingsDocRef.update({ recursosFixosCnpj: recursosFixosCnpj });
        toast(valor ? `✓ Recurso fixo: ${valor}` : '✓ Recurso fixo removido.');
        if (typeof renderListaFornecedoresUnificada === 'function') renderListaFornecedoresUnificada();
    } catch (e) {
        recursosFixosCnpj = anterior;
        console.error('Erro ao salvar recurso fixo do fornecedor:', e);
        toast('✕ Erro ao salvar o recurso fixo.');
    }
}

// --- FASE 43: LOTE E VALIDADE ESCRITOS EM TEXTO (xProd / infAdProd) ---
// ===================================================================
// O SPData só lê <rastro><nLote/><qLote/><dVal/></rastro>. Muitos fornecedores escrevem lote e validade em texto livre no fim do
// nome do produto (ex.: "LOTE: X DT VAL: dd/mm/aaaa" ou "Lote * Data Venc..: X * dd/mm/aaaa"). Desde a 2.0.3 o app LÊ esse texto e
// já coloca o <rastro> no XML sozinho — sem pedir confirmação nem digitação. Só ficam de fora (com aviso) os casos em que a validade
// é impossível (ex.: ano 3000, data que não existe, anterior à emissão). Quando o item já tem <rastro> no XML, nada é mexido.
// infCpl (texto geral da NF) não é usado: não dá pra saber a qual item o lote pertence.
function extrairLoteValidadeTexto(texto, fonte, emissaoISO) {
    const t = String(texto || '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    const DATA = '(\\d{1,2})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{4}|\\d{2})(?![\\d])';
    const MESANO = '(\\d{1,2})[\\/.\\-](\\d{4})(?![\\d\\/])';
    const LOTE_TOKEN = '([A-Za-z0-9][A-Za-z0-9\\/\\-._]*)';
    const ROTULO_LOTE = '(?:LOTE|LT)\\b\\.?';
    const ROTULO_VAL = '(?:DT\\.?\\s*|DATA\\s*(?:DE\\s*)?)?(?:VENCIMENTO|VENC|VALIDADE|VALID|VAL)\\w*\\.*';
    let lote = null, d = null, m;
    // 1) rótulos juntos e valores juntos: "Lote * Data Venc..: N1154 * 30/06/2031"
    m = t.match(new RegExp('\\b' + ROTULO_LOTE + '[\\s*|;:/\\-]*' + ROTULO_VAL + '[\\s.:*|;\\-]*' + LOTE_TOKEN + '\\s*[*|;,/\\-]*\\s*' + DATA, 'i'));
    if (m) { lote = m[1]; d = { dia: m[2], mes: m[3], ano: m[4] }; }
    // 2) rótulo e valor lado a lado: "LOTE: X ... DT VAL: dd/mm/aaaa" (ou mm/aaaa)
    if (!lote) {
        const mL = t.match(new RegExp('\\b' + ROTULO_LOTE + '[\\s*|;:#\\-]*(?:N[º°o]\\.?\\s*)?' + LOTE_TOKEN, 'i'));
        const mV = t.match(new RegExp('\\b' + ROTULO_VAL + '[\\s.:*|;\\-]*' + DATA, 'i'));
        const mM = !mV ? t.match(new RegExp('\\b' + ROTULO_VAL + '[\\s.:*|;\\-]*' + MESANO, 'i')) : null;
        if (mL && (mV || mM)) {
            lote = mL[1];
            if (mV) d = { dia: mV[1], mes: mV[2], ano: mV[3] };
            else { const ult = new Date(Date.UTC(Number(mM[2]), Number(mM[1]), 0)).getUTCDate(); d = { dia: String(ult), mes: mM[1], ano: mM[2] }; }
        }
    }
    if (!lote || !d) return null;
    lote = lote.replace(/[.\-_\/]+$/, '');
    if (!lote || /^(DT|VAL|VALIDADE|VENC|VENCIMENTO|DATA|N)$/i.test(lote)) return null;
    let ano = Number(d.ano); if (d.ano.length === 2) ano += 2000;
    const dia = Number(d.dia), mes = Number(d.mes);
    const dd = String(dia).padStart(2, '0'), mm = String(mes).padStart(2, '0');
    const validadeBR = `${dd}/${mm}/${ano}`;
    const iso = `${ano}-${mm}-${dd}`;
    const dt = new Date(Date.UTC(ano, mes - 1, dia));
    const calendarioOk = dt.getUTCFullYear() === ano && dt.getUTCMonth() === mes - 1 && dt.getUTCDate() === dia;
    let motivo = null;
    if (!calendarioOk) motivo = 'data inexistente';
    else if (ano < 2000 || ano > 2099) motivo = `ano ${ano} fora do esperado`;
    else if (emissaoISO && iso < String(emissaoISO).slice(0, 10)) motivo = 'anterior à emissão da NF';
    return { fonte, lote, validadeBR, validadeISO: motivo ? null : iso, valida: !motivo, motivo };
}
// 2.96.84: só o LOTE no texto, sem validade ("L: 85145", "LOTE: 020826"). Serve para MOSTRAR no item; NUNCA entra no XML (o <rastro> exige validade). // leandromendonssa
function extrairSoLoteTexto(texto) {
    const t = String(texto || '').replace(/\s+/g, ' ').trim();
    const m = t.match(/(?:^|[\s*|;(\[])(?:LOTE|LT|L)\s*[:.]\s*(?:N[º°o]\.?\s*)?([A-Za-z0-9][A-Za-z0-9\/\-._]*)/i);
    if (!m) return null;
    const lote = m[1].replace(/[.\-_\/]+$/, '');
    return (lote.length >= 3 && /\d/.test(lote) && !/^(DT|VAL|VALIDADE|VENC|VENCIMENTO|DATA)$/i.test(lote)) ? lote : null;
}
function dataISOParaBR(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }

// 2.96.8: AVISO DE VALIDADE CURTA OU VENCIDA NA ENTRADA — quando o XML carrega, a validade de cada item (do <rastro> ou a lida do texto)
// é conferida na hora: vencida ou com poucos dias aparece no topo da Entrada de NF e no próprio item. Item sem validade no XML não entra
// no aviso (muito produto não tem validade na NF). O limite de "curta" é configurável em Ajustes → Análise de Cotações (padrão 90 dias).
function validadeCurtaDias() { const n = parseInt((typeof appConfig !== 'undefined' && appConfig.validadeCurtaDias), 10); return n >= 1 ? n : 90; }
function diasParaValidadeISO(iso, hojeISO) { // dias inteiros de hoje até a validade; negativo = vencida há N dias; null = sem data válida
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const hoje = String(hojeISO || (typeof dataLocalISO === 'function' ? dataLocalISO() : new Date().toISOString().slice(0, 10)));
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10));
    return Math.round(t / 86400000);
}
function validadeEfetivaDoItemXml(item) { // a validade que vale pro aviso: a mais próxima de vencer, entre os lotes do XML e a lida do texto
    const isos = [];
    (item.rastros || []).forEach(r => { if (r.dVal) isos.push(String(r.dVal).slice(0, 10)); });
    if (item.rastroDecidido && item.rastroDecidido.validadeISO) isos.push(String(item.rastroDecidido.validadeISO).slice(0, 10));
    if (!isos.length) return null;
    const iso = isos.sort()[0];
    const lotes = (item.rastros || []).filter(r => String(r.dVal || '').slice(0, 10) === iso).map(r => r.nLote).filter(Boolean);
    if (item.rastroDecidido && String(item.rastroDecidido.validadeISO).slice(0, 10) === iso) lotes.push(item.rastroDecidido.lote);
    return { iso, lote: lotes[0] || '', dias: diasParaValidadeISO(iso) };
}
function analisarValidadesXml(itens, limiteDias) {
    const limite = (limiteDias === undefined) ? validadeCurtaDias() : limiteDias;
    const r = { vencidas: [], curtas: [], semValidade: 0 };
    (itens || []).forEach((item, idx) => {
        const v = validadeEfetivaDoItemXml(item);
        if (!v || v.dias === null) { r.semValidade++; return; }
        const e = { idx, nome: item.nomeOficial || item.xProd || item.cProd || ('Item ' + (idx + 1)), lote: v.lote, validadeISO: v.iso, validadeBR: dataISOParaBR(v.iso), dias: v.dias };
        if (v.dias < 0) r.vencidas.push(e);
        else if (v.dias <= limite) r.curtas.push(e);
    });
    return r;
}
function textoDiasValidade(dias) { // "vencida há 5 dias" / "vence hoje" / "vence em 10 dias"
    if (dias < 0) return 'vencida há ' + (-dias) + (dias === -1 ? ' dia' : ' dias');
    if (dias === 0) return 'vence hoje';
    return 'vence em ' + dias + (dias === 1 ? ' dia' : ' dias');
}
function htmlAvisoValidadeXml() { // banner do topo da Entrada de NF; vazio quando não há nada a avisar
    if (typeof itensXmlDetectados === 'undefined' || !itensXmlDetectados.length) return '';
    const a = analisarValidadesXml(itensXmlDetectados);
    if (!a.vencidas.length && !a.curtas.length) return '';
    const linha = e => `<div class="xml-validade-linha"><span class="xml-validade-nome">${escRel(e.nome)}</span><span class="xml-validade-meta">${e.lote ? 'lote ' + escRel(e.lote) + ' · ' : ''}validade ${escRel(e.validadeBR)} — ${escRel(textoDiasValidade(e.dias))}</span></div>`;
    let h = '';
    if (a.vencidas.length) h += `<div class="xml-validade-aviso vencida"><div class="xml-validade-titulo">⛔ ${a.vencidas.length} ${a.vencidas.length === 1 ? 'item com validade vencida' : 'itens com validade vencida'} — confira antes de salvar</div>${a.vencidas.map(linha).join('')}</div>`;
    if (a.curtas.length) h += `<div class="xml-validade-aviso curta"><div class="xml-validade-titulo">⚠ ${a.curtas.length} ${a.curtas.length === 1 ? 'item com validade curta' : 'itens com validade curta'} (menos de ${validadeCurtaDias()} dias)</div>${a.curtas.map(linha).join('')}</div>`;
    return h;
}

const ELEMENTOS_ANTES_DO_RASTRO = ['cProd','cEAN','cBarra','xProd','NCM','NVE','CEST','indEscala','CNPJFab','cBenef','EXTIPI','CFOP','uCom','qCom','vUnCom','vProd','cEANTrib','cBarraTrib','uTrib','qTrib','vUnTrib','vFrete','vSeg','vDesc','vOutro','indTot','DI','detExport','xPed','nItemPed','nFCI'];
// Cria (ou atualiza) o <rastro> do item no XML de saída, na posição do leiaute da NF-e (depois de nFCI e antes de med/infProdEmb...).
// Idempotente: "Salvar" e "Baixar" chamam várias vezes. qLote = quantidade de SAÍDA (já convertida), como o SPData confere.
// 2.96.86: cria <rastro> só com lote e quantidade dentro de um <prod> (XML corrigido de NF já salva). Não faz nada se já houver <rastro>. // leandromendonssa
function criarRastroSoLoteNoProd(prod, lote, qLote) {
    if (!prod || !lote || prod.getElementsByTagName('rastro').length) return false;
    const doc = prod.ownerDocument, ns = prod.namespaceURI;
    const mk = (nome, texto) => { const e = ns ? doc.createElementNS(ns, nome) : doc.createElement(nome); e.textContent = texto; return e; };
    const r = ns ? doc.createElementNS(ns, 'rastro') : doc.createElement('rastro');
    r.appendChild(mk('nLote', String(lote))); r.appendChild(mk('qLote', Number(qLote).toFixed(3)));
    let ref = null;
    Array.from(prod.children).forEach(c => { if (ELEMENTOS_ANTES_DO_RASTRO.includes(c.localName)) ref = c; });
    if (ref && ref.nextSibling) prod.insertBefore(r, ref.nextSibling); else prod.appendChild(r);
    return true;
}
function aplicarRastroDecididoNoXml(item) {
    if (item.rastros.length) return; // já tem <rastro> no XML: não mexe (a conversão de qLote é tratada à parte)
    const prod = item.prod;
    // 2.96.86: lote lido do texto SEM validade entra no <rastro> só com nLote e qLote (sem dVal, sem data inventada). O SP Data pode ou não aceitar.
    const soLote = !item.rastroDecidido && item.loteSoTexto ? item.loteSoTexto : '';
    if (!item.rastroDecidido && !soLote) {
        if (item.rastroEl && item.rastroEl.parentNode) item.rastroEl.parentNode.removeChild(item.rastroEl);
        item.rastroEl = null; return;
    }
    const doc = prod.ownerDocument, ns = prod.namespaceURI;
    const mk = (nome, texto) => { const e = ns ? doc.createElementNS(ns, nome) : doc.createElement(nome); e.textContent = texto; return e; };
    if (item.rastroEl && item.rastroEl.parentNode) item.rastroEl.parentNode.removeChild(item.rastroEl);
    const r = ns ? doc.createElementNS(ns, 'rastro') : doc.createElement('rastro');
    r.appendChild(mk('nLote', soLote || item.rastroDecidido.lote));
    r.appendChild(mk('qLote', (item.qComOriginal * item.fator).toFixed(3)));
    if (!soLote) r.appendChild(mk('dVal', item.rastroDecidido.validadeISO));
    let ref = null;
    Array.from(prod.children).forEach(c => { if (ELEMENTOS_ANTES_DO_RASTRO.includes(c.localName)) ref = c; });
    if (ref && ref.nextSibling) prod.insertBefore(r, ref.nextSibling); else prod.appendChild(r);
    item.rastroEl = r;
}

// 2.0.3: o lote lido do texto entra no XML automaticamente (ver detecção em 10-entrada-nf-xml.js). Aqui só há o resultado e,
// se você não quiser aquele lote, um "Remover" (e "Aplicar" para voltar atrás). Nenhum campo para digitar.
function aplicarLoteXml(idx) {
    const it = itensXmlDetectados[idx]; if (!it || !it.loteCandidato || !it.loteCandidato.valida) return;
    it.rastroDecidido = { lote: it.loteCandidato.lote, validadeISO: it.loteCandidato.validadeISO, origem: 'texto' };
    renderAssociacaoCotacaoXml();
}
function removerLoteXml(idx) { const it = itensXmlDetectados[idx]; if (!it) return; it.rastroDecidido = null; renderAssociacaoCotacaoXml(); }

function htmlLoteXml(item, idx) {
    const chip = (classe, txt) => `<span class="xml-item-badge ${classe}">${txt}</span>`;
    // 2.96.8: selo de validade no próprio item (vencida/curta); sem validade no XML, sem selo.
    const vVal = validadeEfetivaDoItemXml(item);
    const seloVal = (!vVal || vVal.dias === null) ? '' : vVal.dias < 0 ? ` <span class="xml-item-badge vencida">Vencida há ${-vVal.dias} ${vVal.dias === -1 ? 'dia' : 'dias'}</span>` : vVal.dias <= validadeCurtaDias() ? ` <span class="xml-item-badge curta">Vence em ${vVal.dias} ${vVal.dias === 1 ? 'dia' : 'dias'}</span>` : '';
    if (item.rastros.length) {
        const r = item.rastros[0];
        return `<div class="xml-item-lote">${chip('pronto', 'Lote no XML')} <span class="xml-item-meta">${escRel(r.nLote)}${r.dVal ? ' · validade ' + escRel(dataISOParaBR(r.dVal) || r.dVal) : ''}${item.rastros.length > 1 ? ` (+${item.rastros.length - 1} lote(s))` : ''}</span>${seloVal}</div>`;
    }
    if (item.rastroDecidido) {
        const d = item.rastroDecidido;
        return `<div class="xml-item-lote">${chip('pronto', '✓ Lote entra no XML')} <span class="xml-item-meta">${escRel(d.lote)} · validade ${dataISOParaBR(d.validadeISO)}</span>${seloVal}
            <div class="xml-item-acao"><button type="button" class="link-discreto" onclick="removerLoteXml(${idx})">Remover</button></div></div>`;
    }
    const c = item.loteCandidato;
    if (c && c.valida) {
        return `<div class="xml-item-lote">${chip('neutro', 'Lote removido')} <span class="xml-item-meta">${escRel(c.lote)} · validade ${escRel(c.validadeBR)}</span>
            <div class="xml-item-acao"><button type="button" class="link-discreto" onclick="aplicarLoteXml(${idx})">Aplicar</button></div></div>`;
    }
    if (!c && item.loteSoTexto) return `<div class="xml-item-lote">${chip('neutro', 'Lote no texto')} <span class="xml-item-meta">${escRel(item.loteSoTexto)} · sem validade: entra no XML só com o lote (sem data)</span></div>`;
    if (c) return `<div class="xml-item-lote"><div class="xml-item-meta xml-lote-aviso">Lote ${escRel(c.lote)} / validade ${escRel(c.validadeBR)} no texto do produto não entraram no XML: ${escRel(c.motivo)}.</div></div>`;
    return '';
}

function htmlRecursoItemXml(item, idx, status) {
    const r = recursoPrevistoItemXml(item, status);
    if (!r) return '';
    if (r.semDestino) return '<em>Recurso: defina o destino (Santa Casa/CTI) desta NF pra definir o recurso.</em>';
    if (r.semOrigem) return '<em>Recurso: a cotação deste item não tem a Origem (Santa Casa/CTI) definida.</em>';
    if (r.valor) {
        const trocarPara = r.valor === r.cc ? 'proprio' : 'cc';
        const rotulo = trocarPara === 'cc' ? r.cc : r.proprio;
        const forcandoContraRegra = r.detTipo && r.valor !== (r.detTipo === 'cc' ? r.cc : r.proprio); // já é uma exceção manual — sempre reversível
        const valeAPenaSugerirTroca = r.detTipo !== 'cc' || forcandoContraRegra; // "trocar" só faz sentido abaixo do mínimo (ou desfazendo uma exceção)
        const acaoHTML = valeAPenaSugerirTroca
            ? `<button type="button" class="central-status-toggle" onclick="definirRecursoNfXml(${idx}, '${trocarPara}')">Trocar pra ${escRel(rotulo)}</button>`
            : `<button type="button" class="link-discreto" onclick="definirRecursoNfXml(${idx}, '${trocarPara}')">Corrigir recurso</button>`;
        return `Recurso: <strong>${escRel(r.valor)}</strong> — ${escRel(r.motivo)} ${acaoHTML}`;
    }
    return `<em>Recurso: não dá pra definir pelas cotações — este pedido não tem o relatório de fornecedores ganhadores com este item. Escolha:</em> `
        + `<button type="button" class="central-status-toggle" onclick="definirRecursoNfXml(${idx}, 'cc')">${escRel(r.cc)}</button> `
        + `<button type="button" class="central-status-toggle" onclick="definirRecursoNfXml(${idx}, 'proprio')">${escRel(r.proprio)}</button>`;
}

// 2.9.9: UM botão para o recurso da NF inteira. Aplica a mesma escolha (C/C ou Próprio) a todos os itens que têm base
// (cotação com Origem, ou destino definido nos itens diretos); os que não têm base ficam como estão e são avisados.
function alvosRecursoTodosXml() {
    if (!nfeInfoAtual) return [];
    return itensXmlDetectados
        .map((item, idx) => ({ item, idx, r: recursoPrevistoItemXml(item, statusItemXml(item)) }))
        .filter(x => x.r && !x.r.semDestino && !x.r.semOrigem && x.r.cc && x.r.proprio);
}
function htmlRecursoTodosNfXml() {
    const alvos = alvosRecursoTodosXml();
    if (alvos.length < 2) return '';
    const valores = new Set(alvos.map(a => a.r.valor || ''));
    const mesmaOrigem = new Set(alvos.map(a => a.r.cc)).size === 1;
    const rotCC = mesmaOrigem ? alvos[0].r.cc : 'C/C', rotPR = mesmaOrigem ? alvos[0].r.proprio : 'Recurso Próprio';
    let resumo;
    if (valores.size === 1 && [...valores][0]) resumo = `Os ${alvos.length} itens estão em <strong>${escRel([...valores][0])}</strong>.`;
    else if (valores.has('')) resumo = `${alvos.filter(a => !a.r.valor).length} de ${alvos.length} itens ainda sem recurso.`;
    else resumo = `Há itens em C/C e em Recurso Próprio: ao salvar, a NF inteira fica em ${escRel(mesmaOrigem ? alvos[0].r.proprio : 'Recurso Próprio')} (uma NF tem um recurso só).`;
    return `<div class="xml-recurso-todos"><div class="xml-recurso-todos-txt"><strong>Recurso da NF inteira</strong><span>${resumo}</span></div>`
        + `<div class="xml-recurso-todos-bt"><button type="button" class="central-status-toggle" onclick="definirRecursoTodosNfXml('cc')">${escRel(rotCC)}</button>`
        + `<button type="button" class="central-status-toggle" onclick="definirRecursoTodosNfXml('proprio')">${escRel(rotPR)}</button></div></div>`;
}
async function definirRecursoTodosNfXml(tipo) {
    const alvos = alvosRecursoTodosXml();
    if (!alvos.length) return toast('Nenhum item com base para definir o recurso.');
    const porCotacao = new Map(); let direto = false;
    alvos.forEach(({ r }) => {
        const oficial = tipo === 'cc' ? r.cc : r.proprio;
        recursosRascunhoXml[r.chaveRec] = oficial;
        if (r.direto) direto = true;
        else if (r.cotacao) { if (!porCotacao.has(r.cotacao)) porCotacao.set(r.cotacao, {}); porCotacao.get(r.cotacao)[r.codigo] = oficial; }
    });
    if (nfSalvaXml) {
        try {
            for (const [cot, novos] of porCotacao) await gravarRecursoCotacaoXml(cot, novos);
            if (direto) await salvarNfProcessada(); if (typeof resolverNaoFaturadosPelaNf === 'function') { try { await resolverNaoFaturadosPelaNf(); } catch (e) { console.error('Não faturados:', e); } }   // 2.96.42: também baixa o "não faturado" por estes caminhos de salvar
        } catch (e) { console.error('Erro ao salvar o recurso da NF:', e); toast('✕ Erro ao salvar o recurso. Tente novamente.'); }
    }
    const fora = itensXmlDetectados.length - alvos.length;
    toast(`✓ Recurso aplicado a ${alvos.length} iten(s)${fora > 0 ? ` — ${fora} sem base (cotação/destino) ficaram como estavam` : ''}.`);
    renderAssociacaoCotacaoXml();
}

async function gravarRecursoCotacaoXml(cotacao, novos) {
    await cotacoesCollection.doc(cotacao.pedido).set({ recursosPorItem: novos }, { merge: true });
    cotacao.recursosPorItem = { ...(cotacao.recursosPorItem || {}), ...novos };
}

// Antes de salvar, a escolha fica só na tela (rascunho); depois de salvar,
// trocar o recurso grava na hora (cotação, ou a própria NF nos itens diretos).
async function definirRecursoNfXml(idx, tipo) {
    const item = itensXmlDetectados[idx];
    if (!item) return;
    const r = recursoPrevistoItemXml(item, statusItemXml(item));
    if (!r || r.semDestino || r.semOrigem) return;
    const oficial = tipo === 'cc' ? r.cc : r.proprio;
    if (!oficial) return;
    recursosRascunhoXml[r.chaveRec] = oficial;
    if (nfSalvaXml) {
        try {
            if (r.direto) await salvarNfProcessada(); if (typeof resolverNaoFaturadosPelaNf === 'function') { try { await resolverNaoFaturadosPelaNf(); } catch (e) { console.error('Não faturados:', e); } }   // 2.96.42: também baixa o "não faturado" por estes caminhos de salvar
            else await gravarRecursoCotacaoXml(r.cotacao, { [r.codigo]: oficial });
        } catch (e) {
            console.error('Erro ao salvar o recurso:', e);
            toast('✕ Erro ao salvar o recurso. Tente novamente.');
        }
    }
    renderAssociacaoCotacaoXml();
}

// Ao salvar a NF (a confirmação do usuário): grava na cotação o recurso dos
// itens (o que a regra das cotações determinou e/ou o que foi trocado na
// tela). Nunca sobrescreve um recurso já definido sem uma troca explícita.
async function aplicarRecursoPorCotacaoNf() {
    if (!nfeInfoAtual) return [];
    const porCotacao = new Map();
    // 2.28.0: uma NF tem UM recurso só: se algum item é Recurso Próprio (menos de 3 cotações), todos os itens desta NF ficam em Recurso Próprio.
    const temProprio = alvosRecursoTodosXml().some(a => a.r.valor && a.r.valor === a.r.proprio);
    itensXmlDetectados.forEach(item => {
        if (item.semCotacao) return;
        const r = recursoPrevistoItemXml(item, statusItemXml(item));
        if (!r || !r.valor || !r.cotacao) return;
        const valor = (temProprio && r.proprio) ? r.proprio : r.valor;
        if ((r.cotacao.recursosPorItem || {})[r.codigo] === valor) return;
        if (!porCotacao.has(r.cotacao)) porCotacao.set(r.cotacao, {});
        porCotacao.get(r.cotacao)[r.codigo] = valor;
    });
    const aplicados = [];
    for (const [cotacao, novos] of porCotacao) {
        try { await gravarRecursoCotacaoXml(cotacao, novos); aplicados.push(...Object.keys(novos)); }
        catch (e) { console.error('Erro ao definir recurso pelas cotações:', e); }
    }
    return aplicados;
}

async function baixarXmlConvertido() {
    if (!xmlDocAtual) return;
    if (!verificarBloqueioEAvisar()) return;
    confirmarAlteracoesEExecutar(executarBaixarXmlConvertido);
}

async function executarBaixarXmlConvertido() {
    await salvarExcecoesConversao(aplicarConversaoNoXmlDom());

    const serializer = new XMLSerializer();
    let xmlString = serializer.serializeToString(xmlDocAtual);
    if (!xmlString.startsWith('<?xml')) xmlString = '<?xml version="1.0" encoding="UTF-8"?>' + xmlString;

    const blob = new Blob([xmlString], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (window.nomePadraoDeXml && nomePadraoDeXml(xmlString, ' corrigido')) || (nomeArquivoXmlOriginal.replace(/\.(xml|txt)$/i, '') + '-corrigido.xml'); // 2.40.0: apelido do fornecedor + nº da NF
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('✓ XML corrigido baixado!');
}

// ============================================================
// MÓDULO DE AUDITORIA — formulário estruturado de divergências de
// materiais recebidos. Gera automaticamente Anotação, WhatsApp e E-mail
// a partir dos mesmos dados, sem repetição de digitação.
// Reaproveita: anotacoesTextoCollection, appConfig/settingsDocRef, toast(),
// switchToScreen(), showConfirmModal(). Não altera nenhuma dessas funções.
// ============================================================

let divergenciasAuditoria = [];
let contadorDivergenciaId = 0;
let saidaAuditoriaAtiva = 'mensagem';
// 2.96.37: copiar/compartilhar o texto da auditoria já a marca como relatada (quem copia, envia).
let auditoriaTextoEnviado = false, auditoriaUltimaSalva = null;   // auditoriaUltimaSalva = { id, o, n } da última ocorrência salva

// Definição dos tipos de divergência e seus campos dinâmicos. Pra adicionar um
// tipo novo no futuro, basta acrescentar uma entrada aqui — o formulário e a
// geração de texto se adaptam sozinhos.
// Três tipos-pilares fixos (item 13 da rodada de correção), definidos pela
// combinação exata de onde o produto aparece ou não: cotação / NF / físico.
// Os demais tipos (produto diferente, avaria, carta de correção, valor,
// especificação) continuam existindo por não serem redundantes com esses
// três — descrevem problemas de natureza diferente (identidade do produto,
// condição física, preço), não disponibilidade/quantidade.
// Cada tipo com multiMaterial:true permite adicionar VÁRIOS materiais dentro
// da MESMA ocorrência (mesmo pedido/NF/fornecedor) — não precisa mais criar
// uma auditoria separada por material.
const TIPOS_DIVERGENCIA_AUDITORIA = {
    'nao_faturado': { label: 'Não faturado', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' }
    ]},
    'nao_entregue': { label: 'Não entregue', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' }
    ]},
    'nao_cotado': { label: 'Não foi cotado', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' }
    ]},
    // 2.76.0: pendências SEM pedido/NF obrigatórios (só o fornecedor): falta a NF de um produto / falta cotação. Aparecem na aba "Pendências" da Auditoria e no Resumo de pendências.
    'nf_pendente': { label: 'NF pendente (falta a NF do produto)', multiMaterial: true, avulsa: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade (opcional)' }
    ]},
    'cotacao_pendente': { label: 'Cotação pendente (falta cotação)', multiMaterial: true, avulsa: true, campos: [
        { key: 'nfRef', label: 'N.F. sem cotação', obrigatorio: true },
        { key: 'produto', label: 'Produto (opcional)', maiusculo: true }
    ]},
    // 2.96.42: material que precisa voltar ao fornecedor (ex.: NF cancelada, devolução aguardando nota/tratativa). Avulsa: entra no Resumo de pendências por padrão.
    'devolucao_pendente': { label: 'Devolução pendente (material a devolver ao fornecedor)', multiMaterial: true, avulsa: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade (opcional)' },
        { key: 'nfRef', label: 'N.F. de origem (opcional)' }
    ]},
    'produto_diferente': { label: 'Produto diferente do pedido', multiMaterial: true, campos: [
        { key: 'produtoPedido', label: 'Produto Pedido', maiusculo: true },
        { key: 'produtoFaturado', label: 'Produto Faturado', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' },
        { key: 'unidade', label: 'Unidade', placeholder: 'frascos' }
    ]},
    'quantidade_diferente': { label: 'Quantidade faturada diferente da cotada', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidadeCotada', label: 'Quantidade Cotada' },
        { key: 'quantidadeFaturada', label: 'Quantidade Faturada' },
        { key: 'unidade', label: 'Unidade', placeholder: 'frascos' }
    ]},
    // 2.88.0: faturou e cotou certo, mas no físico veio a mais ou a menos.
    'quantidade_fisica': { label: 'Quantidade física diferente da NF (faturado e cotado certo)', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidadeNf', label: 'Quantidade faturada (NF)' },
        { key: 'quantidadeFisica', label: 'Quantidade recebida (físico)' },
        { key: 'unidade', label: 'Unidade', placeholder: 'frascos' }
    ]},
    'avariado': { label: 'Material avariado', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' },
        { key: 'unidade', label: 'Unidade', placeholder: 'ampolas' },
        { key: 'tipoDano', label: 'Tipo de Avaria', placeholder: 'quebradas' },
        { key: 'lote', label: 'Lote', obrigatorio: true },
        { key: 'validade', label: 'Validade', obrigatorio: true }
    ]},
    'solicitar_carta_correcao': { label: 'Solicitar carta de correção — lote/validade', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'loteInformado', label: 'Lote Informado (na NF)' },
        { key: 'loteRecebido', label: 'Lote Recebido (físico)' },
        { key: 'validadeInformada', label: 'Validade Informada (na NF)' },
        { key: 'validadeRecebida', label: 'Validade Recebida (físico)' }
    ]},
    'valor_diferente': { label: 'Valor diferente do pedido', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'quantidade', label: 'Quantidade' },
        { key: 'valorCotado', label: 'Valor unitário cotado' },
        { key: 'valorFaturado', label: 'Valor unitário faturado' }
    ]},
    'desacordo_especificacao': { label: 'Produto em desacordo com a especificação', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto', maiusculo: true },
        { key: 'especificacaoEsperada', label: 'Especificação Pedida' },
        { key: 'especificacaoRecebida', label: 'Especificação Recebida' }
    ]},
    'fornecedor_nao_entregou': { label: 'Fornecedor não entregou o pedido', multiMaterial: false, campos: [
        { key: 'fornecedorNome', label: 'Fornecedor (se diferente do informado acima)', maiusculo: true },
        { key: 'diasEmAberto', label: 'Dias em aberto sem entrega' },
        { key: 'observacao', label: 'Observação', textarea: true }
    ]},
    'nf_duplicada': { label: 'NF em duplicidade (pedido já entregue)', multiMaterial: false, campos: [
        { key: 'nfDuplicada', label: 'NF que veio em duplicidade' },
        { key: 'nfOriginal', label: 'NF em que os itens já tinham chegado' },
        { key: 'pedido', label: 'Pedido' },
        { key: 'desfecho', label: 'Desfecho (aceito / devolução total ou parcial)', textarea: true },
        { key: 'observacao', label: 'Observação', textarea: true }
    ]},
    'frete_indevido': { label: 'Frete em desacordo com a cotação (CIF/FOB)', multiMaterial: false, campos: [
        { key: 'condicaoCotada', label: 'Condição cotada/aprovada', placeholder: 'CIF' },
        { key: 'condicaoCobrada', label: 'Condição efetivamente cobrada', placeholder: 'FOB' },
        { key: 'valorFrete', label: 'Valor do frete cobrado' },
        { key: 'observacao', label: 'Observação', textarea: true }
    ]},
    'outro': { label: 'Outro', multiMaterial: true, campos: [
        { key: 'produto', label: 'Produto (opcional)', maiusculo: true },
        { key: 'observacao', label: 'Descreva a ocorrência', textarea: true }
    ]}
};

function upAud(s) { return (s || '').toString().toUpperCase(); }

// 2.96.6: a auditoria de cotação pendente pedia a NF duas vezes — no
// cabeçalho (aud-nf) e no campo "N.F. sem cotação" (nfRef) — e preencher
// só a primeira não valia, porque o texto gerado e o resumo de pendências
// usam nfRef. O NF do cabeçalho agora vale como nfRef quando o campo está
// vazio; um valor digitado no campo nunca é sobrescrito.
function nfDoCabecalhoAuditoria() {
    const el = (typeof document !== 'undefined') ? document.getElementById('aud-nf') : null;
    return el ? String(el.value || '').trim() : '';
}
function completarNfRefMaterialCotacao(campos) {
    const c = campos || {};
    if (String(c.nfRef || '').trim()) return c;
    const nf = nfDoCabecalhoAuditoria();
    return nf ? Object.assign({}, c, { nfRef: nf }) : c;
}

let audVoltarParaPedido = null;   // 2.77.0: pedido da Central de onde a auditoria foi aberta; ao salvar, volta para a aba Divergências dele
// 2.79.0: o Voltar (e o salvar) da Nova Auditoria levam de volta à tela de onde ela foi aberta (Auditoria, Pedido...), não mais ao bloco de notas
let audOrigemTela = null;
function marcarOrigemAuditoriaNova() {
    const at = document.querySelector('.app-screen.active'), id = at && at.id;
    if (!id || id === 'screen-auditoria-nova') return;
    audOrigemTela = id === 'screen-auditoria-central' ? { id, aba: (typeof audAba !== 'undefined' ? audAba : 'central') } : { id };
    if (typeof closeBtnBackScreen !== 'undefined') closeBtnBackScreen['screen-auditoria-nova'] = id;
    if (typeof screenParentMap !== 'undefined') screenParentMap['screen-auditoria-nova'] = id;
}
function abrirNovaAuditoria() {
    marcarOrigemAuditoriaNova();
    audVoltarParaPedido = null;
    limparFormularioAuditoria();
    document.getElementById('card-resultado-auditoria').style.display = 'none';
    document.getElementById('config-textos-body').style.display = 'none';
    document.getElementById('config-chevron').style.transform = 'rotate(0)';
    switchToScreen('screen-auditoria-nova', 'Nova Auditoria');
}

// Limpa só os campos de ENTRADA (pedido/nf/fornecedor/divergências) — usada
// tanto por abrirNovaAuditoria() (abre a tela do zero, esconde resultado
// anterior) quanto por finalizarAposSalvarAuditoria() (fica na tela, mas
// MANTÉM o resultado gerado visível e editável — ver item 8).
function limparFormularioAuditoria() {
    auditoriaTextoEnviado = false;
    divergenciasAuditoria = [];
    contadorDivergenciaId = 0;
    ['aud-pedido', 'aud-nf', 'aud-obs-geral'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('aud-fornecedor').value = '';
    document.getElementById('aud-destinatario').value = (appConfig.auditoriaTextos && appConfig.auditoriaTextos.destinatario) || '';
    document.getElementById('aud-data').value = dataLocalISO();
    cotacaoEncontradaAuditoria = null;
    atualizarInfoCotacaoAuditoria();
    renderDivergenciasAuditoria();
}
function finalizarAposSalvarAuditoria() {
    limparFormularioAuditoria();
    const volta = audVoltarParaPedido; audVoltarParaPedido = null;
    if (volta) { try { abrirCentralPedido(volta); alternarAbaCentral('divergencias'); } catch (e) { console.warn('voltar à Central', e); } return; }
    // 2.79.0: aberta a partir da tela Auditoria: volta para ela, na mesma aba
    if (audOrigemTela && audOrigemTela.id === 'screen-auditoria-central') {
        const o = audOrigemTela; audOrigemTela = null;
        try { switchToScreen('screen-auditoria-central', 'Auditoria'); if (typeof prepararAuditoriaUnificada === 'function') prepararAuditoriaUnificada(o.aba); } catch (e) { console.warn('voltar à Auditoria', e); }
    }
}

// Ao digitar/sair do campo Pedido, procura a cotação cadastrada (manual ou
// importada via XML) pra esse pedido. Se achar, sugere o fornecedor (via
// datalist — o usuário ainda pode digitar outro nome livremente) e os
// produtos daquele fornecedor nos campos de divergência, pra reduzir
// digitação durante a conferência.
function buscarCotacaoParaAuditoria() {
    const pedido = document.getElementById('aud-pedido').value.trim();
    cotacaoEncontradaAuditoria = pedido ? (listaCotacoes.find(c => c.pedido === pedido) || null) : null;
    atualizarInfoCotacaoAuditoria();
    atualizarDatalistFornecedoresAuditoria();
    atualizarDatalistProdutosAuditoria();
}

function atualizarInfoCotacaoAuditoria() {
    const info = document.getElementById('aud-cotacao-info');
    if (!info) return;
    if (!cotacaoEncontradaAuditoria) { info.style.display = 'none'; info.textContent = ''; return; }
    const c = cotacaoEncontradaAuditoria;
    const qtdForn = (c.fornecedores || []).length;
    const qtdItens = (c.itens || []).length;
    info.textContent = `✓ Cotação encontrada${c.origem ? ' — ' + c.origem : ''} · ${qtdForn} fornecedor${qtdForn === 1 ? '' : 'es'} · ${qtdItens} ${qtdItens === 1 ? 'item' : 'itens'} cadastrado${qtdItens === 1 ? '' : 's'}`;
    info.style.display = 'block';
}

function atualizarDatalistFornecedoresAuditoria() {
    const datalist = document.getElementById('datalist-fornecedores-cotacao');
    if (!datalist) return;
    const fornecedores = cotacaoEncontradaAuditoria ? (cotacaoEncontradaAuditoria.fornecedores || []) : [];
    // Sugere o apelido cadastrado (mesmo cadastro usado na importação do ERP)
    // em vez do nome completo/burocrático vindo do XML, quando existir um.
    datalist.innerHTML = fornecedores.map(f => `<option value="${nomeExibicaoFornecedor(f.razaoSocial, f.cnpj)}">`).join('');
}

// Nome do produto que o sistema já conhece pra este item da cotação — a
// associação dupla já existente (código SmartCompras -> SP Data) resolve
// isso; a Observação/descrição do SmartCompras só entra como fallback,
// quando o item ainda não tem SP Data associado (nunca cria uma terceira
// associação nova pra isso).
// 2.10.3: ordem para chegar ao nome REAL do produto: SP Data associado → nome oficial do SmartCompras → nome do produto na NF (xProd) já
// processada deste pedido → por último a descrição/observação do SmartCompras (que nem sempre é o nome).
function nomeNfDoItemCotacao(it, pedido) {
    if (!it || !it.codProduto) return '';
    for (const nf of (typeof listaNfsProcessadas !== 'undefined' ? listaNfsProcessadas : [])) {
        if (pedido && nf.pedido && String(nf.pedido) !== String(pedido)) continue;
        const x = (nf.itens || []).find(i => i.codigoSmartCompras === it.codProduto && i.xProd);
        if (x) return x.xProd;
    }
    return '';
}
function nomeConhecidoItemCotacao(it) {
    const assoc = it.codProduto ? listaAssociacoesSpData.find(a => a.codigoSmartCompras === it.codProduto) : null;
    const produtoSpData = assoc ? listaProdutosSpData.find(p => p.codigo === assoc.spDataCodigo) : null;
    if (produtoSpData && produtoSpData.nome) return produtoSpData.nome;
    return it.nomeOficial || nomeNfDoItemCotacao(it, cotacaoEncontradaAuditoria && cotacaoEncontradaAuditoria.pedido) || it.descricao || '';
}
// Itens da cotação encontrada (todos os fornecedores), sem repetir código — base do vínculo do produto na auditoria.
function itensCotacaoAuditoria() {
    const vistos = new Set(), r = [];
    ((cotacaoEncontradaAuditoria && cotacaoEncontradaAuditoria.itens) || []).forEach(it => {
        if (!it.codProduto || vistos.has(it.codProduto)) return; vistos.add(it.codProduto); r.push(it);
    });
    return r;
}
function itemCotacaoAuditoriaPorCodigo(cod) { return itensCotacaoAuditoria().find(i => i.codProduto === cod) || null; }
function itemCotacaoAuditoriaPorNome(nome) { const alvo = upAud(nome).trim(); return alvo ? itensCotacaoAuditoria().find(i => upAud(nomeConhecidoItemCotacao(i)) === alvo) || null : null; }

// Datalist de produtos filtrada pelo fornecedor já digitado no campo
// Fornecedor (se bater com algum da cotação) — senão mostra todos os
// produtos da cotação, já que o usuário pode digitar o fornecedor depois.
// Mostra o NOME DO PRODUTO já conhecido pelo sistema como valor principal
// (Ponto 2 desta atualização) — código e observação original do SmartCompras
// ficam como informação complementar no atributo "label" (a maioria dos
// navegadores mostra os dois lado a lado). Um produto que ainda não foi
// faturado (não aparece em nenhuma NF) continua na lista normalmente, já
// que a fonte aqui é sempre a cotação completa, nunca a NF.
function atualizarDatalistProdutosAuditoria() {
    const datalist = document.getElementById('datalist-produtos-cotacao');
    if (!datalist) return;
    if (!cotacaoEncontradaAuditoria) { datalist.innerHTML = ''; return; }
    const nomeFornecedorDigitado = upAud(document.getElementById('aud-fornecedor').value.trim());
    // Compara tanto com o nome completo quanto com o apelido, já que o campo
    // Fornecedor agora pode ter sido preenchido com qualquer um dos dois.
    const fornMatch = (cotacaoEncontradaAuditoria.fornecedores || []).find(f =>
        upAud(f.razaoSocial) === nomeFornecedorDigitado || upAud(nomeExibicaoFornecedor(f.razaoSocial)) === nomeFornecedorDigitado
    );
    // 2.17.3: "Produto Pedido"/"Produto" listam TODOS os itens da cotação do pedido (os do fornecedor digitado primeiro, os demais com o nome do
    // fornecedor no rótulo) — o item pedido pode ser de outro fornecedor, e estar associado a uma NF não o tira da lista.
    const itens = cotacaoEncontradaAuditoria.itens || [];
    const doForn = it => fornMatch && normalizarCnpj(it.cnpjFornecedor) === normalizarCnpj(fornMatch.cnpj);
    const itensFiltrados = fornMatch ? itens.filter(doForn).concat(itens.filter(it => !doForn(it))) : itens;
    const nomeFornDoItem = it => { const f = (cotacaoEncontradaAuditoria.fornecedores || []).find(x => normalizarCnpj(x.cnpj) === normalizarCnpj(it.cnpjFornecedor)); return f ? nomeExibicaoFornecedor(f.razaoSocial, f.cnpj) : ''; };

    const vistos = new Set();
    const opcoes = [];
    itensFiltrados.forEach(it => {
        const nome = nomeConhecidoItemCotacao(it);
        if (!nome || vistos.has(nome)) return;
        vistos.add(nome);
        const complementar = [
            it.codProduto ? `Cód. ${it.codProduto}` : null,
            (fornMatch && !doForn(it)) ? nomeFornDoItem(it) : null,
            it.descricao && it.descricao !== nome ? it.descricao : null
        ].filter(Boolean).join(' · ');
        opcoes.push(`<option value="${escRel(nome)}"${complementar ? ` label="${escRel(complementar)}"` : ''}>`);
    });
    datalist.innerHTML = opcoes.join('');
}
// 2.17.3: "Produto Faturado" (o que de fato veio) lista o cadastro inteiro do SP Data, sem filtro por cotação nem sugestão — o produto trocado
// pode nunca ter sido cotado. Montado uma vez (e refeito só se o cadastro mudar de tamanho).
let _spDataDatalistTam = -1;
function garantirDatalistSpDataAuditoria() {
    let dl = document.getElementById('datalist-produtos-spdata');
    if (!dl) { dl = document.createElement('datalist'); dl.id = 'datalist-produtos-spdata'; document.body.appendChild(dl); _spDataDatalistTam = -1; }
    if (_spDataDatalistTam === listaProdutosSpData.length) return;
    _spDataDatalistTam = listaProdutosSpData.length;
    const vistos = new Set();
    dl.innerHTML = listaProdutosSpData.filter(p => p.nome).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'))
        .filter(p => { const k = String(p.nome).toUpperCase(); if (vistos.has(k)) return false; vistos.add(k); return true; })
        .map(p => `<option value="${escRel(p.nome)}" label="SP Data ${escRel(p.codigo)}${p.unidade ? ' · ' + escRel(p.unidade) : ''}">`).join('');
}
// O datalist só mostra o que combina com o texto já escrito: com o campo preenchido (ex.: "…M" vindo da conferência) a lista parece vazia.
// Ao focar, o campo fica em branco para mostrar tudo; se a pessoa não digitar nada, o valor anterior volta ao sair.
function audListaFocar(el) { el.dataset.anterior = el.value; el.dataset.tocou = ''; el.value = ''; }
function audListaSair(el) { if (!el.dataset.tocou && el.dataset.anterior !== undefined && !el.value) el.value = el.dataset.anterior; delete el.dataset.anterior; }
// leandromendonssa
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/12-recurso-lote-rastro.js'] = '2.96.86';
