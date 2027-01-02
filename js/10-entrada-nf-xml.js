// 10-entrada-nf-xml.js — Entrada de NF/XML (associação, tratamento, abas)
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// ============================================================
// MÓDULO DE EDITOR DE XML (NF-e) — converte quantidades de caixa/pacote
// pra unidade de dispensação, ajustando qCom/vUnCom/qTrib/vUnTrib e os
// lotes (<rastro>) automaticamente, preservando os valores fiscais
// (impostos, totais, chave de autorização) intocados. O fator de conversão
// vem do texto do produto (regex) ou do banco de exceções salvo por
// fornecedor+produto (Firestore, coleção xmlExcecoes), pra não precisar
// adivinhar de novo na próxima nota do mesmo item.
// Validado item a item contra uma NF-e real antes de entrar no app.
// ============================================================

let xmlDocAtual = null;
let xmlTextoAtual = null; // 2.1.0: texto original do XML (guardado junto da NF)
let nomeArquivoXmlOriginal = 'nfe-corrigida.xml';
let itensXmlDetectados = [];
let bancoExcecoesXml = {};

// --- Associação NF-e → código do fornecedor → item da cotação (fase 2) ---
let nfeInfoAtual = null; // { cnpjEmit, nNF } da NF-e atualmente carregada no editor
let bancoAssociacoesFornecedor = {}; // chave (cnpjEmit::cProd) -> doc de associacoesFornecedor
let pedidoSelecionadoXml = null; // pedido/cotação escolhido pra associar os itens desta NF-e
let associacaoFornecedorBuscaAberta = new Set();
let historicoAssociacaoAbertoXml = new Set(); // painel de histórico da Entrada de NF — recolhido por padrão (Fase 22.2)
let conflitoPedidoXmlInfo = null; // {pedidos:[{pedido, itens:[xProd,...]}]} quando itens já associados apontam pra pedidos diferentes — nunca escolhe sozinho nesse caso
let pedidoSugestaoXmlInfo = null; // {candidatos:[{pedido, valorCotado, diffPercentual}], valorNf} — Fase 9: CNPJ bate com mais de uma cotação; sugere por valor compatível, nunca decide sozinho
let pedidoOrigemXml = null; // 'automatico' | 'manual' | null — só pra indicar na tela como o pedido foi definido, não influencia a lógica
let filtroItensXml = 'todos'; // 'todos' | 'pendencias' — filtro visual da lista de itens, não altera nenhum dado
// --- Fase 21: tratamento da NF antes de salvar (recurso, sem cotação, conferência) ---
let semCotacaoNfXml = false;            // caixinha: a NF inteira não tem cotação do SmartCompras
let pedidoAntesSemCotacaoXml = null;    // {pedido, origem} guardado ao marcar a caixinha (pra poder desmarcar)
let destinoSemCotacaoXml = '';          // 'Santa Casa' | 'CTI' — só quando não há cotação pra dar o destino
let recursosRascunhoXml = {};           // recurso editado nesta NF: 'c:<codSmartCompras>' | 'd:<cProd>' -> recurso oficial
let pedidosAdicionaisXml = [];          // pedidos além do principal (pedidoSelecionadoXml) — NF com itens de mais de uma cotação
let escopoAdicionalXml = {};           // 2.96.13: pedido adicional -> códigos SmartCompras desta NF que ele cobre (só esses entram na conferência); só existe quando o usuário marcou/desmarcou no seletor — sem ele, o escopo é derivado dos itens da NF que estão naquela cotação
function cotacoesSelecionadasXml() { return [pedidoSelecionadoXml, ...pedidosAdicionaisXml].filter(Boolean); }
let nfSalvaXml = false;                 // depois de salvar, trocar o recurso grava na hora
const SEM_COTACAO_VALOR = '__SEM_COTACAO__';
const FORA_COTACAO_VALOR = '__FORA_COTACAO__';   // 2.96.58: item faturado que não constava no pedido (sem forçar associação)
const COTACAO_EXTERNA_VALOR = '__COTACAO_EXTERNA__';   // 2.96.33: item sem cotação no SmartCompras que teve cotação por fora — leandromendonssa
let tratamentoBuscaAbertaXml = {}; // chave do item -> 'trocado' | 'aceito' (seletor do item pedido aberto)
let mostrarJaAssociadosXml = false; // 2.17.0: por padrão a lista esconde os itens da cotação que OUTRO item desta NF já associou; "ver outros itens desse fornecedor" mostra todos
let mostrarOutrosFornecedoresXml = false; // por padrão a seleção de item prioriza o fornecedor identificado pelo CNPJ; só amplia quando pedido explicitamente

function detectarFatorXml(xProd) {
    const texto = xProd.toUpperCase();
    const matchFD = texto.match(/\bFD\s?(\d+)\b/);
    const matchC = texto.match(/C\/\s?(\d+)/); // exige dígito logo após "C/" — não confunde com "C/VASO" etc.
    const matchCX = !matchC ? texto.match(/\bCX\s?(\d+)\b/) : null;

    let fator = 1, suspeito = false;
    if (matchFD && matchC) fator = parseInt(matchFD[1], 10) * parseInt(matchC[1], 10);
    else if (matchC) fator = parseInt(matchC[1], 10);
    else if (matchCX) fator = parseInt(matchCX[1], 10);
    else suspeito = true;
    return { fator: fator || 1, suspeito };
}

