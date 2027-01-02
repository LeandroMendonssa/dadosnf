// 11-central-pedido.js — Central do pedido: comparação de 3 fontes, status de entrega, aptidão, auditoria retroativa
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// ===================================================================
// Fase 30 — reaproveitar o código de fornecedor já associado ao produto
// ===================================================================
// Busca REVERSA (só leitura, nada é gravado nem decidido sozinho): dado o
// produto SP Data do item (98), acha os códigos de fornecedor (123, 777...)
// que já foram associados a ele no histórico do app, pra o usuário poder
// mandar na saída um código que o fornecedor já usou em vez do código novo
// (645). O código SP Data é só a REFERÊNCIA da busca — nunca vai pro cProd.
// GTIN/cEAN não participa. Só códigos VIGENTES são candidatos; os
// substituídos aparecem apenas como auditoria.

// SP Data de referência: o escolhido manualmente (spDataReferenciaXml) ou o
// SP Data atual do item (cotação ou compra direta, via statusItemXml).
function spDataAlvoReaproveitamentoXml(item) {
    if (!item) return null;
    if (item.spDataReferenciaXml) return item.spDataReferenciaXml;
    const st = statusItemXml(item);
    return (st && st.produtoSpData) ? st.produtoSpData.codigo : null;
}

// Data em que um vínculo passou a valer: a ÚLTIMA entrada do historico[] com
// aquele valor. Sem entrada (registro antigo sem historico, ou entrada
// apagada pelo "Excluir do histórico") cai na data da raiz — que é regravada
// a cada confirmação e pode ser posterior à real — e isso fica marcado como
// aproximada, nunca em silêncio.
function dataVigenciaEntradaXml(historico, campo, valor, dataRaiz) {
    const datas = (historico || []).filter(h => h && h[campo] === valor && h.confirmadoEm).map(h => h.confirmadoEm).sort();
    if (datas.length) return { data: datas[datas.length - 1], aproximada: false };
    return { data: dataRaiz || null, aproximada: true };
}

// Compra direta guarda o vínculo em associacoesSpData com a chave
// "DIRETO::cnpj::cProd" (sem campo codigoFornecedor, e "/" vira "_"). Só
// devolve o código quando dá pra recuperá-lo com segurança: sem "_" na chave
// ele é exato; com "_" só se as NFs processadas deste app trouxerem UM único
// código original que gere exatamente essa chave. Senão, null (não sugere).
function codigoDeChaveDiretaXml(assocDireta) {
    const resto = String(assocDireta.codigoSmartCompras || '').slice('DIRETO::'.length);
    const sep = resto.indexOf('::');
    if (sep < 0) return null;
    const cnpjChave = resto.slice(0, sep), cprodChave = resto.slice(sep + 2);
    if (!cprodChave) return null;
    if (!cprodChave.includes('_')) return { cnpj: cnpjChave, codigo: cprodChave };
    const achados = new Set();
    listaNfsProcessadas.forEach(nf => {
        if (!mesmoCnpj(nf.cnpjFornecedor, cnpjChave)) return;
        (nf.itens || []).forEach(it => {
            if (it.cProd && chaveAssociacaoFornecedor(cnpjChave, it.cProd) === resto) achados.add(it.cProd);
        });
    });
    return achados.size === 1 ? { cnpj: cnpjChave, codigo: [...achados][0] } : null;
}

function buscarCodigosFornecedorPorSpData(cnpjEmit, cProdAtual, spDataAlvo) {
    const resultado = { spDataAlvo, produtoNome: null, vigentes: [], substituidos: [], ordemConfiavel: false, motivoIncerteza: null };
    if (!cnpjEmit || !spDataAlvo) return resultado;
    const entidade = cnpjsDaMesmaEntidadeFornecedor(cnpjEmit);
    const produto = listaProdutosSpData.find(p => p.codigo === spDataAlvo);
    resultado.produtoNome = produto ? produto.nome : null;
    const ehDireta = a => String(a.codigoSmartCompras || '').startsWith('DIRETO::');
    const scVigentes = new Set(listaAssociacoesSpData.filter(a => !ehDireta(a) && a.spDataCodigo === spDataAlvo).map(a => a.codigoSmartCompras));
    const scJaLevaram = new Set(listaAssociacoesSpData.filter(a => !ehDireta(a) && (a.spDataCodigo === spDataAlvo || (a.historico || []).some(h => h.spDataCodigo === spDataAlvo))).map(a => a.codigoSmartCompras));
    const vigentesPorCodigo = {}, substituidosPorCodigo = {};
    const maisAntigo = (a, b) => (a && b) ? (a <= b ? a : b) : (a || b);
    const maisRecente = (a, b) => (a && b) ? (a >= b ? a : b) : (a || b);

    function registrarVigente(codigo, cnpj, fonte, desde, aproximada, codigoSmartCompras) {
        const atual = vigentesPorCodigo[codigo];
        if (!atual) { vigentesPorCodigo[codigo] = { codigoFornecedor: codigo, cnpjs: [cnpj], fontes: [fonte], codigoSmartCompras: codigoSmartCompras || null, desde, aproximada }; return; }
        if (!atual.cnpjs.includes(cnpj)) atual.cnpjs.push(cnpj);
        if (!atual.fontes.includes(fonte)) atual.fontes.push(fonte);
        // Mesmo código em mais de um CNPJ/fonte: vale o vínculo mais antigo.
        if (desde && (!atual.desde || desde < atual.desde)) { atual.desde = desde; atual.aproximada = aproximada; }
    }
    function registrarSubstituido(codigo, ligadoEm) {
        const atual = substituidosPorCodigo[codigo];
        if (!atual) substituidosPorCodigo[codigo] = { codigoFornecedor: codigo, ligadoEm: ligadoEm || null };
        else atual.ligadoEm = maisAntigo(atual.ligadoEm, ligadoEm);
    }

    // 1) Via cotação: fornecedor -> SmartCompras -> SP Data (as duas pontas vigentes).
    Object.values(bancoAssociacoesFornecedor).forEach(doc => {
        if (!doc || !doc.codigoFornecedor || doc.codigoFornecedor === cProdAtual) return;
        if (!cnpjEmLista(entidade, doc.cnpjFornecedor)) return;
        if (scVigentes.has(doc.codigoSmartCompras)) {
            const assocSp = listaAssociacoesSpData.find(a => a.codigoSmartCompras === doc.codigoSmartCompras);
            const dF = dataVigenciaEntradaXml(doc.historico, 'codigoSmartCompras', doc.codigoSmartCompras, doc.confirmadoEm);
            const dS = dataVigenciaEntradaXml(assocSp ? assocSp.historico : [], 'spDataCodigo', spDataAlvo, assocSp ? assocSp.confirmadoEm : null);
            registrarVigente(doc.codigoFornecedor, doc.cnpjFornecedor, 'cotacao', maisRecente(dF.data, dS.data), dF.aproximada || dS.aproximada, doc.codigoSmartCompras);
        } else {
            const entradas = (doc.historico || []).filter(h => scJaLevaram.has(h.codigoSmartCompras));
            if (scJaLevaram.has(doc.codigoSmartCompras) || entradas.length) {
                const datas = entradas.map(h => h.confirmadoEm).filter(Boolean).sort();
                registrarSubstituido(doc.codigoFornecedor, datas[0] || null);
            }
        }
    });

    // 2) Via compra direta: SmartCompras "DIRETO::cnpj::cProd" -> SP Data.
    listaAssociacoesSpData.filter(ehDireta).forEach(a => {
        const vigenteAgora = a.spDataCodigo === spDataAlvo;
        const jaLevou = vigenteAgora || (a.historico || []).some(h => h.spDataCodigo === spDataAlvo);
        if (!jaLevou) return;
        const rec = codigoDeChaveDiretaXml(a);
        if (!rec || rec.codigo === cProdAtual || !cnpjEmLista(entidade, rec.cnpj)) return;
        if (vigenteAgora) {
            const d = dataVigenciaEntradaXml(a.historico, 'spDataCodigo', spDataAlvo, a.confirmadoEm);
            registrarVigente(rec.codigo, rec.cnpj, 'direta', d.data, d.aproximada, null);
        } else {
            const datas = (a.historico || []).filter(h => h.spDataCodigo === spDataAlvo && h.confirmadoEm).map(h => h.confirmadoEm).sort();
            registrarSubstituido(rec.codigo, datas[0] || null);
        }
    });

    // 3) Via NFs já processadas neste app (2.96.35): item de NF deste fornecedor que entrou no mesmo
    // produto SP Data com outro código — esse código o SP Data já conhece (foi ele que entrou). Usa o
    // código de SAÍDA quando houve troca. Não promove código que já foi substituído noutra fonte.
    listaNfsProcessadas.forEach(nf => {
        if (!cnpjEmLista(entidade, nf.cnpjFornecedor)) return;
        (nf.itens || []).forEach(it => {
            if (!it || it.codigoSpData !== spDataAlvo) return;
            const cod = it.cProdSaida || it.cProd;
            if (!cod || cod === cProdAtual || substituidosPorCodigo[cod]) return;
            const dia = nf.processadoEm || null;
            registrarVigente(cod, nf.cnpjFornecedor, 'nf', dia, true, null);
        });
    });

    const vigentes = Object.values(vigentesPorCodigo);
    // Vigente em qualquer lugar vence: não aparece também como substituído.
    const substituidos = Object.values(substituidosPorCodigo).filter(c => !vigentesPorCodigo[c.codigoFornecedor]);

    // Só informativo: NFs processadas neste app com esse código (e se ele já
    // saiu com outro código na saída — campo cProdSaida, só nas NFs novas).
    vigentes.forEach(c => {
        const nfs = new Set(), saidas = new Set();
        listaNfsProcessadas.forEach(nf => {
            if (!cnpjEmLista(entidade, nf.cnpjFornecedor)) return;
            (nf.itens || []).forEach(it => {
                if (it.cProd !== c.codigoFornecedor) return;
                nfs.add(`${nf.nf}/${nf.serie || ''}`);
                if (it.cProdSaida && it.cProdSaida !== it.cProd) saidas.add(it.cProdSaida);
            });
        });
        c.nfsProcessadas = nfs.size;
        c.saiuComo = [...saidas];
    });

    // Mais antigo primeiro; sem data por último; desempate estável pelo código.
    vigentes.sort((a, b) => {
        if (a.desde && b.desde && a.desde !== b.desde) return a.desde < b.desde ? -1 : 1;
        if (a.desde && !b.desde) return -1;
        if (!a.desde && b.desde) return 1;
        return String(a.codigoFornecedor).localeCompare(String(b.codigoFornecedor));
    });
    substituidos.sort((a, b) => String(a.codigoFornecedor).localeCompare(String(b.codigoFornecedor)));

    // "Sugestão principal" só quando a ordem é confiável: uma data aproximada
    // é sempre >= à real, então o candidato dela poderia ser o mais antigo de
    // verdade; e datas idênticas não definem um "mais antigo".
    const algumaAproximada = vigentes.some(c => c.aproximada || !c.desde);
    const empate = vigentes.length > 1 && vigentes[0].desde === vigentes[1].desde;
    resultado.vigentes = vigentes;
    resultado.substituidos = substituidos;
    resultado.ordemConfiavel = vigentes.length > 0 && !algumaAproximada && !empate;
    resultado.motivoIncerteza = (vigentes.length > 1 && !resultado.ordemConfiavel) ? (algumaAproximada ? 'aproximada' : 'empate') : null;
    return resultado;
}

// 2.96.70: ao carregar o XML (e sempre que a cotação/associação muda) o código VIGENTE do produto já entra como código
// de saída — o usuário não precisa mais tocar em "Usar … na saída" item por item. Regras: só quando não há dúvida
// (um único vigente, ou ordem confiável -> o principal); nunca sobrescreve escolha manual, "Manter código original"
// ou digitação; se a associação mudar e o código automático deixar de valer, volta ao original. A confirmação final
// "original → novo" continua obrigatória antes de gerar o XML, e "Manter código original" desfaz. // leandromendonssa
function aplicarVigentesPadraoXml() {
    if (!nfeInfoAtual || !Array.isArray(itensXmlDetectados)) return 0;
    let n = 0;
    itensXmlDetectados.forEach(item => {
        try {
            const auto = !!item.vigenteAuto;
            if (!auto && (item.decisaoTomada !== 'nao_decidido' || (item.cProdNovo && item.cProdNovo !== item.cProd))) return;   // decisão do usuário vence
            const alvo = item.spDataReferenciaXml ? null : spDataAlvoReaproveitamentoXml(item);
            let escolhido = null, r = null;
            if (alvo) {
                r = buscarCodigosFornecedorPorSpData(nfeInfoAtual.cnpjEmit, item.cProd, alvo);
                if (r.vigentes.length === 1) escolhido = r.vigentes[0];
                else if (r.vigentes.length > 1 && r.ordemConfiavel) escolhido = r.vigentes[0];
            }
            if (escolhido) {
                if (item.cProdNovo === escolhido.codigoFornecedor && auto) return;
                item.cProdNovo = escolhido.codigoFornecedor;
                item.possibilidadeEscolhida = { produtoNome: r.produtoNome, spDataCodigo: alvo };
                item.decisaoTomada = 'aplicado_codigo_fornecedor';
                item.vigenteAuto = true; n++;
            } else if (auto) {   // o automático deixou de valer
                item.cProdNovo = null; item.possibilidadeEscolhida = null; item.decisaoTomada = 'nao_decidido'; item.vigenteAuto = false;
            }
        } catch (e) { console.warn('aplicarVigentesPadraoXml:', e); }
    });
    return n;
}

// Bloco do item: "Código de fornecedor já associado a este produto". Não
// aparece quando não há nada pra mostrar. Nunca escolhe sozinho.
function renderReaproveitamentoCodigoXml(item, idx) {
    if (!nfeInfoAtual) return '';
    const alvo = spDataAlvoReaproveitamentoXml(item);
    if (!alvo) return '';
    const r = buscarCodigosFornecedorPorSpData(nfeInfoAtual.cnpjEmit, item.cProd, alvo);
    if (!r.vigentes.length && !r.substituidos.length) return '';

    const usandoReuso = item.decisaoTomada === 'aplicado_codigo_fornecedor';
    const escolhidoForaDaLista = usandoReuso && !r.vigentes.some(c => c.codigoFornecedor === item.cProdNovo);
    const chaveSubst = 'reuso::' + idx;
    const substAberto = historicoAssociacaoAbertoXml.has(chaveSubst);

    const linhas = r.vigentes.map((c, i) => {
        const usando = usandoReuso && item.cProdNovo === c.codigoFornecedor;
        const foraDoCnpj = !c.cnpjs.some(x => mesmoCnpj(x, nfeInfoAtual.cnpjEmit));
        const detalhes = [
            c.desde ? `vigente desde ${formatarDataCompletaBR(c.desde)}${c.aproximada ? ' (data aproximada)' : ''}` : 'vigente (data desconhecida)',
            c.fontes.includes('direta') && !c.fontes.includes('cotacao') ? 'compra direta' : '',
            c.fontes.length === 1 && c.fontes[0] === 'nf' ? 'já entrou neste produto em NF processada' : '',
            c.nfsProcessadas ? `${c.nfsProcessadas} NF(s) processada(s) neste app` : '',
            c.saiuComo.length ? `já saiu como ${c.saiuComo.map(escRel).join(', ')}` : '',
            foraDoCnpj ? `CNPJ ${c.cnpjs.map(escRel).join(', ')} da mesma entidade` : ''
        ].filter(Boolean).join(' · ');
        return `<div class="xml-item-linha" style="margin-top:6px;">
            <div class="xml-item-topo">
                <div>
                    <div class="xml-produto-nome">${escRel(c.codigoFornecedor)}</div>
                    <div class="xml-item-meta">${detalhes}</div>
                </div>
                ${(i === 0 && r.ordemConfiavel) ? '<span class="xml-item-badge pronto">sugestão principal</span>' : ''}
            </div>
            <div class="xml-item-acao">
                <button type="button" class="central-status-toggle" onclick="usarCodigoFornecedorReaproveitadoXml(${idx}, ${i})">${usando ? '✓ Usando' : 'Usar'} ${escRel(c.codigoFornecedor)} na saída</button>${(usando && item.vigenteAuto) ? '<span class="nota-detalhes" style="margin-left:8px;">já aplicado automaticamente (código vigente)</span>' : ''}
            </div>
        </div>`;
    }).join('');

    const avisoOrdem = r.motivoIncerteza
        ? `<div class="nota-detalhes" style="margin-top:4px;">${r.motivoIncerteza === 'aproximada' ? 'Há datas aproximadas' : 'Há datas iguais'}: não dá pra apontar o mais antigo com segurança. Escolha manualmente.</div>` : '';
    const avisoForaDaLista = escolhidoForaDaLista
        ? `<div class="nota-detalhes" style="margin-top:4px;color:var(--danger);">O código escolhido (${escRel(item.cProdNovo)}) não está mais entre os vigentes deste produto. Confira antes de gerar o XML.</div>` : '';
    const substHTML = r.substituidos.length ? `
        <div class="xml-item-acao" style="margin-top:6px;">
            <button type="button" class="link-discreto" onclick="toggleHistoricoAssociacaoXml('${chaveSubst}')">${substAberto ? 'Ocultar' : 'Ver'} substituídos (${r.substituidos.length}) — só histórico</button>
        </div>
        ${substAberto ? r.substituidos.map(c => `<div class="xml-item-meta" style="margin-top:4px;">${escRel(c.codigoFornecedor)} — substituído${c.ligadoEm ? ` (ligado a este produto em ${formatarDataCompletaBR(c.ligadoEm)})` : ''} · não sugerido</div>`).join('') : ''}` : '';
    const acoesHTML = (usandoReuso || item.spDataReferenciaXml) ? `
        <div class="xml-item-acao" style="margin-top:6px;">
            ${usandoReuso ? `<button type="button" class="central-status-toggle" onclick="manterCodigoOriginalXml(${idx})">Manter código original</button>` : ''}
            ${item.spDataReferenciaXml ? `<button type="button" class="link-discreto" onclick="voltarProdutoAtualReaproveitamentoXml(${idx})">Voltar ao produto atual</button>` : ''}
        </div>` : '';

    return `<div class="xml-item-cotacao" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);">
        <div class="xml-item-meta"><strong>Código de fornecedor já associado a este produto</strong> — SP Data ${escRel(alvo)}${r.produtoNome ? ' — ' + escRel(r.produtoNome) : ''}</div>
        ${r.vigentes.length ? linhas : '<div class="nota-detalhes" style="margin-top:4px;">Nenhum código vigente além do atual.</div>'}
        ${avisoOrdem}${avisoForaDaLista}${acoesHTML}${substHTML}
    </div>`;
}

// "Usar 123 na saída": preenche cProdNovo com o código do FORNECEDOR escolhido.
// A confirmação final "original → novo" (confirmarAlteracoesEExecutar) segue
// obrigatória antes de gerar o XML. Nada é gravado nas associações.
function usarCodigoFornecedorReaproveitadoXml(idx, candidatoIdx) {
    const item = itensXmlDetectados[idx];
    if (!item || !nfeInfoAtual) return;
    const alvo = spDataAlvoReaproveitamentoXml(item);
    if (!alvo) return;
    const r = buscarCodigosFornecedorPorSpData(nfeInfoAtual.cnpjEmit, item.cProd, alvo);
    const c = r.vigentes[candidatoIdx];
    if (!c) return;
    item.cProdNovo = c.codigoFornecedor;
    // Só pro nome do produto aparecer em "Original → Saída" e na confirmação.
    item.possibilidadeEscolhida = { produtoNome: r.produtoNome, spDataCodigo: alvo };
    item.decisaoTomada = 'aplicado_codigo_fornecedor';
    item.vigenteAuto = false;
    renderAssociacaoCotacaoXml();
    toast(`✓ Código de saída definido: ${c.codigoFornecedor}. O código original (${item.cProd}) continua preservado internamente.`);
}

function voltarProdutoAtualReaproveitamentoXml(idx) {
    const item = itensXmlDetectados[idx];
    if (!item) return;
    item.spDataReferenciaXml = null;
    renderAssociacaoCotacaoXml();
}

// Confirmação explícita de "não usar nenhuma associação encontrada" — o
// item já ficaria com o código original por padrão mesmo sem essa ação, mas
// registrar a decisão deixa isso visível no resumo (item 12 do pedido).
function manterCodigoOriginalXml(idx) {
    const item = itensXmlDetectados[idx];
    if (!item) return;
    item.cProdNovo = null;
    item.possibilidadeEscolhida = null;
    item.decisaoTomada = 'mantido_original';
    item.vigenteAuto = false;
    renderAssociacaoCotacaoXml();
    toast('Código original mantido pra este item.');
}

// Visão geral (item 12 do pedido): quantos itens estão em cada situação.
// Só leitura/contagem — não altera nada, não bloqueia nada.
function calcularResumoCodigosXml() {
    if (!itensXmlDetectados.length) return null;
    let semAssociacao = 0, unica = 0, multipla = 0, confirmados = 0, mantidosOriginal = 0;
    itensXmlDetectados.forEach(item => {
        const info = item.associacoesConhecidas;
        if (!info || !info.temAssociacaoConhecida) semAssociacao++;
        else if (info.possibilidades.length === 1) unica++;
        else multipla++;
        if (item.decisaoTomada === 'aplicado_codigo_fornecedor' || item.decisaoTomada === 'aplicado_manual') confirmados++;
        if (!item.cProdNovo || item.cProdNovo === item.cProd) mantidosOriginal++;
    });
    return { total: itensXmlDetectados.length, semAssociacao, unica, multipla, confirmados, mantidosOriginal };
}

function renderResumoCodigosXml() {
    const el = document.getElementById('xml-resumo-codigos');
    if (!el) return;
    const r = calcularResumoCodigosXml();
    if (!r) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.innerHTML = `<div class="nota-detalhes" style="line-height:1.7;">
        <strong>Situação dos códigos (${r.total} item(ns)):</strong><br>
        ${r.semAssociacao} sem associação conhecida · ${r.unica} com associação única · ${r.multipla} com múltiplas possibilidades<br>
        ${r.confirmados} confirmado(s) pelo usuário (código de saída diferente do original) · ${r.mantidosOriginal} com código original mantido na saída
    </div>`;
}

// Reúne os itens que terão o código do XML de saída diferente do original —
// usado tanto no resumo quanto na confirmação final antes de gerar o XML
// (itens 13/14 do pedido).
function calcularAlteracoesCodigoXml() {
    return itensXmlDetectados.filter(item => item.cProdNovo && item.cProdNovo !== item.cProd);
}

// Confirmação final antes de gerar o XML de saída (Salvar NF ou Baixar XML):
// se algum item tiver código de saída diferente do original, mostra
// exatamente "original → escolhido" pra cada um e só prossegue depois de
// confirmação explícita. Sem alterações pendentes, segue direto (não
// introduz atrito pra quem não está usando essa funcionalidade).
// 2.96.35: itens com produto SP Data conhecido e código(s) vigente(s) disponível(is), sem nenhuma escolha
// (nem "Manter código original"): o XML sairia com o código novo e o SP Data pediria para vincular.
function itensComVigenteNaoEscolhidoXml() {
    if (!nfeInfoAtual) return [];
    return itensXmlDetectados.filter(item => {
        if (item.cProdNovo && item.cProdNovo !== item.cProd) return false;
        if (item.decisaoTomada === 'mantido_original') return false;
        const alvo = spDataAlvoReaproveitamentoXml(item);
        if (!alvo) return false;
        try { return buscarCodigosFornecedorPorSpData(nfeInfoAtual.cnpjEmit, item.cProd, alvo).vigentes.length > 0; } catch (e) { return false; }
    });
}
function confirmarAlteracoesEExecutar(acao) {
    if (typeof sincronizarCProdDigitadosXml === 'function') sincronizarCProdDigitadosXml();   // 2.96.50: código digitado entra antes da conferência
    aplicarVigentesPadraoXml();   // 2.96.70: garante o código vigente mesmo que a tela não tenha sido redesenhada
    const alteracoes = calcularAlteracoesCodigoXml();
    const semEscolha = itensComVigenteNaoEscolhidoXml();
    if (alteracoes.length === 0 && semEscolha.length === 0) { acao(); return; }
    const linhas = alteracoes.map(item => `• ${item.xProd}: ${item.cProd} → ${item.cProdNovo}${item.possibilidadeEscolhida && item.possibilidadeEscolhida.produtoNome ? ' (' + item.possibilidadeEscolhida.produtoNome + ')' : ''}`).join('\n');
    const avisoLinhas = semEscolha.map(item => `• ${item.xProd} (${item.cProd})`).join('\n');
    const partes = [];
    if (alteracoes.length) partes.push(`${alteracoes.length} item(ns) terão o código alterado na saída, o original continua preservado internamente:\n\n${linhas}`);
    if (semEscolha.length) partes.push(`Atenção: ${semEscolha.length} item(ns) têm um código já conhecido pelo SP Data e vão sair com o código novo do XML (o SP Data pode pedir para vincular):\n\n${avisoLinhas}\n\nPara trocar, use "Usar … na saída" no item. Para manter de propósito, toque em "Manter código original".`);
    showConfirmModal({
        title: semEscolha.length ? 'Conferir códigos antes de gerar o XML' : 'Confirmar códigos antes de gerar o XML',
        message: `${partes.join('\n\n')}\n\nConfirmar e continuar?`,
        confirmText: semEscolha.length ? 'Continuar assim mesmo' : 'Confirmar e continuar',
        confirmClass: 'success',
        onConfirm: acao
    });
}

// Usado pelos botões de sugestão automática (buscarSugestoesCotacao): mesma
// decodificação de "pedido::código" que confirmarSelecaoAssociacaoFornecedor,
// só que sem depender do <select> (o valor já vem pronto do botão tocado).
function confirmarSelecaoDireta(chave, valor) {
    if (!valor) return;
    const sep = valor.indexOf('::');
    const pedidoDaAssociacao = sep >= 0 ? valor.slice(0, sep) : null;
    const codigoSmartCompras = sep >= 0 ? valor.slice(sep + 2) : valor;
    confirmarAssociacaoFornecedor(chave, codigoSmartCompras, pedidoDaAssociacao);
}
function confirmarSelecaoAssociacaoFornecedor(chave, valorDireto) {
    // 2.1.2: o seletor único entrega o valor escolhido direto; sem ele, lê a lista antiga (compatibilidade).
    const select = document.getElementById(`assoc-forn-select-${chave}`);
    const valor = valorDireto != null ? valorDireto : (select ? select.value : '');
    if (!valor) return toast('✕ Selecione um item da cotação antes de confirmar.');
    if (valor === SEM_COTACAO_VALOR) return marcarItemSemCotacaoXml(chave, true);
    if (valor === FORA_COTACAO_VALOR) return marcarItemSemCotacaoXml(chave, true, false, true);
    if (valor === COTACAO_EXTERNA_VALOR) return marcarItemSemCotacaoXml(chave, true, true);
    // Valor "pedido::código" só existe quando há mais de uma cotação
    // selecionada (evita ambiguidade quando o mesmo código do SmartCompras
    // existe em pedidos diferentes); com uma só cotação, o valor é o código puro.
    const sep = valor.indexOf('::');
    const pedidoDaAssociacao = sep >= 0 ? valor.slice(0, sep) : null;
    const codigoSmartCompras = sep >= 0 ? valor.slice(sep + 2) : valor;
    confirmarAssociacaoFornecedor(chave, codigoSmartCompras, pedidoDaAssociacao);
}

// 2.96.33: liga/desliga "cotação externa" num item já marcado como compra direta.
function alternarCotacaoExternaXml(idx) {
    const item = itensXmlDetectados[idx]; if (!item || !item.semCotacao) return;
    item.cotacaoExterna = !item.cotacaoExterna;
    toast(item.cotacaoExterna ? '✓ Cotação externa marcada: o recurso sugerido passa a ser C/C.' : 'Cotação externa desmarcada.');
    renderAssociacaoCotacaoXml();
}
// Compra direta: o item não passa pela associação com a cotação (só SP Data).
function marcarItemSemCotacaoXml(chave, valor, externa, fora) {
    if (!nfeInfoAtual) return;
    const item = itensXmlDetectados.find(i => chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, i.cProd) === chave);
    if (!item) return;
    item.semCotacao = !!valor;
    item.cotacaoExterna = !!(valor && externa);
    item.foraCotacao = !!(valor && fora);   // 2.96.58
    associacaoFornecedorBuscaAberta.delete(chave);
    if (valor) toast(fora ? '✓ Item marcado como fora da cotação. Escreva a justificativa e, se quiser, registre a divergência.' : externa ? '✓ Item marcado como cotação externa (conta como C/C).' : 'Item marcado como compra direta (sem cotação do SmartCompras).');
    renderAssociacaoCotacaoXml();
}

// Atalho da NF inteira sem cotação do SmartCompras. Guarda o pedido que estava
// definido pra poder desmarcar sem perder nada.
function alternarSemCotacaoNfXml(marcado) {
    if (!nfeInfoAtual) return;
    if (marcado) {
        pedidoAntesSemCotacaoXml = { pedido: pedidoSelecionadoXml, origem: pedidoOrigemXml, conflito: conflitoPedidoXmlInfo, sugestao: pedidoSugestaoXmlInfo, adicionais: pedidosAdicionaisXml };
        pedidoSelecionadoXml = null; pedidoOrigemXml = null; conflitoPedidoXmlInfo = null; pedidoSugestaoXmlInfo = null; pedidosAdicionaisXml = [];
        semCotacaoNfXml = true;
        itensXmlDetectados.forEach(i => { i.semCotacao = true; });
    } else {
        semCotacaoNfXml = false;
        itensXmlDetectados.forEach(i => { i.semCotacao = false; });
        if (pedidoAntesSemCotacaoXml) {
            pedidoSelecionadoXml = pedidoAntesSemCotacaoXml.pedido; pedidoOrigemXml = pedidoAntesSemCotacaoXml.origem;
            conflitoPedidoXmlInfo = pedidoAntesSemCotacaoXml.conflito; pedidoSugestaoXmlInfo = pedidoAntesSemCotacaoXml.sugestao;
            pedidosAdicionaisXml = pedidoAntesSemCotacaoXml.adicionais || [];
        }
        pedidoAntesSemCotacaoXml = null;
    }
    renderAssociacaoCotacaoXml();
}

function definirDestinoSemCotacaoXml(valor) {
    destinoSemCotacaoXml = valor || '';
    renderAssociacaoCotacaoXml();
}

// 2.96.52: traduz o erro do Firestore em motivo e próximo passo (antes só aparecia "Erro ao associar"). // leandromendonssa
function motivoErroFirestore(e) {
    const c = String((e && e.code) || '').replace('firestore/', '');
    if (c === 'permission-denied') return 'sem permissão — a sessão pode ter expirado. Saia e entre de novo no app.';
    if (c === 'unavailable' || c === 'deadline-exceeded' || /network|offline/i.test(String(e && e.message))) return 'sem conexão com o servidor agora. Confira a internet e tente de novo.';
    if (c === 'not-found') return 'o registro não foi encontrado (pode ter sido apagado ou movido). Atualize a tela.';
    if (c === 'resource-exhausted') return 'a cota do Firebase acabou por hoje. Tente amanhã.';
    if (c === 'aborted' || c === 'failed-precondition') return 'outra alteração aconteceu ao mesmo tempo. Tente de novo.';
    return 'erro inesperado' + (e && e.message ? ' (' + String(e.message).slice(0, 80) + ')' : '') + '. Tente de novo.';
}
async function confirmarAssociacaoFornecedor(chave, codigoSmartCompras, pedidoDaAssociacao) {
    if (!chave || !codigoSmartCompras || !nfeInfoAtual) return;
    const item = itensXmlDetectados.find(i => chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, i.cProd) === chave);
    if (!item) return;
    item.semCotacao = false; // escolheu um item da cotação: deixa de ser compra direta

    const agora = new Date().toISOString();
    const existente = bancoAssociacoesFornecedor[chave];
    const jaEraEssa = existente && existente.codigoSmartCompras === codigoSmartCompras;
    const historico = existente ? [...(existente.historico || [])] : [];
    if (!jaEraEssa) historico.push({ codigoSmartCompras, confirmadoEm: agora, tipo: existente ? 'correcao' : 'confirmacao' });

    const docAssoc = {
        cnpjFornecedor: nfeInfoAtual.cnpjEmit,
        codigoFornecedor: item.cProd,
        codigoSmartCompras,
        ...(pedidoDaAssociacao ? { pedido: pedidoDaAssociacao } : {}),
        nfNumero: nfeInfoAtual.nNF || '',
        confirmadoEm: agora,
        historico
    };
    // 2.96.52: o cartão já mostra a associação escolhida enquanto grava (antes ficava "SEM ASSOCIAÇÃO" até o banco responder); se falhar, volta ao que era
    const anterior = bancoAssociacoesFornecedor[chave];
    bancoAssociacoesFornecedor[chave] = docAssoc;
    associacaoFornecedorBuscaAberta.delete(chave);
    toast('Salvando associação…');
    renderAssociacaoCotacaoXml();
    try {
        await associacoesFornecedorCollection.doc(chave).set(docAssoc);
        associacaoFornecedorBuscaAberta.delete(chave);
        toast('✓ Associação com a cotação confirmada.');
    } catch (e) {
        console.error('Erro ao confirmar associação de fornecedor:', e);
        if (anterior) bancoAssociacoesFornecedor[chave] = anterior; else delete bancoAssociacoesFornecedor[chave];
        renderAssociacaoCotacaoXml();
        toast('✕ Não consegui salvar a associação: ' + motivoErroFirestore(e));
    }
}

// Grava o "lado NF" da comparação de 3 fontes (Cotação × NF/XML × ERP),
// automaticamente a cada download — mesmos dados já calculados na tela
// (associação fornecedor→cotação→SP Data, quantidade/valor já com a
// conversão aplicada). Não cria associação nova nenhuma, só um retrato do
// que foi faturado nesta NF especificamente.
function montarNfProcessadaAtual(opcoes) {
    opcoes = opcoes || {};
    if (!nfeInfoAtual || !itensXmlDetectados.length) return null;
    const chave = nfeInfoAtual.serie ? `${nfeInfoAtual.nNF}_${nfeInfoAtual.serie}` : nfeInfoAtual.nNF;
    if (!chave) return null;

    const pedidosSelecionados = cotacoesSelecionadasXml();
    const multi = pedidosSelecionados.length > 1;
    const itens = itensXmlDetectados
        .filter(item => !(opcoes.soConfirmados && item.suspeito))
        .map(item => {
            const st = statusItemXml(item);
            const direto = !!item.semCotacao;
            const associacao = direto ? null : st.associacao; // 2.17.3: já considera o tratamento do item (aceito/trocado)
            const trat = (!direto && item.tratamentoXml) ? item.tratamentoXml : null;
            const chaveSpData = direto ? st.chaveDireta : (st.trocado ? st.chaveDireta : (associacao ? associacao.codigoSmartCompras : null));
            const associacaoSpData = chaveSpData ? listaAssociacoesSpData.find(a => a.codigoSmartCompras === chaveSpData) : null;
            const rec = direto ? recursoPrevistoItemXml(item, st) : null;
            // Com mais de uma cotação na NF, cada linha precisa saber de QUAL
            // pedido é seu código (o mesmo código do SmartCompras pode existir
            // em pedidos diferentes) — sem isso a conferência por pedido
            // poderia contar o item no pedido errado.
            // Associação sem o pedido gravado (ex.: confirmada antes de esta NF
            // virar multi-pedido, como no caminho automático que reaproveita
            // associações antigas): acha, entre as cotações selecionadas, qual
            // delas realmente TEM esse código — só cai no pedido principal se o
            // código existir em mais de uma (aí sim é ambíguo de verdade).
            let pedidoItem = null;
            if (multi && (associacao || trat)) {
                const codigoDoItem = associacao ? associacao.codigoSmartCompras : trat.codigo;
                if (trat && trat.pedido) pedidoItem = trat.pedido;
                else {
                    // 2.96.14: escopo da adicional — o produto marcado pra ela pertence a ela nesta NF. Se o dono do código é uma adicional mas o código saiu do escopo dela, cai no principal.
                    const adicionais = (typeof pedidosAdicionaisXml !== 'undefined') ? pedidosAdicionaisXml : [];
                    const escopoP = (typeof escopoEfetivoAdicionalXml === 'function') ? adicionais.find(p => escopoEfetivoAdicionalXml(p).includes(codigoDoItem)) : null;
                    if (escopoP) pedidoItem = escopoP;
                    else {
                        const dono = (typeof donoDoCodigoXml === 'function') ? donoDoCodigoXml(codigoDoItem) : null;
                        if (dono && adicionais.includes(dono) && typeof escopoEfetivoAdicionalXml === 'function' && !escopoEfetivoAdicionalXml(dono).includes(codigoDoItem)) pedidoItem = pedidoSelecionadoXml;
                        else pedidoItem = dono;
                        if (!pedidoItem) {
                            const donos = pedidosSelecionados.filter(p => {
                                const c = listaCotacoes.find(cc => cc.pedido === p);
                                return c && (c.itens || []).some(i => i.codProduto === codigoDoItem);
                            });
                            pedidoItem = donos.length === 1 ? donos[0] : pedidoSelecionadoXml;
                        }
                    }
                }
            }
            return {
                cProd: item.cProd,
                ...(item.nItem ? { nItem: item.nItem } : {}), // 2.1.0
                xProd: item.xProd,
                codigoSmartCompras: associacao ? associacao.codigoSmartCompras : null,
                codigoSpData: associacaoSpData ? associacaoSpData.spDataCodigo : null,
                quantidade: parseFloat((item.qComOriginal * item.fator).toFixed(4)),
                valorUnitario: parseFloat((item.vUnComOriginal / item.fator).toFixed(4)),
                fatorAplicado: item.fator,
                // Fase 43: lote/validade confirmados (ou do <rastro> do XML) — campos novos, só quando existem.
                ...(item.rastroDecidido ? { lote: item.rastroDecidido.lote, validade: item.rastroDecidido.validadeISO }
                    : (item.rastros.length && item.rastros[0].nLote ? { lote: item.rastros[0].nLote, ...(item.rastros[0].dVal ? { validade: item.rastros[0].dVal } : {}) } : (item.loteSoTexto ? { lote: item.loteSoTexto, loteSemValidade: true } : {}))),   // 2.96.86
                // Fase 30: só quando o código de saída difere do original (NFs antigas não têm o campo).
                ...((item.cProdNovo && item.cProdNovo !== item.cProd) ? { cProdSaida: item.cProdNovo } : {}),
                ...(direto ? { semCotacao: true, recurso: (rec && rec.valor) || null, ...(item.cotacaoExterna ? { cotacaoExterna: true } : {}), ...(item.foraCotacao ? { foraCotacao: true, ...(String(item.justificativaForaCotacao || '').trim() ? { justificativaForaCotacao: String(item.justificativaForaCotacao).trim() } : {}) } : {}) } : {}),
                ...(trat ? { tratamento: trat.tipo, ...(trat.tipo === 'trocado' ? { substituiCodigo: trat.codigo } : {}) } : {}), // 2.17.3
                ...((trat && trat.devolver) ? { devolucao: trat.devolucaoSalva || { qtd: parseFloat((item.qComOriginal * item.fator).toFixed(4)), status: 'aguardando' } } : {}), // 2.66.0: item será devolvido
                ...(pedidoItem ? { pedidoItem } : {})
            };
        });

    const algumDireto = itensXmlDetectados.some(i => i.semCotacao);
    const cotSel = pedidoSelecionadoXml ? listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml) : null;
    const doc = {
        nf: nfeInfoAtual.nNF,
        serie: nfeInfoAtual.serie,
        cnpjFornecedor: nfeInfoAtual.cnpjEmit,
        fornecedor: nfeInfoAtual.fornecedor,
        emissao: nfeInfoAtual.emissao,
        valorTotal: nfeInfoAtual.valorTotal,
        ...((nfeInfoAtual.vencimentos || []).length ? { vencimentos: nfeInfoAtual.vencimentos } : {}), // Fase 44
        xmlDados: extrairXmlCompletoParaSalvar(), // 2.1.0: XML completo (cabeçalho, partes, totais, impostos, duplicatas, XML original)
        pedido: pedidoSelecionadoXml,
        itens,
        processadoEm: new Date().toISOString(),
        ...(algumDireto ? { semCotacaoSmartCompras: itensXmlDetectados.every(i => i.semCotacao), destino: (cotSel && cotSel.origem) || destinoSemCotacaoXml || null } : {}),
        ...(multi ? { pedidos: pedidosSelecionados } : {}),
        // 2.96.13: escopo da cotação adicional — quais produtos desta NF cada adicional cobre; a auditoria e os relatórios respeitam o mesmo escopo depois.
        ...(pedidosAdicionaisXml.length ? { escopoAdicional: Object.fromEntries(pedidosAdicionaisXml.map(p => [p, escopoEfetivoAdicionalXml(p)])) } : {})
    };
    const decDup = (typeof dupDecisaoDe === 'function') ? dupDecisaoDe(chave) : null; // 2.33.0
    if (decDup) doc.duplicidade = decDup;
    return { chave, doc };
}

async function salvarNfProcessada() {
    const montada = montarNfProcessadaAtual();
    if (!montada) return;
    await nfsProcessadasCollection.doc(montada.chave).set(montada.doc);
    if (typeof fatRascLimpar === 'function') fatRascLimpar(); // 2.96.0: NF salva, o rascunho dos fatores não é mais preciso
}