// Fase 29.1: a NF-e usa o texto literal "SEM GTIN" (ou "SEM EAN", ou zeros) no
// cEAN quando o produto não tem código de barras. Isso não identifica produto
// nenhum — antes virava a chave "cnpj::SEM GTIN" e TODOS os itens sem GTIN do
// mesmo fornecedor compartilhavam (e herdavam) o mesmo fator. GTIN real segue
// valendo como antes (devolvido sem alteração, pra manter as chaves gravadas).
function cEanReal(cEAN) {
    const norm = String(cEAN || '').toUpperCase().replace(/\s+/g, '');
    if (!norm || /^SEM(GTIN|EAN)$/.test(norm) || /^0+$/.test(norm)) return '';
    return cEAN;
}
// Sem GTIN real a chave é CNPJ + cProd — o mesmo formato que já era gravado
// quando o cEAN vinha vazio, então essas memórias antigas continuam valendo.
function chaveExcecaoXml(cnpjEmit, item) {
    return `${cnpjEmit}::${cEanReal(item.cEAN) || item.cProd || item.xProd}`.replace(/\//g, '_');
}

function handleArquivoXml(file) {
    if (!file) return;
    nomeArquivoXmlOriginal = file.name;
    document.getElementById('xml-nome-arquivo').textContent = file.name;
    const reader = new FileReader();
    reader.onload = (e) => processarXmlTexto(e.target.result);
    reader.readAsText(file, 'UTF-8');
}

function processarXmlTexto(texto) {
    // 2.25.4: o iPhone costuma salvar o XML baixado como ".txt" (e às vezes com BOM/linhas em branco antes do "<"): o conteúdo é que vale, não a extensão.
    texto = String(texto == null ? '' : texto).replace(/^\uFEFF/, '').replace(/^[\s\u0000]+/, '');
    const parser = new DOMParser();
    xmlDocAtual = parser.parseFromString(texto, 'application/xml');
    xmlTextoAtual = texto;
    if (xmlDocAtual.querySelector('parsererror')) {
        toast('✕ Esse arquivo não é um XML válido (a extensão .txt não é problema; o conteúdo precisa começar com <?xml ou <nfeProc).');
        xmlDocAtual = null;
        return;
    }

    // Uma NF nova não herda o que ficou na tela da anterior: o resultado da
    // conferência e o recurso só existem depois de salvar, e eram os únicos
    // blocos que sobreviviam ao carregar outro XML.
    ['xml-resultado-salvar', 'xml-sugestao-recurso'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.innerHTML = ''; el.style.display = 'none'; }
    });

    const cnpjEmit = xmlDocAtual.querySelector('emit CNPJ')?.textContent || '';
    const nNF = xmlDocAtual.querySelector('ide nNF')?.textContent || '';
    const dets = Array.from(xmlDocAtual.getElementsByTagName('det'));

    // Identificação da NF (Parte 6): só dados estruturados que já existem no
    // XML, nada inferido/adivinhado — pra confirmar visualmente, antes de
    // qualquer processamento, que é o arquivo certo. infCpl (informações
    // complementares) é só pra CONSULTA humana — nunca usado pra decidir
    // pedido/produto automaticamente (fornecedor às vezes escreve o número
    // do pedido ali, mas não é dado estruturado confiável).
    const nfeIdentificacao = {
        fornecedor: xmlDocAtual.querySelector('emit xNome')?.textContent || '',
        cnpjEmit,
        nNF,
        serie: xmlDocAtual.querySelector('ide serie')?.textContent || '',
        emissao: xmlDocAtual.querySelector('ide dhEmi')?.textContent || xmlDocAtual.querySelector('ide dEmi')?.textContent || '',
        vencimentos: Array.from(xmlDocAtual.querySelectorAll('cobr dup dVenc')).map(el => el.textContent).filter(Boolean),
        valorTotal: xmlDocAtual.querySelector('total ICMSTot vNF')?.textContent || '',
        qtdItens: dets.length,
        infCpl: xmlDocAtual.querySelector('infAdic infCpl')?.textContent || ''
    };

    itensXmlDetectados = dets.map(detEl => {
        const prod = detEl.getElementsByTagName('prod')[0];
        const get = (tag) => prod.getElementsByTagName(tag)[0]?.textContent || '';
        const xProd = get('xProd');
        const item = {
            prod,
            nItem: detEl.getAttribute('nItem') || '', // 2.1.0: liga o item salvo ao <det> do XML
            xProd,
            cProd: get('cProd'),
            cEAN: get('cEAN'),
            ncm: get('NCM'),
            qComEl: prod.getElementsByTagName('qCom')[0],
            vUnComEl: prod.getElementsByTagName('vUnCom')[0],
            qTribEl: prod.getElementsByTagName('qTrib')[0],
            vUnTribEl: prod.getElementsByTagName('vUnTrib')[0],
            uComEl: prod.getElementsByTagName('uCom')[0],
            uTribEl: prod.getElementsByTagName('uTrib')[0],
            qComOriginal: parseFloat(prod.getElementsByTagName('qCom')[0]?.textContent || '0'),
            vUnComOriginal: parseFloat(prod.getElementsByTagName('vUnCom')[0]?.textContent || '0'),
            qTribOriginal: parseFloat(prod.getElementsByTagName('qTrib')[0]?.textContent || '0'),
            vUnTribOriginal: parseFloat(prod.getElementsByTagName('vUnTrib')[0]?.textContent || '0'),
            rastros: Array.from(prod.getElementsByTagName('rastro')).map(r => ({
                qLoteEl: r.getElementsByTagName('qLote')[0],
                qLoteOriginal: parseFloat(r.getElementsByTagName('qLote')[0]?.textContent || '0'),
                nLote: r.getElementsByTagName('nLote')[0]?.textContent || '',
                dVal: r.getElementsByTagName('dVal')[0]?.textContent || ''
            })),
            // Fase 43 / 2.0.3: lote/validade escritos em texto livre (xProd ou infAdProd) viram <rastro> automaticamente quando válidos.
            loteCandidato: null,
            rastroDecidido: null,   // { lote, validadeISO, origem: 'texto' | 'manual' }
            rastroEl: null,         // <rastro> criado por nós no XML de saída (idempotente)
            // Substituição controlada de código (Editor XML, base de
            // histórico): cProd nunca é sobrescrito — cProdNovo é o único
            // campo usado na hora de gerar a saída (ver
            // aplicarConversaoNoXmlDom), e só é preenchido depois de uma
            // decisão explícita do usuário (nunca automaticamente).
            cProdNovo: null,
            decisaoTomada: 'nao_decidido', // 'nao_decidido' | 'aplicado_codigo_fornecedor' | 'aplicado_manual' | 'mantido_original'
            possibilidadeEscolhida: null,
            // Fase 30: produto SP Data usado só como REFERÊNCIA pra achar códigos
            // de fornecedor já associados a ele (null = o SP Data atual do item).
            // Nunca vai pro cProd de saída.
            spDataReferenciaXml: null
        };
        if (!item.rastros.length) {
            const infAdProd = detEl.getElementsByTagName('infAdProd')[0]?.textContent || '';
            item.loteCandidato = extrairLoteValidadeTexto(xProd, 'xProd', nfeIdentificacao.emissao) || extrairLoteValidadeTexto(infAdProd, 'infAdProd', nfeIdentificacao.emissao);
            if (!item.loteCandidato) item.loteSoTexto = extrairSoLoteTexto(infAdProd) || extrairSoLoteTexto(xProd);   // 2.96.84: lote sem validade: só mostra
            // 2.0.3: lote e validade válidos lidos do texto entram no XML sozinhos (sem confirmação).
            if (item.loteCandidato && item.loteCandidato.valida) item.rastroDecidido = { lote: item.loteCandidato.lote, validadeISO: item.loteCandidato.validadeISO, origem: 'texto' };
        }
        const chave = chaveExcecaoXml(cnpjEmit, item);
        item.chaveExcecao = chave;
        if (bancoExcecoesXml[chave] !== undefined) {
            item.fator = bancoExcecoesXml[chave];
            item.deExcecao = true;
            item.suspeitoOriginal = false;
            item.conferido = true;
        } else {
            const det = detectarFatorXml(xProd);
            item.fator = det.fator;
            item.suspeito = det.suspeito;
            // "suspeitoOriginal" nunca muda depois de definido — é o que
            // decide, no download, se vale salvar a confirmação como exceção
            // (mesmo quando o fator confirmado continua sendo 1). "suspeito"
            // (mutável) é só o que ainda falta confirmar agora.
            item.suspeitoOriginal = det.suspeito;
            item.conferido = !det.suspeito;
        }
        // Consulta o histórico já existente (fornecedor->SmartCompras->SP
        // Data), considerando outros CNPJs da mesma entidade — só leitura,
        // nenhuma decisão automática. Alimenta o painel "Associações
        // conhecidas" no render dos itens.
        item.associacoesConhecidas = consultarAssociacoesConhecidasParaXml(cnpjEmit, item.cProd);
        return item;
    });

    document.getElementById('xml-card-associacao').style.display = 'block';
    document.getElementById('xml-acoes-finais').style.display = 'flex';
    { const ex = document.getElementById('xml-acoes-extras'); if (ex) ex.style.display = 'flex'; }   // 2.96.112: Baixar XML/PDF ficam numa linha normal; a barra fixa leva só o resumo e o Salvar
    document.getElementById('screen-xml-editor').classList.add('xml-carregada'); // Fase 33: importador compacto
    definirModoEntrada('xml'); // 2.39.0: com XML carregado, a aba Manual sai de cena
    alternarAbaXml('itens'); // Fase 39: cada XML novo abre na aba Itens
    renderIdentificacaoXml(nfeIdentificacao);

    // Base da associação com a cotação (fase 2 do roadmap): já identifica o
    // fornecedor/NF e tenta achar o pedido sozinho antes de pedir seleção
    // manual — sem inventar nada, só reaproveitando associações já
    // confirmadas em NFs anteriores.
    nfeInfoAtual = { cnpjEmit, nNF, fornecedor: nfeIdentificacao.fornecedor, serie: nfeIdentificacao.serie, emissao: nfeIdentificacao.emissao, valorTotal: nfeIdentificacao.valorTotal, vencimentos: nfeIdentificacao.vencimentos || [],
        totais: ['vProd', 'vFrete', 'vSeg', 'vOutro', 'vDesc', 'vIPI', 'vST'].reduce((o, k) => { const el = xmlDocAtual.querySelector('total ICMSTot ' + k); const n = el ? parseFloat(el.textContent) : 0; o[k] = Number.isFinite(n) ? n : 0; return o; }, {}) };
    associacaoFornecedorBuscaAberta = new Set();
    historicoAssociacaoAbertoXml = new Set();
    tratamentoBuscaAbertaXml = {};
    // 2.17.3: NF já salva com itens "trocado"/"aceito": reaplica o tratamento (vive no item da NF, não no banco de associações)
    { const salva = listaNfsProcessadas.find(n => String(n.nf) === String(nNF) && (n.serie || '') === (nfeIdentificacao.serie || '') && mesmoCnpj(n.cnpjFornecedor, cnpjEmit));
      if (salva) (salva.itens || []).forEach(si => { if (si.semCotacao && si.foraCotacao) { const ief = itensXmlDetectados.find(x => String(x.cProd) === String(si.cProd)); if (ief) { ief.semCotacao = true; ief.foraCotacao = true; ief.justificativaForaCotacao = si.justificativaForaCotacao || ''; } } if (si.semCotacao && si.cotacaoExterna) { const ie = itensXmlDetectados.find(x => String(x.cProd) === String(si.cProd)); if (ie) { ie.semCotacao = true; ie.cotacaoExterna = true; } } if (!si.tratamento) return; const it = itensXmlDetectados.find(x => String(x.cProd) === String(si.cProd)); if (it) it.tratamentoXml = { tipo: si.tratamento, codigo: si.tratamento === 'trocado' ? si.substituiCodigo : si.codigoSmartCompras, ...(si.pedidoItem ? { pedido: si.pedidoItem } : {}), ...(si.devolucao ? { devolver: true, devolucaoSalva: si.devolucao } : {}) }; }); }

    // 1ª prioridade: pelas associações de fornecedor já confirmadas dos
    // itens desta NF (mais forte que CNPJ, porque já foi confirmado à mão
    // antes). Se os itens já associados apontarem pra pedidos diferentes,
    // não escolhe nenhum — fica como conflito pra resolução manual.
    // 2.22.5: quando o mesmo produto está em mais de um pedido, escolhe o pedido citado na NF ("SMART 1744" nas informações
    // adicionais) e, depois, o que tem o CNPJ do emitente; só então a ordem da lista. Antes pegava o primeiro pedido com o produto.
    const pedidoCitadoNf = (() => { try { const e = xmlDocAtual.querySelector('infAdic infCpl'); const m = e && e.textContent.match(/SMART\s*#?\s*(\d{3,6})/i); return m ? m[1] : null; } catch (er) { return null; } })();
    const pedidosPorItem = itensXmlDetectados.map(item => {
        const associacao = associacaoEfetivaXml(item) || (item.tratamentoXml ? { codigoSmartCompras: item.tratamentoXml.codigo } : null);
        if (!associacao) return null;
        const candidatas = listaCotacoes.filter(c => (c.itens || []).some(it => it.codProduto === associacao.codigoSmartCompras));
        const cotacaoDoItem = (pedidoCitadoNf && candidatas.find(c => String(c.pedido) === pedidoCitadoNf))
            || candidatas.find(c => (c.fornecedores || []).some(f => mesmoCnpj(f.cnpj, cnpjEmit)))
            || candidatas[0];
        return cotacaoDoItem ? { pedido: cotacaoDoItem.pedido, item } : null;
    }).filter(Boolean);
    const pedidosDistintos = [...new Set(pedidosPorItem.map(p => p.pedido))];

    conflitoPedidoXmlInfo = null;
    pedidoSugestaoXmlInfo = null;
    pedidoOrigemXml = null;
    semCotacaoNfXml = false; pedidoAntesSemCotacaoXml = null; destinoSemCotacaoXml = '';
    recursosRascunhoXml = {}; nfSalvaXml = false; pedidosAdicionaisXml = []; escopoAdicionalXml = {};
    if (pedidosDistintos.length === 1) {
        pedidoSelecionadoXml = pedidosDistintos[0];
        pedidoOrigemXml = 'automatico';
    } else if (pedidosDistintos.length > 1) {
        // Cada item já tem uma associação CONFIRMADA (não é achismo) apontando
        // pra pedidos diferentes — mais forte que a checagem por CNPJ/valor
        // (Fase 9) por isso os dois/todos já entram, sem exigir escolher um só.
        // Continua nunca inventando nada: só reaproveita o que já foi confirmado.
        pedidoSelecionadoXml = pedidosDistintos[0];
        pedidosAdicionaisXml = pedidosDistintos.slice(1);
        pedidoOrigemXml = 'automatico';
        conflitoPedidoXmlInfo = {
            pedidos: pedidosDistintos.map(pedido => ({
                pedido,
                itens: pedidosPorItem.filter(p => p.pedido === pedido).map(p => p.item.xProd)
            }))
        };
    } else {
        // 2ª prioridade (regra já existente): CNPJ do emitente bate com
        // exatamente uma cotação.
        const cotacoesDoFornecedor = listaCotacoes.filter(c => (c.fornecedores || []).some(f => mesmoCnpj(f.cnpj, cnpjEmit)));
        if (cotacoesDoFornecedor.length === 1) {
            pedidoSelecionadoXml = cotacoesDoFornecedor[0].pedido;
            pedidoOrigemXml = 'automatico';
        } else if (cotacoesDoFornecedor.length > 1) {
            // Fase 9: CNPJ bate com MAIS de uma cotação — nunca escolhe
            // sozinho, mas sugere por evidência de valor (mesma lógica
            // determinística já usada na reconciliação do ERP, Fase 8:
            // valor total da NF compatível com o valor total cotado pra
            // esse fornecedor, dentro da mesma tolerância). Nunca usa data
            // isolada. Sempre exige confirmação explícita do usuário.
            pedidoSelecionadoXml = null;
            const valorNf = numeroFlexivel(nfeIdentificacao.valorTotal);
            const candidatos = cotacoesDoFornecedor.map(cotacao => {
                const fornecedorMatch = (cotacao.fornecedores || []).find(f => mesmoCnpj(f.cnpj, cnpjEmit));
                const valorCotado = valorTotalCotacaoPorFornecedor(cotacao, fornecedorMatch.cnpj);
                const diffPercentual = (valorNf !== null && valorCotado > 0) ? Math.abs(valorCotado - valorNf) / valorCotado : null;
                return { pedido: cotacao.pedido, valorCotado, diffPercentual };
            }).filter(c => c.diffPercentual !== null && c.diffPercentual <= TOLERANCIA_VALOR_RECONCILIACAO_ERP)
              .sort((a, b) => a.diffPercentual - b.diffPercentual);
            if (candidatos.length) pedidoSugestaoXmlInfo = { candidatos, valorNf };
        } else {
            pedidoSelecionadoXml = null;
        }
    }

    // Filtro padrão da lista de itens: prioriza pendências quando existirem
    // (sem esconder a opção de ver todos, que fica sempre disponível no
    // controle), senão mostra todos — não faz sentido abrir já filtrado
    // numa NF sem nenhuma pendência.
    const fatoresVoltaram = fatRascRestaurar();
    if (fatoresVoltaram) toast('✓ ' + fatoresVoltaram + ' fator(es) que você já tinha digitado nesta NF voltaram.');
    filtroItensXml = itensXmlDetectados.some(item => !statusItemXml(item).pronto) ? 'pendencias' : 'todos';
    mostrarOutrosFornecedoresXml = false;
    mostrarJaAssociadosXml = false;

    renderAssociacaoCotacaoXml();
}

// Formata datas do XML (dhEmi vem com hora/timezone, dEmi já vem só a data) e
// valores monetários pra exibição BR — só formatação visual, não altera o
// dado nem participa de nenhum cálculo.
function formatarDataCompletaBR(valor) {
    if (!valor) return '';
    const dataParte = valor.split('T')[0];
    const partes = dataParte.split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
}
function formatarValorMonetarioBR(valor) {
    const n = parseFloat(valor);
    if (isNaN(n)) return '';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderIdentificacaoXml(info) {
    const card = document.getElementById('xml-card-identificacao');
    const container = document.getElementById('xml-identificacao-container');
    if (!card || !container) return;

    // Reprocessar o mesmo XML (mesma NF, série e fornecedor) é comum —
    // reenvio, conferência, ajuste. O fator e as associações já ficam
    // lembrados por fornecedor/produto (não por esta NF específica), então
    // não pedem confirmação de novo sozinhos; isso aqui é só pra avisar
    // que já existe uma versão salva, com a data, sem impedir nada.
    const nfExistente = info.nNF ? listaNfsProcessadas.find(nf =>
        nf.nf === info.nNF && (nf.serie || '') === (info.serie || '') && mesmoCnpj(nf.cnpjFornecedor, info.cnpjEmit)
    ) : null;
    const avisoJaProcessadaHTML = nfExistente
        ? `<div class="xml-estado-card pronto mb-3"><div class="xml-estado-linha"><span class="xml-item-badge pronto">✓ NF já processada</span><span class="txt-aux">salva em ${nfExistente.processadoEm ? formatarDataCompletaBR(nfExistente.processadoEm) : '—'}${nfExistente.pedido ? `, pedido ${nfExistente.pedido}` : ''} — salvar de novo atualiza a mesma NF, não duplica.</span></div></div>`
        : '';

    // Fase 33: resumo compacto — quem entregou em destaque; NF, valor e itens numa leitura só.
    const vencTxt = info.vencimentos.length ? ` · Venc. ${info.vencimentos.map(formatarDataCompletaBR).join(', ')}` : '';
    const linhas = [
        info.fornecedor ? `<div class="xml-nf-fornecedor">${info.fornecedor}</div>` : '',
        (info.nNF || info.serie || info.emissao) ? `<div class="xml-nf-linha">${info.nNF ? 'NF ' + info.nNF : ''}${info.serie ? ' · Série ' + info.serie : ''}${info.emissao ? ' · ' + formatarDataCompletaBR(info.emissao) : ''}</div>` : '',
        `<div class="xml-nf-linha">${info.valorTotal ? 'R$ ' + formatarValorMonetarioBR(info.valorTotal) + ' · ' : ''}${info.qtdItens} ${info.qtdItens === 1 ? 'item' : 'itens'}${vencTxt}</div>`,
        info.cnpjEmit ? `<div class="xml-nf-linha txt-aux">CNPJ ${info.cnpjEmit}</div>` : ''
    ].filter(Boolean).join('');

    // 2.19.0: fornecedor, NF, valor e itens já aparecem no resumo fixo do topo — este card fica só para as informações adicionais (sem repetir).
    container.style.display = 'none';
    if (!info.nNF && !info.fornecedor) { container.style.display = 'block'; container.innerHTML = '<div class="central-item-vazio">Não foi possível identificar os dados da NF neste XML.</div>'; }
    // Fase 39: resumo sempre visível no topo (qualquer aba) + aviso de "NF já processada" + Trocar XML.
    const resumoTopo = document.getElementById('xml-resumo-nf');
    if (resumoTopo) {
        resumoTopo.style.display = 'block';
        resumoTopo.innerHTML = `${avisoJaProcessadaHTML}<div class="xml-nf-fornecedor">${info.fornecedor || ''}</div>
            <div class="xml-nf-linha">${info.nNF ? 'NF ' + info.nNF : ''}${info.serie ? ' · Série ' + info.serie : ''}${info.emissao ? ' · ' + formatarDataCompletaBR(info.emissao) : ''}</div>
            <div class="xml-nf-linha">${info.valorTotal ? 'R$ ' + formatarValorMonetarioBR(info.valorTotal) + ' · ' : ''}${info.qtdItens} ${info.qtdItens === 1 ? 'item' : 'itens'}</div>
            <button type="button" class="link-discreto xml-trocar" onclick="document.getElementById('xml-file-input').click()">Trocar XML</button>`;
    }

    // Informações adicionais/observações (infCpl) — só pra consulta humana.
    // Fornecedor às vezes escreve número de pedido ali, mas nunca é usado
    // pelo sistema pra decidir pedido/produto — só os dados estruturados e
    // as associações já confirmadas fazem isso (ver processarXmlTexto).
    const infoAdicEl = document.getElementById('xml-identificacao-infadic');
    if (infoAdicEl) {
        infoAdicEl.style.display = info.infCpl ? 'block' : 'none';
        infoAdicEl.querySelector('.xml-infadic-texto').textContent = info.infCpl;
    }

    card.style.display = (info.infCpl || container.style.display !== 'none') ? 'block' : 'none'; // 2.19.0: sem informação adicional, o card nem aparece
}

// Formata uma quantidade pra exibição: remove zeros desnecessários à direita
// e usa vírgula decimal (padrão BR). Não afeta o valor usado internamente
// (qCom/qTrib continuam com toFixed(4) na hora de gravar no XML) — isso é
// só a apresentação na tela. Ex.: 2 → "2", 20 → "20", 20.5 → "20,5".
function formatarQuantidadeXml(numero) {
    return numero.toFixed(4).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
}

let naoFaturadosXmlAtual = [];
// 2.88.0: gera a auditoria de todos os produtos da cotação que esta NF não trouxe (a lista que aparece no topo). Só prepara o rascunho.
// 2.96.13: produtos desta NF cobertos por cada cotação adicional — só os
// marcados entram na conferência com ela (quantidade e valores). Sem
// nenhum produto desta NF naquela cotação, avisa em vez de mostrar a lista.
// 2.96.14: a linha de resumo mostra o que ficou valendo (é o que é gravado com a NF ao salvar).
function escopoAdicionalHTML() {
    if (!pedidosAdicionaisXml.length) return '';
    return pedidosAdicionaisXml.map(pedido => {
        const cands = codigosEscopoAdicionalXml(pedido);
        if (!cands.length) return `<div class="mt-3 escopo-adicional"><div class="xml-item-meta">Pedido ${escRel(pedido)} — nenhum produto desta NF está nesta cotação.</div></div>`;
        const esc = escopoEfetivoAdicionalXml(pedido);
        const resumo = esc.length
            ? `Na conferência com o pedido ${escRel(pedido)} entra só: ${esc.map(c => { const x = cands.find(y => y.codigo === c); return x ? escRel(x.codigo) + ' — ' + escRel(x.nome) : escRel(c); }).join('; ')}.`
            : `Nenhum produto marcado — o pedido ${escRel(pedido)} não será cruzado com esta NF.`;
        return `<div class="mt-3 escopo-adicional"><div class="xml-item-meta"><b>Pedido ${escRel(pedido)} — produtos desta NF:</b> só os marcados entram na conferência com esta cotação.</div>` +
            cands.map(x => `<label><input type="checkbox" ${esc.includes(x.codigo) ? 'checked' : ''} onchange="alternarEscopoAdicionalXml('${escRel(pedido)}', '${escRel(x.codigo)}')"> ${escRel(x.codigo)} — ${escRel(x.nome)}</label>`).join('') +
            `<div class="xml-item-meta escopo-resumo">${resumo}</div></div>`;
    }).join('');
}

// 2.96.13: item sem cotação do SmartCompras — prepara a divergência
// "Cotação pendente" na Nova Auditoria (tipo avulso, sem pedido
// obrigatório; a NF vira o nfRef). Só prepara o rascunho, nunca salva
// sozinho — mesmo padrão de "Gerar auditoria" da comparação. Se o
// rascunho já é desta NF, acumula nele em vez de apagar.
function registrarDivergenciaSemCotacaoXml(idx) {
    const item = itensXmlDetectados[idx];
    if (!item || !nfeInfoAtual) return;
    const nf = String(nfeInfoAtual.nNF || '').trim();
    const produto = String(item.xProd || '').trim().toUpperCase();
    if (!produto) return toast('Sem nome de produto pra registrar.');
    const telaJaAberta = document.getElementById('screen-auditoria-nova') && document.getElementById('screen-auditoria-nova').classList.contains('active');
    const mesmaNfNoRascunho = telaJaAberta && document.getElementById('aud-nf') && document.getElementById('aud-nf').value.trim() === nf;
    if (!mesmaNfNoRascunho) {
        abrirNovaAuditoria();
        if (nf) document.getElementById('aud-nf').value = nf;
        const forn = document.getElementById('aud-fornecedor');
        if (forn && nfeInfoAtual.fornecedor) forn.value = nomeExibicaoFornecedor(nfeInfoAtual.fornecedor, nfeInfoAtual.cnpjEmit);
    }
    const jaExiste = divergenciasAuditoria.some(d => d.tipo === 'cotacao_pendente' && (d.materiais || []).some(m => (m.campos || {}).produto === produto && String((m.campos || {}).nfRef || '') === nf));
    if (jaExiste) { renderDivergenciasAuditoria(); return toast('Essa divergência já está no rascunho.'); }
    divergenciasAuditoria.forEach(d => d.aberto = false);
    divergenciasAuditoria.push({ id: ++contadorDivergenciaId, tipo: 'cotacao_pendente', aberto: true, materiais: [{ id: ++contadorMaterialId, campos: { produto, nfRef: nf }, ref: null }], observacao: '', campos: {} });
    renderDivergenciasAuditoria();
    switchToScreen('screen-auditoria-nova', 'Nova Auditoria');
    toast('✓ Divergência "Cotação pendente" preparada — revise e salve na tela de auditoria.');
}


// 2.96.58: item que veio na NF mas não constava no pedido — prepara a divergência "Não foi cotado" na Nova Auditoria
// (a justificativa vai na observação). Só prepara o rascunho, nunca salva sozinho. — leandromendonssa
function prepararDivergenciaForaCotacao({ nf, fornecedor, pedido, produto, quantidade, justificativa }) {
    const nome = String(produto || '').trim().toUpperCase();
    if (!nome) return toast('Sem nome de produto pra registrar.');
    const telaJaAberta = document.getElementById('screen-auditoria-nova') && document.getElementById('screen-auditoria-nova').classList.contains('active');
    const mesmaNf = telaJaAberta && document.getElementById('aud-nf') && String(nf || '') !== '' && document.getElementById('aud-nf').value.trim() === String(nf);
    if (!mesmaNf) {
        abrirNovaAuditoria();
        if (nf) document.getElementById('aud-nf').value = nf;
        const forn = document.getElementById('aud-fornecedor'); if (forn && fornecedor) forn.value = fornecedor;
        const ped = document.getElementById('aud-pedido'); if (ped && pedido) { ped.value = pedido; try { ped.dispatchEvent(new Event('input')); } catch (e) { } }
    }
    const qtd = String(quantidade == null ? '' : quantidade).replace('.', ',');
    const jaExiste = divergenciasAuditoria.some(d => d.tipo === 'nao_cotado' && (d.materiais || []).some(m => (m.campos || {}).produto === nome));
    if (jaExiste) { renderDivergenciasAuditoria(); switchToScreen('screen-auditoria-nova', 'Nova Auditoria'); return toast('Essa divergência já está no rascunho.'); }
    divergenciasAuditoria.forEach(d => d.aberto = false);
    divergenciasAuditoria.push({ id: ++contadorDivergenciaId, tipo: 'nao_cotado', aberto: true, materiais: [{ id: ++contadorMaterialId, campos: { produto: nome, quantidade: qtd }, ref: null }], observacao: String(justificativa || '').trim(), campos: {} });
    renderDivergenciasAuditoria();
    switchToScreen('screen-auditoria-nova', 'Nova Auditoria');
    toast('✓ Divergência "Não foi cotado" preparada — revise e salve na tela de auditoria.');
}
function registrarDivergenciaForaCotacaoXml(idx) {
    const item = itensXmlDetectados[idx]; if (!item || !nfeInfoAtual) return;
    prepararDivergenciaForaCotacao({ nf: String(nfeInfoAtual.nNF || '').trim(), fornecedor: nfeInfoAtual.fornecedor ? nomeExibicaoFornecedor(nfeInfoAtual.fornecedor, nfeInfoAtual.cnpjEmit) : '', pedido: pedidoSelecionadoXml || '', produto: item.xProd, quantidade: item.qComOriginal, justificativa: item.justificativaForaCotacao });
}

function gerarAuditoriaNaoFaturadosXml(i) {
    const g = naoFaturadosXmlAtual[i]; if (!g || !g.codigos || !g.codigos.length) return toast('Nada para gerar.');
    gerarAuditoriaNaoFaturados(g.pedido, g.codigos, { cnpj: g.cnpj, nfs: nfeInfoAtual && nfeInfoAtual.nNF ? [nfeInfoAtual.nNF] : [] });
}
// 2.96.20: total do item = quantidade original × preço unitário original
// (o vProd do XML). Não depende do fator: quantidade final × preço
// convertido dá o mesmo valor. null quando não dá pra calcular (sem preço).
function totalItemXml(item) {
    const q = Number(item && item.qComOriginal), v = Number(item && item.vUnComOriginal);
    if (!Number.isFinite(q) || !Number.isFinite(v)) return null;
    return q * v;
}
function textoTotalItemXml(item) {
    const t = totalItemXml(item);
    return t === null ? '—' : 'R$ ' + formatValorBR(t);
}
function formatarPreviewXml(item) {
    const qtdFinal = item.fator === 1 ? item.qComOriginal : (item.qComOriginal * item.fator);
    const qtdFinalFmt = formatarQuantidadeXml(qtdFinal);
    const totalTxt = textoTotalItemXml(item);
    if (item.fator === 1) {
        return `Sem conversão · Quantidade final: <b>${qtdFinalFmt} ${item.uComEl.textContent}</b> · Total: <b>${totalTxt}</b>`;
    }
    const unidadeDestino = document.getElementById('xml-unidade-destino').value;
    const novoValor = (item.vUnComOriginal / item.fator).toFixed(7);
    return `${formatarQuantidadeXml(item.qComOriginal)} ${item.uComEl.textContent} → Quantidade final: <b>${qtdFinalFmt} ${unidadeDestino}</b> a R$ ${novoValor} · Total: <b>${totalTxt}</b>`;
}

// Cruza o CNPJ da NF com o cadastro de fornecedores do SP Data (que já
// suporta vários CNPJs por código — nunca assume 1:1). Só informativo: não
// bloqueia nada quando não encontra, só sinaliza pra conferência.
// leandromendonssa
function validarFornecedorSpData(cnpjEmit) {
    cnpjEmit = normalizarCnpj(cnpjEmit);
    const docs = listaFornecedoresSpData.filter(f => f.cnpjs.some(c => c.cnpj === cnpjEmit));
    if (docs.length === 0) return { encontrado: false, ambiguo: false };
    if (docs.length > 1) {
        // Mesmo CNPJ cadastrado sob mais de um código de fornecedor — situação
        // real de ambiguidade (ver análise do FORNECEDORES.txt). Nunca escolhe
        // sozinho; vira pendência de conferência.
        return { encontrado: false, ambiguo: true, candidatos: docs.map(d => ({ codigo: d.codigo, nome: d.nomeReal })) };
    }
    const doc = docs[0];
    return {
        encontrado: true, ambiguo: false,
        codigo: doc.codigo, nomeReal: doc.nomeReal, nomeExibido: apelidoFornecedorDoc(doc).nome || doc.nomeExibido,
        cnpjsRelacionados: doc.cnpjs.map(c => c.cnpj)
    };
}

// Estado de UM item — usado tanto pelo resumo quanto pela renderização da
// lista (pra badge/destaque) e pelo filtro "somente pendências". "pronto"
// exige as DUAS coisas: associação+SP Data resolvidos E nenhuma conversão
// pendente — um item pode estar associado e ainda não estar totalmente
// pronto (correção desta rodada: antes "resolvido" só olhava associação).
function chaveDiretaSpData(item) { return 'DIRETO::' + chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, item.cProd); }
function ehChaveDiretaSpData(codigo) { return typeof codigo === 'string' && codigo.startsWith('DIRETO::'); }

// Fase 26: produto SP Data com "fatorFixo" (campo opcional, só nos poucos
// produtos que precisam — ex.: clonazepam 500 gotas/frasco). Preenche o fator
// do item UMA vez, só quando não há memória do fornecedor (deExcecao) e o
// usuário ainda não mexeu no fator; continua editável e fica sinalizado.
function aplicarFatorFixoSpData(item, produto) {
    if (!item || !produto || !(produto.fatorFixo > 0)) return;
    if (item.deExcecao || item.fatorFixoTratado) return;
    item.fatorFixoTratado = true;
    item.fator = produto.fatorFixo;
    item.deFatorFixo = true;
    item.suspeito = false;
    item.conferido = true;
}

// 2.17.3: tratamento de item cujo produto NÃO é o da cotação. Vive só neste item da NF (nunca no banco de associações do fornecedor):
//   'aceito'  = o comprador aceitou o produto diferente PARA ESTA cotação: conta como o item pedido (código da cotação), sem divergência
//               e sem gravar a associação (um 10 ML aceito no lugar do 20 ML não vira "o 20 ML" para as próximas NFs);
//   'trocado' = veio outro produto no lugar do pedido: não associa a nenhum código; a conferência registra "Solicitamos X, porém foi faturado Y".
function associacaoEfetivaXml(item) {
    const t = item && item.tratamentoXml;
    if (t && t.tipo === 'aceito') return { codigoSmartCompras: t.codigo, ...(t.pedido ? { pedido: t.pedido } : {}), local: true };
    if (t) return null;
    return (item && nfeInfoAtual) ? (bancoAssociacoesFornecedor[chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, item.cProd)] || null) : null;
}
function statusItemXml(item) {
    const chave = chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, item.cProd);
    const associacao = associacaoEfetivaXml(item);
    const associacaoSpData = associacao ? listaAssociacoesSpData.find(a => a.codigoSmartCompras === associacao.codigoSmartCompras) : null;
    const produtoSpData = associacaoSpData ? listaProdutosSpData.find(p => p.codigo === associacaoSpData.spDataCodigo) : null;
    aplicarFatorFixoSpData(item, produtoSpData);
    let conversaoPendente = !!item.suspeito; // "suspeito" só continua true até confirmação explícita (edição OU botão Confirmar) — nunca mais "não mudou = não conferi"

    // Compra direta (sem cotação do SmartCompras): não passa pela associação
    // com a cotação — só o SP Data (guardado com uma chave própria "DIRETO::…",
    // na mesma coleção de associações SP Data, por fornecedor + código).
    if (item.semCotacao) {
        const chaveDireta = chaveDiretaSpData(item);
        const assocDireta = listaAssociacoesSpData.find(a => a.codigoSmartCompras === chaveDireta);
        const produtoDireto = assocDireta ? listaProdutosSpData.find(p => p.codigo === assocDireta.spDataCodigo) : null;
        aplicarFatorFixoSpData(item, produtoDireto);
        conversaoPendente = !!item.suspeito;
        const motivosDiretos = [];
        if (!produtoDireto) motivosDiretos.push('Sem SP Data');
        if (conversaoPendente) motivosDiretos.push('Conferir conversão');
        return { chave, associacao: null, semCotacao: true, chaveDireta, produtoSpData: produtoDireto, conversaoPendente, motivos: motivosDiretos, pronto: motivosDiretos.length === 0 };
    }

    if (item.tratamentoXml && item.tratamentoXml.tipo === 'trocado') {
        const chaveDireta = chaveDiretaSpData(item);
        const assocT = listaAssociacoesSpData.find(a => a.codigoSmartCompras === chaveDireta);
        const produtoT = assocT ? listaProdutosSpData.find(p => p.codigo === assocT.spDataCodigo) : null;
        aplicarFatorFixoSpData(item, produtoT);
        conversaoPendente = !!item.suspeito;
        const motivosT = [];
        if (!produtoT) motivosT.push('Sem SP Data');
        if (conversaoPendente) motivosT.push('Conferir conversão');
        return { chave, associacao: null, trocado: true, associacaoRecurso: { codigoSmartCompras: item.tratamentoXml.codigo, ...(item.tratamentoXml.pedido ? { pedido: item.tratamentoXml.pedido } : {}) }, chaveDireta, produtoSpData: produtoT, conversaoPendente, motivos: motivosT, pronto: motivosT.length === 0 };
    }
    const motivos = [];
    if (!associacao) motivos.push('Sem associação');
    else if (!produtoSpData) motivos.push('Sem SP Data');
    if (conversaoPendente) motivos.push('Conferir conversão');

    return { chave, associacao, produtoSpData, conversaoPendente, motivos, pronto: motivos.length === 0 };
}

// Estado derivado da NF — nada é armazenado, tudo recalculado a partir do
// que já está em memória (itensXmlDetectados, associações, pedido). É a
// mesma cadeia NF → associacoesFornecedor → item da cotação →
// associacoesSpData, só que resumida pra dizer "o que falta resolver".
// Fase 9: distingue BLOQUEIO (impede salvar — situação em que gravar sem
// decisão explícita seria inseguro: pedido ambíguo entre candidatos
// conflitantes, ou conversão de unidade suspeita ainda não confirmada, já
// que o fator vira número gravado na NF) de ALERTA (não impede salvar —
// recuperável depois pela própria tela de associação/SP Data: sem
// associação, sem SP Data, pedido simplesmente ainda não identificado, ou
// item esperado da cotação que não apareceu nesta NF — pode vir numa NF
// seguinte do mesmo pedido, já implementado em compararFontesPedido).
function calcularResumoPendenciasXml() {
    if (!nfeInfoAtual || !itensXmlDetectados.length) return null;

    let totalmentePronto = 0, semAssociacao = 0, semSpData = 0, semSpDataDireto = 0, conversaoPendente = 0, recursoSemDefinir = 0, /* leandromendonssa */ recursoAtingiuMinimo = 0, recursoAbaixoMinimo = 0;
    itensXmlDetectados.forEach(item => {
        const s = statusItemXml(item);
        if (s.pronto) totalmentePronto++;
        if (s.semCotacao || s.trocado) { if (!s.produtoSpData) semSpDataDireto++; }
        else if (!s.associacao) semAssociacao++;
        else if (!s.produtoSpData) semSpData++;
        if (s.conversaoPendente) conversaoPendente++;
        const rec = recursoPrevistoItemXml(item, s);
        if (rec && !rec.valor && !rec.semDestino && !rec.semOrigem && !(item.tratamentoXml && item.tratamentoXml.devolver)) recursoSemDefinir++;   // 2.73.0: item a devolver não pede recurso
        if (rec && rec.detTipo === 'cc') recursoAtingiuMinimo++;
        else if (rec && rec.detTipo === 'proprio') recursoAbaixoMinimo++;
    });
    const algumSemCotacao = itensXmlDetectados.some(i => i.semCotacao);
    const algumComCotacao = itensXmlDetectados.some(i => !i.semCotacao);

    const bloqueios = [];
    const alertas = [];
    const valoresPedido = []; // 2.96.106: cartões Cotado / Nesta NF / Falta (em vez de um parágrafo)
    const informativos = []; // nunca impedem o "tudo pronto" (verde) — só contexto, não pendência
    const naoFaturados = []; // Fase 36: [{ pedido, nomes[] }] — itens da cotação deste fornecedor que ainda não vieram em NF nenhuma

    if (conflitoPedidoXmlInfo) {
        // Já foi resolvido sozinho (pedido principal + adicional(is), ver
        // processarXmlTexto) — só informativo, nunca impede o "tudo pronto".
        informativos.push(`Itens desta NF pertencem a pedidos diferentes (${conflitoPedidoXmlInfo.pedidos.map(p => p.pedido).join(' e ')}) — todos já adicionados (cotação principal + adicional(is) acima).`);
    } else if (!pedidoSelecionadoXml && algumComCotacao) {
        alertas.push('Pedido/cotação ainda não identificado — selecione manualmente (ou confirme a sugestão, se houver uma). Se a NF não tem cotação do SmartCompras, marque a caixinha acima.');
    }
    // Cabeçalho informativo: quantos itens já atingiram o mínimo de
    // fornecedores (C/C) e quantos não (Recurso Próprio) — só aparece quando
    // há pelo menos um item com essa determinação.
    if (recursoAtingiuMinimo + recursoAbaixoMinimo > 0) {
informativos.push(recursoAbaixoMinimo === 0
            ? `✓ Recurso C/C: ${recursoAtingiuMinimo} item(ns), ${minimoFornecedoresCC()}+ fornecedores`
            : `Recurso: ${recursoAtingiuMinimo} item(ns) C/C (${minimoFornecedoresCC()}+ fornecedores) · ${recursoAbaixoMinimo} Recurso Próprio (menos)`);   // 2.96.106
    }
    if (algumSemCotacao) {
        const cotDestino = pedidoSelecionadoXml ? listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml) : null;
        if (!(cotDestino && cotDestino.origem) && !destinoSemCotacaoXml) {
            bloqueios.push('Defina o destino (Santa Casa/CTI) dos itens sem cotação do SmartCompras — é ele que define o recurso.');
        }
    }
    if (semAssociacao > 0) alertas.push(`${semAssociacao} item(ns) sem associação com a cotação — pode salvar e associar depois.`);
    if (semSpData > 0) alertas.push(`${semSpData} item(ns) associados à cotação mas ainda sem SP Data — pode salvar e associar depois.`);
    if (semSpDataDireto > 0) alertas.push(`${semSpDataDireto} item(ns) sem cotação do SmartCompras ainda sem SP Data — pode salvar e associar depois.`);
    if (recursoSemDefinir > 0) alertas.push(`${recursoSemDefinir} item(ns) sem recurso definido — escolha C/C ou Recurso Próprio na linha do item.`);
    if (conversaoPendente > 0) bloqueios.push(`${conversaoPendente} item(ns) com possível conversão de unidade sem confirmação — a quantidade gravada depende desse fator, confirme antes de salvar.`);

        // Itens que a cotação deste pedido/fornecedor espera, mas que não
        // aparecem NESTA NF nem em nenhuma NF já salva desse pedido — nunca
        // "não entregue": o mesmo pedido pode ter outra NF depois. Reaproveita
        // listaCotacoes/listaNfsProcessadas direto (mesma fonte de
        // compararFontesPedido), sem o filtro "pedidoTemNf" de lá — aqui
        // queremos o alerta já na primeira NF do pedido, não só a partir da
        // segunda. Só um alerta informativo, nunca bloqueia.
        // Roda pra cada cotação selecionada (normalmente só uma; numa NF com
        // itens de mais de um pedido, uma vez por pedido).
        // Fase 36: além do pedido escolhido no seletor, vale também o pedido das associações dos itens desta NF
        // (a associação por item é o caminho mais comum e o aviso só aparecia com o pedido escolhido no seletor).
    const pedidosParaAlerta = new Set(cotacoesSelecionadasXml());
    itensXmlDetectados.forEach(it => {
        if (it.semCotacao) return;
        const a = associacaoEfetivaXml(it);
        if (a && a.pedido) pedidosParaAlerta.add(a.pedido);
    });
    [...pedidosParaAlerta].forEach(pedidoAlerta => {
        const cotacaoSelecionada = listaCotacoes.find(c => c.pedido === pedidoAlerta);
        if (!cotacaoSelecionada) return;
        const validacaoFornecedorAlerta = validarFornecedorSpData(nfeInfoAtual.cnpjEmit);
        // 2.96.108: o grupo do fornecedor inclui os OUTROS CNPJs do mesmo fornecedor (caso 1783: NF 404228 da SOMASP já salva e NF nova de outro CNPJ da SOMA) — ver cnpjsGrupoFornecedorEntrada
        const cnpjsFornecedorBase = cnpjsGrupoFornecedorEntrada(nfeInfoAtual.cnpjEmit, validacaoFornecedorAlerta, pedidoAlerta, cotacaoSelecionada);
        const codigosDestaNf = codigosSmartComprasDestaNf();
        // 2.96.104: SEGUNDA causa do sumiço (caso 1783 CTI / NF 404228): o CNPJ que está na COTAÇÃO (ex.: SOMA/MG) pode não ser o do emitente (SOMASP) nem
        // estar no mesmo grupo do cadastro SP Data. Aí nenhum item da cotação "pertencia" ao fornecedor da NF e a lista vinha vazia ("nenhum item sem faturar").
        // Quando NENHUM item cotado dos produtos desta NF casa com o CNPJ do emitente, vale o CNPJ do ganhador desses produtos (o mais frequente), como a Central já faz.
        const cnpjsFornecedorNf = [...cnpjsFornecedorBase];
        {
            const itensDosCodigos = (cotacaoSelecionada.itens || []).filter(it => codigosDestaNf.includes(it.codProduto) && it.cnpjFornecedor);
            if (itensDosCodigos.length && !itensDosCodigos.some(it => cnpjEmLista(cnpjsFornecedorBase, it.cnpjFornecedor))) {
                const cont = {};
                itensDosCodigos.forEach(it => { const k = normalizarCnpj(it.cnpjFornecedor); cont[k] = (cont[k] || 0) + 1; });
                const topo = Object.entries(cont).sort((x, y) => y[1] - x[1])[0];
                if (topo) cnpjsFornecedorNf.push(topo[0]);
            }
        }
        const codigosJaEmOutraNfDoPedido = new Set(
            listaNfsProcessadas.filter(nf => (nf.pedido === pedidoAlerta || (nf.pedidos && nf.pedidos.includes(pedidoAlerta))) && !nf.cancelada && !(typeof dupExcluida === 'function' && dupExcluida(nf)) && cnpjEmLista(cnpjsFornecedorNf, nf.cnpjFornecedor))   // 2.96.102/103: NF cancelada, em duplicidade ou de OUTRO fornecedor do mesmo pedido não esconde o que ainda falta (num pedido com vários ganhadores o mesmo produto aparece em NFs de fornecedores diferentes)
                .flatMap(nf => (nf.itens || []).filter(it => !it.pedidoItem || it.pedidoItem === pedidoAlerta).map(it => it.codigoSmartCompras))
        );
        let itensCotacaoDesteFornecedor = (cotacaoSelecionada.itens || []).filter(it => cnpjEmLista(cnpjsFornecedorNf, it.cnpjFornecedor));
        // 2.96.13: cotação adicional com escopo — só os produtos marcados contam aqui (não faturados, valor cotado × faturado). A principal continua inteira.
        if (pedidoAlerta !== pedidoSelecionadoXml) {
            const escopoAlerta = escopoEfetivoAdicionalXml(pedidoAlerta);
            itensCotacaoDesteFornecedor = itensCotacaoDesteFornecedor.filter(it => escopoAlerta.includes(it.codProduto));
        }
        const codigosUnicos = [...new Set(itensCotacaoDesteFornecedor.map(it => it.codProduto).filter(Boolean))];
        const codigosAusentes = codigosUnicos.filter(cod => !codigosDestaNf.includes(cod) && !codigosJaEmOutraNfDoPedido.has(cod));
        const nomesAusentes = codigosAusentes.map(cod => {
            const it = itensCotacaoDesteFornecedor.find(x => x.codProduto === cod);
            return it ? (it.nomeOficial || it.descricao || cod) : cod;
        });
        // 2.96.102: item que veio na NF só em parte (somando todas as NFs do pedido) também aparece, com quanto falta — antes só entrava o que não veio de jeito nenhum
        let parciais = [];
        try {
            const nfX = (typeof nfExtraDaTela === 'function') ? nfExtraDaTela(pedidoAlerta) : null;
            const escopoP = (pedidoAlerta !== pedidoSelecionadoXml) ? escopoEfetivoAdicionalXml(pedidoAlerta) : null;
            parciais = compararFontesPedido(pedidoAlerta, { nfExtra: nfX })
                .filter(i => i.cobertura === 'nf_parcial' && !i.descartado && !codigosAusentes.includes(i.codProduto) && cnpjEmLista(cnpjsFornecedorNf, i.cnpjFornecedor) && (!escopoP || escopoP.includes(i.codProduto)))
                .map(i => ({ nome: i.nome, cotado: Number(i.quantidadeCotada), faturado: Number(i.quantidadeEntregue != null ? i.quantidadeEntregue : i.quantidadeFaturada) }))
                .filter(i => Number.isFinite(i.cotado) && Number.isFinite(i.faturado) && i.cotado > i.faturado);
        } catch (e) { parciais = []; }
        if (codigosAusentes.length > 0 || parciais.length > 0) {
            naoFaturados.push({ pedido: pedidoAlerta, nomes: nomesAusentes, codigos: codigosAusentes, parciais, cnpj: (itensCotacaoDesteFornecedor[0] || {}).cnpjFornecedor || '' });
        }

        // Valor total cotado × faturado pra este fornecedor dentro do pedido —
        // o indicador mais direto de que algo não fechou (item não faturado,
        // preço diferente, item a mais/a menos), mesmo sem abrir Cotações.
        // Soma item a item (não o valor total da NF inteira): o preço × a
        // quantidade ORIGINAL da nota é sempre o valor real pago, imune a
        // qualquer fator de conversão (gotas/frasco, doses/frasco...) — e
        // funciona certo mesmo numa NF com itens de mais de um pedido.
        // Mesma tolerância já usada na reconciliação do ERP (Fase 8/9).
        const valorCotadoFornecedor = itensCotacaoDesteFornecedor.reduce((soma, it) => {
            const total = numeroFlexivel(it.precoTotal);
            if (total !== null) return soma + total;
            const qtd = numeroFlexivel(it.quantidade), unit = numeroFlexivel(it.precoUnitario);
            return soma + (qtd !== null && unit !== null ? qtd * unit : 0);
        }, 0);
        if (valorCotadoFornecedor > 0) {
            const codigosDaCotacaoDesteFornecedor = new Set(itensCotacaoDesteFornecedor.map(it => it.codProduto));
            const valorDestaNfFornecedor = itensXmlDetectados.reduce((s, it) => {
                if (it.semCotacao) return s;
                const assoc = associacaoEfetivaXml(it);
                if (!assoc || !codigosDaCotacaoDesteFornecedor.has(assoc.codigoSmartCompras)) return s;
                if ((assoc.pedido || pedidoSelecionadoXml) !== pedidoAlerta) return s;
                return s + (it.qComOriginal || 0) * (it.vUnComOriginal || 0);
            }, 0);
            const ehEstaNf = nf => nf.nf === nfeInfoAtual.nNF && (nf.serie || '') === (nfeInfoAtual.serie || '') && mesmoCnpj(nf.cnpjFornecedor, nfeInfoAtual.cnpjEmit);
            const outrasNfsFornecedor = listaNfsProcessadas.filter(nf =>
                (nf.pedido === pedidoAlerta || (nf.pedidos && nf.pedidos.includes(pedidoAlerta))) &&
                cnpjEmLista(cnpjsFornecedorNf, nf.cnpjFornecedor) && !ehEstaNf(nf)
            );
            const valorOutrasNfsFornecedor = outrasNfsFornecedor.reduce((s, nf) => s + (nf.itens || [])
                .filter(it => codigosDaCotacaoDesteFornecedor.has(it.codigoSmartCompras) && (!it.pedidoItem || it.pedidoItem === pedidoAlerta))
                .reduce((s2, it) => s2 + (it.quantidade || 0) * (it.valorUnitario || 0), 0), 0);
            const valorFaturadoFornecedor = valorOutrasNfsFornecedor + valorDestaNfFornecedor;
            const diffPercentual = Math.abs(valorFaturadoFornecedor - valorCotadoFornecedor) / valorCotadoFornecedor;
            if (diffPercentual > TOLERANCIA_VALOR_RECONCILIACAO_ERP) {
                const rotuloPedido2 = pedidosParaAlerta.size > 1 ? ` do pedido ${pedidoAlerta}` : '';
                const diferenca = Math.abs(valorFaturadoFornecedor - valorCotadoFornecedor);
                // Se a diferença bate (mais ou menos) com o valor cotado dos
                // itens que ainda não apareceram em nenhuma NF, é o esperado
                // duma entrega parcial — só um informativo, junto do aviso de
                // quais itens faltam. Só vira alerta (bloqueia o "pronta")
                // quando a diferença NÃO se explica só por isso — sinal de
                // algo genuinamente errado (preço, quantidade, item a mais).
                const valorAusentes = codigosAusentes.reduce((s, cod) => {
                    const it = itensCotacaoDesteFornecedor.find(x => x.codProduto === cod);
                    if (!it) return s;
                    const total = numeroFlexivel(it.precoTotal);
                    if (total !== null) return s + total;
                    const qtd = numeroFlexivel(it.quantidade), unit = numeroFlexivel(it.precoUnitario);
                    return s + (qtd !== null && unit !== null ? qtd * unit : 0);
                }, 0);
                const toleranciaAbs = Math.max(0.5, valorCotadoFornecedor * TOLERANCIA_VALOR_RECONCILIACAO_ERP);
                const explicadoPelosAusentes = codigosAusentes.length > 0 && Math.abs(diferenca - valorAusentes) <= toleranciaAbs;
                // 2.96.48: o aviso agora conta a história inteira: quanto foi cotado, quanto já está salvo em OUTRAS NFs deste pedido,
                // quanto vem nesta NF, o que falta e quais itens ainda não foram faturados (com o valor de cada um).
                const fmtR = v => 'R$ ' + formatarValorMonetarioBR(v);
                const nfsSalvas = outrasNfsFornecedor.map(nf => nf.nf).filter(Boolean);
                const dirRot = valorFaturadoFornecedor < valorCotadoFornecedor ? 'Faltam' : 'Sobram';
                const linhaAusentes = codigosAusentes.map((cod, i) => {
                    const it = itensCotacaoDesteFornecedor.find(x => x.codProduto === cod);
                    let v = 0;
                    if (it) { const t = numeroFlexivel(it.precoTotal); if (t !== null) v = t; else { const q = numeroFlexivel(it.quantidade), u = numeroFlexivel(it.precoUnitario); if (q !== null && u !== null) v = q * u; } }
                    return `${nomesAusentes[i]}${v > 0 ? ' (cotado ' + fmtR(v) + ')' : ''}`;
                });
                const semExplicacao = Math.max(0, diferenca - valorAusentes);
                // 2.96.106: números em cartões (renderizados na aba Pedido); só o que NÃO bate com os itens que faltam vira alerta em texto
                valoresPedido.push({ pedido: pedidoAlerta, mostrarPedido: pedidosParaAlerta.size > 1, cotado: valorCotadoFornecedor, nesta: valorDestaNfFornecedor, outras: outrasNfsFornecedor.length ? valorOutrasNfsFornecedor : null, nfsSalvas, rot: dirRot === 'Faltam' ? 'Falta' : 'Sobra', diferenca, ausentes: codigosAusentes.length });
                if (!explicadoPelosAusentes) {
                    let mensagem = `Pedido ${pedidoAlerta}: `;
                    if (codigosAusentes.length) mensagem += valorAusentes > 0 && valorAusentes < diferenca ? `os itens não faturados explicam ${fmtR(valorAusentes)}; os outros ${fmtR(semExplicacao)} não têm explicação — confira preço ou quantidade de algum item.` : `a diferença não bate com o valor dos itens não faturados — confira preço ou quantidade.`;
                    else mensagem += 'nenhum item da cotação ficou sem faturar, então a diferença vem de preço ou quantidade — confira os itens.';
                    alertas.push(mensagem);
                }
            }
        }
    });

    return {
        totalItens: itensXmlDetectados.length,
        totalmentePronto, semAssociacao, semSpData, conversaoPendente,
        validacaoFornecedor: validarFornecedorSpData(nfeInfoAtual.cnpjEmit),
        bloqueios, alertas, informativos, naoFaturados, valoresPedido,
        pronta: bloqueios.length === 0 && alertas.length === 0,
        podeSalvar: bloqueios.length === 0
    };
}