// ===================================================================
// --- COMPARAÇÃO DE 3 FONTES: COTAÇÃO × NF/XML × ERP (por pedido) ---
// ===================================================================
// Só leitura/derivação — nenhuma associação nova, nenhuma gravação
// automática de divergência. Casa os itens pelas chaves que já existem:
// codigoSmartCompras (cotação ↔ NF) e codigoSpData (NF ↔ ERP, via
// entradasErp.itens[].codigoSpData e vinculo.pedido).
// ===================================================================
// --- 2.0.9: UMA SÓ FONTE DE VERDADE PARA "RESOLVIDO" ---
// ===================================================================
// Antes havia dois núcleos: "Marcar como resolvido" (no item da comparação) e o status da auditoria (Anotações). Agora, quando
// uma auditoria do pedido cobre o item, o status DELA manda: resolvida ou encerrada = item resolvido, pendente = aberto.
// O item só usa o botão manual quando não há auditoria ligada a ele.
// 2.19.2: memória das palavras por texto (o mesmo nome é quebrado em palavras milhares de vezes por tela). Quem chama não deve alterar a lista devolvida.
const _memoTokensNome = new Map();
function tokensNomeProduto(s) {
    const k = String(s || '');
    let r = _memoTokensNome.get(k);
    if (!r) {
        r = k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
        if (_memoTokensNome.size > 20000) _memoTokensNome.clear();
        _memoTokensNome.set(k, r);
    }
    return r;
}
// Mesmo produto se os nomes são iguais, ou se as 3 primeiras palavras (ou as 2, quando um dos nomes tem só 2) são iguais.
// Ex.: "NIMESULIDA 100MG" combina com "NIMESULIDA 100MG COMP"; "PAPEL SMS PESADO" não combina com "PAPEL SMS LEVE".
function nomesProdutoCombinam(a, b) {
    const ta = tokensNomeProduto(a), tb = tokensNomeProduto(b);
    if (!ta.length || !tb.length) return false;
    if (ta.join(' ') === tb.join(' ')) return true;
    const k = Math.min(3, ta.length, tb.length);
    if (!(k >= 2 && ta.slice(0, k).join(' ') === tb.slice(0, k).join(' '))) return false;
    // 2.96.98: as primeiras palavras iguais não bastam quando os números (calibre, nº, concentração) são de coisas diferentes:
    // SONDA DE ASPIRAÇÃO Nº 14 × Nº 12 eram tratadas como o mesmo produto. Só combina se os números de um nome cabem no do outro.
    const na = new Set(ta.filter(t => /\d/.test(t))), nb = new Set(tb.filter(t => /\d/.test(t)));
    const cabe = (x, y) => [...x].every(t => y.has(t));
    return cabe(na, nb) || cabe(nb, na);
}
// Divergências de auditoria do pedido que são deste item (mesmo fornecedor + nome de produto que combina).
function divergenciasAuditoriaDoItem(pedido, item) {
    const anot = listaAnotacoes.find(a => String(a.pedido) === String(pedido));
    if (!anot || !item || !item.nome) return [];
    const cnpj = normalizarCnpj(item.cnpjFornecedor);
    const achadas = [];
    (anot.ocorrencias || []).forEach((oc, ocIdx) => {
        // Auditorias de "não foi faturado" são gravadas sem CNPJ do fornecedor: nesses casos vale o nome do produto (no pedido).
        // Quando a auditoria tem CNPJ, ele precisa bater com o do item.
        const cnpjOc = normalizarCnpj(oc.fornecedorCnpj);
        if (cnpjOc && cnpjOc !== cnpj) return;
        // 2.19.1: auditoria sem CNPJ (nome do fornecedor digitado não bateu com a cotação) não pode ser ligada a item de OUTRO fornecedor só porque
        // o nome do produto é parecido (ex.: dipirona de um fornecedor × dipirona de outro). Se o fornecedor da auditoria não combina com o do item, ignora.
        if (!cnpjOc && oc.fornecedor) {
            const cotP = listaCotacoes.find(c => String(c.pedido) === String(pedido));
            const fItem = cotP && (cotP.fornecedores || []).find(f => normalizarCnpj(f.cnpj) === cnpj);
            const nomesItem = fItem ? [fItem.razaoSocial, nomeExibicaoFornecedor(fItem.razaoSocial, fItem.cnpj)] : [];
            const tk = x => tokensNomeProduto(x).filter(t => t.length > 2);
            const alvo = tk(oc.fornecedor);
            const combina = nomesItem.some(n => { const t = tk(n); return t.length && alvo.length && (t[0] === alvo[0] || alvo.includes(t[0]) || t.includes(alvo[0])); });
            if (nomesItem.length && !combina) return;
        }
        (oc.divergencias || []).forEach((d, divIdx) => {
            const nomes = [...materiaisDaDivergencia(d).map(m => m.produto || m.produtoPedido), d.campos && d.campos.produto].filter(Boolean);
            const porCodigo = item.codProduto && materiaisDaDivergencia(d).some(m => m.codProduto && m.codProduto === item.codProduto);
            if (porCodigo || nomes.some(n => nomesProdutoCombinam(n, item.nome))) {
                // 2.96.97: guarda QUAL material do cartão em lote é deste item; material já baixado não segura o selo do item
                const mat = materiaisDaDivergencia(d).find(m => (item.codProduto && m.codProduto === item.codProduto) || nomesProdutoCombinam(m.produto || m.produtoPedido || '', item.nome));
                achadas.push({ d, ocIdx, divIdx, mat });
            }
        });
    });
    return achadas;
}
// Resolução do item: a auditoria ligada manda; sem auditoria, vale o "Marcar como resolvido" manual.
function resolucaoItemComparacao(cotacao, codProduto, auditorias, chegou) {
    if (auditorias.length) {
        // 2.10.7: "não faturado" pendente deixa de contar quando o item já chegou (marcado, NF do app ou ERP).
        const todasTratadas = auditorias.every(x => (x.d.status || 'pendente') !== 'pendente' || (chegou && x.d.tipo === 'nao_faturado') || !!(x.mat && (x.mat.resolvidoPorNf || x.mat.resolvidoAuto || x.mat.resolvidoManual)));   // 2.96.97: baixa por item dentro do cartão em lote
        const datas = auditorias.flatMap(x => (x.d.historico || []).map(h => h.data)).filter(Boolean).sort();
        return { resolvido: todasTratadas ? { data: datas[datas.length - 1] || null, origem: 'auditoria' } : null, auditorias };
    }
    const manual = (cotacao.resolvidosPorItem || {})[codProduto] || null;
    return { resolvido: manual ? { ...manual, origem: 'manual' } : null, auditorias: [] };
}
// 2.16.0: UMA ocorrência por item, com o estado derivado das duas camadas (evidência calculada + relato da auditoria).
//   detectada = o app viu a diferença e ninguém relatou ainda (depende de você);
//   relatada  = existe auditoria aberta (já está com o responsável: peso de "resolvido", não pede ação sua);
//   resolvida = a auditoria foi tratada, ou foi marcada como resolvida;
//   nenhuma   = sem divergência. Todas as telas leem este estado; nenhuma soma por conta própria.
// 2.19.0: gerar/salvar a auditoria NÃO é relatar. Auditoria nova nasce com relatado:false e só vira "relatada" quando você marca
// (relatadoManual = marca em cotacao.relatadosPorItem). Auditoria antiga (sem o campo) segue valendo como relatada, sem reescrever nada.
// Diferença só de unidade já aplicada (fator) = resolvida.
// 2.96.33: ocorrência que já tem auditoria gerada (mesmo ainda não "relatada") não precisa mais aparecer como aviso no topo — leandromendonssa
function ocorrenciaComAuditoriaGerada(x) { return !!(x && x.auditorias && x.auditorias.length); }
function estadoOcorrenciaItem(divergencias, resolvido, auditorias, relatadoManual) {
    const divs = divergencias || [];
    const auds = auditorias || [];
    if (divs.length && divs.every(d => d.aplicado)) return 'resolvida';
    if (resolvido && (divs.length || auds.length)) return 'resolvida';
    if (!divs.length) return auds.length ? 'relatada' : 'nenhuma'; // auditoria aberta sem evidência calculada: segue como antes
    const temRelato = !!relatadoManual || auds.some(x => x.d.relatado !== false);
    return temRelato ? 'relatada' : 'detectada';
}
const ROTULO_ESTADO_OCORRENCIA = { detectada: STATUS_PADRAO.div.rot, relatada: STATUS_PADRAO.ag.rot, resolvida: STATUS_PADRAO.res.rot, nenhuma: '' };   // 2.96.115
// Selo (HTML) do estado (2.96.115, cores padrão): âmbar = faltando, vermelho = divergente, azul = aguardando (relatada), verde = resolvida.
function seloEstadoOcorrencia(estado, qtdProblemas, soNaoChegou) {
    if (soNaoChegou && estado === 'detectada') return seloStatusPadrao('falta');
    if (soNaoChegou && estado === 'relatada') return seloStatusPadrao('ag', 'Aguardando · faltam itens');
    if (estado === 'resolvida') return seloStatusPadrao('res', '✓ ' + STATUS_PADRAO.res.rot);
    if (estado === 'relatada') return seloStatusPadrao('ag');
    if (estado === 'detectada') return seloStatusPadrao('div', '⚠ ' + (qtdProblemas > 1 ? qtdProblemas + ' divergências' : STATUS_PADRAO.div.rot));
    return '';
}

// 2.19.2: durante UM redesenho de tela (síncrono, sem gravar nada) a comparação de cada pedido é feita uma vez só e reaproveitada.
// Fora disso nada é guardado, então não há risco de mostrar dado velho depois de uma ação sua.
let _memoComparacao = null;
function comMemoComparacao(fn) {
    if (_memoComparacao) return fn();
    _memoComparacao = new Map();
    try { return fn(); } finally { _memoComparacao = null; }
}
// 2.96.13: cotação adicional com escopo — o item só é "esperado" (e vira
// "não faturado") se alguma NF do pedido o cobre: a principal cobre todos
// os itens; a adicional, só os do seu escopo gravado (ou, em NF antiga sem
// escopo gravado, só os itens com pedidoItem deste pedido). NF antiga sem
// escopo nem pedidoItem mantém o comportamento antigo (esperado).
function itemEsperadoNoPedido(codProduto, pedido, nfs) {
    let viuEscopo = false;
    for (const nf of (nfs || [])) {
        if (nf.pedido === pedido) return true;
        if (!(nf.pedidos || []).includes(pedido)) continue;
        const esc = (nf.escopoAdicional && nf.escopoAdicional[pedido]) || null;
        if (esc) { viuEscopo = true; if (esc.includes(codProduto)) return true; continue; }
        const cobertos = (nf.itens || []).filter(it => it.pedidoItem === pedido).map(it => it.codigoSmartCompras);
        if (cobertos.length) { viuEscopo = true; if (cobertos.includes(codProduto)) return true; continue; }
        return true; // sem escopo e sem pedidoItem: comportamento antigo
    }
    return !viuEscopo;
}

// 2.96.73: texto do fator (inteiro ou 1/n quando for assim; senão o número em pt-BR) e fator já confirmado em OUTRO pedido.
function textoFatorUnidade(f) {
    if (!(f > 0)) return '?';
    if (f >= 1) return String(Math.round(f * 10000) / 10000).replace('.', ',');
    const n = 1 / f;
    return Math.abs(n - Math.round(n)) < 0.01 * n ? '1/' + Math.round(n) : String(Math.round(f * 10000) / 10000).replace('.', ',');
}
// Fator confirmado por você em outro pedido para o MESMO produto e fornecedor (o mais recente). Só serve de candidato:
// quem decide é a conta do item — o fator só vale no pedido atual se a conversão FECHA a quantidade. // leandromendonssa
function fatorConfirmadoOutroPedido(pedido, codProduto, cnpjFornecedor) {
    const chave = normalizarCnpj(cnpjFornecedor); if (!codProduto || !chave) return null;
    let melhor = null;
    (listaCotacoes || []).forEach(c => {
        if (c.pedido === pedido) return;
        const f = (c.fatorUnidadePorItem || {})[codProduto]; if (!f) return;
        if (!(c.itens || []).some(it => it.codProduto === codProduto && normalizarCnpj(it.cnpjFornecedor) === chave)) return;
        const cotNf = Number(f.cotNf) > 0 ? Number(f.cotNf) : null, nfErp = Number(f.nfErp) > 0 ? Number(f.nfErp) : null;
        if (!cotNf && !nfErp) return;
        if (!melhor || (parseInt(c.pedido, 10) || 0) > (parseInt(melhor.de, 10) || 0)) melhor = { de: c.pedido, cotNf, nfErp };
    });
    return melhor;
}
function compararFontesPedido(pedido, opcoes) {
    if (_memoComparacao && !opcoes) {
        const k = String(pedido);
        if (!_memoComparacao.has(k)) _memoComparacao.set(k, _compararFontesPedidoCalc(pedido, opcoes));
        return _memoComparacao.get(k).slice();
    }
    return _compararFontesPedidoCalc(pedido, opcoes);
}
function _compararFontesPedidoCalc(pedido, opcoes) {
    const cotacao = listaCotacoes.find(c => c.pedido === pedido);
    if (!cotacao) return [];

    // NF de mais de um pedido: nf.pedido é sempre o principal (compatível com
    // toda NF já salva antes desta funcionalidade); nf.pedidos (plural) só
    // existe quando a NF tem itens de mais de uma cotação.
    // 2.96.24: NF cancelada não conta como recebida do pedido — desassociação lógica do cancelamento (js/17).
    const nfPertenceAoPedido = nf => !nf.cancelada && (nf.pedido === pedido || (nf.pedidos && nf.pedidos.includes(pedido)));
    // opcoes.nfExtra = a NF que está sendo tratada na tela (ainda não salva, ou
    // já salva): entra na conta no lugar da gravada, sem gravar nada.
    const nfExtra = opcoes && opcoes.nfExtra && nfPertenceAoPedido(opcoes.nfExtra) ? opcoes.nfExtra : null;
    // Fase 31 (só leitura): opcoes.nfIds limita as NFs do app (usado pra reconstruir o
    // histórico "NF a NF" da entrega) e opcoes.semErp ignora o ERP nessa reconstrução.
    const apenasNfIds = opcoes && opcoes.nfIds ? opcoes.nfIds : null;
    const nfsDoPedido = listaNfsProcessadas.filter(nf => nfPertenceAoPedido(nf) && !(nfExtra && nf.id === nfExtra.id) && !dupExcluida(nf) && (!apenasNfIds || apenasNfIds.includes(nf.id))).concat(nfExtra && !dupExcluida({ ...nfExtra, id: nfExtra.id + '#tela' }) ? [nfExtra] : []);
    // 2.36.0: a entrada do ERP de uma NF em duplicidade também sai da conta (senão o ERP "dobra" o recebido e os avisos item a item continuam)
    const nfsDupDoPedido = listaNfsProcessadas.filter(nf => nfPertenceAoPedido(nf) && dupExcluida(nf));
    const erpDeNfDuplicada = e => nfsDupDoPedido.some(nf => normNfNumero(nf.nf) === normNfNumero(e.nf) && cnpjEmLista(cnpjsDaMesmaEntidadeFornecedor(nf.cnpjFornecedor), (e.vinculo && e.vinculo.cnpjFornecedor) || e.cnpjFornecedor));
    const entradasErpDoPedido = (opcoes && opcoes.semErp) ? [] : listaEntradasErp.filter(e => pedidoDoErpConfirmado(e) === String(pedido) && !erpDeNfDuplicada(e));
    // Fase 31: fornecedor com mais de um CNPJ (mesma entidade) — a entrada do ERP pode
    // estar no CNPJ irmão do que está na cotação. Sem entidade cadastrada, vale só o CNPJ exato.
    const cacheEntidade = {};
    const entidadeDe = c => cacheEntidade[c] || (cacheEntidade[c] = cnpjsDaMesmaEntidadeFornecedor(c));
    // Só sinaliza "não faturado" quando o pedido já tem alguma NF processada —
    // um pedido que ainda nem começou a ser atendido não é uma divergência,
    // é só um pedido em aberto. E soma TODAS as NFs do pedido antes de
    // concluir que um item ficou faltando (pode vir em outra NF depois).
    const pedidoTemNf = nfsDoPedido.length > 0;

    return (cotacao.itens || []).map(itemCotacao => {
        const nome = itemCotacao.nomeOficial || itemCotacao.descricao || itemCotacao.codProduto;
        // Numa NF de um pedido só (a grande maioria), it.pedidoItem nem existe
        // — conta normal, como sempre foi. Só quando a NF tem mais de um
        // pedido (it.pedidoItem presente) é que o código precisa bater com
        // ESTE pedido, pra não contar um item do pedido errado (o mesmo
        // código do SmartCompras pode existir em pedidos diferentes).
        // 2.17.3: item da NF marcado como "trocado" (veio outro produto no lugar deste) aponta para o código pedido em substituiCodigo.
        const itensNfTodos = nfsDoPedido.flatMap(nf => (nf.itens || [])
            .filter(it => (it.codigoSmartCompras === itemCotacao.codProduto || (it.tratamento === 'trocado' && it.substituiCodigo === itemCotacao.codProduto)) && (!it.pedidoItem || it.pedidoItem === pedido))
            .map(it => ({ ...it, nfNumero: nf.nf })));
        const trocados = itensNfTodos.filter(it => it.tratamento === 'trocado');
        const itensNf = itensNfTodos.filter(it => it.tratamento !== 'trocado');
        const quantidadeFaturada = itensNf.length ? itensNf.reduce((s, it) => s + it.quantidade, 0) : null;
        // SmartCompras e SP Data às vezes registram o mesmo produto em
        // unidades diferentes (ex.: cotação em frasco, dispensação em gotas
        // ou em doses — 500 gotas ou 60 doses por frasco). O Fator de
        // conversão confirmado na Entrada de NF é exatamente essa razão, então
        // se a quantidade cotada bate com a faturada DEPOIS de desfazer essa
        // conversão, não é divergência — é só a unidade sendo diferente.
        // Só sinaliza quando NENHUMA das duas contas fecha (nem direta, nem
        // convertida), pra nunca deixar passar uma quantidade genuinamente
        // errada. NFs sem fator registrado (antigas) contam como fator 1,
        // então a conta convertida vira igual à direta — sem regressão.
        const quantidadeFaturadaConvertida = itensNf.length
            ? itensNf.reduce((s, it) => s + it.quantidade / (it.fatorAplicado || 1), 0)
            : null;
        const valorUnitarioFaturado = itensNf.length ? itensNf[itensNf.length - 1].valorUnitario : null;
        const codigoSpDataNf = itensNf.find(it => it.codigoSpData)?.codigoSpData || null;
        // Fase 29: sem SP Data vindo da NF, usa a associação SP Data já confirmada
        // do item da cotação (determinística) — permite cruzar com uma entrada do
        // ERP vinculada ao pedido mesmo sem NF/XML (auditoria retroativa).
        const assocSdItem = (!codigoSpDataNf && itemCotacao.codProduto) ? listaAssociacoesSpData.find(a => a.codigoSmartCompras === itemCotacao.codProduto) : null;
        const codigoSpData = codigoSpDataNf || (assocSdItem ? assocSdItem.spDataCodigo : null);
        const nfsQueFaturaram = [...new Set(itensNfTodos.map(it => it.nfNumero))];
        // 2.19.0: fatores de unidade confirmados por você neste item (cotacao.fatorUnidadePorItem[cod] = {cotNf, nfErp}).
        //   cotNf: 1 un. da NF = cotNf un. da cotação (ex.: pacote c/50 → 50) · nfErp: 1 un. do ERP = nfErp un. da NF (ex.: ERP em unidade, NF em frasco → 0,001).
        const fatoresUn = (cotacao.fatorUnidadePorItem || {})[itemCotacao.codProduto] || {};
        let fCot = Number(fatoresUn.cotNf) > 0 ? Number(fatoresUn.cotNf) : 1;
        let fErp = Number(fatoresUn.nfErp) > 0 ? Number(fatoresUn.nfErp) : 1;
        // 2.96.73: fator confirmado em outro pedido (mesmo produto + fornecedor) vale aqui SÓ se a conversão fecha a quantidade; senão a divergência aparece como antes.
        let herdadoDe = null, fatorHerdadoErpCandidato = null, herdadoErpDe = null;
        if (!(Number(fatoresUn.cotNf) > 0) || !(Number(fatoresUn.nfErp) > 0)) {
            const herd = fatorConfirmadoOutroPedido(pedido, itemCotacao.codProduto, itemCotacao.cnpjFornecedor);
            if (herd && herd.cotNf && herd.cotNf !== 1 && !(Number(fatoresUn.cotNf) > 0) && quantidadeFaturada !== null && Math.abs(Number(itemCotacao.quantidade) - quantidadeFaturada * herd.cotNf) < 0.01) { fCot = herd.cotNf; herdadoDe = herd.de; }
            if (herd) fatorHerdadoErpCandidato = herd;
        }
        const marcaRelatado = (cotacao.relatadosPorItem || {})[itemCotacao.codProduto] || null;
        const marcaDescartado = (cotacao.descartadosPorItem || {})[itemCotacao.codProduto] || null;

        const entradasErpDoItem = codigoSpDataNf ? entradasErpDoPedido : entradasErpDoPedido.filter(e => cnpjEmLista(entidadeDe(itemCotacao.cnpjFornecedor), e.vinculo.cnpjFornecedor || e.cnpjFornecedor));
        // 2.0.5: com NF do app no item, o ERP só conta se for da MESMA NF (mesmo número) — antes somava as entradas de TODAS as NFs
        // do pedido e gerava "divergência fantasma" (ex.: NF de 30 un. contra 70 lançadas, sendo 40 de outra NF). E a mesma NF
        // importada duas vezes no ERP entra uma vez só.
        const numerosNfDoItem = new Set(itensNf.map(x => normNfNumero(x.nfNumero)));
        const vistasErp = new Set();
        const entradasErpComparaveis = itensNf.length
            ? entradasErpDoItem.filter(e => {
                const num = normNfNumero(e.nf); if (!numerosNfDoItem.has(num)) return false;
                const k = num + '|' + normalizarCnpj(e.cnpjFornecedor || (e.vinculo && e.vinculo.cnpjFornecedor) || '');
                if (vistasErp.has(k)) return false; vistasErp.add(k); return true;
            })
            : entradasErpDoItem;
        const itensErp = codigoSpData ? entradasErpComparaveis.flatMap(e => (e.itens || []).filter(it => it.codigoSpData === codigoSpData)) : [];
        const quantidadeLancada = itensErp.length ? itensErp.reduce((s, it) => s + it.quantidade, 0) : null;
        if (fatorHerdadoErpCandidato && fatorHerdadoErpCandidato.nfErp && fatorHerdadoErpCandidato.nfErp !== 1 && !(Number(fatoresUn.nfErp) > 0) && quantidadeLancada !== null && quantidadeFaturada !== null
            && Math.abs(quantidadeFaturada - quantidadeLancada * fatorHerdadoErpCandidato.nfErp) < 0.001) { fErp = fatorHerdadoErpCandidato.nfErp; herdadoErpDe = fatorHerdadoErpCandidato.de; }
        const quantidadeLancadaEq = quantidadeLancada === null ? null : quantidadeLancada * fErp; // na unidade da NF

        const divergencias = [];
        // Fase 31: quanto da entrega deste item já está comprovado — 'nf_completa' (NF/XML do app
        // cobre a quantidade cotada, direta ou convertida), 'nf_parcial' (NF cobre menos que o
        // cotado), 'erp_*' (só ERP, sem NF no app — ver Fase 31.1 abaixo) ou null (nenhuma evidência).
        // Fase 31.1: item só no ERP. O ERP traz quantidade na unidade de DISPENSAÇÃO (SP Data) e a
        // cotação não guarda unidade nem fator — então a quantidade não é comparável por si só.
        // Só se compara quando TODAS as linhas do ERP deste produto têm o mesmo valor unitário da
        // cotação (mesmo critério da Fase 8): preço por unidade igual => mesma unidade => a
        // quantidade pode ser comparada. Senão: 'erp_sem_quantidade' (NF existe, mas não dá pra
        // afirmar quanto chegou — nunca conta como entregue).
        //   'erp_completa' = ERP >= cotado · 'erp_parcial' = ERP < cotado.
        let cobertura = null;
        let quantidadeEntregue = null; // na unidade da cotação, só quando é comparável
        if (!itensNf.length) {
            if (itensErp.length) {
                const qtdCotErp = numeroFlexivel(itemCotacao.quantidade);
                const precoCotErp = numeroFlexivel(itemCotacao.precoUnitario);
                const produtoErp = listaProdutosSpData.find(pr => pr.codigo === codigoSpData) || {};
                const mesmaUnidade = !produtoErp.ignorarDivergenciaUnidade && qtdCotErp !== null && precoCotErp !== null
                    && Number.isFinite(quantidadeLancada)
                    && itensErp.every(it => Number.isFinite(it.valorUnitario) && Math.abs(it.valorUnitario - precoCotErp) < 0.01);
                if (!mesmaUnidade) cobertura = 'erp_sem_quantidade';
                else {
                    quantidadeEntregue = quantidadeLancada;
                    cobertura = quantidadeLancada >= qtdCotErp - 0.001 ? 'erp_completa' : 'erp_parcial';
                }
            }
            // Fase 28: fornecedor marcado como "já chegou" (sem NF no app) não gera "não faturado".
            // Item já lançado no ERP (entrada vinculada ao pedido) também não é "não faturado".
            // Fase 36: só gera "não faturado" quando ESTE fornecedor já deu entrada de NF (XML do app) neste
            // pedido e este item ficou de fora. Fornecedor que ainda não entregou nada = "aguardando", sem alarme.
            const fornecedorJaDeuEntrada = pedidoTemNf && nfsDoPedido.some(nf => cnpjEmLista(entidadeDe(itemCotacao.cnpjFornecedor), nf.cnpjFornecedor));
            if (trocados.length) {
                // 2.17.3: no lugar deste item veio outro produto (marcado na Entrada de NF): é UMA ocorrência, "produto diferente" — não "não faturado".
                const t0 = trocados[0];
                divergencias.push({ tipo: 'produto_trocado', nome, produtoFaturado: t0.xProd || '', quantidadeCotada: itemCotacao.quantidade, quantidadeFaturada: trocados.reduce((a, it) => a + (Number(it.quantidade) || 0), 0), nfs: nfsQueFaturaram, ...(trocados.some(it => it.devolucao) ? { devolver: true } : {}) });
                cobertura = 'nf_completa'; // o fornecedor entregou (outro produto): a diferença segue na ocorrência
            } else if (fornecedorJaDeuEntrada && itemEsperadoNoPedido(itemCotacao.codProduto, pedido, nfsDoPedido) && !itensErp.length && !(cotacao.chegadasPorFornecedor || {})[normalizarCnpj(itemCotacao.cnpjFornecedor)]) {
                divergencias.push({ tipo: 'nao_faturado', nome, quantidadeCotada: itemCotacao.quantidade });
            }
        } else {
            // Produto sinalizado no SP Data (ex.: insulinas — cotado numa unidade,
            // recebido/dispensado em outra): quantidade e valor unitário não são
            // comparáveis, então essas duas divergências não são geradas.
            const ignoraUnidade = !!(codigoSpData && (listaProdutosSpData.find(pr => pr.codigo === codigoSpData) || {}).ignorarDivergenciaUnidade);
            const qNf = quantidadeFaturada * fCot, qNfConv = quantidadeFaturadaConvertida * fCot; // 2.19.0: NF já na unidade da cotação (fator confirmado)
            const bateDireto = ignoraUnidade || Math.abs(Number(itemCotacao.quantidade) - qNf) < 0.001;   // 2.96.73: sem falso positivo por arredondamento de decimal
            const bateConvertido = Math.abs(Number(itemCotacao.quantidade) - qNfConv) < 0.01;
            const qtdCotadaNum = Number(itemCotacao.quantidade);
            cobertura = (bateDireto || bateConvertido || !Number.isFinite(qtdCotadaNum) || qNf > qtdCotadaNum || qNfConv > qtdCotadaNum) ? 'nf_completa' : 'nf_parcial';
            // Soma de TODAS as NFs do pedido pra este produto, já na unidade da cotação.
            // 2.16.2: a quantidade da NF salva JÁ está na unidade da cotação (convertida na Entrada de NF; o fator só registra a razão usada).
            // Só quando a conta pelo fator é a que fecha com o cotado (unidade diferente) vale ela; senão é a quantidade da NF mesmo (antes
            // dividia pelo fator e mostrava, por exemplo, 3/300 para 150 un. faturadas com fator 50).
            quantidadeEntregue = ignoraUnidade ? null : Math.round(((bateConvertido && !bateDireto) ? qNfConv : qNf) * 100) / 100;
            if (!bateDireto && !bateConvertido) {
                divergencias.push({ tipo: 'quantidade_cotada_nf', nome, quantidadeCotada: itemCotacao.quantidade, quantidadeFaturada, nfs: nfsQueFaturaram });
            }
            if (quantidadeLancada !== null && Math.abs(quantidadeLancadaEq - quantidadeFaturada) > 0.001) {
                divergencias.push({ tipo: 'quantidade_nf_erp', nome, quantidadeFaturada, quantidadeLancada, nfs: nfsQueFaturaram });
            }
            // Fase 42: valor NF × ERP. Os dois lados estão na unidade de DISPENSAÇÃO (NF = quantidade × fator, valor ÷ fator),
            // então dá pra comparar direto. Qualquer diferença é divergência — desconto e IPI não são compensados (regra do hospital:
            // no SPData eles se somam num item da NF). Total só é comparado quando as quantidades batem (senão a diferença de
            // quantidade já explica a de total e não vale avisar duas vezes).
            if (itensErp.length) {
                const linhaNf = it => (Number.isFinite(it.quantidade) && Number.isFinite(it.valorUnitario)) ? it.quantidade * it.valorUnitario : null;
                const linhaErp = it => (Number.isFinite(it.valorTotal) && it.valorTotal > 0) ? it.valorTotal : ((Number.isFinite(it.quantidade) && Number.isFinite(it.valorUnitario)) ? it.quantidade * it.valorUnitario : null);
                const totaisNf = itensNf.map(linhaNf), totaisErp = itensErp.map(linhaErp);
                if (totaisNf.every(v => v !== null) && totaisErp.every(v => v !== null) && quantidadeFaturada > 0 && quantidadeLancada > 0) {
                    const valorTotalNf = totaisNf.reduce((a, b) => a + b, 0), valorTotalErp = totaisErp.reduce((a, b) => a + b, 0);
                    const unitarioNf = valorTotalNf / quantidadeFaturada, unitarioErp = valorTotalErp / quantidadeLancadaEq;
                    const difUnitario = Math.abs(unitarioNf - unitarioErp) > 0.005;
                    const mesmaQtd = Math.abs(quantidadeFaturada - quantidadeLancadaEq) < 0.001;
                    const difTotal = mesmaQtd && Math.abs(valorTotalNf - valorTotalErp) > Math.max(0.02, valorTotalNf * 0.0005, quantidadeFaturada * 0.00005); // 2.24.4: o ERP arredonda o unitário em 4 casas; com quantidade grande (gotas/doses) isso gera centavos de diferença que não são divergência
                    if (difUnitario || difTotal) {
                        divergencias.push({ tipo: 'valor_nf_erp', nome, valorUnitarioNf: unitarioNf, valorUnitarioErp: unitarioErp, valorTotalNf, valorTotalErp, difUnitario, difTotal, nfs: nfsQueFaturaram });
                    }
                }
            }
            if (!ignoraUnidade && valorUnitarioFaturado !== null && itemCotacao.precoUnitario) {
                const cotado = parseFloat(itemCotacao.precoUnitario);
                const fatorUltimoItem = itensNf[itensNf.length - 1].fatorAplicado || 1;
                const vNf = valorUnitarioFaturado / fCot; // 2.19.0: na unidade da cotação
                const bateDiretoValor = Math.abs(cotado - vNf) <= 0.005;
                const bateConvertidoValor = Math.abs(cotado - vNf * fatorUltimoItem) <= 0.005;
                if (!bateDiretoValor && !bateConvertidoValor) {
                    divergencias.push({ tipo: 'valor_cotado_nf', nome, valorCotado: cotado, valorFaturado: valorUnitarioFaturado, nfs: nfsQueFaturaram });
                }
            }
            // 2.19.0: quantidade E valor mudaram em proporção inversa e o TOTAL fecha = não é divergência, é só a unidade/embalagem (ex.: cotado por unidade, faturado por pacote c/50).
            // Vira UMA ocorrência "unidade diferente", sugerida (você aplica o fator ou descarta); com o fator já aplicado fica só o registro, resolvido.
            const razaoLimpa = r => { if (!(r > 0) || !Number.isFinite(r) || Math.abs(r - 1) < 1e-9) return null; const k = r >= 1 ? r : 1 / r; const kk = Math.round(k); if (kk < 2 || Math.abs(k - kk) > 0.01 * k) return null; return r >= 1 ? kk : 1 / kk; };
            const totalNfItens = itensNf.reduce((a, it) => a + (Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0), 0);
            const idxQ = divergencias.findIndex(d => d.tipo === 'quantidade_cotada_nf'), idxV = divergencias.findIndex(d => d.tipo === 'valor_cotado_nf');
            if (idxQ >= 0 && idxV >= 0) {
                const qCot = Number(itemCotacao.quantidade), pCot = parseFloat(itemCotacao.precoUnitario);
                const totalCot = qCot * pCot, razaoQ = qCot / quantidadeFaturada;
                // 2.96.73: o TOTAL fecha mas a razão não é inteira (caixa fechada fora do molde): continua sendo UMA ocorrência de unidade, para ciência, e não quantidade + valor separados.
                const fSug = razaoLimpa(razaoQ) || ((razaoQ > 0 && Number.isFinite(razaoQ) && Math.max(razaoQ, 1 / razaoQ) >= 2) ? Math.round(razaoQ * 10000) / 10000 : null);
                if (fSug && Number.isFinite(totalCot) && Math.abs(totalCot - totalNfItens) <= Math.max(0.5, totalCot * 0.005)) {
                    divergencias.splice(Math.max(idxQ, idxV), 1); divergencias.splice(Math.min(idxQ, idxV), 1);
                    // 2.96.98: razão inteira e total igual = só a embalagem (6 caixas c/16 × 96 un.): não é ocorrência, entra já como "aplicada" (automática) e a entrega conta como completa
                    const auto = !!razaoLimpa(razaoQ);
                    divergencias.push({ tipo: 'unidade_diferente', par: 'cotacao_nf', ...(auto ? { aplicado: true, auto: true } : {}), nome, fator: fSug, quantidadeCotada: qCot, quantidadeFaturada, valorCotado: pCot, valorFaturado: valorUnitarioFaturado, totalCotado: totalCot, totalNf: totalNfItens, nfs: nfsQueFaturaram });
                    if (auto) { cobertura = 'nf_completa'; quantidadeEntregue = qCot; }
                }
            }
            const idxQe = divergencias.findIndex(d => d.tipo === 'quantidade_nf_erp'), idxVe = divergencias.findIndex(d => d.tipo === 'valor_nf_erp');
            if (idxQe >= 0 && idxVe >= 0) {
                const dv = divergencias[idxVe], razaoE = quantidadeFaturada / quantidadeLancada;
                const fSugE = razaoLimpa(razaoE) || ((razaoE > 0 && Number.isFinite(razaoE) && Math.max(razaoE, 1 / razaoE) >= 2) ? Math.round(razaoE * 10000) / 10000 : null);   // 2.96.73: idem, NF × ERP
                if (fSugE && Math.abs(dv.valorTotalNf - dv.valorTotalErp) <= Math.max(0.5, dv.valorTotalNf * 0.005)) {
                    divergencias.splice(Math.max(idxQe, idxVe), 1); divergencias.splice(Math.min(idxQe, idxVe), 1);
                    divergencias.push({ tipo: 'unidade_diferente', par: 'nf_erp', ...(razaoLimpa(razaoE) ? { aplicado: true, auto: true } : {}), nome, fator: fSugE, quantidadeFaturada, quantidadeLancada, valorUnitarioNf: dv.valorUnitarioNf, valorUnitarioErp: dv.valorUnitarioErp, totalNf: dv.valorTotalNf, totalErp: dv.valorTotalErp, nfs: nfsQueFaturaram });
                }
            }
            // fator já aplicado: fica o registro (resolvido), com o que foi usado
            if (fCot !== 1) divergencias.push({ tipo: 'unidade_diferente', par: 'cotacao_nf', aplicado: true, ...(herdadoDe ? { herdadoDe } : {}), nome, fator: fCot, quantidadeCotada: Number(itemCotacao.quantidade), quantidadeFaturada, totalNf: totalNfItens, nfs: nfsQueFaturaram });
            if (fErp !== 1 && itensErp.length) divergencias.push({ tipo: 'unidade_diferente', par: 'nf_erp', aplicado: true, ...(herdadoErpDe ? { herdadoDe: herdadoErpDe } : {}), nome, fator: fErp, quantidadeFaturada, quantidadeLancada, nfs: nfsQueFaturaram });
        }

        const nomeItemAud = nome;
        // 2.16.0: o código do produto entra na ligação (auditorias novas o gravam); o nome segue valendo para as antigas.
        const auditoriasItem = divergenciasAuditoriaDoItem(pedido, { nome: nomeItemAud, cnpjFornecedor: itemCotacao.cnpjFornecedor, codProduto: itemCotacao.codProduto });
        const resolucao = resolucaoItemComparacao(cotacao, itemCotacao.codProduto, auditoriasItem, itensNf.length > 0 || trocados.length > 0 || itensErp.length > 0 || !!(cotacao.chegadasPorFornecedor || {})[normalizarCnpj(itemCotacao.cnpjFornecedor)]);
        return {
            codProduto: itemCotacao.codProduto,
            cnpjFornecedor: itemCotacao.cnpjFornecedor,
            nome,
            quantidadeCotada: itemCotacao.quantidade,
            quantidadeFaturada, quantidadeLancada, quantidadeEntregue,
            temNf: itensNf.length > 0 || trocados.length > 0, temErp: itensErp.length > 0,
            nfs: nfsQueFaturaram, codigoSpData,
            cobertura,
            divergencias,
            ...resolucao,
            // 2.19.0: descartada (falso positivo excluído por você) some das listas: fica sem divergências e guarda o que foi descartado.
            // 2.19.1: "Não chegou" = só tem divergência de item não faturado (ainda não veio em NF). É "primo" da divergência: detectável e relatável igual, mas fora da contagem de divergências.
            soNaoChegou: !marcaDescartado && divergencias.length > 0 && divergencias.every(d => d.tipo === 'nao_faturado'),
            descartado: marcaDescartado, divergenciasDescartadas: marcaDescartado ? divergencias : [],
            relatadoManual: marcaRelatado,
            fatorCotNfEfetivo: fCot !== 1 ? fCot : ((divergencias.find(d => d.tipo === 'unidade_diferente' && d.par === 'cotacao_nf') || {}).fator || 1),
            ...(marcaDescartado ? { divergencias: [] } : {}),
            estado: marcaDescartado ? 'nenhuma' : estadoOcorrenciaItem(divergencias, resolucao.resolvido, resolucao.auditorias, marcaRelatado)   // 2.96.97: item excluído não volta como 'relatada' só porque tem auditoria gravada
        };
    });
}

// ===================================================================
// --- FASE 31: STATUS DE ENTREGA DO FORNECEDOR (calculado, só leitura) ---
// ===================================================================
// "Já chegou" deixa de depender só do clique manual. Por fornecedor do pedido:
//  - cada produto cotado conta como ENTREGUE quando há evidência: NF/XML do app com a
//    quantidade cotada (direta ou convertida — mesma conta da comparação, vide `cobertura`),
//    entrada do ERP associada ao pedido SÓ quando a quantidade dela é comparável com segurança
//    (valor unitário igual ao da cotação — ver Fase 31.1), ou divergência marcada como "Resolvido";
//  - TODAS as NFs do pedido entram na conta (já era assim: o app soma as NFs do pedido);
//  - tudo coberto = "completa" (automático); parte coberta = "parcial"; só uma NF do ERP
//    sem item identificado = "erp_sem_itens"; nada = "aguardando";
//  - a marca manual (chegadasPorFornecedor) continua valendo como EXCEÇÃO: só pesa quando o
//    cálculo automático não chega em "completa" e fica sempre identificada como manual.
// Nada é gravado aqui. "Confere" (sem divergência) é um subconjunto de "entregue": um item
// com divergência de valor ou de quantidade a mais também chegou.
function nfErpTemXmlNoApp(entradaErp, entidade) {
    return listaNfsProcessadas.some(nf => nf.nf === entradaErp.nf
        && (!nf.serie || !entradaErp.serie || nf.serie === entradaErp.serie)
        && cnpjEmLista(entidade, nf.cnpjFornecedor));
}
function calcularEntregaFornecedorPedido(pedido, fornecedor, compItens) {
    const cotacao = listaCotacoes.find(c => c.pedido === pedido);
    if (!cotacao || !fornecedor) return null;
    const chave = normalizarCnpj(fornecedor.cnpj);
    const produtos = (cotacao.itens || []).filter(it => normalizarCnpj(it.cnpjFornecedor) === chave);
    const entidade = cnpjsDaMesmaEntidadeFornecedor(fornecedor.cnpj);
    const manual = (cotacao.chegadasPorFornecedor || {})[chave] || null;
    const codigos = new Set(produtos.map(p => p.codProduto));
    const nfPertence = nf => !nf.cancelada && (nf.pedido === pedido || (nf.pedidos && nf.pedidos.includes(pedido))); // 2.96.24: NF cancelada não conta

    const nfsApp = listaNfsProcessadas
        .filter(nf => nfPertence(nf) && (nf.itens || []).some(it => codigos.has(it.codigoSmartCompras) && (!it.pedidoItem || it.pedidoItem === pedido)))
        .map(nf => ({ id: nf.id, nf: nf.nf, serie: nf.serie || '', ts: nf.processadoEm || '', data: (nf.processadoEm || '').slice(0, 10) || null }))
        .sort((a, b) => a.ts.localeCompare(b.ts));
    const nfsErp = listaEntradasErp
        .filter(e => pedidoDoErpConfirmado(e) === String(pedido) && cnpjEmLista(entidade, (e.vinculo && e.vinculo.cnpjFornecedor) || e.cnpjFornecedor))
        .map(e => ({ id: e.id, nf: e.nf, serie: e.serie || '', data: converterDataBRparaISO(e.data) || (e.atualizadoEm || '').slice(0, 10) || null, xmlNoApp: nfErpTemXmlNoApp(e, entidade) }));

    const itens = produtos.map(p => {
        const c = (compItens || []).find(x => x.codProduto === p.codProduto);
        let situacao = 'pendente';
        if (c) {
            if (c.divergencias.length && c.resolvido) situacao = 'resolvido';
            else if (c.cobertura === 'nf_completa') situacao = 'nf';
            else if (c.cobertura === 'erp_completa') situacao = 'erp';
            // 2.16.1: chegou parte e a falta JÁ foi relatada (auditoria aberta): não se espera nova entrega, então não fica "aguardando".
            else if (c.cobertura === 'nf_parcial' || c.cobertura === 'erp_parcial') situacao = (c.estado === 'relatada') ? 'parcial_relatada' : 'parcial';
            else if (c.cobertura === 'erp_sem_quantidade') situacao = 'erp_sem_quantidade';
        }
        const nome = p.nomeOficial || p.descricao || p.codProduto;
        const qtdTxt = (c && c.quantidadeEntregue !== null && c.quantidadeEntregue !== undefined && p.quantidade !== undefined && p.quantidade !== '') ? ` (${c.quantidadeEntregue}/${numeroFlexivel(p.quantidade) !== null ? numeroFlexivel(p.quantidade) : p.quantidade})` : '';
        return { codProduto: p.codProduto, nome, nomeComQuantidade: nome + qtdTxt, situacao };
    });
    const total = itens.length;
    const cobertos = itens.filter(i => i.situacao === 'nf' || i.situacao === 'erp' || i.situacao === 'resolvido').length;
    const parciais = itens.filter(i => i.situacao === 'parcial').length;
    const parciaisRelatadas = itens.filter(i => i.situacao === 'parcial_relatada').map(i => i.nomeComQuantidade);
    const pendentes = itens.filter(i => i.situacao === 'pendente').length;
    const semQuantidade = itens.filter(i => i.situacao === 'erp_sem_quantidade');
    const faltando = itens.filter(i => i.situacao === 'pendente' || i.situacao === 'parcial').map(i => i.nomeComQuantidade);

    // 'erp_sem_itens' = há NF/linha no ERP, mas o app não consegue afirmar quanto chegou (nunca "completa").
    let estadoAuto;
    if (total && cobertos === total) estadoAuto = 'completa';
    // 2.16.1: tudo chegou, e o que veio a menos já foi relatado = parcial JÁ CHEGOU (sem nova entrega esperada).
    else if (parciaisRelatadas.length && cobertos + parciaisRelatadas.length === total) estadoAuto = 'parcial_relatada';
    else if (parciais > 0 || ((cobertos + parciaisRelatadas.length) > 0 && pendentes > 0)) estadoAuto = 'parcial';
    else if (cobertos > 0 || semQuantidade.length || nfsErp.length) estadoAuto = 'erp_sem_itens';
    else estadoAuto = 'aguardando';

    let estado = estadoAuto, origem = null;
    if (estadoAuto === 'completa') {
        const usaNf = itens.some(i => i.situacao === 'nf'), usaErp = itens.some(i => i.situacao === 'erp');
        origem = usaNf && usaErp ? 'misto' : usaErp ? 'erp' : 'xml';
    } else if (manual) {
        // 2.22.7: "entrega cancelada" é um estado próprio: não é chegada, não é pendência e não gera aviso de "não chegou".
        if (manual.tipo === 'cancelada') { estado = 'cancelada'; origem = 'cancelada'; }
        else { estado = 'completa'; origem = manual.tipo === 'parcial_resolvida' ? 'parcial_resolvida' : 'manual'; }
    }

    const datas = nfsApp.map(n => n.data).concat(nfsErp.map(n => n.data)).filter(Boolean).sort();
    const dataChegada = (estadoAuto === 'completa' || estadoAuto === 'parcial_relatada') ? (datas[datas.length - 1] || null) : (manual ? manual.data || null : null);
    const primeiraEvidencia = datas[0] || null;

    // Histórico "NF a NF" (só quando há 2+ NFs do app): quantos itens estavam cobertos depois de cada uma.
    let passos = [];
    if (nfsApp.length >= 2 && total) {
        passos = nfsApp.map((n, i) => {
            const ids = nfsApp.slice(0, i + 1).map(x => x.id);
            const comp = compararFontesPedido(pedido, { nfIds: ids, semErp: true }).filter(x => normalizarCnpj(x.cnpjFornecedor) === chave);
            return { nf: n.nf, serie: n.serie, data: n.data, cobertos: comp.filter(x => x.cobertura === 'nf_completa').length, total };
        });
    }
    return { estado, estadoAuto, origem, total, cobertos, parciais, parciaisRelatadas, faltando, semQuantidade: semQuantidade.map(i => i.nome), itens, nfsApp, nfsErp, manual, dataChegada, primeiraEvidencia, passos };
}