// ===== Fase 39: Entrada de NF em abas (Itens · Pedido · NF) =====
let abaXmlAtiva = 'itens';
const ROTULO_ABA_XML = { itens: 'Itens', pedido: 'Pedido', nf: 'NF' };
// Em qual aba se resolve cada pendência (só navegação; o texto e a regra da pendência não mudam).
function abaDaPendenciaXml(texto) {
    if (/^(Pedido\/cotação|Defina o destino|Valor total)/.test(texto)) return 'pedido';
    if (/^CNPJ/.test(texto)) return 'nf';
    return 'itens';
}
function linhaPendenciaXml(texto, alerta) {
    const aba = abaDaPendenciaXml(texto);
    return `<div class="xml-pend-linha xml-pend-clicavel ${alerta ? 'alerta' : ''}" onclick="alternarAbaXml('${aba}', true)"><span class="xml-pend-marca"></span><span class="xml-pend-texto">${texto}</span><span class="xml-pend-aba">${ROTULO_ABA_XML[aba]} ›</span></div>`;
}
function alternarAbaXml(aba, rolar) {
    abaXmlAtiva = aba;
    document.querySelectorAll('#screen-xml-editor .xml-aba-pane').forEach(p => p.classList.toggle('ativa', p.dataset.aba === aba));
    document.querySelectorAll('#xml-abas .xml-filtro-btn').forEach(b => b.classList.toggle('active', b.dataset.aba === aba));
    renderResumoPendenciasXml();
    if (rolar) {
        const tela = document.getElementById('screen-xml-editor');
        // 2.96.112: em tela única (NF carregada) não há troca de aba: "ir para a aba" rola até a seção
        const alvo = tela && tela.classList.contains('xml-carregada') ? (aba === 'pedido' ? document.getElementById('xml-estado-nf') : tela.querySelector('.xml-aba-pane[data-aba="' + aba + '"]')) : null;
        if (alvo && alvo.scrollIntoView) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else if (tela) tela.scrollTop = 0;
    }
}