// Texto/classe do selo e frases de apoio do card do fornecedor.
function rotuloEntregaFornecedor(e) {
    if (!e) return { texto: '', classe: 'neutro' };
    if (e.estado === 'cancelada') return { texto: '⊘ Entrega cancelada', classe: 'neutro', curto: '⊘ entrega cancelada' };
    if (e.estado === 'completa') {
        if (e.origem === 'manual') return { texto: '✓ Já chegou (confirmado manualmente)', classe: 'pronto', curto: '✓ já chegou (manual)' };
        if (e.origem === 'parcial_resolvida') return { texto: '✓ Entrega parcial resolvida (manual)', classe: 'pronto', curto: '✓ parcial resolvida (manual)' };
        return { texto: '✓ Entrega completa', classe: 'pronto', curto: '✓ entrega completa' };
    }
    if (e.estado === 'parcial_relatada') return { texto: '◐ Entrega parcial — já chegou (falta relatada)', classe: 'neutro', curto: '◐ parcial · já chegou' };
    if (e.estado === 'parcial') return { texto: `◐ Entrega parcial (${e.cobertos}/${e.total} itens)`, classe: 'pendente', curto: `◐ parcial ${e.cobertos}/${e.total}` };
    if (e.estado === 'erp_sem_itens') return { texto: '◐ NF no ERP — itens/quantidades não conferidos', classe: 'neutro', curto: '◐ NF no ERP' };
    return { texto: '○ Aguardando entrega', classe: 'neutro', curto: '○ aguardando entrega' };
}
// 2.1.3: devolve as peças (selo, botões, linha curta e detalhes) para o card do fornecedor organizar: botões sempre visíveis
// no card; detalhes dentro da parte que expande.
function dadosEntregaFornecedor(pedido, fornecedor, e) {
    if (!e) return null;
    const r = rotuloEntregaFornecedor(e);
    const fmtNf = n => `NF ${escRel(n.nf)}${n.serie ? '/' + escRel(n.serie) : ''}${n.data ? ' (' + formatarDataBRSimples(n.data) + ')' : ''}`;
    const linhas = [];
    if (e.estado === 'completa' && e.origem === 'xml') linhas.push(`Calculado pelo XML processado no app${e.dataChegada ? ' · concluída em ' + formatarDataBRSimples(e.dataChegada) : ''}.`);
    else if (e.estado === 'completa' && e.origem === 'erp') linhas.push(`Calculado pela entrada registrada no ERP${e.dataChegada ? ' · em ' + formatarDataBRSimples(e.dataChegada) : ''}.`);
    else if (e.estado === 'completa' && e.origem === 'misto') linhas.push(`Calculado por XML no app + entrada no ERP${e.dataChegada ? ' · concluída em ' + formatarDataBRSimples(e.dataChegada) : ''}.`);
    else if (e.manual && e.origem === 'cancelada') linhas.push(`Marcado como entrega cancelada${e.manual.data ? ' em ' + formatarDataBRSimples(e.manual.data) : ''} — o app não espera mais esta entrega e não avisa que não chegou.`);
    else if (e.manual) linhas.push(`${e.origem === 'parcial_resolvida' ? 'Parcial marcada como resolvida' : 'Marcado como já chegou'} manualmente${e.manual.data ? ' em ' + formatarDataBRSimples(e.manual.data) : ''} — o app não tem NF/ERP que comprove todos os itens.`);
    if (e.manual && e.estadoAuto === 'completa') linhas.push(`Também havia marca manual em ${formatarDataBRSimples(e.manual.data)} (já não é necessária).`);
    if (e.estado !== 'completa' || e.estadoAuto !== 'completa') {
        if (e.total) linhas.push(`${(e.parciaisRelatadas || []).length ? 'Itens completos' : 'Itens com entrega comprovada'}: ${e.cobertos}/${e.total}.`);
        if ((e.parciaisRelatadas || []).length) linhas.push(`Chegou parcial e a falta já foi relatada em auditoria (não se espera nova entrega): ${e.parciaisRelatadas.slice(0, 3).map(escRel).join(', ')}${e.parciaisRelatadas.length > 3 ? ' e mais ' + (e.parciaisRelatadas.length - 3) : ''}.`);
        if (e.faltando.length) linhas.push(`Faltam: ${e.faltando.slice(0, 3).map(escRel).join(', ')}${e.faltando.length > 3 ? ' e mais ' + (e.faltando.length - 3) : ''}.`);
        if (e.semQuantidade.length) linhas.push(`No ERP, mas sem como conferir a quantidade (o valor unitário não bate com a cotação): ${e.semQuantidade.slice(0, 3).map(escRel).join(', ')}${e.semQuantidade.length > 3 ? ' e mais ' + (e.semQuantidade.length - 3) : ''}.`);
    }
    if (e.nfsApp.length) linhas.push(`XML no app: ${e.nfsApp.map(fmtNf).join(' · ')}.`);
    if (e.passos.length) linhas.push(`Histórico: ${e.passos.map(p => `${fmtNf(p)} → ${p.cobertos}/${p.total} itens`).join(' · ')}.`);
    const botoes = e.manual
        ? `<button type="button" class="action-chip edit-chip" onclick="alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', false)">${e.origem === 'cancelada' ? 'Desfazer cancelamento' : 'Desfazer marca manual'}</button>`
        : (e.estadoAuto === 'completa' || e.estadoAuto === 'parcial_relatada') ? ''
        : e.estadoAuto === 'parcial'
            ? `<button type="button" class="action-chip edit-chip" onclick="alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', true, 'parcial_resolvida')">Marcar parcial como resolvida</button>`
            : `<button type="button" class="action-chip edit-chip" onclick="alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', true)">Marcar como já chegou</button>`;
    // 2.0.7: o link da NF fica uma vez só, aqui no topo do fornecedor (sempre visível), e abre o Editor da NF.
    const avisosNf = e.nfsApp.map(n => {
        const doc = listaNfsProcessadas.find(x => normNfNumero(x.nf) === normNfNumero(n.nf) && String(x.pedido) === String(pedido));
        const an = doc ? analisarPedidoDaNf(doc, null) : null;
        return an ? `<div class="central-item-meta"><strong>⚠ NF ${escRel(n.nf)}:</strong> ${escRel(textoPedidoProvavel(an))}</div>` : '';
    }).join('');
    const botoesNf = e.nfsApp.map(n => `<button type="button" class="action-chip edit-chip" onclick="abrirNfDaDivergencia('${pedido}', '${escRel(n.nf)}')">Abrir NF ${escRel(n.nf)}</button>`).join(' ');
    const origemLinha = linhas.length && /^(Calculado|Marcado|Parcial)/.test(linhas[0]) ? linhas.shift() : '';
    // 2.9.3: ações em formato de dados (ícone + rótulo + função) para a barra de ações do cartão.
    const acoes = e.nfsApp.map(n => ({ i: 'ger', t: e.nfsApp.length > 1 ? `Editar NF ${n.nf}` : 'Editar NF', fn: `abrirNfDaDivergencia('${pedido}', '${escRel(n.nf)}')` }));
    acoes.push(acaoAssociarNf(pedido, fornecedor.cnpj));
    // 2.43.0 (P1): Associar NF | Já chegou | Cancelada, numa faixa só; o estado atual fica destacado e tocar nele desfaz
    if (e.manual) {
        const canc = e.origem === 'cancelada';
        acoes.push({ i: 'fin', t: 'Já chegou', on: !canc, fn: canc ? `alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', true)` : `alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', false)` });
        acoes.push({ i: 'reab', t: canc ? 'Cancelada' : 'Cancelar', on: canc, fn: canc ? `alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', false)` : `confirmarEntregaCanceladaFornecedor('${pedido}', '${fornecedor.cnpj}')` });
    }
    else if (e.estadoAuto === 'parcial_relatada') { /* já chegou, falta relatada: nada a marcar */ }
    else if (e.estadoAuto === 'parcial') acoes.push({ i: 'fin', t: 'Marcar parcial resolvida', fn: `alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', true, 'parcial_resolvida')` });
    else if (e.estadoAuto !== 'completa') acoes.push({ i: 'fin', t: 'Já chegou', fn: `alterarChegadaFornecedorCotacao('${pedido}', '${fornecedor.cnpj}', true)` });
    // 2.22.7: entrega cancelada pelo fornecedor/compras: para de avisar que não chegou
    if (!e.manual && e.estadoAuto !== 'completa' && e.estadoAuto !== 'parcial_relatada') acoes.push({ i: 'reab', t: 'Cancelar', fn: `confirmarEntregaCanceladaFornecedor('${pedido}', '${fornecedor.cnpj}')` });
    return {
        acoes,
        badge: `<span class="xml-item-badge ${r.classe}">${r.texto}</span>`,
        botoes: [botoes, botoesNf].filter(Boolean).join(' '),
        curta: origemLinha,
        detalhes: linhas.map(l => `<div class="central-item-meta">${l}</div>`).join('') + avisosNf
    };
}