function renderResumoPendenciasXml() {
    const el = document.getElementById('xml-estado-nf');
    if (!el) return;
    const resumo = calcularResumoPendenciasXml();
    if (!resumo) {
        el.style.display = 'none';
        const elInfo0 = document.getElementById('xml-informativos-nf');
        if (elInfo0) elInfo0.style.display = 'none';
        return;
    }
    el.style.display = 'block';
    const estadoClasse = resumo.pronta && !((resumo.naoFaturados || []).some(g => (g.nomes || []).length || (g.parciais || []).length)) ? 'pronto' : resumo.pronta ? 'atencao' : (resumo.podeSalvar ? 'atencao' : 'pendente');
    el.className = `xml-estado-card ${estadoClasse}`;

    const validacaoHTML = resumo.validacaoFornecedor.encontrado
        ? `<div class="xml-estado-validacao">Fornecedor no cadastro SP Data: ${resumo.validacaoFornecedor.codigo} — ${resumo.validacaoFornecedor.nomeExibido || resumo.validacaoFornecedor.nomeReal} (CNPJ confere)</div>`
        : resumo.validacaoFornecedor.ambiguo
            ? `<div class="xml-estado-validacao">⚠ Este CNPJ está cadastrado em mais de um fornecedor SP Data (${resumo.validacaoFornecedor.candidatos.map(c => c.codigo + ' — ' + c.nome).join(' / ')}) — ambíguo, confira manualmente.</div>`
            : `<div class="xml-estado-validacao">CNPJ não encontrado no cadastro de fornecedores SP Data (não impede a entrada, só não foi possível confirmar).</div>`;

    // Fase 39: na aba Itens aparece o checklist completo; nas outras, só o que se resolve ali (+ atalho p/ o resto).
    const todasPend = [...resumo.bloqueios.map(t => [t, false]), ...resumo.alertas.map(t => [t, true])];
    const doAba = todasPend.filter(([t]) => abaXmlAtiva === 'itens' || abaDaPendenciaXml(t) === abaXmlAtiva);
    const ocultas = todasPend.length - doAba.length;
    const naoFatTotal = (resumo.naoFaturados || []).reduce((n, g) => n + g.nomes.length + (g.parciais || []).length, 0);
    // Fase 43: lote/validade achados no texto (informativo — nunca bloqueia nem impede o "pronto")
    const nLoteAuto = itensXmlDetectados.filter(it => !it.rastros.length && it.rastroDecidido && it.rastroDecidido.origem === 'texto').length;
    const nLoteRuim = itensXmlDetectados.filter(it => !it.rastros.length && !it.rastroDecidido && it.loteCandidato && !it.loteCandidato.valida).length;
    const nLoteCand = nLoteAuto; // (nome mantido: usado abaixo no resumo de "pronta")
    const linhaLoteHTML = (nLoteAuto || nLoteRuim)
        ? `<div class="xml-pend-linha info"><span class="xml-pend-marca"></span><span class="xml-pend-texto">${nLoteAuto ? `${nLoteAuto} item(ns) com lote e validade lidos do texto — já entram no XML` : ''}${nLoteAuto && nLoteRuim ? '; ' : ''}${nLoteRuim ? `${nLoteRuim} com validade impossível no texto — não entram no XML` : ''}</span></div>`
        : '';
    const listaPendHTML = doAba.map(([t, al]) => linhaPendenciaXml(t, al)).join('')
        + (ocultas ? `<div class="xml-pend-linha xml-pend-clicavel" onclick="alternarAbaXml('itens', true)"><span class="xml-pend-marca"></span><span class="xml-pend-texto">${ocultas} pendência(s) em outras abas</span><span class="xml-pend-aba">Itens ›</span></div>` : '')
        + linhaLoteHTML
        + '';   // 2.96.105: o aviso de itens que faltam faturar fica no resumo do topo e na aba Pedido (não repete aqui)
    // contagem e pontinhos nas abas
    const pendPorAba = { itens: 0, pedido: 0, nf: 0 };
    todasPend.forEach(([t]) => { pendPorAba[abaDaPendenciaXml(t)]++; });
    document.querySelectorAll('#xml-abas .xml-filtro-btn').forEach(b => {
        const ponto = b.querySelector('.xml-aba-ponto');
        const n = pendPorAba[b.dataset.aba] || 0;
        if (ponto) { ponto.textContent = n ? '●' : (b.dataset.aba === 'pedido' && naoFatTotal ? '○' : ''); ponto.className = 'xml-aba-ponto' + (n ? ' alerta' : ''); }
        const c = b.querySelector('.xml-aba-cont'); if (c) c.textContent = resumo.totalItens;
    });
    // 2.96.103: RESUMO CONSOLIDADO no topo (vale em todas as abas): pedido, fornecedor, itens desta NF e o que ainda falta faturar, com a lista.
    // O selo "pronta/confere" não esconde mais o que falta do pedido: fica âmbar e diz quantos faltam.
    const gruposFalta = (resumo.naoFaturados || []).filter(g => (g.nomes || []).length || (g.parciais || []).length);
    const faltaNomes = gruposFalta.flatMap(g => [...(g.nomes || []).map(n => escRel(n) + ' — não faturado'), ...(g.parciais || []).map(i => escRel(i.nome) + ': cotado ' + i.cotado + ', faturado ' + i.faturado + ', faltam ' + (Math.round((i.cotado - i.faturado) * 100) / 100))]);
    const pedidosTxt = [...new Set((resumo.naoFaturados || []).map(g => g.pedido).concat(cotacoesSelecionadasXml()))].filter(Boolean).join(', ');
    const nomeForn = (resumo.validacaoFornecedor && (resumo.validacaoFornecedor.nomeExibido || resumo.validacaoFornecedor.nomeReal)) || (nfeInfoAtual && nfeInfoAtual.fornecedor) || '';
    const consolidadoHTML = `<div class="xml-consolidado${faltaNomes.length ? ' falta' : ''}"${faltaNomes.length && abaXmlAtiva !== 'pedido' ? ` onclick="alternarAbaXml('pedido', true)" style="cursor:pointer"` : ''}>
        <div class="xml-consolidado-linha"><strong>${pedidosTxt ? 'Pedido ' + escRel(pedidosTxt) : 'Pedido não identificado'}</strong>${nomeForn ? ' · ' + escRel(nomeForn) : ''} · ${resumo.totalItens} item(ns) nesta NF</div>
        ${faltaNomes.length ? `<div class="xml-consolidado-falta">⚠ Faltam faturar ${faltaNomes.length} item(ns) deste fornecedor no pedido${abaXmlAtiva !== 'pedido' ? ' — ver em Divergências ›' : ''}</div>` : ''}
        ${(resumo.bloqueios.length + resumo.alertas.length) ? `<div class="xml-consolidado-linha">${resumo.bloqueios.length} bloqueio(s) e ${resumo.alertas.length} alerta(s) nesta NF</div>` : ''}
    </div>`;
    let corpoHTML;
    if (resumo.pronta) {
        corpoHTML = `<div class="xml-estado-linha"><span class="xml-item-badge ${faltaNomes.length ? 'pendente' : 'pronto'}">${faltaNomes.length ? '⚠ NF pronta, mas faltam itens do pedido' : '✓ Pronta'}</span><strong>${resumo.totalItens} item(ns) desta NF — todos totalmente prontos. Pode salvar.</strong></div>${(nLoteCand || nLoteRuim) ? `<div class="xml-pend-lista">${listaPendHTML}</div>` : ''}`;
    } else if (!resumo.podeSalvar) {
        corpoHTML = `<div class="xml-estado-linha"><span class="xml-item-badge pendente">⛔ Bloqueado</span><strong>Resolva antes de salvar</strong></div>
           <div class="xml-pend-lista">${listaPendHTML}</div>`;
    } else {
        corpoHTML = `<div class="xml-estado-linha"><span class="xml-item-badge pendente">⚠ Pode salvar, com alerta(s)</span><strong>${resumo.totalmentePronto} de ${resumo.totalItens} totalmente pronto(s)</strong></div>
           <div class="xml-pend-lista">${listaPendHTML}</div>`;
    }

    el.innerHTML = (typeof htmlAvisoValidadeXml === 'function' ? htmlAvisoValidadeXml() : '') + consolidadoHTML + corpoHTML + validacaoHTML;
    // Fase 33: a barra de salvar (fixa embaixo) diz em uma linha o que falta.
    const statusBarra = document.getElementById('xml-acoes-status');
    if (statusBarra) {
        statusBarra.textContent = resumo.pronta ? 'Tudo pronto para salvar'
            : !resumo.podeSalvar ? `${resumo.bloqueios.length} pendência${resumo.bloqueios.length === 1 ? '' : 's'} para resolver antes de salvar`
            : `Pode salvar · ${resumo.alertas.length} alerta${resumo.alertas.length === 1 ? '' : 's'}`;
        statusBarra.className = 'xml-acoes-status ' + estadoClasse;
    }

    // Informativos (recurso pelas cotações, itens de outro pedido já
    // resolvidos, itens que ainda podem vir numa próxima NF): nunca são uma
    // pendência a resolver, então ficam num card neutro separado — mesmo
    // numa NF 100% pronta, sem tirar o "✓ Pronta" de verde.
    const elInfo = document.getElementById('xml-informativos-nf');
    if (elInfo) {
        // Fase 36: itens da cotação deste fornecedor que ainda não vieram em NF nenhuma — em lista, com os nomes.
        naoFaturadosXmlAtual = resumo.naoFaturados || [];
        const naoFatHTML = (resumo.naoFaturados || []).map((g, gi) => `
            <div class="xml-nao-faturado">
                ${g.nomes.length ? `<div class="xml-nao-faturado-titulo">${g.nomes.length} item(ns) da cotação${(resumo.naoFaturados.length > 1) ? ' ' + escRel(g.pedido) : ''} ainda não faturado(s)</div>
                ${g.nomes.map(n => `<div class="xml-nao-faturado-item">${escRel(n)}</div>`).join('')}` : ''}
                ${(g.parciais || []).length ? `<div class="xml-nao-faturado-titulo"${g.nomes.length ? ' style="margin-top:10px"' : ''}>${g.parciais.length} item(ns) faturado(s) só em parte${(resumo.naoFaturados.length > 1) ? ' · pedido ' + escRel(g.pedido) : ''}</div>
                ${g.parciais.map(i => `<div class="xml-nao-faturado-item">${escRel(i.nome)}: cotado ${i.cotado}, faturado ${i.faturado}, faltam ${Math.round((i.cotado - i.faturado) * 100) / 100}</div>`).join('')}` : ''}
                <div class="xml-nao-faturado-nota">Podem vir numa NF seguinte — não é um problema desta NF.</div>
                ${g.nomes.length ? `<button type="button" class="actions-button" style="width:100%;margin-top:10px" onclick="gerarAuditoriaNaoFaturadosXml(${gi})">Gerar auditoria dos não faturados</button>` : ''}
            </div>`).join('');
        const fR = v => 'R$ ' + formatarValorMonetarioBR(v);
        const valoresHTML = (resumo.valoresPedido || []).map(v => `<div class="xml-valor-bloco">${v.mostrarPedido ? `<div class="xml-valor-pedido">Pedido ${escRel(v.pedido)}</div>` : ''}
            <div class="xml-valor-cards"><div class="xml-valor-card"><span>Cotado</span><b>${fR(v.cotado)}</b></div><div class="xml-valor-card"><span>Nesta NF</span><b>${fR(v.nesta)}</b></div><div class="xml-valor-card ${v.rot === 'Falta' ? 'falta' : 'sobra'}"><span>${v.rot}</span><b>${fR(v.diferenca)}</b></div></div>
            ${v.outras !== null ? `<div class="xml-valor-nota">Já salvo em outras NFs: ${fR(v.outras)}${(v.nfsSalvas || []).length ? ' (NF ' + v.nfsSalvas.map(escRel).join(', ') + ')' : ''}</div>` : ''}</div>`).join('');
        const infoHTML = resumo.informativos.length ? `<div class="xml-estado-lista txt-aux">${resumo.informativos.map(p => '• ' + p).join('<br>')}</div>` : '';
        if (naoFatHTML || infoHTML || valoresHTML) {
            elInfo.style.display = 'block';
            elInfo.innerHTML = naoFatHTML + valoresHTML + infoHTML;
        } else {
            elInfo.style.display = 'none';
        }
    }

    // O botão principal agora é "Salvar NF" — reflete o estado (verde
    // quando pronta, alerta quando há pendência não-bloqueante, e continua
    // clicável mesmo bloqueada — o gate no clique é quem decide se passa,
    // pra sempre explicar o motivo em vez de simplesmente desabilitar.
    const btnSalvar = document.getElementById('xml-btn-salvar');
    if (btnSalvar) {
        btnSalvar.className = 'actions-button ' + (resumo.pronta ? 'is-success' : 'is-warning');
        const icone = btnSalvar.querySelector('i');
        if (icone) icone.className = resumo.pronta ? 'fa-solid fa-check' : 'fa-solid fa-triangle-exclamation';
    }
}


function renderTabelaItensXml() {
    renderAssociacaoCotacaoXml();
}

// Fase 33: um item aberto por vez. Só troca classes (sem redesenhar a lista), pra animação rodar
// e inputs/painéis dos outros itens não serem perdidos.
let itensXmlAbertos = new Set();
let itemXmlNfInicializada = null;
function alternarItemXmlAberto(idx) {
    if (itensXmlAbertos.has(idx)) itensXmlAbertos.delete(idx); else itensXmlAbertos.add(idx);
    document.querySelectorAll('#xml-associacao-container .xml-item-colapsavel').forEach(el => {
        if (Number(el.dataset.xmlIdx) !== idx) return;
        const abre = itensXmlAbertos.has(idx);
        el.classList.toggle('aberto', abre);
        const b = el.querySelector('.xml-item-resumo');
        if (b) b.setAttribute('aria-expanded', abre ? 'true' : 'false');
    });
}

// 2.96.0: rascunho dos fatores digitados nesta NF, guardado só neste aparelho (localStorage, zero leituras do Firebase).
// Se você recarregar o mesmo XML antes de salvar a NF (ex.: depois de atualizar a cotação), os fatores voltam sozinhos. Sai ao salvar a NF; expira em 14 dias.
// leandromendonssa
const FAT_RASC = 'fatoresRascunhoXml';
function fatRascChave() { return nfeInfoAtual && nfeInfoAtual.nNF ? [nfeInfoAtual.cnpjEmit, nfeInfoAtual.serie || '', nfeInfoAtual.nNF].join('_') : ''; }
function fatRascLer() { try { return JSON.parse(localStorage.getItem(FAT_RASC) || '{}') || {}; } catch (e) { return {}; } }
function fatRascGravar(idx) {
    try {
        const k = fatRascChave(), it = itensXmlDetectados[idx]; if (!k || !it) return;
        const todos = fatRascLer(), agora = Date.now();
        Object.keys(todos).forEach(c => { if (!todos[c] || agora - (todos[c].t || 0) > 14 * 864e5) delete todos[c]; });
        const nf = todos[k] || { itens: {} }; nf.t = agora; nf.itens[String(it.cProd)] = it.fator; todos[k] = nf;
        const chaves = Object.keys(todos).sort((a, b) => todos[b].t - todos[a].t); chaves.slice(30).forEach(c => delete todos[c]);
        localStorage.setItem(FAT_RASC, JSON.stringify(todos));
    } catch (e) { }
}
function fatRascRestaurar() {
    const k = fatRascChave(); if (!k) return 0;
    const nf = fatRascLer()[k]; if (!nf || !nf.itens) return 0;
    let n = 0;
    itensXmlDetectados.forEach(it => {
        const f = Number(nf.itens[String(it.cProd)]); if (!(f > 0)) return;
        it.fator = f; it.suspeito = false; it.conferido = true; it.deExcecao = false; it.deFatorFixo = false; it.fatorFixoTratado = true; n++;
    });
    return n;
}
function fatRascLimpar() { try { const t = fatRascLer(), k = fatRascChave(); if (k && t[k]) { delete t[k]; localStorage.setItem(FAT_RASC, JSON.stringify(t)); } } catch (e) { } }

function atualizarFatorXml(idx, valor) {
    // 2.24.4: aceita fração (1/100) ou decimal (0,01) para o caso inverso: cotado por caixa, NF por unidade (a quantidade é DIVIDIDA)
    let fator = 1; const t = String(valor || '').trim().replace(',', '.');
    const mf = t.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (mf && parseFloat(mf[2]) > 0) fator = parseFloat(mf[1]) / parseFloat(mf[2]); else if (parseFloat(t) > 0) fator = parseFloat(t);
    fator = fator >= 1 ? Math.round(fator * 10000) / 10000 : Math.round(fator * 1e7) / 1e7;
    itensXmlDetectados[idx].fator = fator;
    itensXmlDetectados[idx].suspeito = false;
    itensXmlDetectados[idx].conferido = true;
    itensXmlDetectados[idx].deExcecao = false;
    itensXmlDetectados[idx].deFatorFixo = false;
    itensXmlDetectados[idx].fatorFixoTratado = true;
    fatRascGravar(idx);
    renderTabelaItensXml();
}
// "Alterado" e "conferido" são conceitos diferentes: antes, um item suspeito
// só saía da pendência se o valor do fator mudasse (onchange). Se o usuário
// olhava e concordava que o fator sugerido (ou o padrão 1) já estava certo,
// não tinha como confirmar sem mexer no número. Este botão resolve isso —
// confirma sem exigir alteração.
function confirmarFatorXml(idx) {
    itensXmlDetectados[idx].fatorFixoTratado = true;
    itensXmlDetectados[idx].suspeito = false;
    itensXmlDetectados[idx].conferido = true;
    fatRascGravar(idx);
    renderTabelaItensXml();
}
// 2.96.50: no iPhone, tocar num botão não tira o foco do campo — o "onchange" não disparava e o código digitado nunca chegava ao XML.
// Agora o código é lido a cada letra digitada (oninput) e, por garantia, relido de todos os campos logo antes de salvar/baixar o XML. // leandromendonssa
function sincronizarCProdDigitadosXml() {
    try {
        document.querySelectorAll('input.cprod-input[data-idx]').forEach(inp => {
            const idx = parseInt(inp.dataset.idx, 10), item = itensXmlDetectados[idx];
            if (!item) return;
            if (inp.value.trim() !== (item.cProdNovo || item.cProd)) atualizarCProdXml(idx, inp.value);
        });
    } catch (e) { console.warn('sincronizarCProdDigitadosXml:', e); }
}
function atualizarCProdXml(idx, valor, confirmar) {
    const item = itensXmlDetectados[idx];
    if (!item) return;
    const v = valor.trim();
    item.cProdNovo = v || null;
    item.possibilidadeEscolhida = null; // edição manual substitui qualquer sugestão do histórico
    item.vigenteAuto = false;
    item.decisaoTomada = (item.cProdNovo && item.cProdNovo !== item.cProd) ? 'aplicado_manual' : (v ? 'mantido_original' : 'nao_decidido');
    // 2.96.70: confirmação visível ao digitar (sem redesenhar a tela, pra não perder o foco do campo). // leandromendonssa
    try {
        const diferente = item.cProdNovo && item.cProdNovo !== item.cProd;
        const msg = diferente ? `✓ Saída: ${item.cProdNovo} (original ${item.cProd})` : (v ? '✓ Mantendo o código original' : '');
        document.querySelectorAll('.cprod-status[data-idx="' + idx + '"]').forEach(el => { el.textContent = msg; el.classList.remove('cprod-status-piscar'); void el.offsetWidth; if (msg) el.classList.add('cprod-status-piscar'); });
        const sub = document.querySelector('.xml-item-colapsavel[data-xml-idx="' + idx + '"] .xml-item-resumo-sub');
        if (sub) { const q = sub.textContent.split(' · ').slice(1).filter(t => !/^saída /.test(t)); sub.textContent = ['Cód. ' + (item.cProdNovo || item.cProd)].concat(q).concat(diferente ? ['saída ' + item.cProdNovo] : []).join(' · '); }
        if (confirmar) toast(diferente ? `✓ Código de saída definido: ${item.cProdNovo}. O original (${item.cProd}) continua preservado.` : (v ? '✓ Código original mantido.' : ''));
    } catch (e) { /* só visual */ }
}
function limparBancoExcecoesXml() {
    showConfirmModal({
        title: 'Limpar Banco de Exceções',
        message: 'Isso apaga todas as correções de fator lembradas por fornecedor/produto. Você vai precisar corrigir de novo na próxima vez que aparecerem.',
        confirmText: 'Limpar',
        confirmClass: 'danger',
        onConfirm: async () => {
            const snapshot = await xmlExcecoesCollection.get();
            const batch = firestore.batch();
            snapshot.docs.forEach(doc => batch.delete(doc.ref));
            await batch.commit();
            toast('✓ Banco de exceções limpo.');
            if (xmlDocAtual) renderTabelaItensXml();
        }
    });
}

// ============================================================
// ASSOCIAÇÃO NF-e → CÓDIGO DO FORNECEDOR → ITEM DA COTAÇÃO — Fase 2
// Primeira etapa da cadeia do roadmap (NF-e → fornecedor → cotação → SP
// Data). O código do fornecedor vem exclusivamente do campo estruturado
// cProd do XML (nunca de observação/descrição). A ligação até o SP Data
// continua sendo feita depois, pela tela de associação SP Data já
// existente (Central do Pedido) — aqui só se resolve o primeiro elo.
// Histórico append-only, mesmo padrão de confirmarAssociacaoSpData: uma
// correção nunca apaga a associação anterior, só acrescenta e atualiza
// qual é a atual.
// ============================================================