// Monta a frase da divergência em linguagem natural (não burocrática), pra
// já entrar pronta no campo de observação da Nova Auditoria — o usuário
// ainda pode editar antes de salvar.
function textoDivergenciaNatural(div) {
    switch (div.tipo) {
        case 'nao_faturado':
            return `O produto ${div.nome} foi incluído na cotação (${div.quantidadeCotada} un.), porém ainda não foi faturado em nenhuma NF já processada deste pedido — pode ser complementado por outra NF.`;
        case 'quantidade_cotada_nf':
            return `Foi pedido ${div.nome} na quantidade de ${div.quantidadeCotada}, porém foi faturado na quantidade de ${div.quantidadeFaturada}${div.nfs && div.nfs.length ? `, pela NF ${div.nfs.join(', ')}` : ''}.`;
        case 'quantidade_nf_erp':
            return `${div.nome} foi faturado com quantidade ${div.quantidadeFaturada}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}, mas foi lançado no ERP com quantidade ${div.quantidadeLancada}.`;
        case 'valor_nf_erp': {
            const fmt = v => (Math.round(v * 10000) / 10000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
            const partes = [];
            if (div.difUnitario) partes.push(`valor unitário R$ ${fmt(div.valorUnitarioNf)} na NF × R$ ${fmt(div.valorUnitarioErp)} no ERP`);
            if (div.difTotal) partes.push(`valor total R$ ${fmt(div.valorTotalNf)} na NF × R$ ${fmt(div.valorTotalErp)} no ERP`);
            return `${div.nome}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}: ${partes.join('; ')}.`;
        }
        case 'unidade_diferente': {
            const fmt = v => (Math.round(v * 10000) / 10000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
            const fator = textoFatorUnidade(div.fator);
            if (div.par === 'nf_erp') return `${div.nome}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}: a NF traz ${div.quantidadeFaturada} e o ERP ${div.quantidadeLancada}, mas o total é o mesmo${div.totalNf ? ` (R$ ${fmt(div.totalNf)})` : ''} — só a unidade é diferente (fator ${fator})${div.aplicado ? '. Fator aplicado.' : '.'}`;
            return `${div.nome}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}: cotado ${div.quantidadeCotada} un.${div.valorCotado ? ` a R$ ${fmt(div.valorCotado)}` : ''} e faturado ${div.quantidadeFaturada}${div.valorFaturado ? ` a R$ ${fmt(div.valorFaturado)}` : ''}, mas o total é o mesmo${div.totalNf ? ` (R$ ${fmt(div.totalNf)})` : ''} — só a unidade/embalagem é diferente (fator ${fator})${div.aplicado ? '. Fator aplicado.' : '.'}`;
        }
        case 'produto_trocado':
            return `Solicitamos ${div.nome}${div.quantidadeCotada ? ', ' + div.quantidadeCotada + ' UNID' : ''}, porém foi faturado ${div.produtoFaturado || 'outro produto'}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}.${div.devolver ? ' O material será devolvido.' : ''}`;
        case 'valor_cotado_nf':
            return `${div.nome} foi cotado a R$ ${precoUnitarioTexto(div.valorCotado)}, porém foi faturado a R$ ${precoUnitarioTexto(div.valorFaturado)}${div.nfs && div.nfs.length ? ` (NF ${div.nfs.join(', ')})` : ''}.`;
        default:
            return `Divergência em ${div.nome}.`;
    }
}

// ===================================================================
// --- FASE 11: APTIDÃO PARA SAÍDA (só leitura — nada é persistido aqui) ---
// ===================================================================
// Cruza a nota financeira (notasCollection) com o que a Entrada Segura e a
// Auditoria já sabem, pra dizer "está apta ou não, e por quê" — sem criar
// nenhum campo/coleção nova e sem bloquear nada (a seleção de fato pra
// repasse é a Fase 12). Reaproveita compararFontesPedido (mesma fonte da
// Central do Pedido/Auditoria) e listaAnotacoes (Fase 10).
//
// Nunca decide por aproximação: só liga a nota à NF processada quando o
// número da NF bate (normalizado, igual à regra já usada em
// verificarDuplicidade) — e, quando a nota veio da pré-seleção do ERP
// (entradaVinculada), também exige o mesmo CNPJ, pra nunca cruzar com a NF
// errada de outro fornecedor que por acaso tenha o mesmo número.
// Calcula a aptidão pra saída de uma nota (Fase 11) e, junto, os dados
// complementares que a Fase 12 (seleção pra saída/repasse) precisa mostrar
// pra decisão — pedido, CNPJ, destino e recurso(s) — sempre reaproveitando
// os mesmos dados já resolvidos aqui dentro (nfProcessada/cotação), nunca
// uma segunda consulta/lógica paralela. Quando um dado não é conhecido,
// fica ausente/null — a tela mostra "não informado", nunca adivinha.
// 2.19.1: id para abrir o Editor da NF a partir de uma nota do Gerenciar (NF processada do app; senão, a entrada do ERP ligada). Null se não achar com segurança.
function idEditorNfDaNota(nota) {
    const norm = s => s ? s.toString().replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : '';
    if (!norm(nota.nf)) return null;
    const erpV = listaEntradasErp.find(e => e.notaVinculadaId === nota.id);
    const cands = listaNfsProcessadas.filter(nf => norm(nf.nf) === norm(nota.nf) && (!erpV || mesmoCnpj(nf.cnpjFornecedor, erpV.cnpjFornecedor)));
    if (cands.length === 1) return cands[0].id;
    if (!cands.length && erpV) return erpV.id;
    return null;
}
// 2.28.0: uma NF tem UM recurso só. Se algum item dela ficou com Recurso Próprio (menos de 3 cotações), a NF inteira é Recurso Próprio;
// caso contrário é o único recurso que os itens têm (C/C). Nunca devolve mais de um.
function unificarRecursosNf(lista) {
    const u = [...new Set((lista || []).filter(Boolean))];
    if (u.length <= 1) return u;
    const proprio = u.find(r => /pr[oó]pri/i.test(r));
    return [proprio || u[0]];
}
// leandromendonssa
function calcularAptidaoSaidaNota(nota) {
    const normalize = (str) => str ? str.toString().replace(/[^a-zA-Z0-9]/g, '').toUpperCase() : '';
    if (!normalize(nota.nf)) return { status: 'sem_nf', label: 'Sem número de NF — não é possível conferir', badge: 'neutro' };
    const nfNormalizada = normalize(nota.nf);

    // Se esta nota nasceu da pré-seleção do ERP, já sabemos o CNPJ — usa
    // isso pra achar a NF processada certa sem ambiguidade.
    const entradaVinculada = listaEntradasErp.find(e => e.notaVinculadaId === nota.id);
    const cnpjConhecido = entradaVinculada ? entradaVinculada.cnpjFornecedor : null;

    const candidatas = listaNfsProcessadas.filter(nf => normalize(nf.nf) === nfNormalizada && (!cnpjConhecido || mesmoCnpj(nf.cnpjFornecedor, cnpjConhecido)));

    if (candidatas.length === 0) {
        return { status: 'nao_conferida', label: 'Ainda não passou pela Entrada Segura (XML/NF)', badge: 'neutro', cnpjFornecedor: cnpjConhecido || null };
    }
    if (candidatas.length > 1) {
        return { status: 'ambigua', label: 'Mais de uma NF processada com este número — confira manualmente', badge: 'neutro' };
    }

    const nfProcessada = candidatas[0];
    const itensDiretos = (nfProcessada.itens || []).filter(it => it.semCotacao);
    const recursosDiretos = [...new Set(itensDiretos.map(it => it.recurso).filter(Boolean))];
    if (!nfProcessada.pedido && (nfProcessada.semCotacaoSmartCompras || itensDiretos.length)) {
        return { status: 'sem_cotacao', label: '✓ Conferida — compra direta, sem cotação do SmartCompras', badge: 'pronto', cnpjFornecedor: nfProcessada.cnpjFornecedor || null, destino: nfProcessada.destino || null, recursos: unificarRecursosNf(recursosDiretos) };
    }
    if (!nfProcessada.pedido) {
        return { status: 'sem_pedido', label: 'Conferida, mas sem pedido/cotação vinculado', badge: 'neutro', cnpjFornecedor: nfProcessada.cnpjFornecedor || null };
    }

    const cotacao = listaCotacoes.find(c => c.pedido === nfProcessada.pedido);
    const codigosDestaNf = (nfProcessada.itens || []).map(it => it.codigoSmartCompras).filter(Boolean);
    const destino = cotacao ? (cotacao.origem || null) : null;
    const recursos = unificarRecursosNf([...(cotacao ? codigosDestaNf.map(cod => (cotacao.recursosPorItem || {})[cod] || recursoEsperadoPelaCotacao(cotacao, cod)) : []), ...recursosDiretos]); // 2.28.0: item sem recurso gravado vale o que as cotações indicam (menos de 3 = Recurso Próprio); NF = um recurso só
    const base = { pedido: nfProcessada.pedido, cnpjFornecedor: nfProcessada.cnpjFornecedor || null, destino, recursos };

    // 2.16.0: o selo da NF lê o estado da ocorrência DOS ITENS DESTA NF (antes, qualquer auditoria pendente do pedido
    // marcava todas as NFs). Em aberto (detectada) pede ação; relatada e resolvida têm o mesmo peso: não travam nada.
    const itensDestaNf = compararFontesPedido(nfProcessada.pedido).filter(item => codigosDestaNf.includes(item.codProduto));
    if (itensDestaNf.some(i => i.estado === 'detectada')) {
        return { status: 'divergencia_sem_auditoria', label: '⚠ Divergente com a cotação/ERP — ainda sem relato em auditoria', badge: STATUS_PADRAO.div.cls, ...base };
    }
    if (itensDestaNf.some(i => i.estado === 'relatada')) {
        return { status: 'pendencia_relatada', label: 'Aguardando — pendência relatada em auditoria, já está com o responsável', badge: STATUS_PADRAO.ag.cls, ...base };
    }
    if (itensDestaNf.some(i => i.estado === 'resolvida' && i.divergencias.length)) {
        return { status: 'divergencia_com_auditoria_resolvida', label: 'Divergência já registrada e resolvida em auditoria', badge: 'pronto', ...base };
    }
    return { status: 'apta', label: '✓ Conferida — sem divergência com a cotação/ERP', badge: 'pronto', ...base };
}

// Comparação Cotação × NF × ERP, só os itens deste fornecedor — embutida
// dentro do card do fornecedor na Central do Pedido (não é mais uma seção
// separada). Só aparece quando há algo relevante pra mostrar (item já
// faturado/lançado, ou item pendente de faturamento quando o pedido já tem
// alguma NF processada).
function renderComparacaoFornecedorHTML(pedido, cnpjFornecedor) {
    const itens = compararFontesPedido(pedido).filter(item => normalizarCnpj(item.cnpjFornecedor) === normalizarCnpj(cnpjFornecedor) && (item.temNf || item.temErp || item.divergencias.length));
    if (itens.length === 0) return '<div class="central-item-vazio">Nenhuma NF processada ainda pra este fornecedor neste pedido.</div>';
    // 2.17.0: várias ocorrências sem relato do mesmo fornecedor → um botão registra todas de uma vez, num rascunho só
    const abertas = itens.filter(i => i.estado === 'detectada' && i.codProduto).length;
    const lote = abertas > 1 ? `<div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="registrarTodasDivergenciasDoFornecedor('${escRel(String(pedido))}', '${escRel(String(cnpjFornecedor))}')">Gerar uma auditoria com as ${abertas} ocorrências</button></div>` : '';
    return lote + itens.map(item => renderComparacaoItemHTML(pedido, item, false)).join('');
}
// 2.17.0: junta no MESMO rascunho todas as ocorrências ainda sem relato de um fornecedor do pedido (a Nova Auditoria já agrupa por tipo)
function registrarTodasDivergenciasDoFornecedor(pedido, cnpj) {
    const itens = compararFontesPedido(pedido, { nfExtra: nfExtraDaTela(pedido) }).filter(i => i.estado === 'detectada' && i.codProduto && normalizarCnpj(i.cnpjFornecedor) === normalizarCnpj(cnpj));
    if (!itens.length) return toast('Nenhuma ocorrência em aberto para este fornecedor.');
    registrarDivergenciasEmLote(pedido, itens.map(i => i.codProduto));
    toast(`✓ ${itens.length} ocorrência(s) no mesmo rascunho. Confira e salve.`);
}
// compacto = true: usado dentro da linha unificada do produto (o nome e o
// status já estão no cabeçalho da linha, então não se repetem).
function renderComparacaoItemHTML(pedido, item, compacto) {
    {
        const resolvido = !!(item.divergencias.length && item.resolvido);
        const comAuditoria = (item.auditorias || []).length > 0;
        const statusHTML = seloEstadoOcorrencia(item.estado, item.divergencias.length, item.soNaoChegou)
            || ((!item.temNf && item.temErp) ? `<span class="xml-item-badge pronto">Lançado no ERP (sem NF)</span>`
            : `<span class="xml-item-badge pronto">✓ Confere</span>`);
        const fontesHTML = `Cotado: ${item.quantidadeCotada ?? '—'} · Faturado (NF): ${item.quantidadeFaturada ?? '—'} · Lançado (ERP): ${item.quantidadeLancada ?? '—'}`;
        let acoes = '';
        if (item.divergencias.length) {
            if (comAuditoria) {
                // 2.0.9: status vem da auditoria — nada de botão manual que duplique o registro.
                const tratadas = resolvido;
                acoes = `<div class="xml-item-acao"><span class="xml-item-meta">${tratadas ? '✓ Tratado na auditoria' : 'Pendência relatada na auditoria'} (${item.auditorias.map(x => (x.d.status || 'pendente')).join(', ')})</span></div>`;
            } else {
                acoes = `<div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="registrarDivergenciaDaComparacao('${pedido}', '${item.codProduto}')">Gerar auditoria</button>${resolvido
                    ? ` <button type="button" class="central-status-toggle" onclick="alterarResolvidoItemComparacao('${pedido}', '${item.codProduto}', false)">Reabrir</button> <span class="xml-item-meta">Resolvido em ${formatarDataBRSimples(item.resolvido.data)}</span>`
                    : ` <button type="button" class="central-status-toggle" onclick="alterarResolvidoItemComparacao('${pedido}', '${item.codProduto}', true)">Marcar como resolvido</button>`}</div>`;
            }
        }
        return `<div class="xml-item-linha ${item.estado === 'detectada' ? 'pendente' : ''}">
            ${compacto ? '' : `<div class="xml-item-topo">
                <div class="xml-produto-nome">${item.nome}</div>
                ${statusHTML}
            </div>`}
            <div class="xml-item-meta">${fontesHTML}</div>
            ${item.divergencias.length ? `<div class="xml-item-cotacao">${item.divergencias.map(d => '• ' + textoDivergenciaNatural(d)).join('<br>')}</div>
            ${acoes}` : ''}
        </div>`;
    }
}
// Fase 29 — auditoria retroativa a partir da Central: vincula uma entrada do
// ERP JÁ importada (histórico) a este pedido/fornecedor, reaproveitando o
// mesmo campo `vinculo` de entradasErp e a regra determinística da Fase 8
// (SP Data × SmartCompras só com UM item de mesma quantidade e valor).
let centralAssociarNfAberto = new Set();
let centralAssociarNfFiltro = {};
function entradasErpDoFornecedorCentral(cnpj) {
    // Fase 31: considera TODOS os CNPJs da mesma entidade do fornecedor (cadastro SP Data),
    // não só o CNPJ exato da cotação. Sem entidade cadastrada, vale só o CNPJ exato (como antes).
    const entidade = cnpjsDaMesmaEntidadeFornecedor(cnpj);
    return listaEntradasErp.filter(e => {
        if (e.statusFluxo === 'pre_selecao') return false;
        const v = e.vinculo || {};
        return [e.cnpjFornecedor, v.cnpjFornecedor, ...(v.cnpjsFornecedor || [])].filter(Boolean).some(c => cnpjEmLista(entidade, c));
    });
}
// 2.12.4: NFs do ERP ligadas a este pedido, em QUALQUER situação (inclusive "esperando decisão"): a lista de candidatas continua
// escondendo as que esperam decisão, mas uma NF que você já associou ao pedido tem que aparecer aqui, senão parece que nada foi associado.
function entradasErpVinculadasAoPedido(pedido, cnpj) {
    const entidade = cnpjsDaMesmaEntidadeFornecedor(cnpj);
    return listaEntradasErp.filter(e => pedidoDoErpConfirmado(e) === String(pedido)
        && [e.cnpjFornecedor, (e.vinculo || {}).cnpjFornecedor, ...(((e.vinculo || {}).cnpjsFornecedor) || [])].filter(Boolean).some(c => cnpjEmLista(entidade, c)));
}
function renderListaCandidatasAssociarNf(pedido, cnpj) {
    const filtro = normalizarCnpj(centralAssociarNfFiltro[normalizarCnpj(cnpj)] || '');
    const daEntidade = new Set(entradasErpDoFornecedorCentral(cnpj).map(e => e.id));
    // 2.10.7: o fornecedor pode entregar por outro CNPJ. Sem número digitado, a lista mostra as NFs da mesma
    // entidade; ao digitar o número, a busca vale para TODAS as NFs do histórico ainda sem pedido.
    const base = filtro ? listaEntradasErp : listaEntradasErp.filter(e => daEntidade.has(e.id));
    const lista = base
        .filter(e => !pedidoDoErpConfirmado(e))
        .filter(e => !filtro || normalizarCnpj(e.nf).includes(filtro))
        .sort((a, b) => (daEntidade.has(b.id) - daEntidade.has(a.id)) || String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')));
    if (!lista.length) return '<div class="central-item-vazio">Nenhuma NF do histórico encontrada' + (filtro ? ' com esse número' : ' para este fornecedor (digite o número da NF para buscar em todos os fornecedores)') + '.</div>';
    return lista.slice(0, 8).map(e => `<div class="central-item-linha" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span>NF ${escRel(e.nf)}${e.serie ? '/' + escRel(e.serie) : ''} · ${escRel(e.data || '—')} · ${(e.itens || []).length} item(ns)${daEntidade.has(e.id) ? '' : '<br><small>' + escRel(e.fornecedorNomeEditado || e.fornecedorNomeRelatorio || 'outro fornecedor') + ' (outro CNPJ)</small>'}</span>
        <button type="button" class="central-status-toggle" onclick="associarEntradaErpDaCentral('${e.id}', '${pedido}', '${cnpj}')">Associar</button>
    </div>`).join('') + (lista.length > 8 ? '<div class="central-item-vazio">Mostrando as 8 primeiras — digite mais do número da NF para refinar.</div>' : '');
}
// 2.1.3: o "Associar NF do histórico" foi dividido em três peças: o botão (sempre visível no card), o painel de busca (abre logo
// abaixo do botão) e a lista das NFs já associadas (nos detalhes que expandem).
function htmlBotaoAssociarNf(pedido, cnpj) {
    const aberto = centralAssociarNfAberto.has(cnpj);
    const vinculadas = entradasErpVinculadasAoPedido(pedido, cnpj);
    return `<button type="button" class="action-chip edit-chip" onclick="toggleAssociarNfCentral('${cnpj}')">${aberto ? 'Fechar' : (vinculadas.length ? 'Associar outra NF do histórico' : 'Associar NF do histórico')}</button>`;
}
function acaoAssociarNf(pedido, cnpj) {
    const aberto = centralAssociarNfAberto.has(cnpj);
    const vinculadas = entradasErpVinculadasAoPedido(pedido, cnpj);
    return { i: 'rel', t: aberto ? 'Fechar' : (vinculadas.length ? 'Associar outra NF' : 'Associar NF'), fn: `toggleAssociarNfCentral('${cnpj}')` };
}
function htmlPainelAssociarNf(pedido, cnpj) {
    if (!centralAssociarNfAberto.has(cnpj)) return '';
    return `<div class="central-item-detalhes">
        <input type="text" class="form-field" inputmode="numeric" placeholder="Número da NF (a lista filtra enquanto digita)" value="${escRel(centralAssociarNfFiltro[normalizarCnpj(cnpj)] || '')}" oninput="filtrarAssociarNfCentral('${pedido}', '${cnpj}', this.value)">
        <div id="assoc-nf-lista-${normalizarCnpj(cnpj)}">${renderListaCandidatasAssociarNf(pedido, cnpj)}</div>
    </div>`;
}
function htmlVinculadasNf(pedido, cnpj) {
    const vinculadas = entradasErpVinculadasAoPedido(pedido, cnpj);
    const entidadeVinc = cnpjsDaMesmaEntidadeFornecedor(cnpj);
    const cotP = listaCotacoes.find(c => String(c.pedido) === String(pedido));
    // 2.12.0: mostra o que foi lançado na NF (nome, quantidade, valor) e a que produto da cotação cada item está ligado, mesmo sem o texto do SmartCompras colado
    const itensLancados = e => `<details class="retro-det"><summary>Itens lançados (${(e.itens || []).length})</summary>${(e.itens || []).map(i => {
        const cod = i.codigoSmartComprasRelacionado || codigoProdutoAtualDoItemErp(i);
        const it = cod && cotP ? (cotP.itens || []).find(x => String(x.codProduto) === String(cod)) : null;
        const lig = it ? '→ ' + escRel(String(it.nomeOficial || it.descricao || cod).slice(0, 50)) : 'sem produto da cotação ligado';
        return `<div class="retro-linha"><span>${escRel(i.nome)} · ${escRel(qdtFmt(i.quantidade))} × R$ ${formatValorBR(i.valorUnitario)}<br><small>${lig}</small></span><span class="retro-it ${it ? 'ok' : 'm'}">${it ? '✓' : '·'}</span></div>`;
    }).join('')}</details>`;
    return vinculadas.map(e => `<div class="central-item-meta"><span>NF ${escRel(e.nf)}${e.serie ? '/' + escRel(e.serie) : ''} registrada no ERP e associada a este pedido · ${nfErpTemXmlNoApp(e, entidadeVinc) ? 'XML processado no app' : 'sem XML processado no app'}</span>${e.vinculo.viaCentral ? `<button type="button" class="central-status-toggle" onclick="desfazerAssociacaoEntradaErpDaCentral('${e.id}', '${pedido}')">Desfazer</button>` : ''}</div>`).join(''); // 2.19.1: lista "Itens lançados" removida (cada item já mostra "Confere" na comparação)
}
function toggleAssociarNfCentral(cnpj) {
    if (centralAssociarNfAberto.has(cnpj)) centralAssociarNfAberto.delete(cnpj); else centralAssociarNfAberto.add(cnpj);
    renderCentralPedidoCompleto(centralPedidoAtual);
}
function filtrarAssociarNfCentral(pedido, cnpj, valor) {
    centralAssociarNfFiltro[normalizarCnpj(cnpj)] = valor;
    const el = document.getElementById('assoc-nf-lista-' + normalizarCnpj(cnpj));
    if (el) el.innerHTML = renderListaCandidatasAssociarNf(pedido, cnpj);
}
function associarEntradaErpDaCentral(chave, pedido, cnpj) {
    const entrada = listaEntradasErp.find(e => e.id === chave);
    if (!entrada || !pedido || !normalizarCnpj(cnpj)) return;
    showConfirmModal({
        title: 'Associar NF do histórico',
        message: `Vincular a NF ${entrada.nf} (ERP) ao pedido ${pedido}? Os itens que baterem exatamente em quantidade e valor com itens da cotação ainda sem SP Data serão associados automaticamente. Dá pra desfazer o vínculo depois; as associações de SP Data criadas continuam.`,
        confirmText: 'Associar',
        confirmClass: 'warning',
        onConfirm: async () => {
            const v = entrada.vinculo || {};
            const novoVinculo = {
                ...v, status: 'confirmado', pedido, cnpjFornecedor: cnpj,
                confirmadoManualmente: true, confirmadoEm: new Date().toISOString(), viaCentral: true,
                vinculoAnterior: { status: v.status || null, pedido: v.pedido || null, cnpjFornecedor: v.cnpjFornecedor || null, cnpjTopo: entrada.cnpjFornecedor || null }
            };
            try {
                await entradasErpCollection.doc(chave).update({ vinculo: novoVinculo, cnpjFornecedor: cnpj });
                entrada.vinculo = novoVinculo; entrada.cnpjFornecedor = cnpj;
                const resultado = reconciliarAssociacoesSpDataViaErp(entrada);
                for (const p of resultado.pares) await confirmarAssociacaoSpData(p.codigoSmartCompras, p.spDataCodigo, { silencioso: true, origemAutomatica: true });
                // 2.12.0: aprende também por nome + quantidade + preço próximo (não depende do texto do SmartCompras colado nem de preço idêntico)
                const aprendidas = typeof aprenderAssociacoesDoPedido === 'function' ? await aprenderAssociacoesDoPedido(entrada, pedido) : 0;
                const totalAssoc = resultado.pares.length + aprendidas;
                toast(`✓ NF ${entrada.nf} associada ao pedido ${pedido}` + (totalAssoc ? ` · ${totalAssoc} associação(ões) preenchida(s) automaticamente.` : '.'));
                if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
            } catch (e) {
                console.error('Erro ao associar NF do histórico:', e);
                toast('✕ Erro ao associar. Tente novamente.');
            }
        }
    });
}
function desfazerAssociacaoEntradaErpDaCentral(chave, pedido) {
    const entrada = listaEntradasErp.find(e => e.id === chave);
    if (!entrada || !entrada.vinculo || !entrada.vinculo.viaCentral || !entrada.vinculo.vinculoAnterior) return;
    showConfirmModal({
        title: 'Desfazer associação',
        message: `Remover o vínculo da NF ${entrada.nf} com o pedido ${pedido}? As associações de SP Data já criadas não são removidas.`,
        confirmText: 'Desfazer',
        confirmClass: 'danger',
        onConfirm: async () => {
            const { viaCentral, vinculoAnterior: ant, confirmadoManualmente, confirmadoEm, ...resto } = entrada.vinculo;
            const restaurado = { ...resto, status: ant.status || 'sem_associacao', pedido: ant.pedido || null, cnpjFornecedor: ant.cnpjFornecedor || null };
            try {
                await entradasErpCollection.doc(chave).update({ vinculo: restaurado, cnpjFornecedor: ant.cnpjTopo || null });
                entrada.vinculo = restaurado; entrada.cnpjFornecedor = ant.cnpjTopo || null;
                toast('✓ Vínculo removido.');
                if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
            } catch (e) {
                console.error('Erro ao desfazer associação:', e);
                toast('✕ Erro ao desfazer. Tente novamente.');
            }
        }
    });
}

// Fase 28 — gravações pequenas dentro do próprio documento da cotação (mapas
// aninhados + merge, como recursosPorItem; sobrevivem à reimportação).
function dataLocalISO() { return new Date().toLocaleDateString('en-CA'); }
async function alterarResolvidoItemComparacao(pedido, codProduto, resolver) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    if (!cot || !codProduto) return;
    try {
        const valor = resolver ? { data: dataLocalISO() } : firebase.firestore.FieldValue.delete();
        await cotacoesCollection.doc(pedido).set({ resolvidosPorItem: { [codProduto]: valor } }, { merge: true });
        const mapa = { ...(cot.resolvidosPorItem || {}) };
        if (resolver) mapa[codProduto] = valor; else delete mapa[codProduto];
        cot.resolvidosPorItem = mapa;
        toast(resolver ? '✓ Item marcado como resolvido.' : '✓ Item reaberto.');
        if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
    } catch (e) {
        console.error('Erro ao alterar resolvido do item:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}
// ===================================================================
// --- 2.19.0: AÇÕES DA OCORRÊNCIA (uma por item) ---
// ===================================================================
// Todas gravam no próprio documento da cotação (mapas por código do item + merge, como resolvidosPorItem; sobrevivem à reimportação):
//   relatadosPorItem[cod]     = {data}   → marcou como relatada (só você decide; salvar NF/auditoria não relata)
//   descartadosPorItem[cod]   = {data}   → excluída (falso positivo): some das listas e dá pra restaurar
//   fatorUnidadePorItem[cod]  = {cotNf?, nfErp?} → fator de unidade confirmado
// leandromendonssa
async function gravarMarcaItemCotacao(pedido, campo, codProduto, valor) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    if (!cot || !codProduto) return false;
    try {
        const v = valor === null ? firebase.firestore.FieldValue.delete() : valor;
        await cotacoesCollection.doc(pedido).set({ [campo]: { [codProduto]: v } }, { merge: true });
        const mapa = { ...(cot[campo] || {}) };
        if (valor === null) delete mapa[codProduto]; else mapa[codProduto] = valor;
        cot[campo] = mapa;
        return true;
    } catch (e) {
        console.error('Erro ao gravar marca da ocorrência:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
        return false;
    }
}
function refrescarTelasOcorrencias() {
    try {
        if (typeof centralPedidoAtual !== 'undefined' && centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
        if (typeof renderResultadoSalvarNF === 'function') renderResultadoSalvarNF();
        if (typeof renderCentralAuditoria === 'function') renderCentralAuditoria();
        if (typeof renderAtencao === 'function') renderAtencao();
    } catch (e) { console.error('Erro ao atualizar telas de ocorrências:', e); }
}
async function relatarOcorrenciaItem(pedido, codProduto) {
    if (await gravarMarcaItemCotacao(pedido, 'relatadosPorItem', codProduto, { data: dataLocalISO() })) { toast('✓ Marcada como relatada.'); refrescarTelasOcorrencias(); }
}
async function desfazerRelatoOcorrenciaItem(pedido, codProduto) {
    if (await gravarMarcaItemCotacao(pedido, 'relatadosPorItem', codProduto, null)) { toast('✓ Voltou para "em aberto".'); refrescarTelasOcorrencias(); }
}
async function descartarOcorrenciaItem(pedido, codProduto) {
    if (await gravarMarcaItemCotacao(pedido, 'descartadosPorItem', codProduto, { data: dataLocalISO() })) { toast('✓ Ocorrência excluída. Dá pra restaurar em "Excluídas".'); refrescarTelasOcorrencias(); }
}
async function restaurarOcorrenciaItem(pedido, codProduto) {
    if (await gravarMarcaItemCotacao(pedido, 'descartadosPorItem', codProduto, null)) { toast('✓ Ocorrência restaurada.'); refrescarTelasOcorrencias(); }
}
// par: 'cotacao_nf' (1 un. da NF = fator un. da cotação) ou 'nf_erp' (1 un. do ERP = fator un. da NF). fator null = desfazer.
async function alterarFatorUnidadeItem(pedido, codProduto, par, fator) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    if (!cot || !codProduto || (par !== 'cotacao_nf' && par !== 'nf_erp')) return;
    const chave = par === 'nf_erp' ? 'nfErp' : 'cotNf';
    try {
        const v = fator === null ? firebase.firestore.FieldValue.delete() : Math.round(fator * 1e6) / 1e6;
        await cotacoesCollection.doc(pedido).set({ fatorUnidadePorItem: { [codProduto]: { [chave]: v } } }, { merge: true });
        const mapa = { ...(cot.fatorUnidadePorItem || {}) };
        const reg = { ...(mapa[codProduto] || {}) };
        if (fator === null) delete reg[chave]; else reg[chave] = v;
        if (Object.keys(reg).length) mapa[codProduto] = reg; else delete mapa[codProduto];
        cot.fatorUnidadePorItem = mapa;
        toast(fator === null ? '✓ Fator desfeito.' : '✓ Fator de unidade aplicado — a ocorrência foi resolvida.');
        refrescarTelasOcorrencias();
    } catch (e) {
        console.error('Erro ao gravar fator de unidade:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}
// 2.10.8: marca (ou desfaz) a chegada manual de TODOS os fornecedores da cotação de uma vez.
function cnpjsFornecedoresDaCotacao(cot) {
    return [...new Set((cot.fornecedores || []).map(f => normalizarCnpj(f.cnpj)).filter(Boolean))];
}
function htmlBotaoTodosChegaram(cotacao) {
    const cnpjs = cnpjsFornecedoresDaCotacao(cotacao); if (!cnpjs.length) return '';
    const mapa = cotacao.chegadasPorFornecedor || {};
    const faltam = cnpjs.filter(c => !mapa[c]).length;
    const p = escRel(String(cotacao.pedido));
    return faltam
        ? `<button type="button" class="action-chip edit-chip" onclick="marcarTodosChegaramCotacao('${p}', true)">Marcar toda a cotação como entregue</button>`
        : `<button type="button" class="action-chip edit-chip" onclick="marcarTodosChegaramCotacao('${p}', false)">Desfazer marcas de entrega de todos</button>`;
}
// 2.22.7: entrega cancelada — por fornecedor (cartão) ou no pedido todo (cabeçalho).
function htmlBotaoCancelarEntregaPedido(cotacao) {
    const cnpjs = cnpjsFornecedoresDaCotacao(cotacao); if (!cnpjs.length) return '';
    const mapa = cotacao.chegadasPorFornecedor || {};
    const p = escRel(String(cotacao.pedido));
    if (cnpjs.every(c => mapa[c] && mapa[c].tipo === 'cancelada')) return `<button type="button" class="action-chip edit-chip" onclick="cancelarEntregaPedidoCotacao('${p}', false)">Desfazer cancelamento do pedido</button>`;
    if (!cnpjs.some(c => !mapa[c])) return '';
    return `<button type="button" class="action-chip edit-chip" onclick="cancelarEntregaPedidoCotacao('${p}', true)">Entrega cancelada (pedido todo)</button>`;
}
function confirmarEntregaCanceladaFornecedor(pedido, cnpj) {
    showConfirmModal({
        title: 'Entrega cancelada', message: 'Marcar a entrega deste fornecedor como cancelada? O app deixa de esperar essa entrega e não avisa mais que não chegou. Dá para desfazer depois.',
        confirmText: 'Marcar cancelada', confirmClass: 'warning',
        onConfirm: () => alterarChegadaFornecedorCotacao(pedido, cnpj, true, 'cancelada')
    });
}
function cancelarEntregaPedidoCotacao(pedido, cancelar) {
    const cot = listaCotacoes.find(c => String(c.pedido) === String(pedido)); if (!cot) return;
    const cnpjs = cnpjsFornecedoresDaCotacao(cot);
    const mapa0 = cot.chegadasPorFornecedor || {};
    const alvos = cancelar ? cnpjs.filter(c => !mapa0[c]) : cnpjs.filter(c => mapa0[c] && mapa0[c].tipo === 'cancelada');
    if (!alvos.length) return;
    showConfirmModal({
        title: cancelar ? 'Entrega cancelada (pedido todo)' : 'Desfazer cancelamento',
        message: cancelar ? `Marcar a entrega de ${alvos.length} fornecedor(es) do pedido ${pedido} como cancelada? Fornecedores que já têm marca (já chegou) não mudam. Dá para desfazer depois.` : `Remover o cancelamento de ${alvos.length} fornecedor(es) do pedido ${pedido}?`,
        confirmText: cancelar ? 'Cancelar entrega' : 'Desfazer', confirmClass: cancelar ? 'warning' : 'danger',
        onConfirm: async () => {
            try {
                const upd = {}, mapa = { ...mapa0 };
                alvos.forEach(c => {
                    if (cancelar) { const v = { data: dataLocalISO(), tipo: 'cancelada' }; upd[c] = v; mapa[c] = v; }
                    else { upd[c] = firebase.firestore.FieldValue.delete(); delete mapa[c]; }
                });
                await cotacoesCollection.doc(String(cot.pedido)).set({ chegadasPorFornecedor: upd }, { merge: true });
                cot.chegadasPorFornecedor = mapa;
                toast(cancelar ? `✓ Entrega cancelada em ${alvos.length} fornecedor(es).` : '✓ Cancelamento removido.');
                if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
            } catch (e) { console.error('Erro ao cancelar entrega:', e); toast('✕ Erro ao salvar. Tente novamente.'); }
        }
    });
}
function marcarTodosChegaramCotacao(pedido, chegou) {
    const cot = listaCotacoes.find(c => String(c.pedido) === String(pedido)); if (!cot) return;
    const cnpjs = cnpjsFornecedoresDaCotacao(cot);
    const mapa0 = cot.chegadasPorFornecedor || {};
    const alvos = chegou ? cnpjs.filter(c => !mapa0[c]) : cnpjs.filter(c => mapa0[c]);
    if (!alvos.length) return;
    showConfirmModal({
        title: chegou ? 'Marcar toda a cotação como entregue' : 'Desfazer marcas de entrega',
        message: chegou ? `Marcar ${alvos.length} fornecedor(es) do pedido ${pedido} como "já chegou" (manual)? Dá para desfazer depois, todos de uma vez ou um a um.` : `Remover a marca manual de ${alvos.length} fornecedor(es) do pedido ${pedido}?`,
        confirmText: chegou ? 'Marcar todos' : 'Desfazer', confirmClass: chegou ? 'warning' : 'danger',
        onConfirm: async () => {
            try {
                const upd = {}, mapa = { ...mapa0 };
                alvos.forEach(c => {
                    if (chegou) { const v = { data: dataLocalISO() }; upd[c] = v; mapa[c] = v; }
                    else { upd[c] = firebase.firestore.FieldValue.delete(); delete mapa[c]; }
                });
                await cotacoesCollection.doc(String(cot.pedido)).set({ chegadasPorFornecedor: upd }, { merge: true });
                cot.chegadasPorFornecedor = mapa;
                toast(chegou ? `✓ ${alvos.length} fornecedor(es) marcados como já chegou.` : '✓ Marcas removidas.');
                if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
            } catch (e) { console.error('Erro ao marcar todos:', e); toast('✕ Erro ao salvar. Tente novamente.'); }
        }
    });
}
async function alterarChegadaFornecedorCotacao(pedido, cnpj, chegou, tipo) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    const chave = normalizarCnpj(cnpj);
    if (!cot) return;
    if (!chave) return toast('Este fornecedor não tem CNPJ na cotação: não dá pra marcar.');
    try {
        const valor = chegou ? { data: dataLocalISO(), ...(tipo ? { tipo } : {}) } : firebase.firestore.FieldValue.delete();
        await cotacoesCollection.doc(pedido).set({ chegadasPorFornecedor: { [chave]: valor } }, { merge: true });
        const mapa = { ...(cot.chegadasPorFornecedor || {}) };
        if (chegou) mapa[chave] = valor; else delete mapa[chave];
        cot.chegadasPorFornecedor = mapa;
        toast(chegou ? (tipo === 'cancelada' ? '✓ Entrega marcada como cancelada.' : tipo === 'parcial_resolvida' ? '✓ Entrega parcial marcada como resolvida.' : '✓ Fornecedor marcado como já chegou (manual).') : '✓ Marca manual removida.');
        if (centralPedidoAtual === pedido) renderCentralPedidoCompleto(pedido);
    } catch (e) {
        console.error('Erro ao alterar chegada do fornecedor:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}

// Mapa entre os tipos internos de compararFontesPedido e os tipos
// estruturados que JÁ EXISTEM em TIPOS_DIVERGENCIA_AUDITORIA — nunca cria um
// tipo novo, só liga o que os dois lados já têm. 'quantidade_nf_erp' (e 'valor_nf_erp', Fase 42) ficam
// de fora de propósito: é uma comparação NF×ERP, não cotado×faturado, e
// nenhum tipo estruturado atual descreve isso com precisão — forçar um
// rótulo errado seria pior do que deixar 'outro' com o texto natural, que é
// exatamente a situação em que o usuário deve escolher/reclassificar.
const MAPA_TIPO_DIVERGENCIA_COMPARACAO = {
    'nao_faturado': 'nao_faturado',
    'quantidade_cotada_nf': 'quantidade_diferente',
    'valor_cotado_nf': 'valor_diferente',
    'produto_trocado': 'produto_diferente'
};

// Monta os campos do material estruturado a partir da divergência já
// calculada pela comparação — usa só o que a comparação já apurou
// (quantidade cotada/faturada, valor cotado/faturado), nunca inventa dado.
function camposMaterialDivergencia(tipoEstruturado, item, div) {
    const campos = { produto: item.nome };
    // 2.22.6: a quantidade vem da divergência e, se ela não trouxer (ex.: valor diferente), da própria linha do item (cotado/faturado). Nunca undefined.
    const nz = (...v) => { for (const x of v) if (x != null && x !== '') return x; return ''; };
    if (tipoEstruturado === 'produto_diferente') { // 2.17.3: Solicitamos {produtoPedido}, porém foi faturado {produtoFaturado}
        return { produtoPedido: item.nome, produtoFaturado: div.produtoFaturado || '', quantidade: nz(div.quantidadeCotada, item.quantidadeCotada), unidade: '' };
    }
    if (tipoEstruturado === 'nao_faturado') {
        campos.quantidade = nz(div.quantidadeCotada, item.quantidadeCotada);
    } else if (tipoEstruturado === 'quantidade_diferente') {
        campos.quantidadeCotada = nz(div.quantidadeCotada, item.quantidadeCotada);
        campos.quantidadeFaturada = nz(div.quantidadeFaturada, item.quantidadeFaturada);
    } else if (tipoEstruturado === 'valor_diferente') {
        campos.quantidade = nz(div.quantidadeFaturada, item.quantidadeFaturada, div.quantidadeCotada, item.quantidadeCotada);
        campos.valorCotado = div.valorCotado != null ? precoUnitarioTexto(div.valorCotado) : '';
        campos.valorFaturado = div.valorFaturado != null ? precoUnitarioTexto(div.valorFaturado) : '';
    }
    return campos;
}

// Abre a Nova Auditoria (já existente) já com pedido, fornecedor e a(s)
// divergência(s) pré-preenchida(s) — nunca grava sozinho, só prepara o
// rascunho; o usuário confere, ajusta se quiser, e salva como sempre fez.
//
// Ponto 1 desta atualização: cada divergência agora nasce com o TIPO
// ESTRUTURADO correto (NÃO FATURADO, QUANTIDADE DIFERENTE, VALOR DIFERENTE)
// sempre que a comparação já der evidência suficiente pra isso — nunca cai
// em "Outro" como padrão. Quando duas divergências de tipos diferentes
// existem no mesmo pedido, cada uma vira um card estruturado separado (nunca
// mistura tipos no mesmo card); quando o mesmo tipo se repete em itens
// diferentes, entram como materiais adicionais do MESMO card (é assim que a
// estrutura de "multiMaterial" já existente foi desenhada pra funcionar).
//
// Fase 10: se já existe um rascunho aberto pro MESMO pedido (usuário clicou
// "Gerar auditoria" em mais de um item divergente da mesma NF/pedido), a
// nova divergência é ACRESCENTADA ao rascunho em vez de abrirNovaAuditoria()
// resetar tudo. Só abre/limpa quando é de fato um pedido diferente do que já
// estava sendo preenchido.
// 2.77.0: botão "+ Divergência" da Central do Pedido (no fornecedor, sem codProduto; no produto, com ele). Abre a Nova Auditoria já com pedido,
// fornecedor, NF(s) vinculada(s) e, no produto, o produto e a quantidade da cotação num card sem tipo (o tipo quem escolhe é a pessoa).
// Nunca grava sozinho. Ao salvar, a auditoria volta para a aba Divergências deste pedido (audVoltarParaPedido, js/12).
function novaDivergenciaCentral(pedido, cnpj, codProduto) {
    const cotacao = listaCotacoes.find(c => c.pedido === pedido); if (!cotacao) return;
    const forn = (cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, cnpj));
    let comps = []; try { comps = compararFontesPedido(pedido, { nfExtra: nfExtraDaTela(pedido) }).filter(i => mesmoCnpj(i.cnpjFornecedor, cnpj)); } catch (e) { }
    const doProduto = codProduto ? comps.filter(i => i.codProduto === codProduto) : [];
    const nfs = [...new Set((doProduto.length ? doProduto : comps).flatMap(i => i.nfs || []))];
    abrirNovaAuditoria();
    document.getElementById('aud-pedido').value = pedido;
    buscarCotacaoParaAuditoria();
    if (forn) document.getElementById('aud-fornecedor').value = nomeExibicaoFornecedor(forn.razaoSocial, forn.cnpj);
    if (nfs.length) document.getElementById('aud-nf').value = nfs.join(', ');
    if (codProduto) {
        const it = itemCotacaoAuditoriaPorCodigo(codProduto);
        if (it) {
            divergenciasAuditoria.forEach(d => d.aberto = false);
            divergenciasAuditoria.push({ id: ++contadorDivergenciaId, tipo: '', aberto: true, materiais: [], observacao: '', campos: {}, prefill: { produto: nomeConhecidoItemCotacao(it), quantidade: it.quantidade || '', ref: codProduto } });
            renderDivergenciasAuditoria();
        }
    }
    audVoltarParaPedido = pedido;
    toast(codProduto ? 'Escolha o tipo da divergência; produto e quantidade já estão preenchidos.' : 'Fornecedor e NF preenchidos. Adicione a divergência.');
}
window.novaDivergenciaCentral = novaDivergenciaCentral;

let audLote = null;
// 2.88.0: várias divergências do mesmo pedido num rascunho só (Central do fornecedor e Assistente).
function registrarDivergenciasEmLote(pedido, codigos) {
    audLote = { pedido: String(pedido), aberto: false };
    try { (codigos || []).forEach(c => registrarDivergenciaDaComparacao(pedido, c)); } finally { audLote = null; }
}
// 2.88.0: Nova Auditoria com UM card "Não faturado" já com todos os produtos (usado na Entrada de NF e no Assistente). Nunca grava sozinho.
function gerarAuditoriaNaoFaturados(pedido, codigos, opc) {
    opc = opc || {};
    const cotacao = listaCotacoes.find(c => String(c.pedido) === String(pedido));
    const itens = cotacao ? [...new Set(codigos || [])].map(cod => (cotacao.itens || []).find(x => x.codProduto === cod)).filter(Boolean) : [];
    if (!itens.length) return toast('Nada para gerar.');
    const forn = (cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, opc.cnpj || itens[0].cnpjFornecedor));
    abrirNovaAuditoria();
    document.getElementById('aud-pedido').value = String(pedido);
    buscarCotacaoParaAuditoria();
    if (forn) document.getElementById('aud-fornecedor').value = nomeExibicaoFornecedor(forn.razaoSocial, forn.cnpj);
    if (opc.nfs && opc.nfs.length) document.getElementById('aud-nf').value = opc.nfs.join(', ');
    divergenciasAuditoria.forEach(d => d.aberto = false);
    const card = { id: ++contadorDivergenciaId, tipo: 'nao_faturado', aberto: true, materiais: [], observacao: '', campos: {} };
    itens.forEach(it => card.materiais.push({ id: ++contadorMaterialId, campos: { produto: nomeConhecidoItemCotacao(it), quantidade: it.quantidade || '' }, ref: it.codProduto }));
    divergenciasAuditoria.push(card);
    renderDivergenciasAuditoria();
    toast(`✓ ${itens.length} ${itens.length === 1 ? 'produto' : 'produtos'} não faturado(s) no rascunho. Confira e salve.`);
}
function registrarDivergenciaDaComparacao(pedido, codProduto) {
    const item = compararFontesPedido(pedido, { nfExtra: nfExtraDaTela(pedido) }).find(i => i.codProduto === codProduto);
    const cotacao = listaCotacoes.find(c => c.pedido === pedido);
    if (!item || !cotacao) return;
    const fornecedor = (cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, item.cnpjFornecedor));

    const telaJaAberta = document.getElementById('screen-auditoria-nova').classList.contains('active');
    // 2.88.0: em lote a tela abre com animação e ainda não está "ativa" na chamada seguinte (o rascunho era recomeçado a cada item): o lote sabe que já abriu.
    const emLote = !!(audLote && audLote.pedido === String(pedido) && audLote.aberto);
    const mesmoPedidoNoRascunho = emLote || (telaJaAberta && document.getElementById('aud-pedido').value.trim() === pedido);

    if (!mesmoPedidoNoRascunho) {
        if (audLote && audLote.pedido === String(pedido)) audLote.aberto = true;
        abrirNovaAuditoria();
        document.getElementById('aud-pedido').value = pedido;
        buscarCotacaoParaAuditoria();
        if (fornecedor) document.getElementById('aud-fornecedor').value = nomeExibicaoFornecedor(fornecedor.razaoSocial, fornecedor.cnpj);
    }

    // NF: acumula números diferentes em vez de sobrescrever — o mesmo
    // pedido pode ter mais de uma NF, e a divergência de um item pode citar
    // uma NF diferente da do item anterior já preparado.
    if (item.nfs && item.nfs.length) {
        const campoNf = document.getElementById('aud-nf');
        const nfsAtuais = campoNf.value.split(',').map(s => s.trim()).filter(Boolean);
        campoNf.value = [...new Set([...nfsAtuais, ...item.nfs])].join(', ');
    }

    // Recurso do item (quando já confirmado na entrada da NF) — reaproveita
    // cotacao.recursosPorItem, nunca inventa nem pede de novo aqui.
    const recurso = (cotacao.recursosPorItem || {})[codProduto];
    let algumaMudanca = false;

    item.divergencias.forEach(div => {
        const tipoEstruturado = MAPA_TIPO_DIVERGENCIA_COMPARACAO[div.tipo];

        if (!tipoEstruturado) {
            // Sem tipo estruturado que bata de verdade com essa evidência —
            // fica em "Outro" com o texto natural, editável e reclassificável
            // manualmente. Isso não é usar "Outro" como padrão: é o caso
            // explícito em que não há categoria certa pra forçar.
            // 2.96.91: restaurado (a 2.96.78 cortou este pré-preenchimento sem querer e o "Gerar texto da auditoria" deixou de trazer valor/quantidade NF × ERP). O botão é sempre uma ação sua, então preparar o texto aqui é seguro; o filtro da 2.96.78 continua valendo só para as ocorrências geradas automaticamente (divGeradaAutomatica). leandromendonssa
            const textoDivergencia = textoDivergenciaNatural(div);
            // 2.96.92: a diferença NF × ERP de valor/quantidade é a MESMA evidência de "Valor diferente"/"Quantidade diferente"/"Não faturado" quando o item já tem esse card estruturado: não cria um "Outro" repetido para você apagar (caso soro Ringer, pedido 1764, NF 928914).
            const COBERTO_POR = { valor_nf_erp: ['valor_cotado_nf'], quantidade_nf_erp: ['quantidade_cotada_nf', 'nao_faturado'] };
            const jaCoberto = (COBERTO_POR[div.tipo] || []).some(t => item.divergencias.some(x => x.tipo === t));
            const jaExisteOutro = jaCoberto || divergenciasAuditoria.some(d => d.tipo === 'outro' && d.campos && d.campos.produto === item.nome && d.observacao === textoDivergencia);
            if (!jaExisteOutro) {
                divergenciasAuditoria.forEach(d => d.aberto = false);
                divergenciasAuditoria.push({ id: ++contadorDivergenciaId, tipo: 'outro', aberto: true, materiais: [], observacao: textoDivergencia, campos: { produto: item.nome, codProduto: item.codProduto || '' } });
                algumaMudanca = true;
            }
            return;
        }

        // Um card por tipo estruturado — acumula materiais, nunca mistura
        // tipos diferentes no mesmo card, nunca duplica o mesmo produto
        // dentro do mesmo tipo.
        const novosCampos = camposMaterialDivergencia(tipoEstruturado, item, div);
        let card = divergenciasAuditoria.find(d => d.tipo === tipoEstruturado);
        if (!card) {
            card = { id: ++contadorDivergenciaId, tipo: tipoEstruturado, aberto: true, materiais: [], observacao: '', campos: {} };
            divergenciasAuditoria.forEach(d => d.aberto = false);
            divergenciasAuditoria.push(card);
            algumaMudanca = true;
        }
        const materialExistente = card.materiais.find(m => m.campos.produto === item.nome);
        if (materialExistente) {
            Object.assign(materialExistente.campos, novosCampos);
        } else {
            card.materiais.push({ id: ++contadorMaterialId, campos: novosCampos, ref: item.codProduto || null }); // 2.16.0: grava o código do item (ligação firme, sem depender do nome)
            algumaMudanca = true;
        }
        if (materialExistente && !materialExistente.ref && item.codProduto) materialExistente.ref = item.codProduto;
        // 2.96.88: a observação da ocorrência NUNCA é preenchida sozinha (antes entrava "Recurso <item>: <recurso>"). Só vale o que você digitar. // leandromendonssa
    });

    renderDivergenciasAuditoria();
    switchToScreen('screen-auditoria-nova', 'Nova Auditoria');
    toast(mesmoPedidoNoRascunho
        ? (algumaMudanca ? '✓ Divergência acrescentada ao rascunho, já classificada.' : 'Essa divergência já estava no rascunho.')
        : (algumaMudanca ? 'Divergência pré-preenchida e classificada a partir da comparação — confira e salve.' : 'Nenhuma divergência foi pré-preenchida: confira o pedido e preencha à mão.'));
}

// Extrai a aplicação de fator/unidade no DOM do XML em memória, separada de
// "salvar" e "baixar" — as duas ações precisam do XML corrigido, mas só
// Salvar grava o histórico (nfsProcessadas). Reaproveita os mesmos valores
// originais (qComOriginal etc.), então chamar de novo é seguro/idempotente.
function aplicarConversaoNoXmlDom() {
    if (typeof sincronizarCProdDigitadosXml === 'function') sincronizarCProdDigitadosXml();   // 2.96.50
    const unidadeDestino = document.getElementById('xml-unidade-destino').value.trim() || 'UN';
    const excecoesParaSalvar = {};

    itensXmlDetectados.forEach(item => {
        const fator = item.fator;
        if (item.cProdNovo && item.cProdNovo !== item.cProd) {
            const cProdEl = item.prod.getElementsByTagName('cProd')[0];
            if (cProdEl) cProdEl.textContent = item.cProdNovo;
        }
        if (fator !== 1) {
            item.qComEl.textContent = (item.qComOriginal * fator).toFixed(4);
            item.vUnComEl.textContent = (item.vUnComOriginal / fator).toFixed(7);
            item.qTribEl.textContent = (item.qTribOriginal * fator).toFixed(4);
            item.vUnTribEl.textContent = (item.vUnTribOriginal / fator).toFixed(7);
            item.rastros.forEach(r => { r.qLoteEl.textContent = (r.qLoteOriginal * fator).toFixed(3); });
        }
        aplicarRastroDecididoNoXml(item); // Fase 43: lote/validade confirmados viram <rastro> (só os que você confirmou)
        // Salva a exceção quando o fator não é 1 (comportamento já existente)
        // OU quando o item começou suspeito e foi confirmado — mesmo que a
        // confirmação tenha mantido o fator em 1 (Caso A: "é 1:1 mesmo",
        // sem isso a próxima NF desse fornecedor/produto voltaria a pedir
        // confirmação de novo, o que contraria a reutilização do que já foi
        // conferido).
        if (fator !== 1 || item.suspeitoOriginal) {
            excecoesParaSalvar[item.chaveExcecao] = fator;
        }
        item.uComEl.textContent = unidadeDestino;
        item.uTribEl.textContent = unidadeDestino;
    });

    return excecoesParaSalvar;
}

async function salvarExcecoesConversao(excecoesParaSalvar) {
    try {
        await Promise.all(Object.entries(excecoesParaSalvar).map(([chave, fator]) =>
            xmlExcecoesCollection.doc(chave).set({ fator, atualizadoEm: new Date().toISOString() }, { merge: true })
        ));
    } catch (e) { console.error('Erro ao salvar exceções de XML:', e); }
}

// Gate de pendências, reaproveitado tanto por Salvar quanto por Baixar — não
// avança silenciosamente com pendência impeditiva, avisa exatamente o que
// falta. Uma NF já totalmente resolvida segue direto, sem burocracia extra.
// Fase 9: só bloqueia mesmo quando há BLOQUEIO real (ver
// calcularResumoPendenciasXml) — usado tanto por "Salvar NF" quanto por
// "Baixar XML", já que os dois gravam/derivam a partir dos mesmos dados
// (fator de conversão, código de saída).
function verificarBloqueioEAvisar() {
    const resumo = calcularResumoPendenciasXml();
    if (resumo && !resumo.podeSalvar) {
        showConfirmModal({
            title: 'NF ainda possui pendências que impedem continuar',
            message: `Esta NF tem ${resumo.bloqueios.length} pendência(s) que precisam ser resolvidas antes:\n${resumo.bloqueios.map(p => '• ' + p).join('\n')}\n\nToque numa pendência do checklist (ou abra a aba Itens/Pedido) para resolver antes de continuar.`,
            confirmText: 'Entendi',
            confirmClass: 'warning',
            onConfirm: () => {}
        });
        return false;
    }
    return true;
}

// "Salvar NF" é a ação principal que conclui o processamento — grava
// nfsProcessadas (o "lado NF" da comparação de 3 fontes) e as exceções de
// conversão, e mostra na hora se há divergência com a cotação/ERP. Baixar o
// XML fica como ação independente (ver baixarXmlConvertido), pra quando o
// arquivo realmente precisa ser gerado — não é mais obrigatório baixar só
// pra salvar o processamento.
//
// Fase 9: bloqueio real (ver verificarBloqueioEAvisar) impede continuar.
// Alerta (não-bloqueante) sempre pede confirmação explícita antes de
// salvar — nunca salva silenciosamente por trás de uma pendência que o
// usuário talvez não tenha notado, mas também nunca impede quem já
// decidiu que quer salvar assim mesmo e resolver o resto depois.
async function salvarEntradaNF() {
    if (!xmlDocAtual) return;
    if (!verificarBloqueioEAvisar()) return;
    const resumo = calcularResumoPendenciasXml();
    if (resumo && resumo.alertas.length > 0) {
        showConfirmModal({
            title: 'Salvar mesmo com alerta(s)?',
            message: `Esta NF tem ${resumo.alertas.length} alerta(s) que não impedem salvar, mas merecem atenção:\n${resumo.alertas.map(p => '• ' + p).join('\n')}\n\nPode ser resolvido depois. Deseja salvar assim mesmo?`,
            confirmText: 'Salvar assim mesmo',
            confirmClass: 'warning',
            onConfirm: () => confirmarAlteracoesEExecutar(executarSalvarEntradaNF)
        });
        return;
    }
    confirmarAlteracoesEExecutar(executarSalvarEntradaNF);
}

async function executarSalvarEntradaNF() {
    const excecoes = aplicarConversaoNoXmlDom();
    await salvarExcecoesConversao(excecoes);

    try {
        await salvarNfProcessada();
    } catch (e) {
        console.error('Erro ao salvar NF processada:', e);
        toast('✕ Erro ao salvar a NF. Tente novamente.');
        return;
    }

    // Cadastro automático por CNPJ (não bloqueia o salvamento da NF se falhar).
    if (nfeInfoAtual) await garantirFornecedorPorCnpjXml(nfeInfoAtual.cnpjEmit, nfeInfoAtual.fornecedor);

    const recursosAplicados = await aplicarRecursoPorCotacaoNf();
    let resolvidasNaoFat = 0;
    try { resolvidasNaoFat = await resolverNaoFaturadosPelaNf(); } catch (e) { console.error('Erro ao resolver não faturados:', e); }
    nfSalvaXml = true;
    renderAssociacaoCotacaoXml();
    try { const _m = montarNfProcessadaAtual(); if (window.nvNfSalva && _m) nvNfSalva({ id: _m.chave, nf: (nfeInfoAtual && nfeInfoAtual.nNF) || '', fornecedor: (nfeInfoAtual && nfeInfoAtual.fornecedor) || '', valor: (nfeInfoAtual && (nfeInfoAtual.vNF || nfeInfoAtual.valorTotal)) || '' }); } catch (e) { } // 2.70.0: confirmação
    toastRico({ titulo: `NF ${(nfeInfoAtual && nfeInfoAtual.nNF) || ''} salva`.replace('NF  salva', 'NF salva'), detalhe: recursosAplicados.length ? `Recurso gravado em ${recursosAplicados.length} item(ns) da cotação.` : ((nfeInfoAtual && nfeInfoAtual.fornecedor) || '') });
}

// 2.88.0: ao salvar a NF, auditorias "Não faturado" pendentes dos produtos que ESTA NF trouxe viram "Resolvida" (fica no histórico da divergência).
// Faturado em quantidade menor: a pendência de não faturado fecha e a diferença aparece sozinha como divergência de quantidade na conferência.
// Numa divergência com vários produtos, cada produto é marcado; ela só fecha quando todos chegaram.
async function resolverNaoFaturadosPelaNf() {
    const m = montarNfProcessadaAtual(); if (!m) return 0;
    const doc = m.doc, nfNum = String(doc.nf || (nfeInfoAtual && nfeInfoAtual.nNF) || '');
    const cods = new Set((doc.itens || []).map(i => i.codigoSmartCompras).filter(Boolean));
    const spCods = new Set((doc.itens || []).map(i => i.codigoSpData).filter(Boolean).map(String));   // 2.96.42: NF que fatura o produto (SP Data) sem ligar ao item da cotação também baixa a ocorrência
    if (!cods.size && !spCods.size) return 0;
    const pedidos = new Set([doc.pedido, ...(doc.pedidos || []), ...(doc.itens || []).map(i => i.pedidoItem)].filter(Boolean).map(String));
    const total = await baixarNaoFaturadosComFonte({ nfNum, cods, spCods, pedidos, cnpj: doc.cnpjFornecedor });
    if (total) toast(`✓ ${total} ${total === 1 ? 'pendência de não faturado resolvida' : 'pendências de não faturado resolvidas'} por esta NF.`);
    return total;
}

// 2.96.91: o miolo da baixa, separado para servir também à conferência geral (NFs já salvas e lançamentos do ERP). leandromendonssa
async function baixarNaoFaturadosComFonte({ nfNum, cods, spCods, pedidos, cnpj }, gravar) {
    gravar = gravar || ((id, ocorrencias) => anotacoesTextoCollection.doc(id).update({ ocorrencias, atualizadoEm: new Date().toISOString() }));
    let cnpjs = [cnpj];
    try { const v = validarFornecedorSpData(cnpj); if (v.encontrado) cnpjs = [cnpj, ...v.cnpjsRelacionados]; } catch (e) { }
    let total = 0;
    for (const nota of listaAnotacoes) {
        if (!nota.pedido || !pedidos.has(String(nota.pedido))) continue;
        const cot = listaCotacoes.find(c => String(c.pedido) === String(nota.pedido));
        const ocorrencias = JSON.parse(JSON.stringify(nota.ocorrencias || []));
        let mudou = false;
        ocorrencias.forEach(oc => {
            if (cnpj && oc.fornecedorCnpj && !cnpjEmLista(cnpjs, oc.fornecedorCnpj)) return;   // 2.96.92: sem CNPJ na fonte, não dá para excluir por fornecedor
            (oc.divergencias || []).forEach(d => {
                if (d.tipo !== 'nao_faturado' || (d.status || 'pendente') !== 'pendente') return;
                const mats = materiaisDaDivergencia(d); if (!mats.length) return;
                mats.forEach(mt => {
                    if (mt.resolvidoPorNf) return;
                    const cod = mt.ref || mt.codProduto;
                    let achou = !!(cod && cods.has(cod));
                    if (!achou && cot) { const it = (cot.itens || []).find(x => nomesProdutoCombinam(mt.produto || '', x.nomeOficial || x.descricao || '')); achou = !!(it && cods.has(it.codProduto)); }
                    if (!achou && spCods.size) {   // 2.96.42: pelo produto SP Data ligado ao item da cotação
                        const itc = cot && (cot.itens || []).find(x => (cod && x.codProduto === cod) || nomesProdutoCombinam(mt.produto || '', x.nomeOficial || x.descricao || ''));
                        const as = itc && (listaAssociacoesSpData || []).find(a => a.codigoSmartCompras === itc.codProduto);
                        achou = !!(as && spCods.has(String(as.spDataCodigo)));
                    }
                    if (achou) { mt.resolvidoPorNf = nfNum || '?'; mudou = true; }
                });
                if (mats.every(mt => mt.resolvidoPorNf)) {
                    d.status = 'resolvida';
                    if (!d.historico) d.historico = [];
                    d.historico.push({ tipo: 'resolucao', data: dataLocalISO(), observacao: `Faturado na NF ${nfNum}` });
                    total++; mudou = true;
                }
            });
        });
        if (mudou) { await gravar(nota.id, ocorrencias); nota.ocorrencias = ocorrencias; }
    }
    return total;
}

// 2.96.97: RAIZ da "pendência relatada que não baixa": a baixa só existia para "não faturado" e olhava o cartão inteiro. Agora, para cada MATERIAL de
// um cartão pendente de tipo calculável (não faturado, quantidade diferente, valor diferente), se o cálculo atual do item (cotação × NF × ERP) já não
// mostra nenhuma diferença e há NF/ERP como prova, o material é baixado com rastro; quando todos os materiais do cartão baixam, o cartão vira "Resolvida".
// Cartão em lote com materiais ainda abertos continua pendente, mas o item baixado deixa de ter selo de relatada (resolucaoItemComparacao).
// Só usa dados já carregados (nenhuma leitura nova) e só roda com os dados do servidor sincronizados. leandromendonssa
const TIPOS_BAIXA_POR_ITEM = ['nao_faturado', 'quantidade_diferente', 'valor_diferente'];
async function baixarPendenciasPorItem(gravar) {
    if (typeof dadosDaCentralSincronizados === 'function' && !dadosDaCentralSincronizados()) return 0;
    gravar = gravar || ((id, ocorrencias) => anotacoesTextoCollection.doc(id).update({ ocorrencias, atualizadoEm: new Date().toISOString() }));
    let total = 0;
    for (const nota of (listaAnotacoes || [])) {
        if (!nota.pedido || !(listaCotacoes || []).some(c => String(c.pedido) === String(nota.pedido))) continue;
        const ocorrencias = JSON.parse(JSON.stringify(nota.ocorrencias || []));
        const temPend = ocorrencias.some(oc => (oc.divergencias || []).some(d => TIPOS_BAIXA_POR_ITEM.includes(d.tipo) && (d.status || 'pendente') === 'pendente'));
        if (!temPend) continue;
        let comp = []; try { comp = compararFontesPedido(String(nota.pedido), { _sem_memo: true }); } catch (e) { continue; }
        let mudou = false;
        ocorrencias.forEach(oc => {
            const cnpjOc = normalizarCnpj(oc.fornecedorCnpj);
            (oc.divergencias || []).forEach(d => {
                if (!TIPOS_BAIXA_POR_ITEM.includes(d.tipo) || (d.status || 'pendente') !== 'pendente') return;
                const mats = materiaisDaDivergencia(d); if (!mats.length) return;
                mats.forEach(mt => {
                    if (mt.resolvidoPorNf || mt.resolvidoAuto || mt.resolvidoManual || mt.reabertoManual) return;   // reaberto por você não baixa sozinho de novo
                    const nome = mt.produto || mt.produtoPedido || '';
                    const cands = comp.filter(i => (!cnpjOc || normalizarCnpj(i.cnpjFornecedor) === cnpjOc) && ((mt.codProduto && i.codProduto === mt.codProduto) || (nome && nomesProdutoCombinam(nome, i.nome))));
                    if (!cands.length) return;
                    const limpo = i => (i.temNf || i.temErp) && !(i.divergencias || []).some(x => !x.aplicado);
                    if (!cands.every(limpo)) return;
                    mt.resolvidoAuto = { data: dataLocalISO(), motivo: 'a diferença não aparece mais no cálculo atual' };
                    mudou = true;
                });
                if (mats.every(mt => mt.resolvidoPorNf || mt.resolvidoAuto || mt.resolvidoManual)) {
                    d.status = 'resolvida';
                    if (!d.historico) d.historico = [];
                    d.historico.push({ tipo: 'resolucao', data: dataLocalISO(), observacao: 'Baixada automaticamente: a diferença não aparece mais no cálculo atual (cotação × NF × ERP).' });
                    total++; mudou = true;
                }
            });
        });
        if (mudou) { await gravar(nota.id, ocorrencias); nota.ocorrencias = ocorrencias; }
    }
    if (total) toast(`✓ ${total} ${total === 1 ? 'pendência baixada' : 'pendências baixadas'}: a diferença não aparece mais no cálculo.`);
    return total;
}

// 2.96.91: "Não faturado" baixa sozinho também quando o item foi faturado numa NF JÁ salva ou lançado só no ERP (antes só baixava no instante de salvar a NF
// por XML: caso hidralazina, pedido 1776, que ficou relatada até sumir por outro caminho). Usa só os dados já carregados: nenhuma leitura nova.
// Roda ao abrir a Central/Pedido e quando chegam dados novos (ERP importado), no máximo uma vez a cada 1,5 s, e só grava se algo baixou.
let _baixaNfEmCurso = false, _baixaNfTimer = null;
function agendarBaixaNaoFaturados() {
    clearTimeout(_baixaNfTimer);
    _baixaNfTimer = setTimeout(() => { baixarNaoFaturadosDeTodasAsFontes().catch(e => console.error('Baixa de não faturados:', e)).then(() => baixarPendenciasPorItem()).catch(e => console.error('Baixa por item:', e)); }, 1500);
}
async function baixarNaoFaturadosDeTodasAsFontes(gravar) {
    if (_baixaNfEmCurso) return 0;
    const temPendente = (listaAnotacoes || []).some(n => (n.ocorrencias || []).some(oc => (oc.divergencias || []).some(d => d.tipo === 'nao_faturado' && (d.status || 'pendente') === 'pendente')));
    if (!temPendente) return 0;
    _baixaNfEmCurso = true;
    let total = 0;
    try {
        for (const nf of (listaNfsProcessadas || [])) {
            const itens = nf.itens || [];
            const cods = new Set(itens.map(i => i.codigoSmartCompras).filter(Boolean)), spCods = new Set(itens.map(i => i.codigoSpData).filter(Boolean).map(String));
            if (!cods.size && !spCods.size) continue;
            const pedidos = new Set([nf.pedido, ...(nf.pedidos || []), ...itens.map(i => i.pedidoItem)].filter(Boolean).map(String));
            total += await baixarNaoFaturadosComFonte({ nfNum: String(nf.nf || ''), cods, spCods, pedidos, cnpj: nf.cnpjFornecedor }, gravar);
        }
        for (const e of (listaEntradasErp || [])) {
            const ped = pedidoDoErpConfirmado(e); if (!ped) continue;
            // 2.96.92: o ERP identifica o item pelo código SP Data (é assim que a comparação o liga à cotação) e o CNPJ do fornecedor fica no vínculo; antes só olhava o código do SmartCompras e um CNPJ que não existe no registro, então nada baixava (caso hidralazina, pedido 1776).
            const cods = new Set((e.itens || []).map(i => i.codigoSmartComprasRelacionado || codigoProdutoAtualDoItemErp(i)).filter(Boolean).map(String));
            const spCods = new Set((e.itens || []).map(i => i.codigoSpData).filter(v => v != null && v !== '').map(String));
            if (!cods.size && !spCods.size) continue;
            total += await baixarNaoFaturadosComFonte({ nfNum: String(e.nf || ''), cods, spCods, pedidos: new Set([String(ped)]), cnpj: (e.vinculo && e.vinculo.cnpjFornecedor) || e.cnpjFornecedor || '' }, gravar);
        }
        if (total) toast(`✓ ${total} ${total === 1 ? 'pendência de não faturado baixada' : 'pendências de não faturado baixadas'}: o item já foi faturado/lançado.`);
    } finally { _baixaNfEmCurso = false; }
    return total;
}

// Mostra, direto na Entrada de NF (sem trocar de tela), o resultado da
// comparação Cotação × NF × ERP só pros itens desta NF — reaproveita
// compararFontesPedido/textoDivergenciaNatural, os mesmos usados na Central
// do Pedido. "Gerar auditoria" só prepara o rascunho, nunca salva sozinho.
// Conferência Cotação × NF × ERP da NF em tratamento: recalculada na tela a
// cada mudança (fator, associação, pedido…), ANTES de salvar. Usa a NF em
// edição como se já estivesse salva, mas não grava nada. Itens com conversão
// ainda não confirmada não entram (evita falso alarme de quantidade).
function nfExtraDaTela(pedido) {
    if (!nfeInfoAtual || !pedidoSelecionadoXml || pedidoSelecionadoXml !== pedido) return null;
    const tela = document.getElementById('screen-xml-editor');
    if (!tela || !tela.classList.contains('active')) return null;
    const montada = montarNfProcessadaAtual({ soConfirmados: true });
    return montada ? { id: montada.chave, ...montada.doc } : null;
}

// 2.19.0: total da NF × cotação, só dos itens que vieram (a NF pode trazer parte dos itens cotados). Compara em dinheiro, já com a unidade
// convertida (fator de embalagem/unidade), então a diferença é de PREÇO — a de quantidade aparece como ocorrência própria.
function totalNfContraCotacao(pedido, nfDoc) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    if (!cot || !nfDoc) return null;
    const cnpjNf = normalizarCnpj(nfDoc.cnpjFornecedor);
    // 2.96.13: cotação adicional com escopo — só os produtos marcados contam no total dela; a principal e NF antiga sem escopo continuam como antes.
    const escopo = (nfDoc.escopoAdicional && nfDoc.pedido !== pedido && (nfDoc.pedidos || []).includes(pedido)) ? nfDoc.escopoAdicional[pedido] : null;
    let totalNf = 0, totalCot = 0, n = 0;
    (nfDoc.itens || []).forEach(it => {
        if (it.tratamento === 'trocado' || (it.pedidoItem && it.pedidoItem !== pedido)) return;
        if (escopo && !escopo.includes(it.codigoSmartCompras)) return;
        const ic = (cot.itens || []).find(x => x.codProduto === it.codigoSmartCompras && (!cnpjNf || normalizarCnpj(x.cnpjFornecedor) === cnpjNf));
        const pu = ic ? parseFloat(ic.precoUnitario) : NaN;
        const q = Number(it.quantidade), v = Number(it.valorUnitario);
        if (!ic || !Number.isFinite(pu) || !Number.isFinite(q) || !Number.isFinite(v)) return;
        const fat = it.fatorAplicado || 1;
        const fCot = Number(((cot.fatorUnidadePorItem || {})[ic.codProduto] || {}).cotNf) > 0 ? Number(cot.fatorUnidadePorItem[ic.codProduto].cotNf) : 1;
        const linhaNf = q * v;
        // a quantidade da NF pode estar na unidade da cotação ou na de dispensação: vale a leitura que mais se aproxima do valor da NF
        const c1 = pu * q * fCot, c2 = pu * (q / fat) * fCot;
        totalNf += linhaNf; totalCot += Math.abs(c1 - linhaNf) <= Math.abs(c2 - linhaNf) ? c1 : c2; n++;
    });
    if (!n) return null;
    const dif = totalNf - totalCot;
    return { itens: n, totalNf, totalCot, dif, pct: totalCot ? dif / totalCot : 0 };
}
function htmlTotalNfContraCotacao(pedidos, nfDoc) {
    const rs = pedidos.map(p => ({ p, r: totalNfContraCotacao(p, nfDoc) })).filter(x => x.r);
    if (!rs.length) return '';
    const fmt = v => 'R$ ' + formatarValorMonetarioBR(Math.abs(v));
    return rs.map(({ p, r }) => {
        const ok = Math.abs(r.dif) <= 0.5;
        const sinal = r.dif > 0.004 ? '+ ' : r.dif < -0.004 ? '− ' : '';
        return `<div class="card nf-total-card"><div class="xml-eyebrow">Total da NF × cotação${rs.length > 1 ? ' · pedido ' + escRel(p) : ''}</div>
            <div class="lin"><span>Total da NF (${r.itens} ${r.itens === 1 ? 'item' : 'itens'})</span><b>${fmt(r.totalNf)}</b></div>
            <div class="lin"><span>Cotado, só desses itens</span><b>${fmt(r.totalCot)}</b></div>
            <div class="lin dif"><span>Diferença</span><span class="${ok ? 'ok' : 'aten'}">${sinal}${fmt(r.dif)} (${(Math.abs(r.pct) * 100).toFixed(2).replace('.', ',')}%)</span></div></div>`;
    }).join('');
}

function renderResultadoSalvarNF() {
    const el = document.getElementById('xml-resultado-salvar');
    if (!el) return;
    if (!pedidoSelecionadoXml || !nfeInfoAtual) { el.style.display = 'none'; return; }

    const montada = montarNfProcessadaAtual({ soConfirmados: true });
    const nfExtra = montada ? { id: montada.chave, ...montada.doc } : null;
    const codigosConfirmados = itensXmlDetectados
        .filter(item => !item.semCotacao && !item.suspeito)
        .map(item => associacaoEfetivaXml(item) || (item.tratamentoXml && item.tratamentoXml.tipo === 'trocado' ? { codigoSmartCompras: item.tratamentoXml.codigo } : null))
        .filter(Boolean)
        .map(a => a.codigoSmartCompras);
    const aguardando = itensXmlDetectados.filter(item => !item.semCotacao && item.suspeito
        && (associacaoEfetivaXml(item) || item.tratamentoXml)).length;

    // Uma cotação (o normal) ou várias (NF com itens de mais de um pedido):
    // junta a conferência de cada pedido selecionado; cada resultado carrega
    // o próprio pedido pra "Gerar auditoria" abrir o pedido certo.
    // 2.96.13: na cotação adicional, só os produtos do escopo entram — o resto da NF não é cruzado com ela.
    const comparacao = cotacoesSelecionadasXml()
        .flatMap(p => compararFontesPedido(p, { nfExtra }).map(item => ({ ...item, _pedido: p })))
        .filter(item => codigosConfirmados.includes(item.codProduto)
            && (!nfExtra || !nfExtra.escopoAdicional || !nfExtra.escopoAdicional[item._pedido] || nfExtra.escopoAdicional[item._pedido].includes(item.codProduto)));
    if (comparacao.length === 0 && aguardando === 0) { el.style.display = 'none'; return; }
    el.style.display = 'block';

    const temDivergencia = comparacao.some(item => item.estado === 'detectada');
    const temRelatada = comparacao.some(item => item.estado === 'relatada');
    const previa = nfSalvaXml ? '' : ' (prévia — ainda não salva)';
    const cabecalho = comparacao.length === 0 ? '' : `<div class="xml-estado-card ${temDivergencia ? 'pendente' : 'pronto'}"><div class="xml-estado-linha">${
        temDivergencia
            ? `<span class="xml-item-badge ${STATUS_PADRAO.div.cls}">⚠ Divergente com a cotação/ERP${previa}</span>`
            : temRelatada
            ? `<span class="xml-item-badge ${STATUS_PADRAO.ag.cls}">Aguardando — pendência relatada em auditoria${previa}</span>`
            : `<span class="xml-item-badge pronto">✓ Confere com a cotação/ERP${previa}</span>`
    }</div></div>`;
    const aguardandoHTML = aguardando > 0
        ? `<div class="xml-item-meta">${aguardando} item(ns) aguardando a confirmação do fator de conversão — só entram na conferência depois de confirmados.</div>` : '';

    // 2.19.0: resumo curto. Cada item com ocorrência em aberto: o que houve + ação direta (aplicar fator de unidade, gerar texto).
    // Salvar a NF só CRIA a ocorrência em aberto; ela só vira "relatada" quando você marca na Auditoria.
    const abertas = comparacao.filter(item => item.estado === 'detectada');
    const itensComDivergencia = abertas.map(item => {
        const sug = item.divergencias.find(d => d.tipo === 'unidade_diferente' && !d.aplicado);
        const p = escRel(item._pedido), c = escRel(item.codProduto);
        return `<div class="xml-item-linha pendente">
        <div class="xml-item-topo"><div class="xml-produto-nome">${escRel(item.nome)}${multiPedidoAtivo() ? ` <span class="xml-item-meta">(Pedido ${p})</span>` : ''}</div></div>
        <div class="xml-item-cotacao">${item.divergencias.filter(d => !d.aplicado).map(d => '• ' + escRel(textoDivergenciaNatural(d))).join('<br>')}</div>
        <div class="xml-item-acao">${sug ? `<button type="button" class="central-status-toggle" onclick="alterarFatorUnidadeItem('${p}','${c}','${sug.par}',${sug.fator})">Aplicar fator ${textoFatorUnidade(sug.fator)}</button>` : ''}${item.divergencias.some(d => !d.aplicado && d.tipo !== 'unidade_diferente') ? `<button type="button" class="central-status-toggle" onclick="registrarDivergenciaDaComparacao('${p}','${c}')">Gerar auditoria</button>` : ''}${item.divergencias.some(d => d.tipo === 'quantidade_cotada_nf' || d.tipo === 'valor_cotado_nf') && item.codigoSpData ? `<button type="button" class="central-status-toggle" onclick="marcarFalsoPositivoUnidade('${escRel(item.codigoSpData)}')">Falso positivo (unidade)</button>` : ''}</div>
    </div>`; }).join('');
    const revisar = nfSalvaXml && comparacao.some(item => item.divergencias.length > 0)
        ? `<div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="switchToScreen('screen-auditoria-central','Auditoria'); prepararCentralAuditoria()">Revisar na Auditoria</button></div>` : '';
    const avisoSalvou = nfSalvaXml && abertas.length ? `<div class="xml-item-meta">NF salva: ${abertas.length === 1 ? 'a ocorrência ficou' : 'as ' + abertas.length + ' ocorrências ficaram'} em aberto. Só vira "relatada" quando você marcar na Auditoria.</div>` : '';
    const totalHTML = htmlTotalNfContraCotacao(cotacoesSelecionadasXml(), nfExtra);

    el.innerHTML = cabecalho + aguardandoHTML + totalHTML + itensComDivergencia + avisoSalvou + revisar;
}
function marcarFalsoPositivoUnidade(codigoSpData) {
    const produto = codigoSpData ? listaProdutosSpData.find(p => p.codigo === codigoSpData) : null;
    if (!produto) return toast('Associe este item ao SP Data primeiro — o aviso é sinalizado por produto SP Data.');
    if (!produto.ignorarDivergenciaUnidade) alternarIgnorarDivergenciaProdutoSpData(codigoSpData);
}
function multiPedidoAtivo() { return pedidosAdicionaisXml.length > 0; }
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/11-central-pedido.js'] = '2.96.115';