// CNPJ sempre é COMPARADO só pelos dígitos. O XML do SmartCompras (principalmente
// os antigos) traz "44.672.062/0001-15", enquanto NF-e, cadastro SP Data, ERP e o
// relatório de fornecedores ganhadores usam os 14 dígitos. Nada é reescrito no
// banco: só a comparação ignora a pontuação (igualdade exata dos dígitos — nunca
// aproximada). Toda comparação nova envolvendo CNPJ deve usar estes helpers.
// 2.1.3: matriz e filiais da mesma empresa compartilham os 8 primeiros dígitos do CNPJ (a raiz). A NF pode sair por uma filial
// enquanto a cotação registra a matriz; para "itens deste fornecedor" vale a raiz.
function mesmaRaizCnpj(a, b) {
    const x = String(a == null ? '' : a).replace(/\D/g, ''), y = String(b == null ? '' : b).replace(/\D/g, '');
    return x.length >= 8 && y.length >= 8 && x.slice(0, 8) === y.slice(0, 8);
}
function normalizarCnpj(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
// Identidade: só é "o mesmo" se os dois tiverem CNPJ e os dígitos forem idênticos.
// 2.18.1: CNPJ vem em formatos diferentes (14 dígitos no SP Data/NF; com máscara nas cotações e em parte do ERP). Comparar sempre normalizado.
// Mapa normalizado -> cadastro do fornecedor, refeito só quando a lista do SP Data é trocada.
let _mapaCnpjDoc = null, _mapaCnpjDocLista = null;
function docFornecedorSpDataPorCnpj(cnpj) {
    const n = normalizarCnpj(cnpj); if (!n) return null;
    if (_mapaCnpjDocLista !== listaFornecedoresSpData) {
        _mapaCnpjDocLista = listaFornecedoresSpData; _mapaCnpjDoc = new Map();
        listaFornecedoresSpData.forEach(f => (f.cnpjs || []).forEach(c => { const k = normalizarCnpj(c.cnpj); if (k && !_mapaCnpjDoc.has(k)) _mapaCnpjDoc.set(k, f); }));
    }
    return _mapaCnpjDoc.get(n) || null;
}
function mesmoCnpj(a, b) { const x = normalizarCnpj(a); return x !== '' && x === normalizarCnpj(b); }
function cnpjEmLista(lista, c) { return (lista || []).some(x => mesmoCnpj(x, c)); }
// 2.96.108: CNPJs que valem como "o mesmo fornecedor" da NF em tela, ao apurar o que já foi faturado no pedido. Junta, sem misturar fornecedores distintos:
// o emitente + CNPJs do mesmo cadastro SP Data; outros cadastros SP Data cuja 1ª palavra significativa do nome é a mesma (SOMA / SOMASP);
// e, no pedido, CNPJs da cotação e de NFs já salvas com a mesma raiz (8 dígitos) de algum CNPJ do grupo. NF de fornecedor sem nenhuma dessas ligações não entra.
function primeiraPalavraFornecedor(nome) {
    const ruim = (typeof PALAVRAS_GENERICAS_APELIDO !== 'undefined') ? PALAVRAS_GENERICAS_APELIDO : [];
    const ws = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    const w = ws.find(x => x.length >= 3 && !ruim.includes(x) && !['LTDA', 'EIRELI', 'EPP', 'ME', 'SA', 'CIA', 'FILIAL', 'MATRIZ'].includes(x));
    return w || '';
}
function cnpjsGrupoFornecedorEntrada(cnpjEmit, validacao, pedido, cotacao) {
    const grupo = [];
    const add = c => { const n = normalizarCnpj(c); if (n && !grupo.includes(n)) grupo.push(n); };
    add(cnpjEmit);
    if (validacao && validacao.encontrado) (validacao.cnpjsRelacionados || []).forEach(add);
    try {
        const chave = primeiraPalavraFornecedor((validacao && validacao.encontrado && validacao.nomeReal) || (nfeInfoAtual && nfeInfoAtual.fornecedor) || '');
        if (chave) (listaFornecedoresSpData || []).forEach(d => { if (primeiraPalavraFornecedor(d.nomeReal || d.nomeExibido) === chave) (d.cnpjs || []).forEach(c => add(c.cnpj)); });
        const candidatos = [];
        ((cotacao && cotacao.itens) || []).forEach(it => candidatos.push(it.cnpjFornecedor));
        (listaNfsProcessadas || []).forEach(nf => { if (nf.pedido === pedido || (nf.pedidos && nf.pedidos.includes(pedido))) candidatos.push(nf.cnpjFornecedor); });
        const base = grupo.slice();
        candidatos.forEach(c => { if (c && base.some(b => mesmaRaizCnpj(b, c))) add(c); });
    } catch (e) { }
    return grupo;
}

function chaveAssociacaoFornecedor(cnpjEmit, codigoFornecedor) {
    return `${normalizarCnpj(cnpjEmit)}::${codigoFornecedor}`.replace(/\//g, '_');
}

// ===================================================================
// --- HISTÓRICO DE ASSOCIAÇÕES (base para o futuro Editor XML) ---
// ===================================================================
// Só consulta o que já existe — nenhuma coleção nova, nenhum campo novo,
// nenhuma escrita. A cadeia Fornecedor/CNPJ → código do fornecedor → código
// SmartCompras → código SP Data → produto já é histórica (append-only) em
// duas coleções diferentes:
//   associacoesFornecedor (chave cnpjEmit::códigoFornecedor) -> codigoSmartCompras, com historico[]
//   associacoesSpData     (chave codigoSmartCompras)         -> spDataCodigo,       com historico[]
// e o nome do produto vem de produtosSpData. NF/data de origem já ficam em
// nfsProcessadas e no campo confirmadoEm/nfNumero de cada entrada.
//
// Como um mesmo fornecedor pode ter mais de um CNPJ (matriz/filial/CD já
// vinculados manualmente em fornecedoresSpData via entidadesRelacionadas —
// ver módulo de Fornecedores), a consulta olha o histórico em TODOS os CNPJs
// da mesma entidade, não só no CNPJ exato do XML atual — sem decidir nada
// sozinha, só reunindo o que já foi confirmado no passado.
//
// Não implementa nenhuma identidade de produto nem decide equivalência: só
// devolve os fatos já confirmados, do mais recente pro mais antigo, pra um
// dia o Editor XML apresentar como sugestão ao usuário confirmar.

// Reaproveita a mesma ideia de agrupamento por entidadesRelacionadas usada em
// listaFornecedoresUnificada(), mas partindo de um CNPJ (não de um id de
// documento). Só leitura.
// 2.19.2: memória por CNPJ, refeita só quando a lista do SP Data é trocada (era recalculada, varrendo ~1.200 cadastros, a cada item de cada tela).
let _memoEntidade = new Map(), _memoEntidadeLista = null;
function cnpjsDaMesmaEntidadeFornecedor(cnpj) {
    cnpj = normalizarCnpj(cnpj);
    if (_memoEntidadeLista !== listaFornecedoresSpData) { _memoEntidadeLista = listaFornecedoresSpData; _memoEntidade = new Map(); }
    if (!_memoEntidade.has(cnpj)) _memoEntidade.set(cnpj, _cnpjsDaMesmaEntidadeCalc(cnpj));
    return _memoEntidade.get(cnpj).slice();
}
function _cnpjsDaMesmaEntidadeCalc(cnpj) {
    const docInicial = listaFornecedoresSpData.find(f => (f.cnpjs || []).some(c => c.cnpj === cnpj));
    if (!docInicial) return [cnpj];
    const porId = {};
    listaFornecedoresSpData.forEach(f => { porId[f.id] = f; });
    const visitado = new Set();
    const pilha = [docInicial.id];
    const cnpjsDoGrupo = new Set([cnpj]);
    while (pilha.length) {
        const atualId = pilha.pop();
        if (visitado.has(atualId) || !porId[atualId]) continue;
        visitado.add(atualId);
        (porId[atualId].cnpjs || []).forEach(c => cnpjsDoGrupo.add(c.cnpj));
        (porId[atualId].entidadesRelacionadas || []).forEach(outroId => { if (!visitado.has(outroId)) pilha.push(outroId); });
    }
    return [...cnpjsDoGrupo];
}

// Consulta (não decide, não grava nada) o histórico de associações já
// confirmadas pra um código de produto do fornecedor (cProd, como vem do
// XML), considerando todos os CNPJs da mesma entidade de fornecedor.
// Retorna uma lista do mais recente pro mais antigo — cada item é um fato já
// confirmado no passado, nunca uma sugestão calculada por semelhança.
function consultarHistoricoAssociacaoFornecedor(cnpjEmit, codigoFornecedor) {
    if (!cnpjEmit || !codigoFornecedor) return [];
    const cnpjsRelacionados = cnpjsDaMesmaEntidadeFornecedor(cnpjEmit);
    const resultados = [];

    cnpjsRelacionados.forEach(cnpj => {
        const chave = chaveAssociacaoFornecedor(cnpj, codigoFornecedor);
        const associacao = bancoAssociacoesFornecedor[chave];
        if (!associacao) return;

        const entradasHistorico = (associacao.historico && associacao.historico.length)
            ? associacao.historico
            : [{ codigoSmartCompras: associacao.codigoSmartCompras, confirmadoEm: associacao.confirmadoEm, tipo: 'confirmacao' }];

        entradasHistorico.forEach(h => {
            const assocSpData = listaAssociacoesSpData.find(a => a.codigoSmartCompras === h.codigoSmartCompras);
            // Também considera o histórico da 2ª ponta (SmartCompras -> SP
            // Data), não só o valor vigente hoje — uma correção antiga nessa
            // ponta não pode ficar invisível pro futuro Editor.
            const entradasSpData = (assocSpData && assocSpData.historico && assocSpData.historico.length)
                ? assocSpData.historico
                : (assocSpData ? [{ spDataCodigo: assocSpData.spDataCodigo, confirmadoEm: assocSpData.confirmadoEm, tipo: 'confirmacao' }] : [{ spDataCodigo: null, confirmadoEm: null, tipo: null }]);

            entradasSpData.forEach(hs => {
                const produto = hs.spDataCodigo ? listaProdutosSpData.find(p => p.codigo === hs.spDataCodigo) : null;
                resultados.push({
                    cnpjFornecedor: cnpj,
                    codigoFornecedor,
                    codigoSmartCompras: h.codigoSmartCompras,
                    spDataCodigo: hs.spDataCodigo,
                    produtoNome: produto ? produto.nome : null,
                    // Campos originais desta função — preservados como
                    // estavam, refletindo a ponta fornecedor->SmartCompras.
                    confirmadoEm: h.confirmadoEm || null,
                    tipo: h.tipo || 'confirmacao',
                    nfNumero: associacao.nfNumero || null,
                    // Novos, aditivos: detalham cada ponta separadamente e
                    // sinalizam (sem decidir nada) qual é a vigente hoje.
                    confirmadoEmSmartCompras: h.confirmadoEm || null,
                    atualParaFornecedor: associacao.codigoSmartCompras === h.codigoSmartCompras,
                    confirmadoEmSpData: hs.confirmadoEm || null,
                    tipoSpData: hs.tipo || null,
                    atualParaSpData: assocSpData ? assocSpData.spDataCodigo === hs.spDataCodigo : false
                });
            });
        });
    });

    return resultados.sort((a, b) => {
        const dataA = [a.confirmadoEmSmartCompras, a.confirmadoEmSpData].filter(Boolean).sort().pop() || '';
        const dataB = [b.confirmadoEmSmartCompras, b.confirmadoEmSpData].filter(Boolean).sort().pop() || '';
        return dataB.localeCompare(dataA);
    });
}

// Camada de consulta/decisão assistida pro futuro Editor XML: dado o CNPJ do
// emitente + o código do produto no XML (cProd), responde "o que já sabemos
// sobre isso?" reunindo TODAS as associações históricas conhecidas em
// possibilidades distintas, sem escolher nenhuma automaticamente. Reaproveita
// consultarHistoricoAssociacaoFornecedor (nenhuma lógica de junção
// duplicada) e só organiza/enriquece o que ela já retorna:
//   - agrupa ocorrências repetidas do mesmo par (codigoSmartCompras + spDataCodigo)
//     numa única "possibilidade", sem descartar nenhuma ocorrência (cada uma
//     continua disponível em `ocorrencias`);
//   - cruza com nfsProcessadas pra trazer as NFs que realmente bateram com
//     esse fornecedor/código, além da NF gravada na hora da confirmação;
//   - inclui o nome de exibição do fornecedor, pra dar contexto.
// Não decide nada: quem escolhe é sempre o usuário, no futuro Editor.
function consultarAssociacoesConhecidasParaXml(cnpjEmit, codigoFornecedor) {
    cnpjEmit = normalizarCnpj(cnpjEmit);
    const historico = consultarHistoricoAssociacaoFornecedor(cnpjEmit, codigoFornecedor);
    const docFornecedor = listaFornecedoresSpData.find(f => (f.cnpjs || []).some(c => c.cnpj === cnpjEmit));
    const cnpjsConsiderados = cnpjsDaMesmaEntidadeFornecedor(cnpjEmit);

    const nfsRelacionadas = listaNfsProcessadas
        .filter(nf => cnpjsConsiderados.includes(nf.cnpjFornecedor) && (nf.itens || []).some(it => it.cProd === codigoFornecedor))
        .map(nf => ({ nf: nf.nf, serie: nf.serie || null, processadoEm: nf.processadoEm || null, cnpjFornecedor: nf.cnpjFornecedor }))
        .sort((a, b) => (b.processadoEm || '').localeCompare(a.processadoEm || ''));

    const porPossibilidade = {};
    historico.forEach(h => {
        const chavePossibilidade = `${h.codigoSmartCompras || '·'}::${h.spDataCodigo || '·'}`;
        if (!porPossibilidade[chavePossibilidade]) {
            porPossibilidade[chavePossibilidade] = {
                codigoSmartCompras: h.codigoSmartCompras,
                spDataCodigo: h.spDataCodigo,
                produtoNome: h.produtoNome,
                cnpjsQueConfirmaram: new Set(),
                ocorrencias: []
            };
        }
        const p = porPossibilidade[chavePossibilidade];
        p.cnpjsQueConfirmaram.add(h.cnpjFornecedor);
        p.ocorrencias.push({
            cnpjFornecedor: h.cnpjFornecedor,
            confirmadoEmSmartCompras: h.confirmadoEmSmartCompras,
            atualParaFornecedor: h.atualParaFornecedor,
            confirmadoEmSpData: h.confirmadoEmSpData,
            atualParaSpData: h.atualParaSpData,
            nfNumero: h.nfNumero
        });
    });

    const possibilidades = Object.values(porPossibilidade).map(p => {
        const ocorrenciasOrdenadas = p.ocorrencias.slice().sort((a, b) => {
            const dataA = [a.confirmadoEmSmartCompras, a.confirmadoEmSpData].filter(Boolean).sort().pop() || '';
            const dataB = [b.confirmadoEmSmartCompras, b.confirmadoEmSpData].filter(Boolean).sort().pop() || '';
            return dataB.localeCompare(dataA);
        });
        return {
            codigoSmartCompras: p.codigoSmartCompras,
            spDataCodigo: p.spDataCodigo,
            produtoNome: p.produtoNome,
            // "Vigente hoje" pra pelo menos um dos CNPJs considerados, nas
            // duas pontas — só informativo, o futuro Editor decide o que
            // fazer com isso, nunca é aplicado sozinho.
            atual: ocorrenciasOrdenadas.some(o => o.atualParaFornecedor && o.atualParaSpData),
            vezesConfirmada: ocorrenciasOrdenadas.length,
            primeiraConfirmacaoEm: ocorrenciasOrdenadas[ocorrenciasOrdenadas.length - 1]?.confirmadoEmSmartCompras || null,
            ultimaConfirmacaoEm: ocorrenciasOrdenadas[0]?.confirmadoEmSmartCompras || null,
            cnpjsQueConfirmaram: [...p.cnpjsQueConfirmaram],
            ocorrencias: ocorrenciasOrdenadas
        };
    }).sort((a, b) => (b.ultimaConfirmacaoEm || '').localeCompare(a.ultimaConfirmacaoEm || ''));

    return {
        cnpjConsultado: cnpjEmit,
        codigoFornecedor,
        fornecedorNome: docFornecedor ? (apelidoFornecedorDoc(docFornecedor).nome || docFornecedor.nomeReal) : null,
        cnpjsConsiderados,
        temAssociacaoConhecida: possibilidades.length > 0,
        possibilidades,
        nfsRelacionadas
    };
}

// Fase 9: aplica a sugestão de pedido (por evidência de valor) só quando o
// usuário confirma explicitamente — nunca automático, mesmo com um único
// candidato dentro da tolerância.
function confirmarPedidoSugeridoXml(pedido) {
    pedidoSelecionadoXml = pedido;
    pedidoOrigemXml = 'manual';
    pedidoSugestaoXmlInfo = null;
    renderAssociacaoCotacaoXml();
}

function selecionarPedidoAssociacaoXml(pedido) {
    pedidoSelecionadoXml = pedido || null;
    pedidoOrigemXml = pedido ? 'manual' : null;
    pedidoSugestaoXmlInfo = null;
    pedidosAdicionaisXml = pedidosAdicionaisXml.filter(p => p !== pedido);
    renderAssociacaoCotacaoXml();
}

// "Cotação adicional": pra quando a mesma NF traz itens de mais de um pedido
// (ex.: compra que juntou dois pedidos do SmartCompras). Fica só como
// EXTRA — a cotação principal (seletor de cima) continua sendo a única
// obrigatória.
// 2.96.13: a adicional tem escopo por produto — só os produtos desta NF
// marcados pra ela entram na conferência (quantidade e valores). Sem
// marcação explícita, o escopo é derivado: os produtos desta NF que estão
// naquela cotação.
function codigosEscopoAdicionalXml(pedido) {
    const cot = listaCotacoes.find(c => c.pedido === pedido);
    if (!cot) return [];
    const vistos = new Set(); const out = [];
    itensXmlDetectados.forEach(item => {
        if (item.semCotacao) return;
        const a = associacaoEfetivaXml(item);
        const codigo = a ? a.codigoSmartCompras : (item.tratamentoXml ? item.tratamentoXml.codigo : null);
        if (!codigo || vistos.has(codigo)) return;
        const ic = (cot.itens || []).find(x => x.codProduto === codigo);
        if (!ic) return;
        vistos.add(codigo);
        out.push({ codigo, nome: ic.nomeOficial || ic.descricao || item.xProd || codigo });
    });
    return out;
}
function escopoEfetivoAdicionalXml(pedido) {
    if (escopoAdicionalXml[pedido] !== undefined) return escopoAdicionalXml[pedido];
    return escopoPadraoAdicionalXml(pedido);
}
// 2.96.14: de qual cotação é este produto NESTA NF — pedido gravado na associação, senão a única cotação selecionada que tem o código, senão a principal. É o padrão do escopo da adicional e do pedidoItem.
function donoDoCodigoXml(codigo) {
    if (!codigo) return null;
    for (const item of itensXmlDetectados) {
        if (item.semCotacao) continue;
        const a = associacaoEfetivaXml(item);
        if (a && a.codigoSmartCompras === codigo && a.pedido) return a.pedido;
        if (!a && item.tratamentoXml && item.tratamentoXml.codigo === codigo && item.tratamentoXml.pedido) return item.tratamentoXml.pedido;
    }
    const donos = cotacoesSelecionadasXml().filter(p => {
        const c = listaCotacoes.find(cc => cc.pedido === p);
        return c && (c.itens || []).some(i => i.codProduto === codigo);
    });
    return donos.length === 1 ? donos[0] : (pedidoSelecionadoXml || null);
}
// 2.96.14: escopo padrão da adicional — só os produtos desta NF que são dela (pelo dono do código). Antes, o padrão era todos os produtos da NF que estão naquela cotação, o que cruzava com ela até produto do pedido principal.
function escopoPadraoAdicionalXml(pedido) {
    return codigosEscopoAdicionalXml(pedido).filter(x => donoDoCodigoXml(x.codigo) === pedido).map(x => x.codigo);
}
function alternarEscopoAdicionalXml(pedido, codigo) {
    const atual = escopoEfetivoAdicionalXml(pedido);
    escopoAdicionalXml[pedido] = atual.includes(codigo) ? atual.filter(c => c !== codigo) : [...atual, codigo];
    renderAssociacaoCotacaoXml(); // re-renderiza a aba e a conferência ao vivo (resumo + resultado)
    // 2.96.14: confirma na hora o que ficou valendo (a escolha vale já e é gravada junto quando a NF é salva).
    const esc = escopoAdicionalXml[pedido];
    toast(esc.length ? `✓ Pedido ${pedido}: na conferência entra só ${esc.join(', ')}.` : `✓ Pedido ${pedido}: nenhum produto marcado — não será cruzado com esta NF.`);
}
function adicionarCotacaoXml(pedido) {
    if (!pedido || pedido === pedidoSelecionadoXml || pedidosAdicionaisXml.includes(pedido)) return;
    pedidosAdicionaisXml.push(pedido);
    renderAssociacaoCotacaoXml();
}
// 2.96.1: o aviso "itens de 2 pedidos" só vale enquanto os 2 pedidos continuam escolhidos. Ao tirar um (no x), ele some junto.
function ajustarConflitoPedidoXml() {
    if (!conflitoPedidoXmlInfo) return;
    const escolhidos = [pedidoSelecionadoXml, ...pedidosAdicionaisXml].filter(Boolean);
    const restantes = conflitoPedidoXmlInfo.pedidos.filter(p => escolhidos.includes(p.pedido));
    conflitoPedidoXmlInfo = restantes.length >= 2 ? { ...conflitoPedidoXmlInfo, pedidos: restantes } : null;
}
function removerCotacaoAdicionalXml(pedido) {
    pedidosAdicionaisXml = pedidosAdicionaisXml.filter(p => p !== pedido);
    delete escopoAdicionalXml[pedido];
    ajustarConflitoPedidoXml();
    renderAssociacaoCotacaoXml();
}

function alternarFiltroItensXml(modo) {
    filtroItensXml = modo;
    renderAssociacaoCotacaoXml();
}

function abrirTratamentoXml(chave, tipo) { tratamentoBuscaAbertaXml = tratamentoBuscaAbertaXml[chave] === tipo ? {} : { [chave]: tipo }; renderAssociacaoCotacaoXml(); }
function definirTratamentoXml(chave, tipo, valor) {
    const item = itensXmlDetectados.find(i => chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, i.cProd) === chave); if (!item || !valor) return;
    const sep = String(valor).indexOf('::');
    const codigo = sep >= 0 ? valor.slice(sep + 2) : valor;
    let pedido = sep >= 0 ? valor.slice(0, sep) : null;
    if (!pedido) { const c = cotacoesSelecionadasXml().map(p => listaCotacoes.find(x => x.pedido === p)).find(x => x && (x.itens || []).some(i => i.codProduto === codigo)); pedido = c ? c.pedido : (pedidoSelecionadoXml || null); }
    item.tratamentoXml = tipo === 'devolver' ? { tipo: 'trocado', codigo, devolver: true, ...(pedido ? { pedido } : {}) } : { tipo, codigo, ...(pedido ? { pedido } : {}) };
    item.semCotacao = false;
    tratamentoBuscaAbertaXml = {}; associacaoFornecedorBuscaAberta.delete(chave);
    toast(tipo === 'devolver' ? '✓ Marcado como "será devolvido": não é associado e fica pendente de recolhimento no Controle de NFs.' : tipo === 'trocado' ? '✓ Marcado como produto trocado: a conferência vai registrar a ocorrência.' : '✓ Aceito como o item pedido só nesta NF (a associação não é gravada).');
    renderAssociacaoCotacaoXml();
}
function desfazerTratamentoXml(chave) {
    const item = itensXmlDetectados.find(i => chaveAssociacaoFornecedor(nfeInfoAtual.cnpjEmit, i.cProd) === chave); if (!item) return;
    delete item.tratamentoXml; tratamentoBuscaAbertaXml = {}; renderAssociacaoCotacaoXml();
}
// 2.17.3: associação errada do fornecedor pode ser removida aqui mesmo (antes só dava para trocar por outra)
function removerAssociacaoFornecedorXml(chave) {
    if (!bancoAssociacoesFornecedor[chave]) return;
    showConfirmModal({ title: 'Remover associação', message: 'Remover a associação deste código do fornecedor com o item da cotação? Ela vale para as próximas NFs desse fornecedor; depois o item fica "Não associado".', confirmText: 'Remover', confirmClass: 'warning',
        onConfirm: async () => { try { await associacoesFornecedorCollection.doc(chave).delete(); delete bancoAssociacoesFornecedor[chave]; toast('✓ Associação removida.'); renderAssociacaoCotacaoXml(); } catch (e) { console.error(e); toast('✕ Erro ao remover a associação.'); } } });
}
function alternarJaAssociadosXml() { mostrarJaAssociadosXml = !mostrarJaAssociadosXml; renderAssociacaoCotacaoXml(); }
function alternarOutrosFornecedoresXml() {
    mostrarOutrosFornecedoresXml = !mostrarOutrosFornecedoresXml;
    renderAssociacaoCotacaoXml();
}

// Busca textual dentro do seletor de item da cotação (código SmartCompras ou
// nome/parte do nome) — determinística, sem fuzzy match: só esconde/mostra
// as opções via correspondência de substring no texto já renderizado
// (código, nome, fabricante, embalagem, quantidade já estão nesse texto).
function toggleCorrecaoAssociacaoFornecedor(chave) {
    if (associacaoFornecedorBuscaAberta.has(chave)) associacaoFornecedorBuscaAberta.delete(chave);
    else associacaoFornecedorBuscaAberta.add(chave);
    renderAssociacaoCotacaoXml();
}

// 2.96.28: a descrição que veio do SmartCompras (a "observação original" do item) fica visível quando o app mostra o nome oficial no lugar dela.
// Antes ela sumia assim que o item tinha nome oficial, e ficava difícil conferir qual item do SmartCompras era.
function descricaoOriginalScTexto(it) {
    if (!it || !it.nomeOficial || !it.descricao) return '';
    const n = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
    return n(it.nomeOficial) === n(it.descricao) ? '' : 'SmartCompras: ' + it.descricao;
}
function descricaoOriginalScHTML(it) {
    const t = descricaoOriginalScTexto(it);
    return t ? `<div class="xml-item-meta xml-desc-sc">Descrição original no SmartCompras: <strong>${escRel(it.descricao)}</strong></div>` : '';
}
// 2.96.52: itens do mesmo fornecedor da NF vêm primeiro na lista de associação; os de outros fornecedores ficam depois (ordem original mantida dentro de cada grupo). // leandromendonssa
function ordenarItensPorFornecedorDaNf(itens, doFornecedor) {
    if (!doFornecedor || !doFornecedor.length) return itens;
    const set = new Set(doFornecedor);
    return itens.filter(i => set.has(i)).concat(itens.filter(i => !set.has(i)));
}
// 2.96.87: SUGESTÃO (nunca associa sozinha) para completar a quantidade que falta: o fornecedor mandou o mesmo produto em duas linhas/marcas
// (Quality 36221: BE CARE 195 já associada ao item 402 + TKL 90 sem associação = 285 do pedido). A linha sem associação é parecida (mesmas medidas,
// maioria das palavras) com uma linha JÁ associada da mesma NF, e a soma das linhas não passa da quantidade do item da cotação. // leandromendonssa
function sugestoesLinhaAdicionalXml(item, idx, itensCotacao) {
    try {
        if (!item || item.semCotacao || item.tratamentoXml || associacaoEfetivaXml(item)) return [];
        const alvo = tokensNomeParaSugestao(item.xProd); if (alvo.length < 2) return [];
        const qtdDe = it => (Number(it.qComOriginal) || 0) * (Number(it.fator) || 1);
        const porCodigo = new Map();
        itensXmlDetectados.forEach((o, k) => {
            if (k === idx || o.semCotacao || (o.tratamentoXml && o.tratamentoXml.tipo !== 'aceito')) return;
            const a = associacaoEfetivaXml(o); if (!a) return;
            const chave = (a.pedido || '') + '::' + a.codigoSmartCompras;
            if (!porCodigo.has(chave)) porCodigo.set(chave, { a, linhas: [] });
            porCodigo.get(chave).linhas.push(o);
        });
        const saida = [];
        porCodigo.forEach(({ a, linhas }) => {
            const cot = (itensCotacao || []).find(c => c.codProduto === a.codigoSmartCompras && (!a.pedido || !c._pedido || c._pedido === a.pedido));
            const qCot = cot ? Number(cot.quantidade) : NaN; if (!Number.isFinite(qCot) || qCot <= 0) return;
            const parecida = linhas.some(o => {
                const t = tokensNomeParaSugestao(o.xProd), conj = new Set(t);
                const medAlvo = alvo.filter(x => /\d/.test(x)), medO = t.filter(x => /\d/.test(x));
                const medidasOk = medAlvo.every(m => conj.has(m)) || medO.every(m => new Set(alvo).has(m));
                const comuns = alvo.filter(x => conj.has(x)).length;
                return medidasOk && comuns / Math.min(alvo.length, t.length) >= 0.6;
            });
            if (!parecida) return;
            const jaTem = linhas.reduce((s, o) => s + qtdDe(o), 0), soma = jaTem + qtdDe(item);
            if (!(soma <= qCot * 1.0005)) return;
            const fmt = n => String(Math.round(n * 1000) / 1000).replace('.', ',');
            saida.push({ it: cot, texto: `${fmt(jaTem)} + ${fmt(qtdDe(item))} = ${fmt(soma)} de ${fmt(qCot)}` });
        });
        return saida;
    } catch (e) { return []; }
}
function renderAssociacaoCotacaoXml() {
    const container = document.getElementById('xml-associacao-container');
    const seletorPedido = document.getElementById('xml-associacao-pedido');
    const captionEl = document.getElementById('xml-pedido-caption');
    if (!container || !seletorPedido || !nfeInfoAtual) return;
    ajustarConflitoPedidoXml();

    // O CNPJ da NF pode ser diferente do CNPJ cadastrado na cotação (CDs/
    // filiais do mesmo fornecedor) — por isso o seletor sempre lista TODAS
    // as cotações, nunca só as que têm esse CNPJ. O CNPJ ainda serve como
    // sinal pra pré-selecionar automaticamente (só quando é o único jeito
    // determinístico de decidir, ver processarXmlTexto), mas nunca como
    // filtro que esconde opções — a seleção manual precisa continuar
    // sempre disponível.
    const pedidosOrdenados = ordenarCotacoes(listaCotacoes);
    seletorPedido.innerHTML = '<option value="">Selecione o pedido/cotação...</option>' +
        pedidosOrdenados.map(c => `<option value="${c.pedido}" ${pedidoSelecionadoXml === c.pedido ? 'selected' : ''}>${c.pedido}${c.origem ? ' — ' + c.origem : ''}</option>`).join('');

    const avisoSemCotacoesHTML = pedidosOrdenados.length === 0
        ? '<div class="central-item-vazio">Nenhuma cotação cadastrada ainda. Cadastre a cotação correspondente pra associar os itens, ou marque "Esta NF não possui cotação do SmartCompras".</div>' : '';

    const chkSemCotacao = document.getElementById('xml-sem-cotacao-nf');
    if (chkSemCotacao) chkSemCotacao.checked = semCotacaoNfXml;
    seletorPedido.disabled = semCotacaoNfXml;

    const cotacaoAtual = listaCotacoes.find(c => c.pedido === pedidoSelecionadoXml);
    // 2.96.0: avisa quando a cotação escolhida muda com a tela aberta (os itens já foram reconferidos com ela).
    if (cotacaoAtual) { window.__cotVistaXml = window.__cotVistaXml || {}; const vistoAntes = window.__cotVistaXml[cotacaoAtual.pedido], agoraCot = cotacaoAtual.atualizadoEm || ''; if (vistoAntes !== undefined && vistoAntes !== agoraCot) toast('✓ Cotação ' + cotacaoAtual.pedido + ' atualizada — itens reconferidos.'); window.__cotVistaXml[cotacaoAtual.pedido] = agoraCot; }
    const cotacoesAdicionaisObjs = pedidosAdicionaisXml.map(p => listaCotacoes.find(c => c.pedido === p)).filter(Boolean);
    const multiPedido = cotacoesAdicionaisObjs.length > 0;

    // Destino (Santa Casa/CTI): só é pedido quando há item sem cotação e não
    // existe cotação com Origem pra dar o destino.
    const destinoBox = document.getElementById('xml-destino-sem-cotacao');
    if (destinoBox) {
        const precisaDestino = itensXmlDetectados.some(i => i.semCotacao) && !(cotacaoAtual && cotacaoAtual.origem);
        destinoBox.style.display = precisaDestino ? 'block' : 'none';
        const selDestino = document.getElementById('xml-destino-sem-cotacao-select');
        if (selDestino) selDestino.value = destinoSemCotacaoXml;
    }

    // "+ Adicionar cotação": pra NF com itens de mais de um pedido. Fica
    // escondido quando não há cotação sem ser a principal pra adicionar.
    const addBox = document.getElementById('xml-cotacao-adicional-box');
    if (addBox) {
        addBox.style.display = semCotacaoNfXml ? 'none' : 'block';
        const chipsHTML = cotacoesAdicionaisObjs.map(c => `<span class="action-chip">${escRel(c.pedido)}${c.origem ? ' — ' + escRel(c.origem) : ''}<button type="button" class="divergencia-del" onclick="removerCotacaoAdicionalXml('${escRel(c.pedido)}')" aria-label="Remover cotação ${escRel(c.pedido)}"><i class="fa-solid fa-xmark"></i></button></span>`).join(' ');
        const disponiveis = pedidosOrdenados.filter(c => c.pedido !== pedidoSelecionadoXml && !pedidosAdicionaisXml.includes(c.pedido));
        const selHTML = `<select class="form-field" id="xml-cotacao-adicional-select" ${disponiveis.length ? '' : 'disabled'}>
            <option value="">${disponiveis.length ? 'Selecione a cotação adicional...' : 'Nenhuma outra cotação cadastrada'}</option>
            ${disponiveis.map(c => `<option value="${escRel(c.pedido)}">${escRel(c.pedido)}${c.origem ? ' — ' + escRel(c.origem) : ''}</option>`).join('')}
        </select> <button type="button" class="central-status-toggle" ${disponiveis.length ? '' : 'disabled'} onclick="adicionarCotacaoXml(document.getElementById('xml-cotacao-adicional-select').value)">+ Adicionar cotação</button>`;
        addBox.innerHTML = (chipsHTML ? `<div class="mt-2">${chipsHTML}</div>` : '') + `<div class="mt-3 cotacao-adicional-linha">${selHTML}</div>` + escopoAdicionalHTML();
    }

    // Não filtra por CNPJ aqui: depois que o usuário escolheu a cotação, ele
    // já resolveu a ambiguidade — mostrar só os itens do fornecedor "certo"
    // por CNPJ esconderia justamente os casos de CD/filial que motivaram
    // essa correção. Cada opção mostra o fornecedor pra escolha ficar clara.
    // Com mais de uma cotação (NF de dois pedidos), os itens de cada uma
    // carregam o próprio pedido (_pedido/_cotacao) pra achar o fornecedor
    // certo e pra montar um valor de opção sem ambiguidade quando o mesmo
    // código do SmartCompras existir em pedidos diferentes.
    const itensDaCotacao = [
        ...(cotacaoAtual ? (cotacaoAtual.itens || []).map(it => ({ ...it, _pedido: cotacaoAtual.pedido, _cotacao: cotacaoAtual })) : []),
        ...cotacoesAdicionaisObjs.flatMap(c => (c.itens || []).map(it => ({ ...it, _pedido: c.pedido, _cotacao: c })))
    ];

    // Uma única exibição do pedido escolhido: o valor já está no <select>
    // acima, então aqui só a legenda com como foi definido (item 6/7 desta
    // rodada — antes o pedido aparecia duas vezes na tela).
    if (captionEl) {
        if (!cotacaoAtual) {
            captionEl.textContent = '';
        } else {
            const origemTexto = pedidoOrigemXml === 'automatico' ? '✓ identificado automaticamente' : pedidoOrigemXml === 'manual' ? 'selecionado manualmente' : '';
            captionEl.textContent = [origemTexto, cotacaoAtual.origem ? `Destino: ${cotacaoAtual.origem}` : '', `${(cotacaoAtual.fornecedores || []).length} fornecedor(es)`].filter(Boolean).join(' · ');
        }
    }

    // Aviso de conflito de pedido: itens já associados apontam pra pedidos
    // diferentes — nunca escolhe sozinho, só avisa.
    // Já usado como cotação principal + adicional(is) automaticamente (ver
    // processarXmlTexto) — aqui é só o aviso do porquê, nunca uma pendência.
    const conflitoHTML = conflitoPedidoXmlInfo ? `<div class="xml-item-linha">
        <span>✓ <strong>Itens desta NF pertencem a ${conflitoPedidoXmlInfo.pedidos.length} pedidos</strong> (pelas associações já confirmadas) — todos adicionados abaixo:<br>${conflitoPedidoXmlInfo.pedidos.map(p => `Pedido ${escRel(p.pedido)}: ${p.itens.map(escRel).join(', ')}`).join('<br>')}<br>Pra usar só um, remova o(s) outro(s) na lista de cotações adicionais acima.</span>
    </div>` : '';

    // Fase 9: sugestão de pedido quando o CNPJ bate com mais de uma cotação
    // e o valor total da NF é compatível com uma (ou mais) delas — nunca
    // decide sozinho, sempre pede confirmação explícita.
    const sugestaoPedidoHTML = pedidoSugestaoXmlInfo ? `<div class="xml-item-linha pendente">
        <span>💡 <strong>Pedido ainda não identificado — CNPJ do fornecedor bate com mais de uma cotação.</strong> Sugestão por valor compatível (NF: R$ ${formatValorBR(pedidoSugestaoXmlInfo.valorNf)}):</span>
        ${pedidoSugestaoXmlInfo.candidatos.map(c => `<div class="xml-item-acao" style="margin-top:4px;">
            <button type="button" class="central-status-toggle" onclick="confirmarPedidoSugeridoXml('${escRel(c.pedido)}')">Confirmar Pedido ${escRel(c.pedido)}</button>
            <span class="xml-item-meta">cotado R$ ${formatValorBR(c.valorCotado)} (diferença ${(c.diffPercentual * 100).toFixed(1)}%)</span>
        </div>`).join('')}
    </div>` : '';

    // Cada item carrega seu índice original (pra atualizarFatorXml/
    // atualizarCProdXml, que dependem da posição real em itensXmlDetectados)
    // e seu status já calculado uma vez — reaproveitado tanto pro filtro
    // quanto pro resumo.
    if (typeof aplicarVigentesPadraoXml === 'function') aplicarVigentesPadraoXml();   // 2.96.70: já preenche o código vigente ao carregar
    const itensComStatus = itensXmlDetectados.map((item, idx) => ({ item, idx, status: statusItemXml(item) }));
    const totalPendentes = itensComStatus.filter(x => !x.status.pronto).length;

    // Filtro "somente pendências" (item 5 desta rodada): só aparece quando
    // existe pendência — não faz sentido oferecer o filtro numa NF 100%
    // pronta. Nunca altera itensXmlDetectados, só o que é renderizado.
    const filtroHTML = totalPendentes > 0 ? `<div class="xml-filtro-toggle">
        <button type="button" class="xml-filtro-btn ${filtroItensXml === 'pendencias' ? 'active' : ''}" onclick="alternarFiltroItensXml('pendencias')">Somente pendências (${totalPendentes})</button>
        <button type="button" class="xml-filtro-btn ${filtroItensXml === 'todos' ? 'active' : ''}" onclick="alternarFiltroItensXml('todos')">Todos os itens (${itensComStatus.length})</button>
    </div>` : '';

    const itensParaExibir = (totalPendentes > 0 && filtroItensXml === 'pendencias')
        ? itensComStatus.filter(x => !x.status.pronto)
        : itensComStatus;
    // Fase 33: a cada NF nova, abre sozinho o primeiro item com pendência (se houver); depois vale o que o usuário abrir/fechar.
    if (itemXmlNfInicializada !== nfeInfoAtual) {
        itemXmlNfInicializada = nfeInfoAtual;
        itensXmlAbertos = new Set(itensComStatus.filter(x => !x.status.pronto).map(x => x.idx)); // Fase 36: todo item com pendência já abre, pra preencher direto
    }

    // Prioriza os itens do fornecedor identificado por CNPJ (item 2/3 desta
    // rodada) — só como ORDEM/FILTRO PADRÃO da lista de seleção, nunca
    // escondendo definitivamente: o botão "mostrar outros fornecedores"
    // sempre revela o restante. Se a cotação não tiver nenhum item desse
    // fornecedor, mostra todos direto (não faz sentido restringir a zero).
    const validacaoFornecedorXml = validarFornecedorSpData(nfeInfoAtual.cnpjEmit);
    const cnpjsFornecedorIdentificado = validacaoFornecedorXml.encontrado
        ? [nfeInfoAtual.cnpjEmit, ...validacaoFornecedorXml.cnpjsRelacionados]
        : [nfeInfoAtual.cnpjEmit];
    const itensDoFornecedorIdentificado = itensDaCotacao.filter(it => cnpjEmLista(cnpjsFornecedorIdentificado, it.cnpjFornecedor) || mesmaRaizCnpj(nfeInfoAtual.cnpjEmit, it.cnpjFornecedor));
    const restringeFornecedor = itensDoFornecedorIdentificado.length > 0 && itensDoFornecedorIdentificado.length < itensDaCotacao.length;
    const itensParaOpcoes = (restringeFornecedor && !mostrarOutrosFornecedoresXml) ? itensDoFornecedorIdentificado : itensDaCotacao;

    // 2.17.0: item da cotação já associado a OUTRO item desta NF não aparece de novo (evita confundir). Os já usados ficam atrás do botão
    // "Ver outros itens desse fornecedor": o fornecedor pode mandar o mesmo produto em dois códigos/marcas/validades.
    const usoPorItem = new Map(); // chave "pedido::codigo" ou "codigo" -> Set de idx que a usam
    itensComStatus.forEach(x => { const a = x.status && x.status.associacao; if (!a || !a.codigoSmartCompras) return; [String(a.codigoSmartCompras), `${a.pedido || ''}::${a.codigoSmartCompras}`].forEach(k => { if (!usoPorItem.has(k)) usoPorItem.set(k, new Set()); usoPorItem.get(k).add(x.idx); }); });
    const jaUsadoPorOutro = (it, idxAtual) => { const k = multiPedido ? `${it._pedido}::${it.codProduto}` : String(it.codProduto); const u = usoPorItem.get(k) || usoPorItem.get(String(it.codProduto)); return !!(u && [...u].some(i => i !== idxAtual)); };
    const totalJaUsados = itensParaOpcoes.filter(it => jaUsadoPorOutro(it, -1)).length;

    const linhasItens = itensParaExibir.map(({ item, idx, status }) => {
        const itensLinha = mostrarJaAssociadosXml ? itensParaOpcoes : itensParaOpcoes.filter(it => !jaUsadoPorOutro(it, idx));
        const buscaAberta = associacaoFornecedorBuscaAberta.has(status.chave);
        let cotacaoSpDataHTML, acaoHTML = '', assocHTML = '';   // 2.96.28: assocHTML = botão de associar/corrigir a cotação, que agora fica dentro da seção "Cotação e SP Data"

        if (item.semCotacao) {
            const spDataDiretoHTML = renderAssociacaoSpDataWidget({ codProduto: status.chaveDireta, nomeOficial: item.xProd }, 'nf-' + status.chave);
            const foraHTML = item.foraCotacao ? `<div class="xml-item-meta" style="margin:6px 0"><strong>Fora da cotação</strong> — veio na NF mas não constava no pedido. Não é associado a nenhum item da cotação.</div><input type="text" class="form-field" style="margin:4px 0 8px" placeholder="Justificativa (ex.: veio sem pedido, não sei no lugar de qual)" value="${escRel(item.justificativaForaCotacao || '')}" onclick="event.stopPropagation()" oninput="itensXmlDetectados[${idx}].justificativaForaCotacao = this.value">` : '';
            cotacaoSpDataHTML = `${item.foraCotacao ? '' : (item.cotacaoExterna ? '<strong>Cotação externa</strong> (fora do SmartCompras) — conta como C/C.' : 'Sem cotação do SmartCompras (compra direta).')}${foraHTML}${spDataDiretoHTML}`;
            // 2.96.13: produto sem cotação nenhuma — dá pra registrar a divergência "Cotação pendente" direto daqui (tipo avulso, sem pedido obrigatório).
            acaoHTML = item.foraCotacao ? `<button type="button" class="central-status-toggle" onclick="registrarDivergenciaForaCotacaoXml(${idx})">Registrar divergência</button>` + (semCotacaoNfXml ? '' : `<button type="button" class="central-status-toggle" onclick="marcarItemSemCotacaoXml('${status.chave}', false)">Voltar a associar à cotação</button>`) : (item.cotacaoExterna ? `<button type="button" class="central-status-toggle" onclick="alternarCotacaoExternaXml(${idx})">Tirar cotação externa</button>` : `<button type="button" class="central-status-toggle" onclick="alternarCotacaoExternaXml(${idx})">Cotação externa</button><button type="button" class="central-status-toggle" onclick="registrarDivergenciaSemCotacaoXml(${idx})">Registrar divergência</button>`) + (semCotacaoNfXml ? '' : `<button type="button" class="central-status-toggle" onclick="marcarItemSemCotacaoXml('${status.chave}', false)">Voltar a associar à cotação</button>`);
        } else if (!cotacaoAtual && !status.associacao) {
            cotacaoSpDataHTML = 'Selecione o pedido acima pra associar este item à cotação (ou marque "Esta NF não possui cotação do SmartCompras").';
        } else {
            const opcoesSeletor = [{ valor: SEM_COTACAO_VALOR, titulo: 'Sem cotação do SmartCompras (compra direta)', especial: true }, { valor: FORA_COTACAO_VALOR, titulo: 'Veio fora da cotação (não constava no pedido)', especial: true }, { valor: COTACAO_EXTERNA_VALOR, titulo: 'Cotação externa (fora do SmartCompras)', especial: true }].concat(ordenarItensPorFornecedorDaNf(itensLinha, itensDoFornecedorIdentificado).map(it => {
                const cotItem = it._cotacao || cotacaoAtual;
                const fornecedorIt = (cotItem.fornecedores || []).find(f => mesmoCnpj(f.cnpj, it.cnpjFornecedor));
                const nomeForn = fornecedorIt ? nomeExibicaoFornecedor(fornecedorIt.razaoSocial, fornecedorIt.cnpj) : (it.cnpjFornecedor || 'fornecedor não identificado');
                const detalhes = [it.fabricante && it.fabricante !== '---' ? it.fabricante : '', it.embalagem || '', it.quantidade ? `Qtd ${it.quantidade}` : ''].filter(Boolean).join(' · ');
                // Valor da opção: só carrega o pedido quando há mais de uma cotação selecionada (evita ambiguidade).
                const valorOpcao = multiPedido ? `${it._pedido}::${it.codProduto}` : it.codProduto;
                const rotuloPedido = multiPedido ? `[Pedido ${it._pedido}] ` : '';
                // 2.96.52: a sugestão mostra de quem é o item e o preço cotado, e avisa quando o item é de OUTRO fornecedor que não o da NF
                const ehDoForn = itensDoFornecedorIdentificado.includes(it);
                const precoCot = numeroFlexivel(it.precoUnitario);
                const marcaForn = restringeFornecedor && !ehDoForn ? `⚠ outro fornecedor: ${nomeForn}` : nomeForn;
                return { valor: valorOpcao, titulo: `${rotuloPedido}${it.codProduto} — ${it.nomeOficial || it.descricao || 'sem nome'}`, sub: [marcaForn, precoCot !== null && precoCot > 0 ? 'cotado R$ ' + formatarValorMonetarioBR(precoCot) : '', detalhes, descricaoOriginalScTexto(it)].filter(Boolean).join(' · ') };
            }));
            // 2.1.2: seletor único (busca + lista no mesmo campo), igual ao do Editor da NF
            const buscaHTML = `<div class="central-spdata-busca" onclick="event.stopPropagation()">
                ${htmlSeletorBusca('assoc-' + status.chave, {
                    placeholder: 'Buscar item da cotação por código ou nome…', opcoes: opcoesSeletor,
                    // 2.1.3: sugestões pelo nome do item do XML no topo da lista (mesma regra dos botões "Usar:")
                    sugestoes: () => { const r = item.xProd ? sugestoesItemCotacao(item.xProd, itensLinha) : { itens: [], aproximado: false }; const vs = new Set(r.itens.map(x => String(multiPedido ? `${x._pedido}::${x.codProduto}` : x.codProduto))); return opcoesSeletor.filter(o => vs.has(String(o.valor))).map(o => r.aproximado ? { ...o, grupo: 'Parecidos pelo nome — confira' } : o); },
                    aoEscolher: valor => confirmarSelecaoAssociacaoFornecedor(status.chave, valor) })}
                ${totalJaUsados ? `<button type="button" class="central-status-toggle" onclick="alternarJaAssociadosXml()">${mostrarJaAssociadosXml ? 'Esconder itens já associados' : 'Ver outros itens desse fornecedor (' + totalJaUsados + ' já associado' + (totalJaUsados === 1 ? '' : 's') + ')'}</button>` : ''}
                ${restringeFornecedor ? `<button type="button" class="central-status-toggle" onclick="alternarOutrosFornecedoresXml()">${mostrarOutrosFornecedoresXml ? 'Mostrar só do fornecedor identificado' : 'Mostrar itens de outros fornecedores'}</button>` : ''}
            </div>`;

            const tratX = item.tratamentoXml || null;
            const itemPedidoX = tratX ? (() => { for (const c of listaCotacoes) { const a = (c.itens || []).find(i => i.codProduto === tratX.codigo && (!tratX.pedido || c.pedido === tratX.pedido)); if (a) return { it: a, c }; } return null; })() : null;
            const nomePedidoX = tratX ? ((itemPedidoX && (itemPedidoX.it.nomeOficial || itemPedidoX.it.descricao)) || tratX.codigo) : '';
            if (tratX && tratX.tipo === 'trocado') {
                // 2.17.3: veio outro produto no lugar do pedido — não associa a nenhum código; o SP Data é do produto que de fato veio
                cotacaoSpDataHTML = `<strong>${tratX.devolver ? 'Será devolvido.' : 'Produto trocado.'}</strong>${tratX.devolver ? ' Não conta como recebido e fica pendente de recolhimento no Controle de NFs.' : ''} O pedido era <strong>${escRel(nomePedidoX)}</strong>${itemPedidoX ? ` (pedido ${escRel(itemPedidoX.c.pedido)})` : ''}; a conferência registra "Solicitamos ${escRel(nomePedidoX)}, porém foi faturado ${escRel(item.xProd)}" como ocorrência. Nada é gravado na associação do fornecedor.${renderAssociacaoSpDataWidget({ codProduto: status.chaveDireta, nomeOficial: item.xProd }, 'nf-' + status.chave)}`;
            } else if (status.associacao) {
                // Fornecedor da cotação correspondente: SEMPRE derivado do item já
                // associado (cnpjFornecedor do próprio item na cotação) — nenhuma
                // associação/coleção nova, só leitura do que já existe. Busca em
                // TODAS as cotações (não só a selecionada): uma NF pode legitimamente
                // ter itens de pedidos diferentes (ver conflitoPedidoXmlInfo acima) —
                // achar o item numa cotação diferente da selecionada não é erro, só
                // precisa dizer isso claramente em vez de "não encontrado".
                // A própria associação pode carregar o pedido (gravado quando havia
                // mais de uma cotação selecionada) — usa ele pra achar a cotação certa
                // sem ambiguidade quando o mesmo código existe em pedidos diferentes.
                let cotacaoDoItem = status.associacao.pedido ? listaCotacoes.find(c => c.pedido === status.associacao.pedido) : cotacaoAtual;
                let itemCotacao = cotacaoDoItem ? (cotacaoDoItem.itens || []).find(it => it.codProduto === status.associacao.codigoSmartCompras) : null;
                if (!itemCotacao) {
                    for (const c of listaCotacoes) {
                        const achado = (c.itens || []).find(it => it.codProduto === status.associacao.codigoSmartCompras);
                        if (achado) { itemCotacao = achado; cotacaoDoItem = c; break; }
                    }
                }
                const pedidoDiferente = itemCotacao && cotacaoDoItem && !cotacoesSelecionadasXml().includes(cotacaoDoItem.pedido);
                const nomeItem = itemCotacao
                    ? (itemCotacao.nomeOficial || itemCotacao.descricao || status.associacao.codigoSmartCompras)
                    : `${status.associacao.codigoSmartCompras} (item não encontrado em nenhuma cotação cadastrada)`;
                const fornecedorCotacao = itemCotacao && cotacaoDoItem ? (cotacaoDoItem.fornecedores || []).find(f => mesmoCnpj(f.cnpj, itemCotacao.cnpjFornecedor)) : null;
                const nomeFornecedorCotacao = fornecedorCotacao ? nomeExibicaoFornecedor(fornecedorCotacao.razaoSocial, fornecedorCotacao.cnpj) : '';

                // SP Data direto na Entrada de NF (sem sair pra Cotações): reaproveita
                // o mesmo widget/associação já usados na Central do Pedido —
                // codigoSmartCompras → associacoesSpData, nenhuma estrutura nova.
                const spDataWidgetHTML = renderAssociacaoSpDataWidget(
                    { codProduto: status.associacao.codigoSmartCompras, nomeOficial: itemCotacao ? itemCotacao.nomeOficial : null },
                    'nf-' + status.chave
                );

                cotacaoSpDataHTML = `${tratX && tratX.tipo === 'aceito' ? '<strong>Aceito como o item pedido, só nesta NF</strong> (a associação do fornecedor não é gravada).<br>' : ''}Cotação: ${nomeItem}${nomeFornecedorCotacao ? ` (${nomeFornecedorCotacao})` : ''}${pedidoDiferente ? ` <em style="color:var(--text-light);">(pedido ${cotacaoDoItem.pedido}, diferente do selecionado)</em>` : ''}${descricaoOriginalScHTML(itemCotacao)}${spDataWidgetHTML}`;
            } else {
                // Sugestão automática pelo nome do produto (o mesmo princípio já
                // usado pra sugerir o SP Data, ver buscarSugestoesSpData): o
                // texto do XML (xProd) quase sempre já traz o princípio ativo,
                // então dá pra sugerir direto, sem abrir a lista — só quando o
                // nome bate com folga (todas as palavras), nunca por
                // aproximação/edição de texto. Continua sendo uma SUGESTÃO: o
                // usuário confirma com um toque, ou ignora e busca manualmente.
                const sugestoesCotacao = item.xProd ? buscarSugestoesCotacao(item.xProd, itensParaOpcoes) : [];
                if (sugestoesCotacao.length > 0 && sugestoesCotacao.length <= 4) {
                    const sugestoesHTML = sugestoesCotacao.map(it => {
                        const cotItem = it._cotacao || cotacaoAtual;
                        const fornecedorIt = (cotItem.fornecedores || []).find(f => mesmoCnpj(f.cnpj, it.cnpjFornecedor));
                        const nomeForn = fornecedorIt ? nomeExibicaoFornecedor(fornecedorIt.razaoSocial, fornecedorIt.cnpj) : '';
                        const valorOpcao = multiPedido ? `${it._pedido}::${it.codProduto}` : it.codProduto;
                        return `<button type="button" class="central-status-toggle" onclick="event.stopPropagation(); confirmarSelecaoDireta('${status.chave}', '${escRel(valorOpcao)}')">Usar: ${it.codProduto} — ${escRel(it.nomeOficial || it.descricao)}${nomeForn ? ` (${escRel(nomeForn)})` : ''}</button>`;
                    }).join('');
                    cotacaoSpDataHTML = `Não associado à cotação. Sugestão pelo nome:<div class="xml-item-acao" style="margin-top:4px;">${sugestoesHTML}</div>`;
                } else {
                    cotacaoSpDataHTML = 'Não associado à cotação.';
                }
                // 2.96.87: mesma mercadoria em outra marca/linha da MESMA NF: sugere o item da cotação já associado, se a soma completar a quantidade
                const sugAdic = sugestoesLinhaAdicionalXml(item, idx, itensParaOpcoes);
                if (sugAdic.length) {
                    cotacaoSpDataHTML += `<div class="xml-item-meta" style="margin-top:6px">Mesmo produto em outra linha da NF — completa a quantidade de um item já associado:</div><div class="xml-item-acao" style="margin-top:4px;">${sugAdic.map(sg => `<button type="button" class="central-status-toggle" onclick="event.stopPropagation(); confirmarSelecaoDireta('${status.chave}', '${escRel(multiPedido ? sg.it._pedido + '::' + sg.it.codProduto : sg.it.codProduto)}')">Usar: ${escRel(sg.it.codProduto)} — ${escRel(sg.it.nomeOficial || sg.it.descricao)} · ${escRel(sg.texto)}</button>`).join('')}</div>`;
                }
            }

            const abertoTrat = tratamentoBuscaAbertaXml[status.chave] || null;
            const opcoesPedimos = itensParaOpcoes.map(it => { const cotItem = it._cotacao || cotacaoAtual; const fIt = (cotItem.fornecedores || []).find(f => mesmoCnpj(f.cnpj, it.cnpjFornecedor)); return { valor: multiPedido ? `${it._pedido}::${it.codProduto}` : it.codProduto, titulo: `${multiPedido ? `[Pedido ${it._pedido}] ` : ''}${it.codProduto} — ${it.nomeOficial || it.descricao || 'sem nome'}`, sub: [fIt ? nomeExibicaoFornecedor(fIt.razaoSocial, fIt.cnpj) : '', it.quantidade ? `Qtd ${it.quantidade}` : ''].filter(Boolean).join(' · ') }; });
            const buscaTratHTML = abertoTrat ? `<div class="central-spdata-busca" onclick="event.stopPropagation()"><div class="xml-item-meta">${(abertoTrat === 'trocado' || abertoTrat === 'devolver') ? 'Qual item da cotação era o pedido (e veio outro no lugar)?' : 'Para qual item da cotação este produto vale (exceção só desta NF)?'}</div>
                ${htmlSeletorBusca('trat-' + status.chave, { placeholder: 'Buscar item da cotação por código ou nome…', opcoes: opcoesPedimos, aoEscolher: valor => definirTratamentoXml(status.chave, abertoTrat, valor) })}</div>` : '';
            const botoesTrat = tratX
                ? `<button type="button" class="central-status-toggle" onclick="event.stopPropagation(); desfazerTratamentoXml('${status.chave}')">Desfazer ${tratX.devolver ? 'devolução' : tratX.tipo === 'trocado' ? 'produto trocado' : 'exceção'}</button>`
                : `${(bancoAssociacoesFornecedor[status.chave]) ? `<button type="button" class="central-status-toggle" onclick="event.stopPropagation(); removerAssociacaoFornecedorXml('${status.chave}')">Remover associação</button>` : ''}
                   <button type="button" class="central-status-toggle" onclick="event.stopPropagation(); abrirTratamentoXml('${status.chave}', 'trocado')">${abertoTrat === 'trocado' ? 'Cancelar' : 'Veio produto trocado'}</button>
                   <button type="button" class="central-status-toggle" onclick="event.stopPropagation(); abrirTratamentoXml('${status.chave}', 'aceito')">${abertoTrat === 'aceito' ? 'Cancelar' : 'Aceito como outro produto'}</button>
                   <button type="button" class="central-status-toggle" style="color:var(--warning-text)" onclick="event.stopPropagation(); abrirTratamentoXml('${status.chave}', 'devolver')">${abertoTrat === 'devolver' ? 'Cancelar' : 'Será devolvido'}</button>`;
            assocHTML = tratX ? '' : `<button type="button" class="central-status-toggle" onclick="toggleCorrecaoAssociacaoFornecedor('${status.chave}')">${buscaAberta ? 'Cancelar' : (status.associacao ? 'Corrigir cotação' : 'Associar à cotação')}</button>${buscaAberta ? buscaHTML : ''}`;
            acaoHTML = `<div class="xml-item-acao">${botoesTrat}</div>${buscaTratHTML}`;
        }

        // Item unificado: produto + código do fornecedor + conversão (fator/
        // quantidade) + cotação/SP Data + estado, tudo num único bloco — não
        // precisa mais comparar duas listas separadas pra entender um item.
        const codigoSaidaDiferente = item.cProdNovo && item.cProdNovo !== item.cProd;
        const recursoHTML = htmlRecursoItemXml(item, idx, status);
        // Fase 33: cabeçalho sempre visível (nome · cód · quantidade · estado) e o resto recolhível;
        // itens com pendência já nascem abertos (Fase 36). Todo o conteúdo antigo continua igual, só que dentro do corpo.
        const abertoXml = itensXmlAbertos.has(idx);
        const qtdResumo = `${item.qComOriginal}${item.uComEl && item.uComEl.textContent ? ' ' + escRel(item.uComEl.textContent) : ''}`;
        return `<div class="xml-item-linha xml-item-colapsavel ${status.pronto ? '' : 'pendente'} ${abertoXml ? 'aberto' : ''}" data-xml-idx="${idx}">
            <button type="button" class="xml-item-resumo" onclick="alternarItemXmlAberto(${idx})" aria-expanded="${abertoXml}">
                <span class="xml-item-resumo-texto"><span class="xml-item-resumo-nome">${escRel(item.xProd)}</span><span class="xml-item-resumo-sub">Cód. ${escRel(item.cProdNovo || item.cProd)} · ${qtdResumo}${codigoSaidaDiferente ? ' · saída ' + escRel(item.cProdNovo) : ''}</span></span>
                <span class="xml-item-badge ${status.pronto ? 'pronto' : 'pendente'}">${status.pronto ? '✓ Pronto' : escRel(status.motivos[0] || 'Pendente')}${(!status.pronto && status.motivos.length > 1) ? ' +' + (status.motivos.length - 1) : ''}</span>
                <i class="fa-solid fa-chevron-down xml-item-seta"></i>
            </button>
            <div class="xml-item-corpo"><div class="xml-item-corpo-int">
            <div class="xml-secao xml-secao-valores"><div class="xml-secao-titulo">Valores</div>
            <div class="xml-item-conversao">
                Fator: <input type="text" inputmode="decimal" title="Multiplica a quantidade da NF. Para dividir, use fração (1/100) ou decimal (0,01)." class="fator-input ${item.suspeito ? 'suspeito' : ''}" value="${(item.fator > 0 && item.fator < 1 && Math.abs(1 / item.fator - Math.round(1 / item.fator)) < 1e-6) ? '1/' + Math.round(1 / item.fator) : item.fator}" onchange="atualizarFatorXml(${idx}, this.value)">
                ${item.suspeito ? `<button type="button" class="central-status-toggle" onclick="confirmarFatorXml(${idx})">✓ Confirmar fator</button>` : ''}
                <span class="xml-preview-linha">${formatarPreviewXml(item)}</span>
            </div>
            </div>
            <div class="xml-secao xml-secao-ident"><div class="xml-secao-titulo">Identificação</div>
            <div class="xml-item-topo">
                <div>
                    <div class="xml-produto-nome">${item.xProd}${item.deExcecao ? ' <span class="badge-excecao">lembrado</span>' : ''}${item.deFatorFixo ? ' <span class="badge-excecao">fator fixo do produto</span>' : ''}</div>
                    <div class="xml-item-meta">Cód. fornecedor: <input type="text" class="cprod-input" data-idx="${idx}" value="${item.cProdNovo || item.cProd}" oninput="atualizarCProdXml(${idx}, this.value)" onchange="atualizarCProdXml(${idx}, this.value, true)">${item.ncm ? ` · NCM ${escRel(item.ncm)}` : ''}<div class="cprod-status" data-idx="${idx}" aria-live="polite"></div></div>
                    ${codigoSaidaDiferente ? `<div class="xml-item-meta">Original: <strong>${escRel(item.cProd)}</strong> → Saída: <strong>${escRel(item.cProdNovo)}</strong>${item.possibilidadeEscolhida && item.possibilidadeEscolhida.produtoNome ? ' (' + escRel(item.possibilidadeEscolhida.produtoNome) + ')' : ''}</div>` : ''}
                </div>
                <span class="xml-item-badge ${status.pronto ? 'pronto' : 'pendente'}">${status.pronto ? '✓ Pronto' : status.motivos.join(' · ')}</span>
            </div>
            ${htmlLoteXml(item, idx)}
            </div>
            <div class="xml-secao xml-secao-cotacao"><div class="xml-secao-titulo">Cotação e SP Data</div>
            <div class="xml-item-cotacao">${cotacaoSpDataHTML}</div>
            ${assocHTML ? `<div class="xml-item-acao xml-item-assoc">${assocHTML}</div>` : ''}
            ${item.semCotacao ? renderReaproveitamentoCodigoXml(item, idx) : renderPainelAssociacoesConhecidasXml(item, idx)}
            </div>
            ${recursoHTML ? `<div class="xml-secao xml-secao-recurso"><div class="xml-secao-titulo">Recurso</div><div class="xml-item-cotacao">${recursoHTML}</div></div>` : ''}
            ${acaoHTML ? `<div class="xml-secao xml-secao-acoes"><div class="xml-secao-titulo">Ações</div><div class="xml-item-acao">${acaoHTML}</div></div>` : ''}
            </div></div>
        </div>`;
    }).join('');

    container.innerHTML = avisoSemCotacoesHTML + htmlDuplicidadeNfXml() + htmlAlertasEntrada(verificacoesNfXml()) + conflitoHTML + sugestaoPedidoHTML + htmlRecursoTodosNfXml() + filtroHTML + linhasItens;
    renderResumoPendenciasXml();
    renderResumoCodigosXml();
    renderResultadoSalvarNF(); // conferência ao vivo, antes de salvar
    if (typeof asstAposRender === 'function') asstAposRender(); // 2.82.0: assistente em tela cheia
}

// ============================================================
// SUBSTITUIÇÃO CONTROLADA DE CÓDIGO (Editor XML — base de histórico)
// ============================================================
// Painel "Associações conhecidas": mostra, por item, o que o histórico já
// existente (consultarAssociacoesConhecidasParaXml) sabe sobre esse
// fornecedor/código — nunca decide sozinho, só apresenta pro usuário
// escolher. "atual: true" numa possibilidade só indica que ela é a vigente
// hoje na estrutura histórica correspondente, não que é "o produto certo".
function renderPainelAssociacoesConhecidasXml(item, idx) {
    const info = item.associacoesConhecidas;
    if (!info) return '';
    const reusoHTML = renderReaproveitamentoCodigoXml(item, idx);
    const cnpjAtualNf = nfeInfoAtual ? nfeInfoAtual.cnpjEmit : null;

    if (!info.temAssociacaoConhecida) {
        return `<div class="xml-item-cotacao" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);">
            <span class="xml-item-badge neutro">Nenhuma associação encontrada</span>
            <div class="nota-detalhes" style="margin-top:4px;">Nenhum histórico ainda pra este fornecedor/código. O código original é mantido — edite o campo "Cód. fornecedor" acima se quiser informar outro manualmente.</div>
        </div>${reusoHTML}`;
    }

    const situacaoTexto = info.possibilidades.length === 1 ? 'Associação conhecida' : `Mais de uma associação encontrada (${info.possibilidades.length})`;
    const situacaoClasse = info.possibilidades.length === 1 ? 'pronto' : 'pendente';
    // Recolhido por padrão — a lista tende a crescer, e a maior parte do
    // tempo o resumo (badge) já basta; só expande quem quiser conferir.
    const chaveHistorico = `${nfeInfoAtual ? nfeInfoAtual.cnpjEmit : ''}::${item.cProd}`;
    const aberto = historicoAssociacaoAbertoXml.has(chaveHistorico);

    const alvoReferencia = spDataAlvoReaproveitamentoXml(item);
    const possibilidadesHTML = info.possibilidades.map((p, pIdx) => {
        const foraDoCnpjAtual = cnpjAtualNf && !p.cnpjsQueConfirmaram.includes(cnpjAtualNf);
        const selecionada = !!p.spDataCodigo && p.spDataCodigo === alvoReferencia;
        const nfsTexto = p.ocorrencias.filter(o => o.nfNumero).map(o => o.nfNumero);
        const nfsUnicas = [...new Set(nfsTexto)].slice(0, 5);
        const detalhes = [
            `Confirmada ${p.vezesConfirmada}x`,
            p.primeiraConfirmacaoEm ? `desde ${formatarDataCompletaBR(p.primeiraConfirmacaoEm)}` : '',
            (p.ultimaConfirmacaoEm && p.ultimaConfirmacaoEm !== p.primeiraConfirmacaoEm) ? `última em ${formatarDataCompletaBR(p.ultimaConfirmacaoEm)}` : '',
            p.atual ? 'vigente hoje' : 'substituída depois por outra associação',
            foraDoCnpjAtual ? `encontrada no CNPJ ${p.cnpjsQueConfirmaram.join(', ')} da mesma entidade` : '',
            nfsUnicas.length ? `NF(s): ${nfsUnicas.join(', ')}` : ''
        ].filter(Boolean).join(' · ');

        return `<div class="xml-item-linha" style="margin-top:6px;">
            <div class="xml-item-topo">
                <div>
                    <div class="xml-produto-nome">${p.spDataCodigo ? `SP Data ${escRel(p.spDataCodigo)}` : `SmartCompras ${escRel(p.codigoSmartCompras)} (sem código SP Data ainda)`}${p.produtoNome ? ' — ' + escRel(p.produtoNome) : ''}</div>
                    <div class="xml-item-meta">${detalhes}</div>
                </div>
                ${selecionada ? '<span class="xml-item-badge pronto">✓ Produto de referência</span>' : ''}
            </div>
            <div class="xml-item-acao">
                ${p.spDataCodigo
                    ? `<button type="button" class="central-status-toggle" onclick="aplicarPossibilidadeConhecidaXml(${idx}, ${pIdx})">${selecionada ? 'Produto de referência ✓' : 'Ver códigos deste produto'}</button>`
                    : `<span class="nota-detalhes"><em>Sem código SP Data confirmado ainda — não há como buscar códigos de fornecedor para este produto.</em></span>`}
                ${!p.atual ? `<button type="button" class="link-discreto" onclick="excluirPossibilidadeConhecidaXml(${idx}, ${pIdx})">Excluir do histórico</button>` : ''}
            </div>
        </div>`;
    }).join('');

    return `<div class="xml-item-cotacao" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);">
        <div class="xml-item-acao" onclick="toggleHistoricoAssociacaoXml('${escRel(chaveHistorico)}')" style="cursor:pointer;">
            <span class="xml-item-badge ${situacaoClasse}">${situacaoTexto}</span>
            <button type="button" class="central-status-toggle">${aberto ? 'Recolher' : 'Ver histórico'}</button>
        </div>
        ${aberto ? `${possibilidadesHTML}
        <div class="xml-item-acao" style="margin-top:6px;">
            <button type="button" class="central-status-toggle" onclick="manterCodigoOriginalXml(${idx})">${item.decisaoTomada === 'mantido_original' ? '✓ Mantendo código original' : 'Manter código original'}</button>
        </div>` : ''}
    </div>${reusoHTML}`;
}
function toggleHistoricoAssociacaoXml(chave) {
    if (historicoAssociacaoAbertoXml.has(chave)) historicoAssociacaoAbertoXml.delete(chave);
    else historicoAssociacaoAbertoXml.add(chave);
    renderAssociacaoCotacaoXml();
}
// Remove uma possibilidade do histórico (nunca a vigente hoje — pra corrigir
// a vigente, use "Corrigir cotação"/"Corrigir SP Data" normalmente, que já
// registra uma nova entrada sem apagar nada). Útil quando o histórico
// acumula tentativas erradas/duplicadas que só atrapalham a leitura depois.
// Fase 30.1: cada possibilidade é um par (produto SmartCompras × SP Data) e fica "antiga" por um de dois motivos — e o que se apaga
// depende disso, pra nunca levar junto a entrada que dá a data de vigência da associação ATUAL:
//  • o SmartCompras já não é o vigente deste código de fornecedor  -> apaga só as entradas desse SmartCompras no histórico DESTE código;
//  • o SmartCompras é o vigente, mas o SP Data daquele par foi corrigido depois -> apaga só essa entrada antiga do SP Data no histórico
//    do produto SmartCompras (vale pra todos os fornecedores que usam esse produto — o aviso do modal diz isso).
async function excluirPossibilidadeConhecidaXml(idx, possibilidadeIdx) {
    const item = itensXmlDetectados[idx];
    if (!item || !item.associacoesConhecidas || !nfeInfoAtual) return;
    const p = item.associacoesConhecidas.possibilidades[possibilidadeIdx];
    if (!p || p.atual) return;
    const cnpjsFornecedorAntigo = [...new Set(p.ocorrencias.filter(o => !o.atualParaFornecedor).map(o => o.cnpjFornecedor))];
    const apagaSpData = !!p.spDataCodigo && p.ocorrencias.some(o => o.atualParaFornecedor && !o.atualParaSpData);
    if (!cnpjsFornecedorAntigo.length && !apagaSpData) return;
    const partes = [];
    if (cnpjsFornecedorAntigo.length) partes.push(`Remove "SmartCompras ${p.codigoSmartCompras}" do histórico deste código de fornecedor (já não é a associação vigente).`);
    if (apagaSpData) partes.push(`Remove "SP Data ${p.spDataCodigo}"${p.produtoNome ? ' — ' + p.produtoNome : ''} do histórico do produto SmartCompras ${p.codigoSmartCompras}. Isso vale para todos os fornecedores que usam esse produto.`);
    showConfirmModal({
        title: 'Excluir do histórico?',
        message: `${partes.join(' ')} A associação vigente hoje não muda e a data em que ela passou a valer é preservada.`,
        confirmText: 'Excluir do histórico',
        confirmClass: 'danger',
        onConfirm: async () => {
            try {
                for (const cnpj of cnpjsFornecedorAntigo) {
                    const chave = chaveAssociacaoFornecedor(cnpj, item.cProd);
                    const doc = bancoAssociacoesFornecedor[chave];
                    if (!doc || !doc.historico || doc.codigoSmartCompras === p.codigoSmartCompras) continue; // nunca o vigente
                    const novoHistorico = doc.historico.filter(h => h.codigoSmartCompras !== p.codigoSmartCompras);
                    if (novoHistorico.length === doc.historico.length) continue;
                    await associacoesFornecedorCollection.doc(chave).update({ historico: novoHistorico });
                    bancoAssociacoesFornecedor[chave] = { ...doc, historico: novoHistorico };
                }
                if (apagaSpData) {
                    const assoc = listaAssociacoesSpData.find(a => a.codigoSmartCompras === p.codigoSmartCompras);
                    if (assoc && assoc.spDataCodigo !== p.spDataCodigo && assoc.historico) {
                        const novoHistoricoSp = assoc.historico.filter(h => h.spDataCodigo !== p.spDataCodigo);
                        if (novoHistoricoSp.length !== assoc.historico.length) {
                            await associacoesSpDataCollection.doc(assoc.codigoSmartCompras).update({ historico: novoHistoricoSp });
                            assoc.historico = novoHistoricoSp;
                        }
                    }
                }
                item.associacoesConhecidas = consultarAssociacoesConhecidasParaXml(nfeInfoAtual.cnpjEmit, item.cProd);
                toast('✓ Removido do histórico.');
                renderAssociacaoCotacaoXml();
            } catch (e) {
                console.error('Erro ao excluir do histórico:', e);
                toast('✕ Erro ao excluir. Tente novamente.');
            }
        }
    });
}

// Fase 30: escolher uma possibilidade do histórico define só o PRODUTO DE
// REFERÊNCIA (o SP Data) usado pra buscar os códigos de fornecedor já
// associados a ele (renderReaproveitamentoCodigoXml). O código SP Data NUNCA
// vai pro cProd de saída — quem preenche cProdNovo é
// usarCodigoFornecedorReaproveitadoXml, com o código do FORNECEDOR escolhido.
// Nada é gravado em associacoesFornecedor/associacoesSpData.
function aplicarPossibilidadeConhecidaXml(idx, possibilidadeIdx) {
    const item = itensXmlDetectados[idx];
    if (!item || !item.associacoesConhecidas) return;
    const possibilidade = item.associacoesConhecidas.possibilidades[possibilidadeIdx];
    if (!possibilidade) return;
    if (!possibilidade.spDataCodigo) return toast('Essa possibilidade ainda não tem código SP Data — não há como buscar códigos de fornecedor para ela.');
    item.spDataReferenciaXml = possibilidade.spDataCodigo;
    renderAssociacaoCotacaoXml();
    toast(`Produto de referência: SP Data ${possibilidade.spDataCodigo}. O código do item (${item.cProd}) não foi alterado.`);
}
// 2.39.1: "Adicionar NF" virou a aba "Manual (sem XML)" no topo da Entrada de NF (o formulário não fica mais no meio da NF que está sendo editada).
// Atalhos antigos (Início, Controle, Ajuda) abrem a Entrada de NF já na aba Manual.
function definirModoEntrada(modo) {
    const tela = document.getElementById('screen-xml-editor'); if (!tela) return;
    tela.classList.toggle('modo-manual', modo === 'manual');
    document.querySelectorAll('#entrada-modo .xml-filtro-btn').forEach(b => b.classList.toggle('active', b.dataset.modo === (modo === 'manual' ? 'manual' : 'xml')));
    if (modo === 'manual') tela.scrollTop = 0;
}
window.definirModoEntrada = definirModoEntrada;
(function () {
    const orig = switchToScreen;
    switchToScreen = function (id, t) {
        if (id === 'screen-add') { id = 'screen-xml-editor'; t = 'Entrada de NF'; definirModoEntrada('manual'); }
        return orig.call(this, id, t);
    };
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/10-entrada-nf-xml.js'] = '2.96.112';
