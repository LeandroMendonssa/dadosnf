// 70-testes-automaticos.js — Testes automáticos (2.73.29), Modo Desenvolvedor.
// Conferências SOMENTE LEITURA: nada é gravado no Firebase, nada é alterado nos seus dados. Cada teste olha o app como ele está agora e
// diz ✓ ou ✕. Os que precisam de dados de exemplo trocam as listas na memória por alguns segundos e as devolvem no mesmo instante.
// leandromendonssa
const TESTES = [];
function teste(grupo, nome, fn) { TESTES.push({ grupo, nome, fn }); }
const _ok = (c, msg) => { if (!c) throw new Error(msg || 'falhou'); };
// roda fn com listas de exemplo e sempre devolve as reais
function comListas(fn, spData, sugeridos) {
    const a = listaFornecedoresSpData, b = fornecedoresSugeridos;
    try { listaFornecedoresSpData = spData; fornecedoresSugeridos = sugeridos || []; if (typeof _logoCache !== 'undefined') logoCacheLimpa(); return fn(); }
    finally { listaFornecedoresSpData = a; fornecedoresSugeridos = b; try { logoCacheLimpa(); } catch (e) { } }
}

// ---- Versões e arquivos
teste('Versões e arquivos', 'Todos os arquivos estão na versão do histórico', () => { const p = arqVerificar(); _ok(!p.length, 'desatualizados: ' + p.map(x => x.arq + ' ' + x.atual + '→' + x.ver).join(', ')); });
teste('Versões e arquivos', 'index.html, style.css e histórico na mesma versão', () => {
    const m = document.querySelector('meta[name="app-versao"]'), c = (getComputedStyle(document.documentElement).getPropertyValue('--css-versao') || '').replace(/['"\s]/g, ''), h = HISTORICO_FASES[0].numero;
    _ok(m && m.content === c && c === h, `index ${m && m.content} · css ${c} · histórico ${h}`);
});
teste('Versões e arquivos', 'Só a primeira entrada do histórico é "atual"', () => { const n = HISTORICO_FASES.filter(f => f.status === 'atual').length; _ok(n === 1 && HISTORICO_FASES[0].status === 'atual', n + ' entradas atuais'); });
teste('Versões e arquivos', 'Entradas recentes do histórico completas', () => {
    HISTORICO_FASES.slice(0, 8).forEach(f => { ['numero', 'nome', 'data', 'novidades', 'implementado', 'arquivos', 'mudou', 'testar'].forEach(c => _ok(f[c] && (!Array.isArray(f[c]) || f[c].length), `${f.numero}: falta ${c}`)); _ok(!(f.arquivos || []).some(a => /\(/.test(a)), `${f.numero}: "arquivos" com parênteses`); });
});
teste('Versões e arquivos', 'Números de versão em ordem decrescente', () => { for (let i = 1; i < Math.min(HISTORICO_FASES.length, 12); i++) _ok(arqVerNum(HISTORICO_FASES[i - 1].numero) > arqVerNum(HISTORICO_FASES[i].numero), `${HISTORICO_FASES[i - 1].numero} antes de ${HISTORICO_FASES[i].numero}`); });

// ---- Buscar XML pela chave
const CHAVE_TESTE_BUSCA_XML = '35261212345678000195550010000123451000012347';
teste('Buscar XML pela chave', 'Chave válida passa no DV', () => { _ok(validarChaveAcesso(CHAVE_TESTE_BUSCA_XML).ok, 'chave válida rejeitada'); });
teste('Buscar XML pela chave', 'DV errado é rejeitado', () => { const errada = CHAVE_TESTE_BUSCA_XML.slice(0, 43) + (CHAVE_TESTE_BUSCA_XML[43] === '9' ? '8' : '9'); _ok(!validarChaveAcesso(errada).ok, 'DV errado passou'); });
teste('Buscar XML pela chave', 'Chave com 43 dígitos é rejeitada', () => { _ok(!validarChaveAcesso(CHAVE_TESTE_BUSCA_XML.slice(0, 43)).ok, '43 dígitos passou'); });
teste('Buscar XML pela chave', 'Chave com letra fora do CNPJ é rejeitada', () => { const c = CHAVE_TESTE_BUSCA_XML.slice(0, 30) + 'X' + CHAVE_TESTE_BUSCA_XML.slice(31); _ok(!validarChaveAcesso(c).ok, 'letra fora do CNPJ passou'); });
teste('Buscar XML pela chave', 'Decodificação da chave', () => { const d = decodificarChave(CHAVE_TESTE_BUSCA_XML); _ok(d.cnpjEmit === '12345678000195', 'CNPJ ' + d.cnpjEmit); _ok(d.numero === '12345', 'número ' + d.numero); _ok(d.serie === '001', 'série ' + d.serie); _ok(d.uf === 'SP', 'UF ' + d.uf); _ok(d.modelo === '55', 'modelo ' + d.modelo); _ok(d.emissao === '12/2026', 'emissão ' + d.emissao); });
teste('Buscar XML pela chave', 'Bloco de busca fora das abas: aparece tratando XML', () => {
    const b = document.getElementById('busca-xml-box');
    _ok(b, 'sem #busca-xml-box');
    _ok(!b.closest('.xml-aba-pane'), 'busca ainda dentro de uma aba');
    _ok(typeof iniciarLeituraFoto === 'function' && typeof aoEscolherFotoChave === 'function', 'sem iniciarLeituraFoto/aoEscolherFotoChave');
});

// ---- Validade curta ou vencida (2.96.8)
// 2.96.18: data LOCAL (mesma base do dataLocalISO() usado pelo app), não toISOString (UTC):
// entre 21h e 00h o dia UTC já virou e o teste falhava por 1 dia.
function _isoDiasValidade(dias) { const d = new Date(); d.setDate(d.getDate() + dias); const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
teste('Validade curta ou vencida', 'Dias até a validade: hoje, futuro e vencida', () => {
    _ok(diasParaValidadeISO('2026-12-10', '2026-12-08') === 2, '2 dias');
    _ok(diasParaValidadeISO('2026-12-08', '2026-12-08') === 0, 'hoje');
    _ok(diasParaValidadeISO('2026-12-01', '2026-12-08') === -7, '-7 dias');
    _ok(diasParaValidadeISO('', '2026-12-08') === null, 'sem data');
    _ok(diasParaValidadeISO('10/12/2026', '2026-12-08') === null, 'formato BR não vale');
});
teste('Validade curta ou vencida', 'Limite "curta": padrão 90 dias, aceita valor salvo e ignora 0', () => {
    const antes = appConfig.validadeCurtaDias;
    try {
        appConfig.validadeCurtaDias = undefined; _ok(validadeCurtaDias() === 90, 'padrão ' + validadeCurtaDias());
        appConfig.validadeCurtaDias = 30; _ok(validadeCurtaDias() === 30, 'salvo 30');
        appConfig.validadeCurtaDias = 0; _ok(validadeCurtaDias() === 90, '0 volta pro padrão');
    } finally { appConfig.validadeCurtaDias = antes; }
});
teste('Validade curta ou vencida', 'Classificação: vencida, curta, ok e sem validade', () => {
    const itens = [
        { xProd: 'A VENCIDO', rastros: [{ nLote: 'L1', dVal: _isoDiasValidade(-5) }], rastroDecidido: null },
        { xProd: 'B CURTO', rastros: [], rastroDecidido: { lote: 'L2', validadeISO: _isoDiasValidade(10) } },
        { xProd: 'C OK', rastros: [{ nLote: 'L3', dVal: _isoDiasValidade(400) }], rastroDecidido: null },
        { xProd: 'D SEM VAL', rastros: [], rastroDecidido: null }
    ];
    const a = analisarValidadesXml(itens, 90);
    _ok(a.vencidas.length === 1 && a.vencidas[0].nome === 'A VENCIDO' && a.vencidas[0].dias === -5, 'vencida: ' + JSON.stringify(a.vencidas));
    _ok(a.curtas.length === 1 && a.curtas[0].nome === 'B CURTO' && a.curtas[0].dias === 10, 'curta: ' + JSON.stringify(a.curtas));
    _ok(a.semValidade === 1, 'sem validade: ' + a.semValidade);
});
teste('Validade curta ou vencida', 'Vários lotes: vale a validade mais próxima', () => {
    const it = { xProd: 'E', rastros: [{ nLote: 'L9', dVal: _isoDiasValidade(300) }, { nLote: 'L8', dVal: _isoDiasValidade(20) }], rastroDecidido: null };
    const v = validadeEfetivaDoItemXml(it);
    _ok(v && v.dias === 20 && v.lote === 'L8', 'lote ' + (v && v.lote) + ' dias ' + (v && v.dias));
});
teste('Validade curta ou vencida', 'Aviso do topo: aparece com vencida, some sem motivo', () => {
    const antes = (typeof itensXmlDetectados !== 'undefined') ? itensXmlDetectados : [];
    try {
        itensXmlDetectados = [{ xProd: 'F TESTE', rastros: [{ nLote: 'LT', dVal: _isoDiasValidade(-1) }], rastroDecidido: null }];
        const h = htmlAvisoValidadeXml();
        _ok(h.indexOf('vencida') !== -1 && h.indexOf('F TESTE') !== -1, 'sem aviso de vencida');
        itensXmlDetectados = [{ xProd: 'G OK', rastros: [{ nLote: 'LG', dVal: _isoDiasValidade(500) }], rastroDecidido: null }];
        _ok(htmlAvisoValidadeXml() === '', 'aviso sem motivo');
        itensXmlDetectados = [];
        _ok(htmlAvisoValidadeXml() === '', 'aviso sem XML');
    } finally { itensXmlDetectados = antes; }
});

// ---- Pedido com origem nos relatórios (2.96.9)
teste('Pedido com origem nos relatórios', 'Rótulo "1770 - Santa Casa" e sem origem só o número', () => {
    const antes = (typeof listaCotacoes !== 'undefined') ? listaCotacoes : [];
    try {
        listaCotacoes = [{ pedido: '1770', origem: 'Santa Casa' }, { pedido: '1771', origem: '' }, { pedido: '1772' }];
        _ok(origemDoPedido('1770') === 'Santa Casa', 'origem 1770');
        _ok(origemDoPedido(1770) === 'Santa Casa', 'número como número');
        _ok(origemDoPedido('1771') === '', 'origem vazia');
        _ok(origemDoPedido('9999') === '', 'sem cotação');
        _ok(rotuloPedidoComOrigem('1770') === 'Pedido 1770 - Santa Casa', rotuloPedidoComOrigem('1770'));
        _ok(rotuloPedidoComOrigem('1770', true) === 'PEDIDO 1770 - SANTA CASA', rotuloPedidoComOrigem('1770', true));
        _ok(rotuloPedidoComOrigem('9999') === 'Pedido 9999', 'sem origem só o número');
        _ok(rotuloPedidoComOrigem('') === 'Pedido —', 'sem pedido');
    } finally { listaCotacoes = antes; }
});
teste('Pedido com origem nos relatórios', 'Resumo de pendências: texto traz "PEDIDO 1770 - SANTA CASA"', () => {
    const todos = [{ pedido: '1770', forcado: true, achou: true, r: { pedido: '1770', origem: 'Santa Casa', nao: ['FORNECEDOR X'], forn: [] } }];
    const t = textoResumoPendencias(todos, { nao: true, nf: true, div: false, obs: false, av: false, rel: false });
    _ok(t.indexOf('PEDIDO 1770 - SANTA CASA') !== -1, t.split('\n').slice(0, 6).join(' | '));
});
teste('Pedido com origem nos relatórios', 'Resumo de pendências: sem origem, só "PEDIDO 1770"', () => {
    const todos = [{ pedido: '1770', forcado: true, achou: true, r: { pedido: '1770', origem: '', nao: ['FORNECEDOR X'], forn: [] } }];
    const t = textoResumoPendencias(todos, { nao: true, nf: true, div: false, obs: false, av: false, rel: false });
    _ok(t.indexOf('PEDIDO 1770\n') !== -1, 'linha sem origem');
    _ok(t.indexOf('PEDIDO 1770 - ') === -1, 'origem inventada');
});
teste('Pedido com origem nos relatórios', 'Blocos do resumo: "PEDIDO 1770 - SANTA CASA" vira num + origem', () => {
    const b = blocosResumoPendencias('segunda-feira, 09 de dezembro de 2026\nRESUMO DE PENDÊNCIAS DE ENTREGA DOS FORNECEDORES\nPEDIDO 1770 - SANTA CASA\nNÃO ENTREGARAM:\nFORNECEDOR X\nPEDIDO 1771\nPENDÊNCIAS:\n');
    _ok(b.pedidos.length === 2, 'pedidos: ' + b.pedidos.length);
    _ok(b.pedidos[0].num === '1770' && b.pedidos[0].origem === 'SANTA CASA', JSON.stringify(b.pedidos[0]));
    _ok(b.pedidos[1].num === '1771' && !b.pedidos[1].origem, 'sem origem: ' + JSON.stringify(b.pedidos[1]));
});
teste('Pedido com origem nos relatórios', 'Leitor do resumo aceita o "·" antigo de fornecedores a chegar', () => {
    const b = blocosResumoPendencias('segunda-feira, 09 de dezembro de 2026\nRESUMO DE FORNECEDORES A CHEGAR\nPEDIDO 1725 · Santa Casa\nMEDICAL HOSP\nPEDIDO 1770 · CTI\nHDL\n');
    _ok(b.pedidos.length === 2, 'pedidos: ' + b.pedidos.length);
    _ok(b.pedidos[0].num === '1725' && b.pedidos[0].origem === 'Santa Casa', JSON.stringify(b.pedidos[0]));
    _ok(b.pedidos[1].num === '1770' && b.pedidos[1].origem === 'CTI', JSON.stringify(b.pedidos[1]));
    _ok(b.pedidos[0].toks.some(t => t.t === 'MEDICAL HOSP'), 'fornecedor virou token do bloco');
});
teste('Pedido com origem nos relatórios', 'Fornecedores a chegar escreve "PEDIDO 1725 - SANTA CASA" igual ao resumo', () => {
    const lista = [{ p: '1725', o: 'Santa Casa', t: 'nao', f: 'MEDICAL HOSP', c: '', n: 1, prod: [] }, { p: '1770', o: 'CTI', t: 'nao', f: 'HDL', c: '', n: 1, prod: [] }];
    const t = textoFornecedoresAChegar(lista, false);
    _ok(t.indexOf('PEDIDO 1725 - SANTA CASA') !== -1, t.split('\n').slice(0, 8).join(' | '));
    _ok(t.indexOf('PEDIDO 1770 - CTI') !== -1, 'CTI');
    const b = blocosResumoPendencias(t);
    _ok(b.pedidos.length === 2, 'blocos: ' + b.pedidos.length);
    _ok(b.pedidos[0].num === '1725' && b.pedidos[0].origem === 'SANTA CASA', JSON.stringify(b.pedidos[0]));
});

// ---- Espaçamento da Entrada de NF (2.96.11)
teste('Espaçamento da Entrada de NF', 'Um só vão de 12px entre os blocos', () => {
    if (typeof document === 'undefined' || !document.getElementById || !document.getElementById('xml-estado-nf')) return; // fora do app não há DOM real
    const cs = el => getComputedStyle(el);
    const margem = id => { const el = document.getElementById(id); return el ? cs(el).marginTop : null; };
    _ok(margem('xml-estado-nf') === '12px', 'estado: ' + margem('xml-estado-nf'));
    _ok(margem('busca-xml-box') === '12px', 'busca topo: ' + margem('busca-xml-box'));
    _ok(cs(document.getElementById('busca-xml-box')).marginBottom === '12px', 'busca base: ' + cs(document.getElementById('busca-xml-box')).marginBottom);
    _ok(margem('xml-card-associacao') === '12px', 'associação: ' + margem('xml-card-associacao'));
    _ok(margem('xml-card-pedido') === '12px', 'pedido: ' + margem('xml-card-pedido'));
    _ok(margem('xml-card-identificacao') === '12px', 'identificação: ' + margem('xml-card-identificacao'));
    _ok(margem('xml-informativos-nf') === '12px', 'informativos: ' + margem('xml-informativos-nf'));
    _ok(margem('xml-resultado-salvar') === '12px', 'resultado: ' + margem('xml-resultado-salvar'));
    _ok(margem('xml-sugestao-recurso') === '12px', 'sugestão: ' + margem('xml-sugestao-recurso'));
});

// ---- Espaçamento do resultado da conferência (2.96.12)
teste('Espaçamento do resultado da conferência', 'Vão de 12px entre os cartões de total', () => {
    if (typeof document === 'undefined' || !document.querySelectorAll) return; // fora do app não há DOM real
    const cards = document.querySelectorAll('#xml-resultado-salvar > .nf-total-card');
    if (cards.length < 2) return; // sem dois cartões na tela, nada a medir
    for (let i = 1; i < cards.length; i++) _ok(getComputedStyle(cards[i]).marginTop === '12px', 'cartão ' + (i + 1) + ': ' + getComputedStyle(cards[i]).marginTop);
});

// ---- Cotação adicional por produto (2.96.13)
teste('Cotação adicional por produto', 'Item esperado: principal cobre tudo, adicional só o escopo', () => {
    if (typeof itemEsperadoNoPedido !== 'function') return; // js/11 fora do contexto
    const nfPrincipal = { pedido: '1764', itens: [] };
    const nfAdicional = { pedido: '1770', pedidos: ['1770', '1764'], escopoAdicional: { '1764': ['Y'] }, itens: [{ codigoSmartCompras: 'Y', pedidoItem: '1764' }] };
    _ok(itemEsperadoNoPedido('Y', '1764', [nfAdicional]), 'Y no escopo da adicional');
    _ok(!itemEsperadoNoPedido('X', '1764', [nfAdicional]), 'X fora do escopo da adicional');
    _ok(itemEsperadoNoPedido('X', '1764', [nfPrincipal, nfAdicional]), 'principal do pedido cobre tudo');
    _ok(itemEsperadoNoPedido('X', '1764', []), 'sem NF no pedido: comportamento antigo');
});
teste('Cotação adicional por produto', 'Item esperado: NF antiga sem escopo vale pelo pedidoItem', () => {
    if (typeof itemEsperadoNoPedido !== 'function') return;
    const nfAntiga = { pedido: '1770', pedidos: ['1770', '1764'], itens: [{ codigoSmartCompras: 'Y', pedidoItem: '1764' }] };
    _ok(itemEsperadoNoPedido('Y', '1764', [nfAntiga]), 'Y com pedidoItem 1764');
    _ok(!itemEsperadoNoPedido('X', '1764', [nfAntiga]), 'X sem pedidoItem 1764');
    const nfAntigaSemItem = { pedido: '1770', pedidos: ['1770', '1764'], itens: [] };
    _ok(itemEsperadoNoPedido('X', '1764', [nfAntigaSemItem]), 'sem escopo e sem pedidoItem: comportamento antigo');
});
teste('Cotação adicional por produto', 'Total da NF × cotação: adicional só soma os produtos do escopo', () => {
    if (typeof totalNfContraCotacao !== 'function' || typeof listaCotacoes === 'undefined') return;
    const salvo = listaCotacoes.slice();
    try {
        listaCotacoes.length = 0;
        listaCotacoes.push(
            { pedido: '1770', itens: [{ codProduto: 'Y', cnpjFornecedor: '111', precoUnitario: '10', quantidade: '2' }, { codProduto: 'X', cnpjFornecedor: '111', precoUnitario: '5', quantidade: '1' }] },
            { pedido: '1764', itens: [{ codProduto: 'Y', cnpjFornecedor: '111', precoUnitario: '10', quantidade: '2' }, { codProduto: 'X', cnpjFornecedor: '111', precoUnitario: '5', quantidade: '1' }] }
        );
        const nfDoc = { cnpjFornecedor: '111', pedido: '1770', pedidos: ['1770', '1764'], escopoAdicional: { '1764': ['Y'] }, itens: [
            { codigoSmartCompras: 'Y', quantidade: 2, valorUnitario: 10, fatorAplicado: 1 },
            { codigoSmartCompras: 'X', quantidade: 1, valorUnitario: 5, fatorAplicado: 1 }
        ] };
        const r1764 = totalNfContraCotacao('1764', nfDoc);
        _ok(r1764 && r1764.itens === 1 && r1764.totalNf === 20 && r1764.totalCot === 20, '1764 com escopo [Y]: ' + JSON.stringify(r1764));
        const r1770 = totalNfContraCotacao('1770', nfDoc);
        _ok(r1770 && r1770.itens === 2 && r1770.totalNf === 25 && r1770.totalCot === 25, '1770 principal soma tudo: ' + JSON.stringify(r1770));
        const rLegado = totalNfContraCotacao('1764', { ...nfDoc, escopoAdicional: undefined });
        _ok(rLegado && rLegado.itens === 2, 'NF antiga sem escopo: comportamento antigo');
    } finally { listaCotacoes.length = 0; listaCotacoes.push(...salvo); }
});
teste('Cotação adicional por produto', 'Seletor de escopo na tela quando há cotação adicional', () => {
    if (typeof document === 'undefined' || !document.querySelectorAll) return; // fora do app não há DOM real
    if (typeof pedidosAdicionaisXml === 'undefined' || !pedidosAdicionaisXml.length) return; // sem adicional na tela
    if (typeof escopoEfetivoAdicionalXml !== 'function' || typeof codigosEscopoAdicionalXml !== 'function') return;
    pedidosAdicionaisXml.forEach(p => {
        const cands = codigosEscopoAdicionalXml(p);
        const esc = escopoEfetivoAdicionalXml(p);
        _ok(esc.every(c => cands.some(x => x.codigo === c)), 'pedido ' + p + ': escopo só com códigos da NF');
        const bloco = document.querySelector('#xml-cotacao-adicional-box .escopo-adicional');
        _ok(bloco, 'sem bloco de escopo na aba Pedido');
    });
});

// ---- Itens fora do pedido respeitam o escopo (2.96.17)
function cenarioForaDoPedido() {
    // Caso real do Leandro: NF 588358 (HDL), principal 1770, adicional 1764 só pro eletrodo 629.
    // Na Central do 1764 apareciam 4 itens "fora do pedido": CLOREXIDINA, CURATIVO e IPRATROPIO
    // são do 1770 (não deviam ser acusados no 1764) e o ELETRODO está no escopo do 1764.
    const CNPJ_HDL = '11222333000144', CNPJ_EMENALLI = '55555555000155';
    const salvo = {
        cotacoes: listaCotacoes.slice(), nfs: listaNfsProcessadas.slice(),
        tokens: (typeof tokensFornecedor === 'undefined') ? undefined : tokensFornecedor,
        mapaErp: (typeof mapaPedidoErpPelaNf === 'undefined') ? undefined : mapaPedidoErpPelaNf,
        pedidoErp: (typeof pedidoDoErpConfirmado === 'undefined') ? undefined : pedidoDoErpConfirmado
    };
    tokensFornecedor = nome => String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 2);
    mapaPedidoErpPelaNf = () => new Map();
    pedidoDoErpConfirmado = () => null;
    listaCotacoes.length = 0;
    listaCotacoes.push(
        { pedido: '1764', origem: 'Santa Casa', fornecedores: [{ cnpj: CNPJ_HDL, razaoSocial: 'HDL LOGISTICA HOSPITALAR LTDA' }, { cnpj: CNPJ_EMENALLI, razaoSocial: 'EMENALLI MEDICAL LTDA' }], itens: [
            { codProduto: '629', cnpjFornecedor: CNPJ_HDL },
            { codProduto: '170', cnpjFornecedor: CNPJ_EMENALLI }
        ] },
        { pedido: '1770', origem: 'CTI', fornecedores: [{ cnpj: CNPJ_HDL, razaoSocial: 'HDL LOGISTICA HOSPITALAR LTDA' }], itens: [
            { codProduto: '629', cnpjFornecedor: CNPJ_HDL },
            { codProduto: '170', cnpjFornecedor: CNPJ_HDL },
            { codProduto: '111', cnpjFornecedor: CNPJ_HDL },
            { codProduto: '222', cnpjFornecedor: CNPJ_HDL }
        ] }
    );
    const nf588358 = () => ({
        id: 'nf588358', nf: '588358', fornecedor: 'HDL LOGISTICA HOSPITALAR LTDA', cnpjFornecedor: CNPJ_HDL,
        pedido: '1770', pedidos: ['1770', '1764'], escopoAdicional: { '1764': ['629'] },
        itens: [
            { codigoSmartCompras: '629', xProd: 'ELETRODO P/MONITORACAO CARDIACA C/50 - AD - C/ESPUMA E GEL' },
            { codigoSmartCompras: '111', xProd: 'CLOREXIDINA (RIOHEX GARD) 0,12% C/12 FR 250ML ENXAGUANTE BUCAL S/ALCOOL' },
            { codigoSmartCompras: '222', xProd: 'CURATIVO/FILME TRANSPARENTE ESTERIL 10CMX12CM C/50 (TEGADERM STANDARD 1626W)' },
            { codigoSmartCompras: '170', xProd: 'IPRATROPIO [GEN] 0,25MG/ML FR 20ML - INAL' }
        ]
    });
    listaNfsProcessadas.length = 0;
    listaNfsProcessadas.push(nf588358());
    return { salvo, nf588358 };
}
function restaurarForaDoPedido(salvo) {
    listaCotacoes.length = 0; listaCotacoes.push(...salvo.cotacoes);
    listaNfsProcessadas.length = 0; listaNfsProcessadas.push(...salvo.nfs);
    tokensFornecedor = salvo.tokens; mapaPedidoErpPelaNf = salvo.mapaErp; pedidoDoErpConfirmado = salvo.pedidoErp;
}
teste('Itens fora do pedido respeitam o escopo', 'NF 588358 não aparece como fora do pedido no 1764', () => {
    if (typeof itensForaDoPedido !== 'function') return;
    const ctx = cenarioForaDoPedido();
    try {
        const fora = itensForaDoPedido('1764');
        _ok(!fora.length, 'ainda aponta: ' + fora.map(x => x.nome).join(' | '));
    } finally { restaurarForaDoPedido(ctx.salvo); }
});
teste('Itens fora do pedido respeitam o escopo', 'Sem escopo, os itens do principal aparecem no 1764 (controle)', () => {
    if (typeof itensForaDoPedido !== 'function') return;
    const ctx = cenarioForaDoPedido();
    try {
        const nf = listaNfsProcessadas[0]; delete nf.escopoAdicional;
        const fora = itensForaDoPedido('1764');
        _ok(fora.length === 3, 'esperava 3, veio ' + fora.length + ': ' + fora.map(x => x.nome).join(' | '));
        _ok(fora.some(x => /CLOREXIDINA/.test(x.nome) && x.tipo === 'fora_cotacao'), 'clorexidina fora da cotação');
        _ok(fora.some(x => /CURATIVO/.test(x.nome) && x.tipo === 'fora_cotacao'), 'curativo fora da cotação');
        _ok(fora.some(x => /IPRATROPIO/.test(x.nome) && x.tipo === 'outro_ganhador' && /EMENALLI/.test(x.ganhador)), 'ipratropio ganho por outro');
        _ok(!fora.some(x => /ELETRODO/.test(x.nome)), 'eletrodo não devia aparecer');
    } finally { restaurarForaDoPedido(ctx.salvo); }
});
teste('Itens fora do pedido respeitam o escopo', 'Pedido principal continua conferindo todos os itens', () => {
    if (typeof itensForaDoPedido !== 'function') return;
    const ctx = cenarioForaDoPedido();
    try {
        listaNfsProcessadas.push({ id: 'nf999', nf: '999', fornecedor: 'HDL LOGISTICA HOSPITALAR LTDA', cnpjFornecedor: '11222333000144', pedido: '1764', itens: [{ codigoSmartCompras: '111', xProd: 'CLOREXIDINA (RIOHEX GARD) 0,12%' }] });
        const fora = itensForaDoPedido('1764').filter(x => x.nf === '999');
        _ok(fora.length === 1 && fora[0].tipo === 'fora_cotacao', 'principal sem conferir: ' + JSON.stringify(fora));
    } finally { restaurarForaDoPedido(ctx.salvo); }
});
teste('Itens fora do pedido respeitam o escopo', 'NF antiga sem escopo vale pelo pedidoItem', () => {
    if (typeof itensForaDoPedido !== 'function') return;
    const ctx = cenarioForaDoPedido();
    try {
        const nf = listaNfsProcessadas[0]; delete nf.escopoAdicional;
        nf.itens.forEach(i => { i.pedidoItem = (i.codigoSmartCompras === '111') ? '1764' : '1770'; });
        const fora = itensForaDoPedido('1764');
        _ok(fora.length === 1 && /CLOREXIDINA/.test(fora[0].nome), 'esperava só a clorexidina: ' + fora.map(x => x.nome).join(' | '));
    } finally { restaurarForaDoPedido(ctx.salvo); }
});

// ---- Acompanhamento ao vivo do envio (2.96.16)
teste('Acompanhamento ao vivo do envio', 'Frase do arquivo subindo na hora: "Enviando 2 de 5: js/10-entrada-nf-xml.js…"', () => {
    _ok(atzTextoSubindo(2, 5, 'js/10-entrada-nf-xml.js') === 'Enviando 2 de 5: js/10-entrada-nf-xml.js…', atzTextoSubindo(2, 5, 'js/10-entrada-nf-xml.js'));
    _ok(atzTextoSubindo(1, 1, 'index.html') === 'Enviando 1 de 1: index.html…', 'só um arquivo');
});
teste('Acompanhamento ao vivo do envio', 'Linha do arquivo muda de ALTERADO para ENVIANDO… e depois ENVIADO ✓', () => {
    if (typeof document === 'undefined' || !document.querySelector) return; // fora do app não há DOM real
    const tag = { className: 'atz-tag atz-alterado', textContent: 'ALTERADO' };
    const q0 = document.querySelector;
    document.querySelector = () => tag;
    try {
        atzMarcarArquivo(0, 'enviando');
        _ok(tag.className === 'atz-tag atz-enviando' && tag.textContent === 'ENVIANDO…', tag.className + ' / ' + tag.textContent);
        atzMarcarArquivo(0, 'enviado');
        _ok(tag.className === 'atz-tag atz-enviado' && tag.textContent === 'ENVIADO ✓', tag.className + ' / ' + tag.textContent);
    } finally { document.querySelector = q0; }
});

// ---- Espaçamento do escopo da adicional (2.96.15)
teste('Espaçamento do escopo da adicional', 'Cartão do escopo a 12px da linha de cima, linhas compactas e sem negrito herdado', () => {
    if (typeof document === 'undefined' || !document.querySelectorAll) return; // fora do app não há DOM real
    const bloco = document.querySelector('#xml-cotacao-adicional-box .escopo-adicional');
    if (!bloco) return; // sem adicional na tela, nada a medir
    _ok(getComputedStyle(bloco).marginTop === '12px', 'cartão: ' + getComputedStyle(bloco).marginTop);
    const rotulo = bloco.querySelector('label');
    if (!rotulo) return;
    const cs = getComputedStyle(rotulo);
    _ok(cs.marginBottom === '0px', 'rótulo margin-bottom: ' + cs.marginBottom);
    _ok(cs.fontWeight === '400', 'rótulo font-weight: ' + cs.fontWeight);
    const cx = rotulo.querySelector('input');
    if (cx) _ok(getComputedStyle(cx).paddingTop === '0px', 'checkbox padding-top: ' + getComputedStyle(cx).paddingTop);
});

// ---- Verificação da entrada por produto (2.96.14)
function cenarioVerificacaoEntrada() {
    // NF do Leandro: principal 1770 (CTI), adicional 1764 (Santa Casa) só pro eletrodo 629.
    // IOEXOL (1001043) e IPRATROPIO (170) existem nos dois pedidos, do mesmo fornecedor (HDL);
    // no 1770 estão cotados por OUTRO fornecedor — era isso que fazia a verificação cruzar com o cotado do 1764.
    const CNPJ_HDL = '11222333000144';
    const salvo = {
        nfe: nfeInfoAtual, itens: itensXmlDetectados.slice(), pedido: pedidoSelecionadoXml,
        adicionais: pedidosAdicionaisXml.slice(), escopo: { ...escopoAdicionalXml },
        banco: { ...bancoAssociacoesFornecedor }, cotacoes: listaCotacoes.slice(),
        nfs: listaNfsProcessadas.slice(), semCot: semCotacaoNfXml
    };
    nfeInfoAtual = { nNF: '123', serie: '1', cnpjEmit: CNPJ_HDL, fornecedor: 'HDL', emissao: '2026-12-09', valorTotal: 1000 };
    semCotacaoNfXml = false;
    pedidoSelecionadoXml = '1770';
    pedidosAdicionaisXml.length = 0; pedidosAdicionaisXml.push('1764');
    escopoAdicionalXml = { '1764': ['629'] }; // ele marcou só o eletrodo
    listaCotacoes.length = 0;
    listaCotacoes.push(
        { pedido: '1770', origem: 'CTI', fornecedores: [], itens: [
            { codProduto: '629', cnpjFornecedor: CNPJ_HDL, precoUnitario: '1', quantidade: '3' },
            { codProduto: '1001043', cnpjFornecedor: '99999999000100', precoUnitario: '1', quantidade: '10' },
            { codProduto: '170', cnpjFornecedor: '99999999000100', precoUnitario: '1', quantidade: '50' }
        ] },
        { pedido: '1764', origem: 'Santa Casa', fornecedores: [], itens: [
            { codProduto: '629', cnpjFornecedor: CNPJ_HDL, precoUnitario: '1.1', quantidade: '5' },
            { codProduto: '1001043', cnpjFornecedor: CNPJ_HDL, precoUnitario: '1', quantidade: '5' },
            { codProduto: '170', cnpjFornecedor: CNPJ_HDL, precoUnitario: '1', quantidade: '20' }
        ] }
    );
    bancoAssociacoesFornecedor = {};
    const assoc = (cProd, cod) => { bancoAssociacoesFornecedor[chaveAssociacaoFornecedor(CNPJ_HDL, cProd)] = { codigoSmartCompras: cod }; };
    assoc('C629', '629'); assoc('C1001043', '1001043'); assoc('C170', '170');
    const item = (cProd, xProd, q, v) => ({ cProd, xProd, qComOriginal: q, vUnComOriginal: v, fator: 1, suspeito: false, semCotacao: false });
    itensXmlDetectados.length = 0;
    itensXmlDetectados.push(
        item('C629', 'ELETRODO COM GEL ECG', 5, 1.1),
        item('C1001043', 'IOEXOL 300MG/ML', 5, 1),
        item('C170', 'IPRATROPIO [GEN] 0,25MG/ML FR 20ML', 30, 1)
    );
    listaNfsProcessadas.length = 0;
    listaNfsProcessadas.push(
        { nf: '999', serie: '1', cnpjFornecedor: CNPJ_HDL, pedido: '1770', itens: [
            { codigoSmartCompras: '1001043', quantidade: 5, fatorAplicado: 1 },
            { codigoSmartCompras: '170', quantidade: 20, fatorAplicado: 1 }
        ] },
        // NF antiga multi-pedido com IOEXOL lançado no 1764: não pode somar pro 1770
        { nf: '998', serie: '1', cnpjFornecedor: CNPJ_HDL, pedido: '1770', pedidos: ['1770', '1764'], escopoAdicional: { '1764': ['629'] }, itens: [
            { codigoSmartCompras: '1001043', quantidade: 100, fatorAplicado: 1, pedidoItem: '1764' }
        ] }
    );
    return salvo;
}
function restaurarVerificacaoEntrada(salvo) {
    nfeInfoAtual = salvo.nfe;
    itensXmlDetectados.length = 0; itensXmlDetectados.push(...salvo.itens);
    pedidoSelecionadoXml = salvo.pedido;
    pedidosAdicionaisXml.length = 0; pedidosAdicionaisXml.push(...salvo.adicionais);
    escopoAdicionalXml = salvo.escopo;
    bancoAssociacoesFornecedor = salvo.banco;
    listaCotacoes.length = 0; listaCotacoes.push(...salvo.cotacoes);
    listaNfsProcessadas.length = 0; listaNfsProcessadas.push(...salvo.nfs);
    semCotacaoNfXml = salvo.semCot;
}
teste('Verificação da entrada por produto', 'Produtos do principal não são cruzados com o cotado da adicional', () => {
    if (typeof verificacoesItensXml !== 'function' || typeof nfeInfoAtual === 'undefined' || typeof chaveAssociacaoFornecedor !== 'function') return;
    const salvo = cenarioVerificacaoEntrada();
    try {
        const avisos = verificacoesItensXml(null);
        const acima = avisos.filter(a => /quantidade acima da cotada/.test(a.texto));
        _ok(!acima.length, 'avisos indevidos: ' + acima.map(a => a.texto).join(' | '));
    } finally { restaurarVerificacaoEntrada(salvo); }
});
teste('Verificação da entrada por produto', 'IOEXOL acima da cotada cita o cotado do pedido principal (10, não 5)', () => {
    if (typeof verificacoesItensXml !== 'function' || typeof nfeInfoAtual === 'undefined' || typeof chaveAssociacaoFornecedor !== 'function') return;
    const salvo = cenarioVerificacaoEntrada();
    try {
        itensXmlDetectados.find(i => i.cProd === 'C1001043').qComOriginal = 11;
        const avisos = verificacoesItensXml(null);
        const w = avisos.find(a => /IOEXOL/.test(a.texto) && /quantidade acima da cotada/.test(a.texto));
        _ok(w, 'sem aviso de IOEXOL acima da cotada: ' + JSON.stringify(avisos.map(a => a.texto)));
        _ok(/cotado 10/.test(w.texto), 'cotado errado (devia ser o do 1770): ' + w.texto);
    } finally { restaurarVerificacaoEntrada(salvo); }
});
teste('Verificação da entrada por produto', 'Sem escopo, o eletrodo volta a ser cruzado com o principal (controle)', () => {
    if (typeof verificacoesItensXml !== 'function' || typeof nfeInfoAtual === 'undefined' || typeof chaveAssociacaoFornecedor !== 'function') return;
    const salvo = cenarioVerificacaoEntrada();
    try {
        escopoAdicionalXml = {};
        const avisos = verificacoesItensXml(null);
        const w = avisos.find(a => /ELETRODO/.test(a.texto) && /quantidade acima da cotada/.test(a.texto));
        _ok(w && /cotado 3/.test(w.texto), 'sem o aviso esperado do eletrodo: ' + JSON.stringify(avisos.map(a => a.texto)));
    } finally { restaurarVerificacaoEntrada(salvo); }
});
teste('Verificação da entrada por produto', 'Escopo padrão da adicional só traz os produtos que são dela', () => {
    if (typeof escopoPadraoAdicionalXml !== 'function' || typeof nfeInfoAtual === 'undefined' || typeof chaveAssociacaoFornecedor !== 'function') return;
    const salvo = cenarioVerificacaoEntrada();
    try {
        escopoAdicionalXml = {}; // sem marcação explícita: vale o padrão
        const padrao = escopoPadraoAdicionalXml('1764');
        _ok(!padrao.includes('1001043') && !padrao.includes('170'), 'padrão cruzando produto do principal: ' + padrao.join(','));
    } finally { restaurarVerificacaoEntrada(salvo); }
});

// ---- Leitor de código de barras (2.95.0)
teste('Leitor de código de barras', 'Motor é zxing-wasm 3.1.8 via CDN', () => {
    const info = LEITOR.leitor();
    _ok(info.motor === 'zxing-wasm' && info.versao === '3.1.8', info.motor + ' ' + info.versao);
    _ok(info.urls[0] === 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.8/dist/iife/reader/index.js', info.urls[0]);
    _ok(info.urls[1] === 'https://unpkg.com/zxing-wasm@3.1.8/dist/iife/reader/index.js', info.urls[1]);
    _ok(!info.urls.join(' ').includes('@zxing/library'), 'ainda usa ZXing JS puro');
});
teste('Leitor de código de barras', 'Loop ao vivo só tem códigos 1D, Code 128 em primeiro', () => {
    const f = LEITOR.leitor().formatosAoVivo;
    _ok(f[0] === 'Code128', 'primeiro é ' + f[0]);
    _ok(!f.includes('QRCode') && !f.includes('DataMatrix') && !f.includes('PDF417') && !f.includes('Aztec'), '2D no loop ao vivo: ' + f.join(','));
    _ok(f.length <= 10, f.length + ' formatos');
});
teste('Leitor de código de barras', 'Foto tenta o conjunto amplo, com 2D', () => {
    const f = LEITOR.leitor().formatosFoto;
    _ok(f.includes('Code128') && f.includes('QRCode') && f.includes('DataMatrix') && f.includes('PDF417'), f.join(','));
});
teste('Leitor de código de barras', 'Câmera pedida em 1280x720, não Full HD', () => {
    const c = LEITOR.leitor().camera;
    _ok(c.largura === 1280 && c.altura === 720, c.largura + 'x' + c.altura);
});
teste('Leitor de código de barras', 'Interface pública intacta (scan e lerFoto)', () => {
    _ok(typeof LEITOR.scan === 'function' && typeof LEITOR.lerFoto === 'function', 'scan/lerFoto');
});

// ---- Leitor de código de barras — foto da galeria (2.96.7)
teste('Leitor de código de barras — foto da galeria', 'LEITOR.lerFoto existe', () => {
    _ok(typeof LEITOR.lerFoto === 'function', 'sem LEITOR.lerFoto');
});
teste('Leitor de código de barras — foto da galeria', 'leitorInfo anuncia upload de foto', () => {
    _ok(LEITOR.leitor().uploadFoto === true, 'sem uploadFoto');
});
teste('Leitor de código de barras — foto da galeria', 'Modal tem botão de galeria sem capture', () => {
    const src = LEITOR.scan.toString(), i = src.indexOf('id="fotoGaleria"');
    _ok(i >= 0, 'sem input fotoGaleria');
    const tag = src.slice(i, src.indexOf('>', i));
    _ok(!tag.includes('capture'), 'galeria com capture: ' + tag);
    _ok(tag.includes('accept="image/*"'), 'galeria sem accept image/*: ' + tag);
});
teste('Leitor de código de barras — foto da galeria', 'Tirar foto continua abrindo a câmera', () => {
    const src = LEITOR.scan.toString(), i = src.indexOf('id="foto"');
    _ok(i >= 0, 'sem input foto');
    const tag = src.slice(i, src.indexOf('>', i));
    _ok(tag.includes('capture="environment"'), 'tirar foto sem capture: ' + tag);
});
teste('Leitor de código de barras — foto da galeria', 'Os dois botões usam o mesmo leitor de foto', () => {
    const src = LEITOR.scan.toString();
    _ok(src.includes('lerFoto('), 'scan sem lerFoto');
    _ok((src.match(/addEventListener\("change",aoFoto\)/g) || []).length === 2, 'aoFoto não está nos dois botões');
});
// ---- Equipamentos removido (2.96.107)
teste('Equipamentos removido', 'Sem tela, menu, script nem módulo; o leitor de código segue funcionando', () => {
    _ok(!document.getElementById('screen-equipamentos'), 'tela ainda existe');
    _ok(!document.querySelector('script[src*="equipamentos"]'), 'script de equipamentos ainda carregado');
    _ok(!document.querySelector('[onclick*="screen-equipamentos"]'), 'menu ainda aponta para equipamentos');
    _ok(typeof window.EQP === 'undefined' && typeof montarOuMostrarEquipamentos === 'undefined' && typeof cadastrarEquipamentoDaNf === 'undefined', 'sobrou código de equipamentos');
    _ok(window.LEITOR && typeof LEITOR.scan === 'function' && typeof LEITOR.lerFoto === 'function', 'leitor de código não carregou');
    _ok(!AJUDA_CATEGORIAS.includes('Equipamentos') && !AJUDA_ARTIGOS.some(a => a.id === 'equipamentos'), 'ajuda ainda cita equipamentos');
});
teste('Leitor de código de barras — foto da galeria', 'Buscar XML tem atalho de foto', () => {
    _ok(iniciarLeituraFoto.toString().includes('busca-xml-foto-input'), 'sem busca-xml-foto-input');
    _ok(aoEscolherFotoChave.toString().includes('lerFoto'), 'aoEscolherFotoChave sem lerFoto');
});

// ---- Verificador responsivo (2.95.1)
teste('Verificador responsivo', 'Popup dos finalizados usa o tamanho da tela, não fixo', () => {
    const src = smartFinBookmarklet.toString();
    _ok(src.includes('availWidth') && src.includes('availHeight'), 'sem availWidth/availHeight');
    _ok(src.includes('Math.min(560') && src.includes('Math.min(720'), 'sem teto 560x720');
    _ok(!/W = 1100/.test(src) && !/H = 780/.test(src) && !/Math\.min\(1200/.test(src), 'ainda com tamanho antigo');
    _ok(src.includes("window.open(url, 'dadosnfImportar'"), 'sem window.open');
    _ok(src.includes('O navegador bloqueou a janela'), 'sem aviso de bloqueio');
    _ok(src.includes('__finCelular'), 'sem caminho do iPhone');
});
teste('Verificador responsivo', 'Popup do histórico só encolhe em tela pequena', () => {
    const src = smartHistBookmarklet.toString();
    _ok(src.includes('availWidth') && src.includes('availHeight'), 'sem availWidth/availHeight');
    _ok(src.includes('Math.min(560') && src.includes('Math.min(720'), 'sem teto 560x720');
    _ok(!/var W = 560, H = 720/.test(src), 'ainda com tamanho fixo');
});
teste('Verificador responsivo', 'Janela nunca sai da tela', () => {
    [smartFinBookmarklet, smartHistBookmarklet].forEach(fn => {
        const src = fn.toString();
        _ok(src.includes('x + W > aw') && src.includes('y + H > ah'), fn.name + ': sem travar na borda da tela');
        _ok(src.includes('Math.max(0,'), fn.name + ': sem travar em zero');
    });
});
teste('Verificador responsivo', 'Tela de finalizados é coluna estreita, sem grade larga', () => {
    const textos = [];
    const andar = rs => { for (const r of rs) { try { textos.push(r.cssText || ''); if (r.cssRules) andar(r.cssRules); } catch (e) { } } };
    for (const folha of document.styleSheets) { try { andar(folha.cssRules || []); } catch (e) { } }   // 2.96.28: cada folha no seu try — a de outro domínio (ícones, fontes) lança erro e parava a leitura antes do style.css
    const tudo = textos.join('\n');
    _ok(/#fin-main\s*\{[^}]*max-width:\s*520px/.test(tudo), '#fin-main sem 520px');
    _ok(!/\.fin-grade/.test(tudo), 'fin-grade ainda existe');
    _ok(/\.fin-barra\s*\{[^}]*position:\s*fixed/.test(tudo), 'fin-barra sem position fixed');
    _ok(/\.fin-chip\s*\{[^}]*max-width:\s*476px/.test(tudo), 'fin-chip sem 476px');
});
teste('Verificador responsivo', 'Tela vazia fica numa coluna só, centralizada', () => {
    const dadosAntes = finDados, cotAntes = listaCotacoes;
    try {
        listaCotacoes = [{ pedido: '123' }];
        finDados = { lista: [{ pedido: '123', categorias: 'Teste', fim: '07/12/2026 10:00', inicio: '07/12/2026 09:00', usuario: 'Teste' }] };
        finDesenhar(false);
        const html = document.getElementById('fin-main').innerHTML;
        _ok(html.includes('fin-vazio'), 'sem fin-vazio');
        _ok(html.includes('fin-hero-icone'), 'sem fin-hero-icone');
        _ok(!html.includes('fin-grade'), 'ainda com fin-grade');
        _ok(!html.includes('onb-top'), 'ainda com onb-top');
        _ok(html.includes('Tudo em dia'), 'sem "Tudo em dia"');
        _ok(html.includes('Ver os 1 que já têm cotação'), 'sem botão dos que já têm cotação');
    } finally { finDados = dadosAntes; listaCotacoes = cotAntes; finFechar(); }
});

// ---- Verificador igual ao histórico (2.95.2)
teste('Verificador igual ao histórico', 'Abertura da janela idêntica à do histórico', () => {
    const bloco = fn => { const m = fn.toString().match(/var aw =[\s\S]*?if \(x \+ W > aw\)[^\n]*/); return m ? m[0] : ''; };
    const a = bloco(smartFinBookmarklet), b = bloco(smartHistBookmarklet);
    _ok(a.length > 50, 'bloco dos finalizados não achado');
    _ok(a === b, 'aberturas diferentes');
    _ok(smartFinBookmarklet.toString().includes("window.open(url, 'dadosnfImportar'"), 'sem window.open');
    _ok(smartHistBookmarklet.toString().includes("'dadosnfImportar'"), 'histórico sem o mesmo nome de janela');
});
teste('Verificador igual ao histórico', 'Tela de finalizados no visual do histórico', () => {
    const dadosAntes = finDados, cotAntes = listaCotacoes;
    try {
        listaCotacoes = [];
        finDados = { lista: [
            { pedido: '101', categorias: 'Cat A', fim: '07/12/2026 10:00', inicio: '06/12/2026 09:00', usuario: 'Fulano' },
            { pedido: '102', categorias: 'Cat B', fim: '06/12/2026 10:00', inicio: '05/12/2026 09:00', usuario: 'Beltrano' }
        ] };
        finDesenhar(false);
        const html = document.getElementById('fin-main').innerHTML;
        _ok(html.includes('fin-topo'), 'sem fin-topo');
        _ok(html.includes('fin-mark'), 'sem fin-mark');
        _ok(html.includes('fin-corpo'), 'sem fin-corpo');
        _ok(html.includes('fin-barra'), 'sem fin-barra');
        _ok(html.includes('fin-chip'), 'sem fin-chip');
        _ok(!html.includes('fin-grade'), 'ainda com fin-grade');
        _ok(!html.includes('onb-top') && !html.includes('onb-stage') && !html.includes('onb-foot') && !html.includes('fin-rodape'), 'ainda com chrome do assistente');
        _ok(html.includes('2 pedidos novos finalizados'), 'sem título dos novos');
        _ok(html.includes('Fechar') && !html.includes('Adicionar cotação do pedido') && !html.includes('finAdicionar('), 'varredura simples: só informa, sem pedir XML (barra com Fechar)');
        _ok(html.includes('Outros novos'), 'sem seção dos outros');
    } finally { finDados = dadosAntes; listaCotacoes = cotAntes; finFechar(); }
});
teste('Verificador igual ao histórico', 'Varredura simples: só Ignorar no cartão, sem Adicionar cotação', () => {
    const dadosAntes = finDados, cotAntes = listaCotacoes;
    try {
        listaCotacoes = [{ pedido: '999' }];
        finDados = { lista: [
            { pedido: '101', categorias: 'Cat A', fim: '07/12/2026 10:00', inicio: '06/12/2026 09:00', usuario: 'Fulano' },
            { pedido: '102', categorias: 'Cat B', fim: '06/12/2026 10:00', inicio: '05/12/2026 09:00', usuario: 'Beltrano' },
            { pedido: '999', categorias: 'Cat C', fim: '05/12/2026 10:00', inicio: '04/12/2026 09:00', usuario: 'Ciclano' }
        ] };
        finDesenhar(false);
        const html = document.getElementById('fin-main').innerHTML;
        _ok(html.includes("finIgnorar('102')") && !html.includes("finAdicionar('102')"), 'cartão só com Ignorar (sem Adicionar cotação)');
        _ok(html.includes("finIgnorar('102')"), 'sem Ignorar no cartão');
        _ok(html.includes("finIgnorar('101')"), 'sem Ignorar na barra');
        _ok(html.includes('Ver os 1 que já têm cotação'), 'sem botão dos que já têm cotação');
    } finally { finDados = dadosAntes; listaCotacoes = cotAntes; finFechar(); }
});
teste('Verificador igual ao histórico', 'Tela vazia é um herói centralizado', () => {
    const dadosAntes = finDados, cotAntes = listaCotacoes;
    try {
        listaCotacoes = [{ pedido: '123' }];
        finDados = { lista: [{ pedido: '123', categorias: 'Teste', fim: '07/12/2026 10:00', inicio: '07/12/2026 09:00', usuario: 'Teste' }] };
        finDesenhar(false);
        const html = document.getElementById('fin-main').innerHTML;
        _ok(html.includes('fin-vazio'), 'sem fin-vazio');
        _ok(html.includes('fin-hero-icone'), 'sem fin-hero-icone');
        _ok(html.includes('Tudo em dia'), 'sem "Tudo em dia"');
        _ok(html.includes('fin-chip') && html.includes('Fechar'), 'sem botão Fechar na barra');
    } finally { finDados = dadosAntes; listaCotacoes = cotAntes; finFechar(); }
});

// ---- DANFE modelo novo (2.96.4)
const XML_DANFE_DEZ = '<?xml version="1.0" encoding="UTF-8"?>' +
'<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe Id="NFe31261212345678000195550010000000011000000001" versao="4.00">' +
'<ide><cUF>31</cUF><cNF>00000001</cNF><natOp>VENDA</natOp><mod>55</mod><serie>1</serie><nNF>1</nNF><dhEmi>2026-12-02T10:00:00-03:00</dhEmi><dhSaiEnt>2026-12-02T10:00:00-03:00</dhSaiEnt><tpNF>1</tpNF><idDest>1</idDest><cMunFG>3106200</cMunFG><tpImp>1</tpImp><tpEmis>1</tpEmis><cDV>1</cDV><tpAmb>1</tpAmb><finNFe>1</finNFe><indFinal>0</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>1.0</verProc></ide>' +
'<emit><CNPJ>12345678000195</CNPJ><xNome>FORNECEDOR TESTE LTDA</xNome><xFant>FORNECEDOR TESTE</xFant><enderEmit><xLgr>RUA TESTE</xLgr><nro>100</nro><xBairro>CENTRO</xBairro><cMun>3106200</cMun><xMun>BELO HORIZONTE</xMun><UF>MG</UF><CEP>30100000</CEP><cPais>1058</cPais><xPais>BRASIL</xPais><fone>3133333333</fone></enderEmit><IE>1234567890123</IE><CRT>3</CRT></emit>' +
'<dest><CNPJ>16968547000115</CNPJ><xNome>SANTA CASA DE ARCOS</xNome><enderDest><xLgr>R GETULIO VARGAS</xLgr><nro>118</nro><xBairro>CENTRO</xBairro><cMun>3106200</cMun><xMun>ARCOS</xMun><UF>MG</UF><CEP>35588000</CEP><cPais>1058</cPais><xPais>BRASIL</xPais><fone>3733597230</fone></enderDest><indIEDest>1</indIEDest><IE>ISENTO</IE></dest>' +
'<det nItem="1"><prod><cProd>1</cProd><cEAN>SEM GTIN</cEAN><xProd>ITEM TESTE ALFA</xProd><NCM>30049069</NCM><CFOP>5102</CFOP><uCom>CX</uCom><qCom>2.0000</qCom><vUnCom>2740.0000</vUnCom><vProd>5480.00</vProd><cEANTrib>SEM GTIN</cEANTrib><uTrib>CX</uTrib><qTrib>2.0000</qTrib><vUnTrib>2740.0000</vUnTrib><indTot>1</indTot></prod><imposto><ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>5480.00</vBC><pICMS>18.00</pICMS><vICMS>986.40</vICMS></ICMS00></ICMS><IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vBC>0.00</vBC><pIPI>0.00</pIPI><vIPI>0.00</vIPI></IPITrib></IPI><IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>5480.00</vBC><gIBSUF><pIBSUF>0.10</pIBSUF><vIBSUF>5.48</vIBSUF></gIBSUF><gIBSMun><pIBSMun>0.00</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun><gCBS><pCBS>0.90</pCBS><vCBS>49.32</vCBS></gCBS><vIBS>5.48</vIBS></gIBSCBS></IBSCBS></imposto></det>' +
'<det nItem="2"><prod><cProd>2</cProd><cEAN>SEM GTIN</cEAN><xProd>ITEM TESTE BETA</xProd><NCM>30049069</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>3.0000</qCom><vUnCom>100.0000</vUnCom><vProd>300.00</vProd><cEANTrib>SEM GTIN</cEANTrib><uTrib>UN</uTrib><qTrib>3.0000</qTrib><vUnTrib>100.0000</vUnTrib><indTot>1</indTot></prod><imposto><ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>300.00</vBC><pICMS>18.00</pICMS><vICMS>54.00</vICMS></ICMS00></ICMS><IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vBC>0.00</vBC><pIPI>0.00</pIPI><vIPI>0.00</vIPI></IPITrib></IPI><IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>300.00</vBC><gIBSUF><pIBSUF>0.10</pIBSUF><vIBSUF>0.30</vIBSUF></gIBSUF><gIBSMun><pIBSMun>0.00</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun><gCBS><pCBS>0.90</pCBS><vCBS>2.70</vCBS></gCBS><vIBS>0.30</vIBS></gIBSCBS></IBSCBS></imposto></det>' +
'<total><ICMSTot><vBC>5780.00</vBC><vICMS>1040.40</vICMS><vICMSDeson>0.00</vICMSDeson><vFCPUFDest>0.00</vFCPUFDest><vICMSUFDest>0.00</vICMSUFDest><vICMSUFRemet>0.00</vICMSUFRemet><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>5780.00</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>0.00</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS><vOutro>0.00</vOutro><vNF>5780.00</vNF><vTotTrib>0.00</vTotTrib></ICMSTot><IBSCBSTot><vBCIBSCBS>5780.00</vBCIBSCBS><gIBS><vIBS>5.78</vIBS><gIBSUF><vIBSUF>5.78</vIBSUF></gIBSUF><gIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun><vIBSMono>0.00</vIBSMono></gIBS><gCBS><vCBS>52.02</vCBS><vCBSMono>0.00</vCBSMono></gCBS><vIS>0.00</vIS></IBSCBSTot></total>' +
'<transp><modFrete>9</modFrete></transp><infAdic><infCpl>TESTE</infCpl></infAdic>' +
'</infNFe></NFe><protNFe versao="4.00"><infProt><tpAmb>1</tpAmb><verAplic>1.0</verAplic><chNFe>31261212345678000195550010000000011000000001</chNFe><dhRecbto>2026-12-02T10:05:00-03:00</dhRecbto><nProt>131260000000001</nProt><digVal>AAAA</digVal><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe></nfeProc>';
const XML_DANFE_NOV = XML_DANFE_DEZ.replace('2026-12-02T10:00:00-03:00', '2026-11-30T10:00:00-03:00').replace('2026-12-02T10:05:00-03:00', '2026-11-30T10:05:00-03:00');
// textos do PDF gerado, com posição em mm (o X da operação vem em pontos; 1 pt = 25,4/72 mm)
function danfeTextos(bytes) { const s = new TextDecoder('latin1').decode(bytes); const out = []; const re = /BT \/F\d (\d+(?:\.\d+)?) Tf (\d+(?:\.\d+)?) (\d+(?:\.\d+)?) Td \(((?:\\.|[^\\()])*)\) Tj ET/g; let m; while ((m = re.exec(s))) out.push({ size: +m[1], x: +m[2] * 25.4 / 72, y: +m[3], txt: m[4].replace(/\\(.)/g, '$1') }); return out; }
// largura em mm de um número no Times (dígito 500, ponto e vírgula 250, por mil do tamanho)
function danfeLargNum(txt, size) { let w = 0; for (const ch of txt) w += (ch === '.' || ch === ',') ? 250 : 500; return w * size / 1000 * 25.4 / 72; }
teste('DANFE modelo novo', 'Quantidade e preço unitário não se sobrepõem', () => {
    const antes = danfeModeloNovo.ativo();
    try {
        danfeModeloNovo.definir(true);
        const r = gerarDanfePdf(XML_DANFE_DEZ); _ok(r.layout === 'novo', 'layout ' + r.layout);
        const ops = danfeTextos(r.bytes);
        const qtd = ops.find(o => o.txt === '2,0000'), vun = ops.find(o => o.txt === '2.740,0000');
        const vtot = ops.find(o => o.txt === '5.480,00' && qtd && Math.abs(o.y - qtd.y) < 0.2);
        _ok(qtd && vun && vtot, 'textos do item não achados');
        _ok(Math.abs(vun.y - qtd.y) < 0.2 && Math.abs(vtot.y - qtd.y) < 0.2, 'não estão na mesma linha');
        _ok(qtd.x + danfeLargNum('2,0000', qtd.size) + 0.5 < vun.x, 'quantidade invade o preço unitário');
        _ok(vun.x + danfeLargNum('2.740,0000', vun.size) + 0.5 < vtot.x, 'preço unitário invade o total');
        _ok(Math.abs((vun.x + danfeLargNum('2.740,0000', vun.size)) - 118.5) < 0.6, 'VLR UNIT termina em ' + (vun.x + danfeLargNum('2.740,0000', vun.size)).toFixed(2) + ', devia ser 118,5');
        _ok(Math.abs((vtot.x + danfeLargNum('5.480,00', vtot.size)) - 132.5) < 0.6, 'VLR TOTAL termina em ' + (vtot.x + danfeLargNum('5.480,00', vtot.size)).toFixed(2) + ', devia ser 132,5');
    } finally { danfeModeloNovo.definir(antes); }
});
teste('DANFE modelo novo', 'Linhas do item mais espaçadas no modelo novo', () => {
    const antes = danfeModeloNovo.ativo();
    try {
        danfeModeloNovo.definir(true);
        const oN = danfeTextos(gerarDanfePdf(XML_DANFE_DEZ).bytes), oA = danfeTextos(gerarDanfePdf(XML_DANFE_NOV).bytes);
        const aN = oN.find(o => o.txt === 'ITEM TESTE ALFA'), bN = oN.find(o => o.txt === 'ITEM TESTE BETA');
        const aA = oA.find(o => o.txt === 'ITEM TESTE ALFA'), bA = oA.find(o => o.txt === 'ITEM TESTE BETA');
        _ok(aN && bN && aA && bA, 'itens não achados no PDF');
        const dN = Math.abs(bN.y - aN.y) * 25.4 / 72, dA = Math.abs(bA.y - aA.y) * 25.4 / 72;
        _ok(dN > 10.8 && dN < 12.2, 'espaço novo ' + dN.toFixed(2) + ' mm');
        // no antigo o item tem 1 linha só (sem a linha de NCM), então a distância é 1 x 2,47 + 1,0 = 3,47 mm — o antigo não muda
        _ok(dA > 2.8 && dA < 4.2, 'espaço antigo ' + dA.toFixed(2) + ' mm');
    } finally { danfeModeloNovo.definir(antes); }
});
teste('DANFE modelo novo', 'Chave desliga o modelo novo mesmo em dezembro', () => {
    const antes = danfeModeloNovo.ativo();
    try {
        danfeModeloNovo.definir(false); _ok(gerarDanfePdf(XML_DANFE_DEZ).layout === 'antigo', 'desligado ainda sai novo');
        danfeModeloNovo.definir(true); _ok(gerarDanfePdf(XML_DANFE_DEZ).layout === 'novo', 'ligado não sai novo');
    } finally { danfeModeloNovo.definir(antes); }
});
teste('DANFE modelo novo', 'Nota de novembro continua no antigo', () => {
    const antes = danfeModeloNovo.ativo();
    try { danfeModeloNovo.definir(true); _ok(gerarDanfePdf(XML_DANFE_NOV).layout === 'antigo', 'novembro saiu novo'); } finally { danfeModeloNovo.definir(antes); }
});
teste('DANFE modelo novo', 'Chave aparece no Modo Desenvolvedor', () => {
    const sw = document.getElementById('danfe-novo-sw'); _ok(!!sw, 'sem interruptor na tela');
    const antes = danfeModeloNovo.ativo();
    try {
        danfeModeloNovo.definir(true); _ok(sw.classList.contains('on') && sw.getAttribute('aria-checked') === 'true', 'ligado sem "on"');
        danfeModeloNovo.definir(false); _ok(!sw.classList.contains('on') && sw.getAttribute('aria-checked') === 'false', 'desligado com "on"');
    } finally { danfeModeloNovo.definir(antes); }
});

// ---- DANFE — escolha do modelo na hora de baixar (2.96.21)
teste('DANFE — escolha do modelo', 'Antigo forçado numa nota de dezembro usa a regra antiga', () => {
    const L = window.danfeModeloNovo.layout;
    _ok(typeof L === 'function', 'layoutNovo não exposto');
    _ok(L({ dhEmi: '2026-12-02T10:00:00-03:00' }, 'antigo') === false, 'dezembro forçado antigo saiu novo');
    _ok(L({ dhEmi: '2026-12-02T10:00:00-03:00' }, 'novo') === true, 'dezembro forçado novo saiu antigo');
});
teste('DANFE — escolha do modelo', 'Novo forçado numa nota de novembro usa a regra nova', () => {
    const L = window.danfeModeloNovo.layout;
    _ok(L({ dhEmi: '2026-11-30T10:00:00-03:00' }, 'novo') === true, 'novembro forçado novo saiu antigo');
    _ok(L({ dhEmi: '2026-11-30T10:00:00-03:00' }, 'antigo') === false, 'novembro forçado antigo saiu novo');
});
teste('DANFE — escolha do modelo', 'Escolha forçada vence a chave desligada', () => {
    const antes = window.danfeModeloNovo.ativo();
    try {
        window.danfeModeloNovo.definir(false);
        _ok(window.danfeModeloNovo.layout({ dhEmi: '2026-12-02T10:00:00-03:00' }, 'novo') === true, 'chave desligada + novo forçado saiu antigo');
        _ok(window.danfeModeloNovo.layout({ dhEmi: '2026-12-02T10:00:00-03:00' }, 'antigo') === false, 'chave desligada + antigo forçado saiu novo');
    } finally { window.danfeModeloNovo.definir(antes); }
});
teste('DANFE — escolha do modelo', 'Sem escolha, vale a data de emissão', () => {
    const antes = window.danfeModeloNovo.ativo();
    try {
        window.danfeModeloNovo.definir(true);
        const L = window.danfeModeloNovo.layout;
        _ok(L({ dhEmi: '2026-12-02T10:00:00-03:00' }) === true, 'dezembro sem escolha saiu antigo');
        _ok(L({ dhEmi: '2026-11-30T10:00:00-03:00' }) === false, 'novembro sem escolha saiu novo');
        _ok(L({}) === false, 'sem data saiu novo');
    } finally { window.danfeModeloNovo.definir(antes); }
});
teste('DANFE — escolha do modelo', 'PDF de dezembro com antigo forçado sai no modelo antigo', () => {
    if (typeof DOMParser === 'undefined') return; // sem DOMParser offline, roda no app
    const antes = window.danfeModeloNovo.ativo();
    try {
        window.danfeModeloNovo.definir(true);
        const r = gerarDanfePdf(XML_DANFE_DEZ, 'antigo');
        _ok(r.layout === 'antigo', 'layout ' + r.layout);
        const t = danfeTextos(r.bytes).map(o => o.txt);
        _ok(t.includes('VALOR DO PIS'), 'sem o rótulo antigo VALOR DO PIS');
        _ok(!t.includes('TOTAL DO IBS/CBS/IS'), 'com o título novo TOTAL DO IBS/CBS/IS');
    } finally { window.danfeModeloNovo.definir(antes); }
});
teste('DANFE — escolha do modelo', 'PDF de novembro com novo forçado sai no modelo novo', () => {
    if (typeof DOMParser === 'undefined') return; // sem DOMParser offline, roda no app
    const antes = window.danfeModeloNovo.ativo();
    try {
        window.danfeModeloNovo.definir(true);
        const r = gerarDanfePdf(XML_DANFE_NOV, 'novo');
        _ok(r.layout === 'novo', 'layout ' + r.layout);
        const t = danfeTextos(r.bytes).map(o => o.txt);
        _ok(t.includes('TOTAL DO IBS/CBS/IS'), 'sem o título novo TOTAL DO IBS/CBS/IS');
        _ok(!t.includes('VALOR DO PIS'), 'com o rótulo antigo VALOR DO PIS');
    } finally { window.danfeModeloNovo.definir(antes); }
});
teste('DANFE — escolha do modelo', 'PDF sem escolha segue a data de emissão', () => {
    if (typeof DOMParser === 'undefined') return; // sem DOMParser offline, roda no app
    const antes = window.danfeModeloNovo.ativo();
    try {
        window.danfeModeloNovo.definir(true);
        const rN = gerarDanfePdf(XML_DANFE_DEZ), rA = gerarDanfePdf(XML_DANFE_NOV);
        _ok(rN.layout === 'novo', 'dezembro sem escolha: ' + rN.layout);
        _ok(rA.layout === 'antigo', 'novembro sem escolha: ' + rA.layout);
        _ok(danfeTextos(rN.bytes).some(o => o.txt === 'TOTAL DO IBS/CBS/IS'), 'dezembro sem o título novo');
        _ok(danfeTextos(rA.bytes).some(o => o.txt === 'VALOR DO PIS'), 'novembro sem o rótulo antigo');
    } finally { window.danfeModeloNovo.definir(antes); }
});
teste('DANFE — escolha do modelo', 'Radio da opção fica junto do rótulo, com largura fixa (2.96.22)', () => {
    if (typeof document === 'undefined' || !document.body) return; // fora do app não há DOM real
    danfeModeloAbrir('antigo', '07/12/2026', () => {});
    try {
        const op = document.querySelector('.danfe-modelo-op');
        _ok(!!op, 'sem opção no modal');
        if (!op) return;
        _ok(getComputedStyle(op).display === 'flex', 'rótulo display: ' + getComputedStyle(op).display);
        _ok(getComputedStyle(op).columnGap === '8px', 'rótulo gap: ' + getComputedStyle(op).columnGap);
        const r = op.querySelector('input');
        _ok(!!r, 'sem radio na opção');
        if (r) _ok(getComputedStyle(r).width === '18px', 'radio width: ' + getComputedStyle(r).width);
        _ok(!!op.querySelector('span'), 'texto da opção sem span');
    } finally { closeAllModals(); }
});
teste('DANFE — escolha do modelo', 'Ritmo de 12px entre título, texto, opções e botões (2.96.22)', () => {
    if (typeof document === 'undefined' || !document.body) return; // fora do app não há DOM real
    danfeModeloAbrir('antigo', '07/12/2026', () => {});
    try {
        const m = document.getElementById('danfe-modelo-modal');
        _ok(!!m, 'sem modal');
        if (!m) return;
        const h2 = m.querySelector('h2');
        if (h2) _ok(getComputedStyle(h2).marginBottom === '12px', 'h2 margin-bottom: ' + getComputedStyle(h2).marginBottom);
        const sub = m.querySelector('.danfe-modelo-sub');
        if (sub) _ok(getComputedStyle(sub).marginBottom === '12px', 'sub margin-bottom: ' + getComputedStyle(sub).marginBottom);
        const ops = m.querySelectorAll('.danfe-modelo-op');
        _ok(ops.length === 4, 'opções (2 de modelo + 2 de nome do arquivo): ' + ops.length);
        ops.forEach((op, i) => {
            const cs = getComputedStyle(op);
            _ok(cs.paddingTop === '6px' && cs.paddingBottom === '6px', 'opção ' + (i + 1) + ' padding: ' + cs.paddingTop + ' ' + cs.paddingBottom);
        });
        const ca = m.querySelector('.confirm-actions');
        if (ca) _ok(getComputedStyle(ca).marginTop === '6px', 'botões margin-top: ' + getComputedStyle(ca).marginTop);
    } finally { closeAllModals(); }
});

// ---- Auditoria — cotação pendente (2.96.6: NF do cabeçalho vale como nfRef)
teste('Auditoria — cotação pendente', 'NF do cabeçalho preenche o campo ao escolher o tipo', () => {
    const elNf = document.getElementById('aud-nf'), antes = elNf ? elNf.value : '';
    const divsAntes = divergenciasAuditoria;
    try {
        if (elNf) elNf.value = '374609';
        divergenciasAuditoria = [{ id: 9001, tipo: '', aberto: true, materiais: [], observacao: '', campos: {} }];
        mudarTipoDivergencia(9001, 'cotacao_pendente');
        const d = divergenciasAuditoria.find(x => x.id === 9001);
        _ok(d && d.materiais.length === 1, 'material não criado');
        _ok(d.materiais[0].campos.nfRef === '374609', 'nfRef ' + (d.materiais[0].campos.nfRef || '(vazio)'));
    } finally {
        divergenciasAuditoria = divsAntes;
        if (elNf) elNf.value = antes;
        renderDivergenciasAuditoria();
    }
});
teste('Auditoria — cotação pendente', 'NF digitada no campo nunca é sobrescrita', () => {
    const elNf = document.getElementById('aud-nf'), antes = elNf ? elNf.value : '';
    try {
        if (elNf) elNf.value = '111111';
        _ok(completarNfRefMaterialCotacao({ nfRef: '999999', produto: 'X' }).nfRef === '999999', 'nfRef digitada foi trocada');
        _ok(completarNfRefMaterialCotacao({ produto: 'X' }).nfRef === '111111', 'campo vazio não completou com o cabeçalho');
        if (elNf) elNf.value = '';
        _ok(!completarNfRefMaterialCotacao({ produto: 'X' }).nfRef, 'sem NF em lugar nenhum inventou nfRef');
    } finally { if (elNf) elNf.value = antes; }
});
teste('Auditoria — cotação pendente', 'Linha usa o NF do cabeçalho quando o campo está vazio', () => {
    const elNf = document.getElementById('aud-nf'), antes = elNf ? elNf.value : '';
    const divsAntes = divergenciasAuditoria;
    try {
        if (elNf) elNf.value = '374609';
        divergenciasAuditoria = [{ tipo: 'cotacao_pendente', materiais: [{ campos: { produto: 'DIPIRONA' } }], observacao: '' }];
        const corpo = gerarCorpoAuditoria();
        _ok(corpo.some(l => l.includes('(N.F. 374609)')), 'linha sem NF: ' + corpo.join(' | '));
    } finally {
        divergenciasAuditoria = divsAntes;
        if (elNf) elNf.value = antes;
    }
});
teste('Auditoria — cotação pendente', 'Sem NF em lugar nenhum, a linha sai sem N.F.', () => {
    const elNf = document.getElementById('aud-nf'), antes = elNf ? elNf.value : '';
    const divsAntes = divergenciasAuditoria;
    try {
        if (elNf) elNf.value = '';
        divergenciasAuditoria = [{ tipo: 'cotacao_pendente', materiais: [{ campos: { produto: 'DIPIRONA' } }], observacao: '' }];
        const corpo = gerarCorpoAuditoria();
        _ok(corpo.length === 1 && corpo[0].includes('cotação pendente'), 'linha inesperada: ' + corpo.join(' | '));
        _ok(!corpo[0].includes('(N.F.'), 'linha trouxe NF sem haver NF: ' + corpo[0]);
    } finally {
        divergenciasAuditoria = divsAntes;
        if (elNf) elNf.value = antes;
    }
});

// ---- Funções essenciais
teste('Funções essenciais', 'Funções principais existem', () => {
    const f = ['listaFornecedoresUnificada', 'montarControleNfs', 'formatValorBR', 'numeroFlexivel', 'formatarCnpjExibicao', 'buildSaidaText', 'confirmarVinculoErpComPedido', 'vincularEntidadesFornecedor', 'logoRes', 'entidadeForn', 'showConfirmModal', 'toast', 'entregarArquivoRelCot'];
    const falta = f.filter(n => { try { return typeof eval(n) !== 'function'; } catch (e) { return true; } }); _ok(!falta.length, 'faltam: ' + falta.join(', '));
});
teste('Funções essenciais', 'Telas do Modo Desenvolvedor existem', () => {
    const falta = [...document.querySelectorAll('#dev-lista a[data-screen]')].map(a => a.dataset.screen).filter(id => !document.getElementById(id)); _ok(!falta.length, 'sem tela: ' + falta.join(', '));
});

// ---- Valores e CNPJ
teste('Valores e CNPJ', 'Valores em formato brasileiro', () => { _ok(numeroFlexivel('1.234,56') === 1234.56, '1.234,56'); _ok(numeroFlexivel('10,5') === 10.5, '10,5'); _ok(numeroFlexivel('') === null, 'vazio'); _ok(numeroFlexivel(12) === 12, 'número'); });
teste('Valores e CNPJ', 'formatValorBR', () => _ok(formatValorBR(1234.5) === '1.234,50', formatValorBR(1234.5)));
teste('Valores e CNPJ', 'CNPJ formatado', () => _ok(/^47\.960\.950\/0344-50$/.test(formatarCnpjExibicao('47960950034450')), formatarCnpjExibicao('47960950034450')));
teste('Valores e CNPJ', 'Mesmo CNPJ ignora pontuação', () => _ok(mesmoCnpj('47.960.950/0344-50', '47960950034450') && !mesmoCnpj('47960950034450', '47960950055104')));

// ---- Fornecedores (dados reais, só leitura)
teste('Fornecedores', 'Lista unificada monta sem erro e sem repetir chave', () => { const l = listaFornecedoresUnificada(), ch = new Set(l.map(f => f.chave)); _ok(ch.size === l.length, (l.length - ch.size) + ' chaves repetidas'); });
teste('Fornecedores', 'Ligações apontam para cadastros que existem', () => {
    const ids = new Set(listaFornecedoresSpData.map(d => d.id)), ruins = [];
    listaFornecedoresSpData.forEach(d => (d.entidadesRelacionadas || []).forEach(o => { if (!ids.has(o)) ruins.push(d.nomeReal + '→' + o); })); _ok(!ruins.length, ruins.slice(0, 3).join(' | '));
});
teste('Fornecedores', 'Ligações são de mão dupla', () => {
    const por = {}; listaFornecedoresSpData.forEach(d => { por[d.id] = d; }); const ruins = [];
    listaFornecedoresSpData.forEach(d => (d.entidadesRelacionadas || []).forEach(o => { if (por[o] && !(por[o].entidadesRelacionadas || []).includes(d.id)) ruins.push(d.nomeReal + '↔' + por[o].nomeReal); })); _ok(!ruins.length, ruins.length + ' ligações só de um lado: ' + ruins.slice(0, 2).join(' | '));
});
teste('Fornecedores', 'Código SP Data sem repetição', () => { const v = {}, r = []; listaFornecedoresSpData.forEach(d => { if (d.codigo) { if (v[d.codigo] && v[d.codigo] !== d.id) r.push(d.codigo); v[d.codigo] = d.id; } }); _ok(!r.length, 'repetidos: ' + [...new Set(r)].slice(0, 5).join(', ')); });
teste('Fornecedores', 'Índice de logos monta sem erro', () => { const ix = indiceFornLogo(); _ok(ix && ix.nomes instanceof Map); });

// ---- Logos
teste('Logos', 'Nenhuma logo aponta para uma que não existe', () => {
    const L = logosFornecedores || {}, r = Object.keys(L).filter(k => L[k] && L[k].r && !(L[L[k].r] && (L[L[k].r].u || L[L[k].r].d))); _ok(!r.length, r.slice(0, 3).join(', '));
});
teste('Logos', 'Nenhuma logo aponta para outra que também aponta', () => { const L = logosFornecedores || {}, r = Object.keys(L).filter(k => L[k] && L[k].r && L[L[k].r] && L[L[k].r].r); _ok(!r.length, r.slice(0, 3).join(', ')); });

// ---- Unir fornecedores (com dados de exemplo)
teste('Unir fornecedores', 'Sugere só mesma raiz de CNPJ, nunca por nome', () => comListas(() => {
    const s = ufSugestoes(); _ok(s.length === 1 && s[0].raiz === '01505499', 'sugestões: ' + s.map(x => x.raiz).join(','));
}, [{ id: 'a', nomeReal: 'DORMED SP', cnpjs: [{ cnpj: '01505499000101' }] }, { id: 'b', nomeReal: 'DORMED RJ', cnpjs: [{ cnpj: '01505499000292' }] }, { id: 'c', nomeReal: 'IDEAL', cnpjs: [{ cnpj: '11111111000101' }] }, { id: 'd', nomeReal: 'REDE SAMONTE', cnpjs: [{ cnpj: '22222222000101' }] }]));
teste('Unir fornecedores', 'Cadastros já unidos não são sugeridos de novo', () => comListas(() => _ok(ufSugestoes().length === 0, 'sugeriu par já unido'),
    [{ id: 'a', nomeReal: 'A', entidadesRelacionadas: ['b'], cnpjs: [{ cnpj: '33333333000101' }] }, { id: 'b', nomeReal: 'B', entidadesRelacionadas: ['a'], cnpjs: [{ cnpj: '33333333000202' }] }]));
teste('Unir fornecedores', 'Nome abreviado acha o cadastro (MAGAZINELUIZA, BD, MARINS)', () => comListas(() => {
    const nome = n => (ufCandidatos(n)[0] || {}).d && ufCandidatos(n)[0].d.nomeReal;
    _ok(nome('MAGAZINELUIZA') === 'MAGAZINE LUIZA S.A.', 'MAGAZINELUIZA → ' + nome('MAGAZINELUIZA')); _ok(nome('BD') === 'BD DISTRIBUIDORA LTDA', 'BD → ' + nome('BD')); _ok(nome('WHITE MARINS') === 'WHITE MARTINS GASES LTDA', 'MARINS → ' + nome('WHITE MARINS'));
}, [{ id: 'm', nomeReal: 'MAGAZINE LUIZA S.A.', cnpjs: [] }, { id: 'z', nomeReal: 'BD DISTRIBUIDORA LTDA', cnpjs: [] }, { id: 'w', nomeReal: 'WHITE MARTINS GASES LTDA', cnpjs: [] }]));
teste('Unir fornecedores', 'Nome sem relação não vira sugestão', () => comListas(() => _ok(!ufCandidatos('XYZ COMERCIO').length, 'sugeriu algo para XYZ'), [{ id: 'm', nomeReal: 'MAGAZINE LUIZA S.A.', cnpjs: [] }]));
teste('Unir fornecedores', 'Distância de edição', () => { _ok(ufDist('MARINS', 'MARTINS') === 1); _ok(ufDist('ABC', 'ABC') === 0); });

// ---- NFs (dados reais, só leitura)
teste('NFs', 'Controle de NFs monta sem erro', () => { const l = montarControleNfs(); _ok(Array.isArray(l), 'não é lista'); });
teste('NFs', 'Cada NF do controle tem número e fornecedor', () => { const r = montarControleNfs().filter(v => !v.numeroNf && !v.nf).length; _ok(r === 0, r + ' sem número'); });
teste('NFs', 'Texto de saída monta com as notas atuais', () => { const t = buildSaidaText(notasPendentes.slice(0, 5)); _ok(typeof t === 'string'); });


// ---- Modo Leandro (2.92.0)
function comModoLing(m, fn) { const antes = LING.modo(); try { LING.definir(m); return fn(); } finally { LING.definir(antes); } }
teste('Modo Leandro', 'Regras de erro genéricas devolvem variante Leandro', () => comModoLing('s', () => {
    [['Não consegui copiar.', false, true], ['Erro ao arquivar a NF.', false, true], ['Não foi possível exportar', false, true], ['Não consegui. Tente de novo.', false, true]].forEach(([t, s, e]) => { const v = LING.toast(t, s, e); _ok(v && v !== t, t + ' → ' + v); });
}));
teste('Modo Leandro', 'Regras de instrução e de nada/nenhum devolvem variante Leandro', () => comModoLing('s', () => {
    ['Selecione um fornecedor diferente.', 'Escolha um item da cotação.', 'Informe o número do pedido.', 'Preencha ao menos código e nome.', 'Nenhum pedido recebido.', 'Nada para exportar.', 'Nada para ordenar.'].forEach(t => { const v = LING.toast(t, false, false); _ok(v && v !== t, t + ' → ' + v); });
}));
teste('Modo Leandro', 'Regras de sucesso devolvem variante Leandro', () => comModoLing('s', () => {
    [['Anotação salva!', true, false], ['Cotação atualizada!', true, false], ['Apelido excluído.', true, false], ['Produto cadastrado.', true, false], ['Backup baixado!', true, false], ['Relatório copiado.', true, false], ['Texto limpo.', true, false], ['Relatório gerado.', true, false], ['Vínculo desfeito.', true, false], ['Associação trocada.', true, false]].forEach(([t, s, e]) => { const v = LING.toast(t, s, e); _ok(v && v !== t, t + ' → ' + v); });
}));
teste('Modo Leandro', 'Regras específicas de push, XML e agenda', () => comModoLing('s', () => {
    [['Notificações ativadas neste aparelho.', true, false], ['Teste enviado. A notificação deve chegar em instantes.', true, false], ['Chave enviada. Ela aparece no computador em instantes.', true, false], ['Lembrete salvo.', true, false], ['Escolha salva.', true, false], ['Não consegui ativar as notificações.', false, true], ['O leitor não está disponível agora. Digite a chave.', false, true]].forEach(([t, s, e]) => { const v = LING.toast(t, s, e); _ok(v && v !== t, t + ' → ' + v); });
}));
teste('Modo Leandro', 'Modo Normal devolve o neutro', () => comModoLing('n', () => {
    ['Não consegui copiar.', 'Erro ao arquivar a NF.', 'Anotação salva!', 'Relatório copiado.', 'Notificações ativadas neste aparelho.', 'Nenhum pedido recebido.'].forEach(t => { _ok(LING.toast(t, false, false) === null, t); });
}));
teste('Modo Leandro', 'LING.t muda o texto de notificações ativadas', () => comModoLing('s', () => {
    const n = 'Ativadas. Você recebe os avisos escolhidos abaixo, mesmo com o app fechado.';
    _ok(LING.t(n) !== n, LING.t(n));
}));
teste('Modo Leandro', 'LING.t volta ao neutro no Modo Normal', () => comModoLing('n', () => {
    const n = 'Ativadas. Você recebe os avisos escolhidos abaixo, mesmo com o app fechado.';
    _ok(LING.t(n) === n, LING.t(n));
}));
teste('Modo Leandro', 'LING.fixa muda rótulos e descrições da agenda', () => comModoLing('s', () => {
    _ok(LING.fixa('ag-av-entregas-d', 'Véspera e dia da entrega, e se passar da janela sem marcar') !== 'Véspera e dia da entrega, e se passar da janela sem marcar', 'descrição entregas');
    _ok(LING.fixa('ag-av-pedidosParados-d', 'Prazo vencido e sem sinal de entrega') !== 'Prazo vencido e sem sinal de entrega', 'descrição parados');
}));
teste('Modo Leandro', 'LING.t muda textos do diagnóstico de push', () => comModoLing('s', () => {
    _ok(LING.t('Aparelho cadastrado no Firebase') !== 'Aparelho cadastrado no Firebase', 'cadastrado');
    _ok(LING.t('Permissão: concedida') !== 'Permissão: concedida', 'permissão');
}));
teste('Modo Leandro', 'Regras antigas continuam funcionando', () => comModoLing('s', () => {
    const v1 = LING.toast('Erro ao salvar. Tente novamente.', false, true); _ok(v1 && v1 !== 'Erro ao salvar. Tente novamente.', 'erro-salvar → ' + v1);
    const v2 = LING.toast('🗑️ Nota excluída!', false, false); _ok(v2 && v2 !== '🗑️ Nota excluída!', 'excluida → ' + v2);
    const v3 = LING.toast('Copiado!', true, false); _ok(v3 && v3 !== 'Copiado!', 'copiado → ' + v3);
    const v4 = LING.toast('NF não encontrada.', false, false); _ok(v4 && v4 !== 'NF não encontrada.', 'nf → ' + v4);
    const v5 = LING.toast('Nada para salvar.', false, false); _ok(v5 && v5 !== 'Nada para salvar.', 'nada-para → ' + v5);
}));
teste('Modo Leandro', 'Sucesso com dado próprio continua neutro', () => comModoLing('s', () => {
    _ok(LING.toast('Cotação do pedido #123 atualizada!', true, false) === null, 'pedido #123');
    _ok(LING.toast('Nota atualizada com os dados da NF 123.', true, false) === null, 'nota com dados');
}));
teste('Modo Leandro', 'Fallback genérico só vale para sucesso curto sem dados', () => comModoLing('s', () => {
    const v = LING.toast('Marcada como relatada.', true, false); _ok(v && v !== 'Marcada como relatada.' && v.indexOf('Marcada como relatada') === 0, 'fallback mantém o que foi feito → ' + v);
    _ok(LING.toast('Relatório copiado! Cole no WhatsApp.', true, false) !== null, 'copiado com detalhe tem regra');
}));

// ---- Atualizar pelo zip (commits + recarregar)
teste('Atualizar pelo zip', 'Versão do commit sai da mensagem', () => {
    const a = atzVersaoDoCommit('2.96.5 Commits e recarregar'); _ok(a.versao === '2.96.5' && a.titulo === 'Commits e recarregar', JSON.stringify(a));
    const b = atzVersaoDoCommit('Update index.html'); _ok(b.versao === null && b.titulo === 'Update index.html', JSON.stringify(b));
    const c = atzVersaoDoCommit('2.95.2 Verificador igual ao histórico\n\nDetalhes na linha 2'); _ok(c.versao === '2.95.2' && c.titulo === 'Verificador igual ao histórico', JSON.stringify(c));
});
teste('Atualizar pelo zip', 'Estado do commit compara com a versão atual', () => {
    _ok(atzEstadoCommit('2.96.5', '2.96.5') === 'uso', 'igual devia ser uso');
    _ok(atzEstadoCommit('2.96.6', '2.96.5') === 'disponivel', 'maior devia ser disponivel');
    _ok(atzEstadoCommit('2.96.4', '2.96.5') === 'antiga', 'menor devia ser antiga');
    _ok(atzEstadoCommit(null, '2.96.5') === 'sem-versao', 'sem versão devia ser sem-versao');
});
teste('Atualizar pelo zip', 'Recarregar busca index, css e os arquivos da versão nova', () => {
    const l = atzArquivosRecarregar();
    _ok(l[0] === 'index.html' && l[1] === 'style.css', l.join(','));
    ((HISTORICO_FASES[0] && HISTORICO_FASES[0].arquivos) || []).forEach(a => _ok(l.indexOf(a) >= 0, 'falta ' + a + ': ' + l.join(',')));   // 2.96.28: confere o que a versão atual lista, não um arquivo fixo
    _ok(new Set(l).size === l.length, 'arquivo repetido: ' + l.join(','));
});
teste('Atualizar pelo zip', 'Versão atual sai do histórico', () => { _ok(atzVersaoAtual() === HISTORICO_FASES[0].numero, atzVersaoAtual()); });
teste('Atualizar pelo zip', 'Tela tem a lista de commits e o botão de recarregar', () => {
    _ok(document.getElementById('atz-commits-lista'), 'falta #atz-commits-lista');
    _ok(document.querySelectorAll('[data-atz-recarregar]').length >= 2, 'faltam os botões de recarregar');
    _ok(document.getElementById('atz-versao-atual'), 'falta #atz-versao-atual');
});

// ---- Modo offline (2.96.18)
teste('Modo offline', 'Faixa offline existe e fica escondida com internet', () => {
    if (typeof document === 'undefined' || !document.getElementById) return; // fora do app não há DOM real
    const bar = document.getElementById('offline-bar');
    if (!bar) return; // sem a faixa na tela, nada a medir
    _ok(typeof offlineAtualizar === 'function', 'sem offlineAtualizar');
    offlineAtualizar();
    if (navigator.onLine !== false) _ok(bar.hidden === true, 'faixa visível com internet');
});
teste('Modo offline', 'sw.js entra no ZIP da versão (o cache leva a versão)', () => {
    _ok((HISTORICO_FASES[0].arquivos || []).indexOf('sw.js') >= 0, 'sw.js fora dos arquivos da versão atual');
});

// ---- Histórico no Firebase (2.96.18)
teste('Histórico no Firebase', 'Entrada atual completa (8 campos)', () => {
    const f = HISTORICO_FASES[0];
    ['numero', 'nome', 'data', 'novidades', 'implementado', 'arquivos', 'mudou', 'testar'].forEach(c => _ok(f[c] && (!Array.isArray(f[c]) || f[c].length), `falta ${c}`));
    _ok(!(f.arquivos || []).some(a => /\(/.test(a)), '"arquivos" com parênteses');
});
teste('Histórico no Firebase', 'Só a entrada atual fica no código', () => {
    _ok(HISTORICO_FASES.length === 1, HISTORICO_FASES.length + ' entradas no código');
    _ok(HISTORICO_FASES[0].status === 'atual', 'entrada atual sem status atual');
    const m = (typeof document !== 'undefined' && document.querySelector) ? document.querySelector('meta[name="app-versao"]') : null;
    if (m) _ok(HISTORICO_FASES[0].numero === m.content, 'entrada atual diferente da meta');
});
teste('Histórico no Firebase', 'Mapa arquivo → versão cobre os arquivos da versão atual', () => {
    _ok(typeof HISTORICO_ARQUIVOS !== 'undefined' && HISTORICO_ARQUIVOS, 'sem HISTORICO_ARQUIVOS');
    (HISTORICO_FASES[0].arquivos || []).forEach(a => _ok(HISTORICO_ARQUIVOS[a] === HISTORICO_FASES[0].numero, `${a}: ${HISTORICO_ARQUIVOS[a]}`));
});
teste('Histórico no Firebase', 'Mapa sem versão inválida', () => {
    Object.entries(HISTORICO_ARQUIVOS).forEach(([a, v]) => _ok(/^\d+\.\d+\.\d+$/.test(v), `${a}: ${v}`));
    _ok(Object.keys(HISTORICO_ARQUIVOS).length >= 80, Object.keys(HISTORICO_ARQUIVOS).length + ' arquivos no mapa');
});
teste('Histórico no Firebase', 'Ordem: atual acima da anterior, fase antiga abaixo da 2.x', () => {
    _ok(typeof histOrdem === 'function', 'sem histOrdem');
    _ok(histOrdem(HISTORICO_FASES[0], 0, 371) > histOrdem({ numero: '2.96.17' }, 0, 371), 'atual não está acima da 2.96.17');
    _ok(histOrdem({ numero: 44 }, 315, 371) < histOrdem({ numero: '2.0.1' }, 0, 371), 'fase antiga acima da 2.x');
    const ordens = ['2.96.18', '2.96.17', '2.96.16', '2.10.0', '2.0.1'].map((n, i) => histOrdem({ numero: n }, i, 371));
    for (let i = 1; i < ordens.length; i++) _ok(ordens[i - 1] > ordens[i], 'ordem fora de sequência');
});
teste('Histórico no Firebase', 'Doc da versão usa o número como id e guarda a ordem', () => {
    _ok(typeof histDocVersao === 'function', 'sem histDocVersao');
    const d = histDocVersao(HISTORICO_FASES[0], 0, 371);
    _ok(d.numero === String(HISTORICO_FASES[0].numero), 'numero: ' + d.numero);
    _ok(typeof d.ordem === 'number' && d.ordem > 0, 'ordem: ' + d.ordem);
    ['nome', 'data', 'novidades', 'implementado', 'arquivos', 'mudou', 'testar'].forEach(c => _ok(d[c] !== undefined, 'falta ' + c));
});
teste('Histórico no Firebase', 'Lotes da migração respeitam o limite do Firestore', () => {
    _ok(typeof histLotes === 'function', 'sem histLotes');
    const um = histLotes(new Array(371).fill(0), 400);
    _ok(um.length === 1 && um[0].length === 371, '371 itens deviam dar 1 lote');
    const tres = histLotes(new Array(1000).fill(0), 400);
    _ok(tres.length === 3 && tres[0].length === 400 && tres[1].length === 400 && tres[2].length === 200, '1000 itens deviam dar 3 lotes');
    const vazio = histLotes([], 400);
    _ok(vazio.length === 0, 'lista vazia devia dar 0 lotes');
});
teste('Histórico no Firebase', 'Conferência de arquivos usa o mapa', () => {
    _ok(typeof arqEsperado === 'function', 'sem arqEsperado');
    const esp = arqEsperado();
    _ok(esp['js/23-conferencia-automatica.js'] === '2.96.78', 'js/23: ' + esp['js/23-conferencia-automatica.js']);
    _ok(esp['js/14-historico-mudancas.js'] === '2.96.112', 'js/14: ' + esp['js/14-historico-mudancas.js']);
});

// ---- Publicação no GitHub (2.96.19)
teste('Publicação no GitHub', 'Casa run com commit pelo head_sha', () => {
    const runs = { workflow_runs: [{ id: 1, head_sha: 'aaa', status: 'completed', conclusion: 'success' }, { id: 2, head_sha: 'bbb', status: 'in_progress', conclusion: null }] };
    _ok(atzRunDoCommit(runs, 'bbb') && atzRunDoCommit(runs, 'bbb').id === 2, 'não achou o run');
    _ok(atzRunDoCommit(runs, 'ccc') === null, 'achou run inexistente');
    _ok(atzRunDoCommit({ workflow_runs: [] }, 'aaa') === null, 'lista vazia');
    _ok(atzRunDoCommit(null, 'aaa') === null, 'sem runs');
});
teste('Publicação no GitHub', 'Rótulo: publicando, no ar e falhou', () => {
    _ok(atzRotuloPublicacao({ status: 'in_progress' }).texto === 'Publicando…', 'in_progress');
    _ok(atzRotuloPublicacao({ status: 'queued' }).texto === 'Publicando…', 'queued');
    const ok = atzRotuloPublicacao({ status: 'completed', conclusion: 'success', created_at: '2026-12-09T23:47:00Z', updated_at: '2026-12-09T23:47:46Z' });
    _ok(ok.texto === 'No ar ✓ 46s', 'no ar: ' + ok.texto);
    _ok(atzRotuloPublicacao({ status: 'completed', conclusion: 'success' }).texto === 'No ar ✓', 'no ar sem datas');
    _ok(atzRotuloPublicacao({ status: 'completed', conclusion: 'failure' }).texto === 'Falhou', 'failure');
    _ok(atzRotuloPublicacao({ status: 'completed', conclusion: 'cancelled' }).texto === 'Falhou', 'cancelled');
    _ok(atzRotuloPublicacao(null) === null, 'sem run');
});
teste('Publicação no GitHub', 'Duração: segundos, minutos e horas', () => {
    _ok(atzDuracaoTexto(46) === '46s', '46s');
    _ok(atzDuracaoTexto(80) === '1min 20s', '80s: ' + atzDuracaoTexto(80));
    _ok(atzDuracaoTexto(3661) === '1h 01min', '3661s: ' + atzDuracaoTexto(3661));
    _ok(atzDuracaoTexto(null) === '', 'nulo');
    _ok(atzDuracaoRunSegs({ created_at: '2026-12-09T23:47:00Z', updated_at: '2026-12-09T23:47:46Z' }) === 46, 'run 46s');
    _ok(atzDuracaoRunSegs({}) === null, 'sem datas');
});
teste('Publicação no GitHub', 'Em andamento só para queued e in_progress', () => {
    _ok(atzRunEmAndamento({ status: 'in_progress' }), 'in_progress');
    _ok(atzRunEmAndamento({ status: 'queued' }), 'queued');
    _ok(!atzRunEmAndamento({ status: 'completed' }), 'completed');
    _ok(!atzRunEmAndamento(null), 'nulo');
});
teste('Publicação no GitHub', 'Rótulo do arquivo: adicionado, modificado, removido', () => {
    _ok(atzRotuloArquivo('added') === 'Adicionado', 'added');
    _ok(atzRotuloArquivo('modified') === 'Modificado', 'modified');
    _ok(atzRotuloArquivo('removed') === 'Removido', 'removed');
    _ok(atzRotuloArquivo('renamed') === 'Renomeado', 'renamed');
    _ok(atzRotuloArquivo('x') === 'x', 'desconhecido');
});
teste('Publicação no GitHub', 'HTML dos jobs: nome, status e tempo', () => {
    const h = atzHtmlJobs([{ name: 'build', status: 'completed', conclusion: 'success', started_at: '2026-12-09T23:47:39Z', completed_at: '2026-12-09T23:47:47Z' }, { name: 'deploy', status: 'in_progress', conclusion: null, started_at: '2026-12-09T23:47:53Z', completed_at: null }]);
    _ok(h.indexOf('build') !== -1 && h.indexOf('✓') !== -1, 'build ok');
    _ok(h.indexOf('deploy') !== -1 && h.indexOf('Em andamento') !== -1, 'deploy andando');
    _ok(h.indexOf('8s') !== -1, 'tempo do build');
});
teste('Publicação no GitHub', 'HTML dos arquivos: nome escapado e rótulo', () => {
    const h = atzHtmlArquivosCommit([{ filename: 'js/<x>.js', status: 'added' }, { filename: 'style.css', status: 'modified' }]);
    _ok(h.indexOf('&lt;x&gt;') !== -1, 'não escapou');
    _ok(h.indexOf('Adicionado') !== -1 && h.indexOf('Modificado') !== -1, 'rótulos');
    _ok(atzHtmlArquivosCommit([]).indexOf('Nenhum arquivo') !== -1, 'vazio');
});

// ---- Cartão do Controle de NFs: tocar abre o editor (2.96.20)
function itemControleTeste() {
    return { chave: 'nf-teste-1', tipo: 'nf', situacao: 'recebida', nomeFornecedor: 'SOMA', cnpj: '12345678000195', numeroNf: '399382', serie: '1', dataISO: '2026-12-08', venc: '07/01/2027', valorTxt: 'R$ 1.234,56', pedido: '1764', emAberto: true, observacao: '', financeiro: null, arquivada: false, nf: { id: 'nf123', itens: [] }, erp: null };
}
teste('Cartão do Controle de NFs', 'Toque fora da seleção abre o editor', () => {
    selecaoControleAtiva = false;
    const it = itemControleTeste();
    const alvo = alvoToqueCardControle(it);
    _ok(alvo && alvo.acao === 'editar' && alvo.id === 'nf123', 'alvo: ' + JSON.stringify(alvo));
    const h = renderCardControleNf(it);
    _ok(h.indexOf('class="ctl-card controle-item tocavel"') !== -1, 'sem classe tocavel');
    _ok(h.indexOf('onclick="abrirEditorNf(\'nf123\')"') !== -1 && h.indexOf('onclick="abrirEditorNf(\'nf123\')"') < h.indexOf('ctl-bar'), 'toque do cartão não abre o editor');
});
teste('Cartão do Controle de NFs', 'Em modo seleção o toque seleciona, não abre o editor', () => {
    const it = itemControleTeste();
    try {
        selecaoControleAtiva = true;
        const alvo = alvoToqueCardControle(it);
        _ok(alvo && alvo.acao === 'selecionar', 'alvo: ' + JSON.stringify(alvo));
        const h = renderCardControleNf(it);
        _ok(h.indexOf('selecionavel') !== -1 && h.indexOf('tocavel') === -1, 'classe errada');
        _ok(h.indexOf('onclick="toggleSelecionadaControle(\'nf-teste-1\')"') !== -1, 'sem toque de seleção');
        _ok(h.indexOf('onclick="abrirEditorNf') === -1, 'abriu o editor em modo seleção');
        _ok(h.indexOf('ctl-bar') === -1, 'botões apareceram em modo seleção');
    } finally { selecaoControleAtiva = false; }
});
teste('Cartão do Controle de NFs', 'Sem XML nem ERP o cartão não tem toque', () => {
    selecaoControleAtiva = false;
    const it = itemControleTeste(); it.nf = null; it.erp = null;
    _ok(alvoToqueCardControle(it) === null, 'tinha alvo sem editor');
    const h = renderCardControleNf(it);
    _ok(h.indexOf('tocavel') === -1, 'tocavel sem editor');
    _ok(h.indexOf('onclick="abrirEditorNf') === -1, 'abrirEditorNf sem editor');
});
teste('Cartão do Controle de NFs', 'Pílula de observação é só exibição', () => {
    selecaoControleAtiva = false;
    const it = itemControleTeste();
    const h = renderCardControleNf(it);
    const i = h.indexOf('Observação: ');   // 2.96.28: o texto depois varia com os dados do aparelho (definida, sugerida ou não definida)
    _ok(i !== -1, 'sem pílula de observação');
    const trecho = h.slice(Math.max(0, i - 40), i + 30);
    _ok(trecho.indexOf('onclick') === -1, 'pílula com onclick: ' + trecho);
    _ok(h.indexOf('onclick="abrirEditorNf(\'nf123\')"') !== -1, 'pílula tirou o toque do cartão');
});

// ---- Cancelar NF (2.96.24)
const CNPJ_CANCELAR_TESTE = '10571984000114';
function cenarioCancelarNf() {
    const salvo = {
        cotacoes: listaCotacoes.slice(), nfs: listaNfsProcessadas.slice(), erps: listaEntradasErp.slice(),
        banco: { ...bancoAssociacoesFornecedor },
        resolver: (typeof resolverCnpjsFornecedorSpData === 'undefined') ? undefined : resolverCnpjsFornecedorSpData,
        dup: (typeof dupExcluida === 'undefined') ? undefined : dupExcluida
    };
    listaCotacoes.length = 0;
    listaCotacoes.push({ pedido: '1770', origem: 'CTI', fornecedores: [{ cnpj: CNPJ_CANCELAR_TESTE, razaoSocial: 'ASTRA FARMA' }], itens: [
        { codProduto: '144', cnpjFornecedor: CNPJ_CANCELAR_TESTE, nomeOficial: 'CEFTRIAXONA 1G', quantidade: '200', precoUnitario: '3,4698' }
    ] });
    listaNfsProcessadas.length = 0;
    listaNfsProcessadas.push({ id: 'nf-canc', nf: '189486', serie: '1', fornecedor: 'ASTRA FARMA', cnpjFornecedor: CNPJ_CANCELAR_TESTE, pedido: '1770', emissao: '2026-12-07', processadoEm: '2026-12-07T10:00:00', valorTotal: 693.96, itens: [
        { cProd: 'ANTI0019', xProd: 'CEFTRIAXONA 1G FRASCO', codigoSmartCompras: '144', quantidade: 200, valorUnitario: 3.4698 }
    ] });
    listaEntradasErp.length = 0;
    return salvo;
}
function restaurarCancelarNf(s) {
    listaCotacoes.length = 0; listaCotacoes.push(...s.cotacoes);
    listaNfsProcessadas.length = 0; listaNfsProcessadas.push(...s.nfs);
    listaEntradasErp.length = 0; listaEntradasErp.push(...s.erps);
    bancoAssociacoesFornecedor = s.banco;
    resolverCnpjsFornecedorSpData = s.resolver;
    dupExcluida = s.dup;
}
teste('Cancelar NF', 'NF cancelada vira situação cancelada e vai para Arquivadas', () => {
    const ctx = cenarioCancelarNf();
    try {
        listaNfsProcessadas[0].cancelada = true;
        const itens = montarControleNfs();
        const it = itens.find(x => x.numeroNf === '189486');
        _ok(it && it.situacao === 'cancelada', 'situação: ' + (it && it.situacao));
        _ok(abaDoItemControle(it) === 'arquivadas', 'aba: ' + abaDoItemControle(it));
        _ok(!itens.some(x => x.numeroNf === '189486' && abaDoItemControle(x) === 'aberto'), 'cancelada em aberto');
    } finally { restaurarCancelarNf(ctx); }
});
teste('Cancelar NF', 'Cartão da NF cancelada mostra Cancelada e Desfazer, sem À relação', () => {
    selecaoControleAtiva = false;
    const it = itemControleTeste(); it.situacao = 'cancelada';
    const h = renderCardControleNf(it);
    _ok(h.indexOf('Cancelada') !== -1, 'sem selo Cancelada');
    _ok(h.indexOf('Desfazer cancelamento') !== -1, 'sem Desfazer cancelamento');
    _ok(h.indexOf('À relação') === -1, 'À relação numa NF cancelada');
    _ok(h.indexOf('Cancelar NF') === -1, 'Cancelar NF numa NF cancelada');
});
teste('Cancelar NF', 'Cartão da NF recebida mostra Cancelar NF', () => {
    selecaoControleAtiva = false;
    const h = renderCardControleNf(itemControleTeste());
    _ok(h.indexOf('Cancelar NF') !== -1, 'sem botão Cancelar NF');
    _ok(h.indexOf('À relação') !== -1, 'sem botão À relação');
});
teste('Cancelar NF', 'NF cancelada não aparece como fora do pedido', () => {
    if (typeof itensForaDoPedido !== 'function') return;
    const ctx = cenarioCancelarNf();
    try {
        const nf = listaNfsProcessadas[0];
        nf.itens = [{ cProd: 'X1', xProd: 'DIPIRONA 500MG', codigoSmartCompras: '9999' }];
        const fora = itensForaDoPedido('1770');
        _ok(fora.length === 1 && fora[0].tipo === 'fora_cotacao' && fora[0].nf === '189486', 'controle: ' + JSON.stringify(fora));
        nf.cancelada = true;
        _ok(itensForaDoPedido('1770').length === 0, 'cancelada ainda apontada');
    } finally { restaurarCancelarNf(ctx); }
});
teste('Cancelar NF', 'NF cancelada não entra na entrega do pedido', () => {
    const ctx = cenarioCancelarNf();
    try {
        const forn = { cnpj: CNPJ_CANCELAR_TESTE };
        const r = calcularEntregaFornecedorPedido('1770', forn, []);
        _ok(r.nfsApp.length === 1 && r.nfsApp[0].id === 'nf-canc', 'controle: ' + JSON.stringify(r.nfsApp));
        listaNfsProcessadas[0].cancelada = true;
        _ok(calcularEntregaFornecedorPedido('1770', forn, []).nfsApp.length === 0, 'cancelada na entrega');
    } finally { restaurarCancelarNf(ctx); }
});
teste('Cancelar NF', 'NF cancelada não soma no recebido da comparação', () => {
    const ctx = cenarioCancelarNf();
    try {
        dupExcluida = () => false;
        const item = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144');
        _ok(item && item.quantidadeFaturada === 200, 'controle: ' + (item && item.quantidadeFaturada));
        listaNfsProcessadas[0].cancelada = true;
        const item2 = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144');
        _ok(item2 && item2.quantidadeFaturada === null, 'cancelada somando: ' + (item2 && item2.quantidadeFaturada));
    } finally { restaurarCancelarNf(ctx); }
});
teste('Cancelar NF', 'NF cancelada não fornece o pedido no vínculo ERP', () => {
    if (typeof vincularEntradaErpComNf !== 'function') return;
    const ctx = cenarioCancelarNf();
    try {
        bancoAssociacoesFornecedor = { a1: { nfNumero: '189486', cnpjFornecedor: CNPJ_CANCELAR_TESTE, codigoSmartCompras: '144' } };
        resolverCnpjsFornecedorSpData = (cod) => cod === 'SP1' ? [CNPJ_CANCELAR_TESTE] : [];
        listaCotacoes.length = 0; // sem cotação: o pedido só pode vir da NF
        const bloco = { nf: '189486', codigoFornecedorSpData: 'SP1', valor: '693,96', data: '07/12/2026' };
        _ok(vincularEntradaErpComNf(bloco).pedido === '1770', 'controle: pedido não veio da NF');
        listaNfsProcessadas[0].cancelada = true;
        _ok(vincularEntradaErpComNf(bloco).pedido === null, 'cancelada fornecendo pedido');
    } finally { restaurarCancelarNf(ctx); }
});

// ---- Duplicidade e NF cancelada (2.96.25)
teste('Duplicidade e NF cancelada', 'NF original cancelada não gera duplicidade na NF nova', () => {
    const ctx = cenarioCancelarNf();
    try {
        const alvo = { nf: '189500', cnpj: CNPJ_CANCELAR_TESTE, pedidos: ['1770'], itens: [{ cod: '144', cProd: 'ANTI0019', q: 200, nome: 'CEFTRIAXONA 1G' }] };
        const orig = { ...listaNfsProcessadas[0] };   // NF 189486, não cancelada
        const r = dupAnalisar(alvo, [orig]);
        _ok(r && r.orig.indexOf('189486') !== -1, 'controle: sem resultado sem cancelamento');
        orig.cancelada = true;
        _ok(dupAnalisar(alvo, [orig]) === null, 'cancelada ainda gerando duplicidade');
    } finally { restaurarCancelarNf(ctx); }
});
teste('Duplicidade e NF cancelada', 'dupInfo não aponta a NF cancelada nem a nova quando a original foi cancelada', () => {
    const ctx = cenarioCancelarNf();
    try {
        listaNfsProcessadas.push({ id: 'nf-nova', nf: '189500', serie: '1', cnpjFornecedor: CNPJ_CANCELAR_TESTE, pedido: '1770', processadoEm: '2026-12-08T10:00:00', itens: [
            { cProd: 'ANTI0019', xProd: 'CEFTRIAXONA 1G FRASCO', codigoSmartCompras: '144', quantidade: 200, valorUnitario: 3.4698 }
        ] });
        dupInvalidar();
        const nova = listaNfsProcessadas[1];
        _ok(dupInfo(nova) && dupInfo(nova).orig.indexOf('189486') !== -1, 'controle: nova sem duplicidade apontada');
        listaNfsProcessadas[0].cancelada = true;
        dupInvalidar();
        _ok(dupInfo(nova) === null, 'nova ainda apontada com original cancelada');
        _ok(dupInfo(listaNfsProcessadas[0]) === null, 'cancelada apontada como alvo');
        _ok(dupExcluida(nova) === false, 'nova excluída do recebido com original cancelada');
    } finally { restaurarCancelarNf(ctx); dupInvalidar(); }
});
teste('Duplicidade e NF cancelada', 'NF cancelada aberta na tela não gera aviso', () => {
    const ctx = cenarioCancelarNf();
    const salvoMontar = montarNfProcessadaAtual, salvoNfe = (typeof nfeInfoAtual === 'undefined') ? undefined : nfeInfoAtual, salvoItens = itensXmlDetectados.slice();
    try {
        montarNfProcessadaAtual = () => ({ doc: { nf: '189486', cnpjFornecedor: CNPJ_CANCELAR_TESTE, pedido: '1770', cancelada: true, itens: [
            { cProd: 'ANTI0019', xProd: 'CEFTRIAXONA 1G FRASCO', codigoSmartCompras: '144', quantidade: 200 }
        ] }, chave: 'nf-canc' });
        nfeInfoAtual = {};
        itensXmlDetectados.length = 0; itensXmlDetectados.push({});
        _ok(dupDaTela() === null, 'tela com NF cancelada gerando aviso');
    } finally {
        montarNfProcessadaAtual = salvoMontar; nfeInfoAtual = salvoNfe;
        itensXmlDetectados.length = 0; itensXmlDetectados.push(...salvoItens);
        restaurarCancelarNf(ctx);
    }
});

// ---- Busca com entrega (2.96.25)
teste('Busca com entrega', 'Acha a NF que entregou o item e ignora a cancelada', () => {
    const ctx = cenarioCancelarNf();
    try {
        _ok(JSON.stringify(nfsEntregaDoItemCotacao('1770', '144', CNPJ_CANCELAR_TESTE)) === '["189486"]', 'controle: ' + JSON.stringify(nfsEntregaDoItemCotacao('1770', '144', CNPJ_CANCELAR_TESTE)));
        listaNfsProcessadas[0].cancelada = true;
        _ok(nfsEntregaDoItemCotacao('1770', '144', CNPJ_CANCELAR_TESTE).length === 0, 'cancelada como entrega');
        _ok(nfsEntregaDoItemCotacao('1770', '9999', CNPJ_CANCELAR_TESTE).length === 0, 'item sem entrega');
    } finally { restaurarCancelarNf(ctx); }
});
teste('Busca com entrega', 'Observação do fornecedor só quando é comentário, não o nome', () => {
    _ok(obsFornecedorDoItemCotacao({ nomeOficial: 'MASCARA DESCARTAVEL TRIPLA', descricao: 'ENTREGA EM 5 DIAS UTEIS' }) === 'ENTREGA EM 5 DIAS UTEIS', 'comentário sumiu');
    _ok(obsFornecedorDoItemCotacao({ nomeOficial: 'MASCARA DESCARTAVEL TRIPLA', descricao: 'MASCARA DESCARTAVEL TRIPLA' }) === '', 'nome repetido como obs');
    _ok(obsFornecedorDoItemCotacao({ descricao: 'ENTREGA EM 5 DIAS UTEIS' }) === '', 'sem nome oficial, descricao é o nome');
    _ok(obsFornecedorDoItemCotacao({ nomeOficial: 'MASCARA DESCARTAVEL TRIPLA', descricao: '---' }) === '', '--- como obs');
    _ok(obsFornecedorDoItemCotacao({ nomeOficial: 'MASCARA DESCARTAVEL TRIPLA' }) === '', 'sem descricao');
});
teste('Busca com entrega', 'Cartão da busca mostra observação e NF entregue', () => {
    const ctx = cenarioCancelarNf();
    const salvoAssoc = listaAssociacoesSpData.slice(), salvoProd = listaProdutosSpData.slice();
    try {
        listaAssociacoesSpData.length = 0; listaProdutosSpData.length = 0;
        const cot = { pedido: '1770', origem: 'CTI', fornecedores: [{ cnpj: CNPJ_CANCELAR_TESTE, razaoSocial: 'ASTRA FARMA' }], itens: [] };
        const item = { codProduto: '144', cnpjFornecedor: CNPJ_CANCELAR_TESTE, nomeOficial: 'CEFTRIAXONA 1G', descricao: 'ENTREGA EM 5 DIAS UTEIS', fabricante: 'TEUTO', embalagem: 'UNIDADE', quantidade: '200', precoUnitario: '3,4698' };
        const h = renderCardResultadoItem(cot, item);
        _ok(h.indexOf('Obs.: ENTREGA EM 5 DIAS UTEIS') !== -1, 'sem observação no cartão');
        _ok(h.indexOf('Entregue na NF 189486') !== -1, 'sem NF entregue no cartão');
        listaNfsProcessadas[0].cancelada = true;
        const h2 = renderCardResultadoItem(cot, item);
        _ok(h2.indexOf('Entregue na NF') === -1, 'NF cancelada como entrega no cartão');
    } finally { restaurarCancelarNf(ctx); listaAssociacoesSpData.length = 0; listaAssociacoesSpData.push(...salvoAssoc); listaProdutosSpData.length = 0; listaProdutosSpData.push(...salvoProd); }
});

// ---- XML corrigido do editor (2.96.25)
teste('XML corrigido do editor', 'Fator converte qTrib/vUnTrib e quantidades só quando diferem', () => {
    const C = window.correcaoXmlItem;
    _ok(typeof C === 'function', 'correcaoXmlItem não exposto');
    const c = C(
        { quantidade: 200, valorUnitario: 3.4698, fatorAplicado: 50, cProd: 'ANTI0019', lote: 'L123', validade: '2026-06-30' },
        { qCom: '4', vUnCom: '173.49', qTrib: '4', vUnTrib: '173.49', cProd: 'ANTI0019', nLote: 'L999', dVal: '2027-06-30' });
    _ok(c.qCom === '200.0000', 'qCom: ' + c.qCom);
    _ok(c.vUnCom === '3.4698000', 'vUnCom: ' + c.vUnCom);
    _ok(c.qTrib === '200.0000', 'qTrib: ' + c.qTrib);
    _ok(c.vUnTrib === '3.4698000', 'vUnTrib: ' + c.vUnTrib);
    _ok(c.cProd === null, 'cProd igual sendo reescrito');
    _ok(c.nLote === 'L123', 'nLote: ' + c.nLote);
    _ok(c.dVal === '2026-06-30', 'dVal: ' + c.dVal);
});
teste('XML corrigido do editor', 'Fator 1 e valores iguais não tocam nada', () => {
    const C = window.correcaoXmlItem;
    _ok(typeof C === 'function', 'correcaoXmlItem não exposto');
    const c = C(
        { quantidade: 4, valorUnitario: 173.49, fatorAplicado: 1, cProd: 'ANTI0019' },
        { qCom: '4', vUnCom: '173.49', qTrib: '4', vUnTrib: '173.49', cProd: 'ANTI0019', nLote: '', dVal: '' });
    _ok(c.qCom === null && c.vUnCom === null && c.qTrib === null && c.vUnTrib === null && c.cProd === null && c.nLote === null && c.dVal === null, 'mudança sem necessidade: ' + JSON.stringify(c));
});
teste('XML corrigido do editor', 'Código corrigido vai para o XML', () => {
    const C = window.correcaoXmlItem;
    _ok(typeof C === 'function', 'correcaoXmlItem não exposto');
    const c = C(
        { quantidade: 4, valorUnitario: 173.49, fatorAplicado: 1, cProd: 'ANTI0020' },
        { qCom: '4', vUnCom: '173.49', qTrib: '4', vUnTrib: '173.49', cProd: 'ANTI0019', nLote: '', dVal: '' });
    _ok(c.cProd === 'ANTI0020', 'cProd: ' + c.cProd);
});

// ---- Data de entrada no editor (2.96.25)
teste('Data de entrada no editor', 'dataEntradaNf: ERP > emissão > dia no app', () => {
    _ok(typeof dataEntradaNf === 'function', 'dataEntradaNf não definido');
    const nf = { emissao: '2026-12-07', processadoEm: '2026-12-08T10:00:00' };
    _ok(dataEntradaNf(nf, { data: '09/12/2026' }) === '2026-12-09', 'ERP vence: ' + dataEntradaNf(nf, { data: '09/12/2026' }));
    _ok(dataEntradaNf(nf, null) === '2026-12-07', 'sem ERP usa emissão');
    _ok(dataEntradaNf({ processadoEm: '2026-12-08T10:00:00' }, null) === '2026-12-08', 'sem emissão usa o dia no app');
    _ok(dataEntradaNf({ processadoEm: '2026-12-08T10:00:00' }, { data: 'xx' }) === '2026-12-08', 'ERP inválida cai para o app');
    _ok(dataEntradaNf({}, null) === null, 'sem nada = null');
});
teste('Data de entrada no editor', 'Célula do editor mostra a data e o traço sem data', () => {
    _ok(typeof htmlCelulaEntradaEditorNf === 'function', 'htmlCelulaEntradaEditorNf não definido');
    const c1 = htmlCelulaEntradaEditorNf({ emissao: '2026-12-07', processadoEm: '2026-12-08T10:00:00' }, { data: '09/12/2026' });
    _ok(c1.includes('Entrada') && c1.includes('09/12/26'), 'célula com ERP: ' + c1);
    const c2 = htmlCelulaEntradaEditorNf({ emissao: '2026-12-07' }, null);
    _ok(c2.includes('07/12/26'), 'célula sem ERP: ' + c2);
    _ok(htmlCelulaEntradaEditorNf({}, null).includes('—'), 'sem data mostra traço');
});
teste('Data de entrada no editor', 'Controle usa a mesma data do editor', () => {
    const ctx = cenarioCancelarNf();
    try {
        const it = montarControleNfs().find(x => x.numeroNf === '189486');
        _ok(it && it.dataISO === '2026-12-07', 'dataISO do Controle: ' + (it && it.dataISO));
        _ok(it && dataEntradaNf(it.nf, it.erp) === it.dataISO, 'editor e Controle divergem');
    } finally { restaurarCancelarNf(ctx); }
});

// ---- Nome do arquivo baixado (2.96.26)
teste('Nome do arquivo baixado', 'com "NF", o arquivo sai como NF.pdf', () => {
    const N = window.nomeArquivoDanfeComPadrao;
    _ok(typeof N === 'function', 'nomeArquivoDanfeComPadrao não exposto');
    const d = { emit: { nome: 'SUPERMED', doc: '10571984000114' }, nNF: '1097601' };
    _ok(N(d, 'nf') === 'NF.pdf', 'nome com NF: ' + N(d, 'nf'));
});
teste('Nome do arquivo baixado', 'com "Apelido + número", o arquivo sai com o apelido e o número', () => {
    const N = window.nomeArquivoDanfeComPadrao;
    _ok(typeof N === 'function', 'nomeArquivoDanfeComPadrao não exposto');
    const d = { emit: { nome: 'SUPERMED', doc: '10571984000114' }, nNF: '1097601' };
    _ok(/^[A-Z0-9 ]+ 1097601\.pdf$/.test(N(d, 'apelido')) && N(d, 'apelido') !== 'NF.pdf', 'nome com apelido: ' + N(d, 'apelido'));   // 2.96.28: o apelido vem do cadastro do aparelho; confere só o formato APELIDO + número
});
teste('Nome do arquivo baixado', 'a escolha lida da configuração vale "nf" só quando marcada', () => {
    const P = window.padraoNomeArquivoNf;
    _ok(typeof P === 'function', 'padraoNomeArquivoNf não exposto');
    const pz = (typeof appConfig !== 'undefined' && appConfig.personalizacao) || {};
    const antes = pz.nomeArquivoNf;
    try {
        pz.nomeArquivoNf = 'nf';
        _ok(P() === 'nf', 'nf marcado e não lido');
        pz.nomeArquivoNf = 'apelido';
        _ok(P() === 'apelido', 'apelido marcado e não lido');
        delete pz.nomeArquivoNf;
        _ok(P() === 'apelido', 'sem escolha devia ser apelido');
    } finally { if (antes === undefined) delete pz.nomeArquivoNf; else pz.nomeArquivoNf = antes; }
});

// ---- Importar cotação sem arquivo (2.96.27)
teste('Importar cotação sem arquivo', 'textoPareceXmlCotacao aceita XML e rejeita vazio ou texto comum', () => {
    _ok(typeof textoPareceXmlCotacao === 'function', 'textoPareceXmlCotacao não definida');
    _ok(textoPareceXmlCotacao('<?xml version="1.0"?><Cotacao><Cabecalho><PDC>1773</PDC></Cabecalho></Cotacao>'), 'XML com prólogo não aceito');
    _ok(textoPareceXmlCotacao('<Cotacao><Cabecalho><PDC>1773</PDC></Cabecalho></Cotacao>'), 'XML sem prólogo não aceito');
    _ok(!textoPareceXmlCotacao(''), 'vazio devia ser rejeitado');
    _ok(!textoPareceXmlCotacao('   '), 'só espaços devia ser rejeitado');
    _ok(!textoPareceXmlCotacao('relatório de fornecedores ganhadores'), 'texto comum devia ser rejeitado');
    _ok(!textoPareceXmlCotacao(null), 'null devia ser rejeitado');
});
teste('Importar cotação sem arquivo', 'colar vazio não importa nada', () => {
    const ta = document.getElementById('cotacao-xml-colado');
    if (!ta) return; // sem o campo no DOM, roda no app
    const antes = importacaoXmlPendente;
    ta.value = '';
    window.__testeSilencioso = true;
    try { importarXmlCotacaoColado(); } finally { window.__testeSilencioso = false; }
    _ok(importacaoXmlPendente === antes, 'pendência mudou com texto vazio');
});
teste('Importar cotação sem arquivo', 'XML colado abre a prévia do pedido', () => {
    if (typeof DOMParser === 'undefined') return; // sem DOMParser offline, roda no app
    const card = document.getElementById('card-preview-importacao-xml');
    const resumo = document.getElementById('resumo-importacao-xml');
    if (!card || !resumo) return; // sem DOM no harness, roda no app
    const xml = '<?xml version="1.0" encoding="UTF-8"?><Cotacao><Cabecalho><PDC>1773</PDC><Data_Vencimento>09/12/2026</Data_Vencimento><Hora_Vencimento>08:00</Hora_Vencimento></Cabecalho><Fornecedores><Fornecedor><CNPJ>12345678000190</CNPJ><Razao_Social>BIOLINE FIOS CIRURGICOS LTDA</Razao_Social></Fornecedor></Fornecedores><Itens><Item><Cod_Produto>1</Cod_Produto><Quantidade>10</Quantidade><Resposta><CNPJ>12345678000190</CNPJ><Fabricante>BIOLINE</Fabricante><Embalagem>UN</Embalagem><Preco_Unitario>10,00</Preco_Unitario><Preco_Total>100,00</Preco_Total><Comentario>FIO TESTE</Comentario></Resposta></Item></Itens></Cotacao>';
    window.__testeSilencioso = true;   // 2.96.28: não troca de tela nem avisa na tela do usuário
    let parsed; try { parsed = processarTextoXmlSmartCompras(xml); } finally { window.__testeSilencioso = false; }
    _ok(parsed.pedido === '1773', 'pedido lido: ' + parsed.pedido);
    _ok(parsed.fornecedores.length === 1 && parsed.itens.length === 1, 'fornecedor/item lidos');
    _ok(importacaoXmlPendente && importacaoXmlPendente.parsed.pedido === '1773', 'prévia não ficou pendente');
    _ok(card.style.display === 'block', 'prévia não apareceu');
    _ok(String(resumo.innerHTML).indexOf('1773') >= 0, 'resumo sem o pedido');
    importacaoXmlPendente = null;
    card.style.display = 'none';
});

// ---- Cotação externa e aviso com auditoria gerada (2.96.33)
teste('Cotação externa', 'Auditoria gerada tira a ocorrência do aviso; sem auditoria continua', () => {
    _ok(typeof ocorrenciaComAuditoriaGerada === 'function', 'função ausente');
    _ok(ocorrenciaComAuditoriaGerada({ auditorias: [{ d: {} }] }) === true, 'com auditoria devia sair do aviso');
    _ok(ocorrenciaComAuditoriaGerada({ auditorias: [] }) === false && ocorrenciaComAuditoriaGerada({}) === false, 'sem auditoria devia continuar no aviso');
});
teste('Cotação externa', 'Item de cotação externa sugere C/C; compra direta comum sugere Recurso Próprio', () => {
    _ok(typeof COTACAO_EXTERNA_VALOR === 'string' && typeof alternarCotacaoExternaXml === 'function', 'peças da cotação externa ausentes');
    const antes = { n: nfeInfoAtual, d: destinoSemCotacaoXml, p: pedidoSelecionadoXml, r: recursosFixosCnpj };
    try {
        nfeInfoAtual = { cnpjEmit: '00000000000000' }; destinoSemCotacaoXml = 'Santa Casa'; pedidoSelecionadoXml = null; recursosFixosCnpj = {};
        const normal = recursoPrevistoItemXml({ cProd: 'T1', semCotacao: true }, null);
        const externa = recursoPrevistoItemXml({ cProd: 'T1', semCotacao: true, cotacaoExterna: true }, null);
        _ok(normal && normal.valor === normal.proprio, 'compra direta comum devia ser Recurso Próprio');
        _ok(externa && externa.valor === externa.cc && externa.cc !== externa.proprio, 'cotação externa devia ser C/C: ' + (externa && externa.valor));
    } finally { nfeInfoAtual = antes.n; destinoSemCotacaoXml = antes.d; pedidoSelecionadoXml = antes.p; recursosFixosCnpj = antes.r; }
});

teste('Cotação externa', 'Editor da NF tem o botão por item e o item marcado mostra Desfazer', () => {
    _ok(typeof htmlCotacaoExternaNfItem === 'function' && typeof marcarCotacaoExternaNfItem === 'function', 'funções do editor ausentes');
    _ok(htmlCotacaoExternaNfItem({ id: 'x' }, {}, 0).indexOf('marcarCotacaoExternaNfItem(\'x\', 0, true)') >= 0, 'sem botão de marcar');
    _ok(htmlCotacaoExternaNfItem({ id: 'x' }, { cotacaoExterna: true, recurso: 'C/C CTI' }, 0).indexOf('Desfazer cotação externa') >= 0, 'sem botão de desfazer');
});

// ---- Apelido atual do fornecedor só na saída de texto/PDF (2.96.39)
teste('Saída de texto', 'fornecedor sai com o apelido atual; sem apelido sai o nome gravado', () => {
    _ok(typeof getLinha === 'function' && typeof fornecedorDaNotaNaSaida === 'function', 'funções ausentes');
    const sForn = listaFornecedoresSpData, sNfs = listaNfsProcessadas;
    try {
        listaFornecedoresSpData = [
            { id: 'sd1', nomeReal: 'Visual Comércio de Material Hospitalar Ltda', nomeExibido: 'VISUAL', apelidoEditadoManualmente: true, cnpjs: [{ cnpj: '02.362.983/0001-31' }] },
            { id: 'sd2', nomeReal: 'Outra Distribuidora Ltda', cnpjs: [{ cnpj: '11.111.111/0001-11' }] }
        ];
        listaNfsProcessadas = [{ id: 'n1', nf: '115085', notaVinculadaId: 'nota1', cnpjFornecedor: '02362983000131' }];
        const base = { data: '15/12/2026', nf: '115085', vencimento: '20/01/2027', valor: '100,00', obs: 'RECURSO PROPRIO' };
        const l1 = getLinha({ ...base, id: 'nota1', fornecedor: 'VISUAL COMERCIO' }).split('\t');
        _ok(l1[5] === 'VISUAL' && l1.length === 9 && l1[1] === '115085', 'vínculo por CNPJ devia dar VISUAL: ' + l1[5]);
        const l2 = getLinha({ ...base, id: 'semvinculo', fornecedor: 'VISUAL COMERCIO' }).split('\t');
        _ok(l2[5] === 'VISUAL', 'sem vínculo, pelo nome gravado único devia dar VISUAL: ' + l2[5]);
        const l3 = getLinha({ ...base, id: 'x', fornecedor: 'OUTRA DISTRIBUIDORA' }).split('\t');
        _ok(l3[5] === 'OUTRA DISTRIBUIDORA', 'fornecedor sem apelido mantém o nome gravado: ' + l3[5]);
        const l4 = getLinha({ ...base, id: 'y', fornecedor: 'FORNECEDOR DESCONHECIDO' }).split('\t');
        _ok(l4[5] === 'FORNECEDOR DESCONHECIDO', 'desconhecido mantém o gravado');
    } finally { listaFornecedoresSpData = sForn; listaNfsProcessadas = sNfs; }
});

// ---- Histórico do produto e preço fora da média (2.96.41)
teste('Histórico do produto', 'preço × mediana das últimas entradas: 99 contra 177 apita; variação pequena e pouco histórico não', () => {
    _ok(typeof precoVsHistorico === 'function' && typeof entradasPorProdutoSp === 'function', 'funções ausentes');
    const base = [99, 99, 177, 178, 177, 176, 177, 177]; // da mais recente para a mais antiga (o caso do Omnipaque)
    const a = precoVsHistorico(base, 99);
    _ok(a.ok && a.fora && Math.abs(a.desvio + 44) < 1.5 && a.base.length === 6, 'devia apitar -44%: ' + JSON.stringify(a));
    _ok(precoVsHistorico(base, 179).ok && !precoVsHistorico(base, 179).fora, '179 é variação normal, não pode apitar');
    _ok(precoVsHistorico([177, 178], 99).ok === false, 'com 2 entradas não compara');
    _ok(precoVsHistorico([4, 4.1, 3.9, 4, 4.05, 3.95], 5.2).fora, '+30% devia apitar');
    _ok(!precoVsHistorico([4, 4.1, 3.9, 4, 4.05, 3.95], 5.1).fora, '+27% não apita');
});
teste('Histórico do produto', 'entradas vêm das NFs processadas: ignora canceladas e a NF excluída, mais recente primeiro', () => {
    const sNfs = listaNfsProcessadas;
    try {
        listaNfsProcessadas = [
            { id: 'a', nf: '1', cnpjFornecedor: '11111111000111', fornecedor: 'F1', emissao: '2026-10-01', pedido: '1700', itens: [{ codigoSpData: '50', valorUnitario: 10, quantidade: 5, xProd: 'X', lote: 'L1', validade: '2028-01-31' }] },
            { id: 'b', nf: '2', cnpjFornecedor: '11111111000111', fornecedor: 'F1', emissao: '2026-11-01', itens: [{ codigoSpData: '50', valorUnitario: 11, quantidade: 2, pedidoItem: '1710' }, { codigoSpData: '51', valorUnitario: 1, quantidade: 1 }] },
            { id: 'c', nf: '3', fornecedor: 'F2', emissao: '2026-12-01', cancelada: true, itens: [{ codigoSpData: '50', valorUnitario: 99, quantidade: 1 }] },
            { id: 'd', nf: '4', fornecedor: 'F2', emissao: '2026-12-05', itens: [{ codigoSpData: '50', valorUnitario: 12, quantidade: 1 }] }
        ];
        const m = entradasPorProdutoSp();
        const l = m.get('50');
        _ok(l.length === 3 && l[0].nf === '4' && l[1].nf === '2' && l[2].nf === '1', 'ordem/cancelada: ' + l.map(x => x.nf).join(','));
        _ok(l[1].pedido === '1710' && l[2].pedido === '1700' && l[2].lote === 'L1', 'pedido/lote do item');
        const m2 = entradasPorProdutoSp(nf => nf.id === 'd');
        _ok(m2.get('50').length === 2, 'NF excluída devia sair');
        _ok(m.get('51').length === 1, 'outro produto não se mistura');
    } finally { listaNfsProcessadas = sNfs; }
});

// ---- Resumo de pendências: relatada e não resolvida sai por padrão, observação junto do item, devolução pendente (2.96.42)
teste('Resumo de pendências', 'relatada não resolvida e observação saem por padrão; devolução pendente é avulsa e sai com a observação', () => {
    _ok(typeof filtrarResumoPedido === 'function' && typeof obsDaDivergencia === 'function' && RP_PADRAO.rel === true && RP_PADRAO.obs === true, 'padrões/funções');
    _ok(divAvulsa({ tipo: 'devolucao_pendente' }) && TIPOS_DIVERGENCIA_AUDITORIA.devolucao_pendente, 'tipo devolução pendente ausente');
    const dh = { observacao: 'Vai ser faturado na próxima nota', historico: [{ tipo: 'identificacao', observacao: 'x' }, { tipo: 'edicao', observacao: 'Observação: de Vai ser faturado para Vai ser faturado' }, { tipo: 'edicao', observacao: 'Editada' }, { tipo: 'reabertura', observacao: 'troca de status' }] };
    const obs = obsDaDivergencia(dh);
    _ok(obs.length === 1 && obs[0] === 'Vai ser faturado na próxima nota', 'histórico nunca entra: ' + JSON.stringify(obs));
    _ok(obsDaDivergencia({ historico: [{ tipo: 'edicao', observacao: 'Editada' }] }).length === 0, 'sem observação escrita não sai nada (nem "Editada")');
    _ok(divNaListaPendencias({ tipo: 'outro' }) && divNaListaPendencias({ tipo: 'nf_pendente' }) && !divNaListaPendencias({ tipo: 'avariado' }), 'Outro e avulsas na aba Pendências');
    // linhas: uma divergência "não entregue" relatada (kind div, rel) + sua observação; uma não relatada de div (fica de fora por padrão)
    const r = { pedido: '1764', origem: '', nao: [], forn: [{ nome: 'DISTRILAF', linhas: [
        { k: 'div', t: 'AGULHA RAQUI, quantidade 50, não foi entregue.', nf: '155951', rel: true },
        { k: 'obs', t: 'Obs.: falta somente faturar', nf: '155951', rel: true },
        { k: 'div', t: 'OUTRA COISA, quantidade 1, avariado.', nf: '155951', rel: false }] }] };
    const f = filtrarResumoPedido(r, { ...RP_PADRAO });
    const ts = f.forn[0].linhas.map(l => l.t);
    _ok(ts.length === 2 && ts[0].indexOf('AGULHA') === 0 && ts[1].indexOf('Obs.:') === 0, 'padrão devia trazer a relatada e a observação: ' + ts.join(' | '));
    const f2 = filtrarResumoPedido(r, { ...RP_PADRAO, rel: false });
    _ok(!f2.forn.length, 'sem "Já relatadas" a relatada some');
    const sAn = listaAnotacoes;
    try {
        listaAnotacoes = [{ id: 'a1', pedido: '1772', ocorrencias: [{ fornecedor: 'RIOCLARENSE', fornecedorCnpj: '', notaFiscal: '963606', divergencias: [{ tipo: 'devolucao_pendente', status: 'pendente', observacao: 'aguardando nota de devolução', materiais: [{ produto: 'clorexidina degermante 1l', quantidade: '2', nfRef: '963606' }] }] }] }];
        const av = pendenciasAvulsasResumo();
        _ok(av.dev.length === 1 && av.total === 1 && av.dev[0].linhas[0].indexOf('CLOREXIDINA DEGERMANTE 1L') === 0 && av.dev[0].linhas[0].indexOf('Obs.: aguardando nota de devolução') > 0, 'avulsa devolução: ' + JSON.stringify(av.dev));
        const txt = textoResumoPendencias([], { ...RP_PADRAO });
        _ok(txt.indexOf('DEVOLUÇÃO PENDENTE:') >= 0 && txt.indexOf('Obs.: aguardando') >= 0, 'texto sem o bloco de devolução');
        const b = blocosResumoPendencias(txt);
        _ok(b.pedidos.some(p => /DEVOLU/.test(p.num)), 'PDF/Word não reconhece o bloco de devolução');
    } finally { listaAnotacoes = sAn; }
});

// ---- Relatório Maiores que Aceito: leitura tolerante e merge acumulativo (2.96.38)
teste('Relatório ganhadores', 'texto achatado: código colado, sem cotação, nome quebrado, merge em lotes', () => {
    _ok(typeof parseRelatorioFornecedoresGanhadores === 'function' && typeof mesclarItensRelatorioGanhadores === 'function', 'funções ausentes');
    const cab = 'Relatório de Fornecedores Ganhadores pedido #1776\nDescrição: Teste\n';
    const blA = 'FORNECEDOR A LTDA\nCNPJ: 11.111.111/0001-11\nCód: 1000371AGUA PARA INJECAO 10ML Qtd: 5000 AMPOLA\nEmpresa Data Validade Marca Valor Proposta Valor Total\nFORNECEDOR A LTDA 25-12-2026 MARCA X R$ 1,00 R$ 5.000,00\nOUTRA EMPRESA COMERCIO DE 26-12-2026 Y R$ 1,10 R$ 5.500,00\nMEDICAMENTOS LTDA\nCód: 2000 ITEM SEM COTACAO Qtd: 3 UN\nEste item não recebeu nenhuma cotação\nCód: 3000 OUTRO ITEM Qtd: 10 CX\nEmpresa Data Validade Marca Valor Proposta Valor Total\nFORNECEDOR A LTDA 25-12-2026 M R$ 2,00 R$ 20,00\nTotal: R$ 5.020,00\n';
    const blB = 'FORNECEDOR B SA\nCNPJ: 22.222.222/0001-22\nCód: 4000 ITEM B Qtd: 1 UN\nEmpresa Data Validade Marca Valor Proposta Valor Total\nFORNECEDOR B SA 25-12-2026 M R$ 3,00 R$ 3,00\nTERCEIRA 25-12-2026 M R$ 3,50 R$ 3,50\nQUARTA 25-12-2026 M R$ 3,60 R$ 3,60\n';
    const inteiro = parseRelatorioFornecedoresGanhadores(cab + blA + blB);
    _ok(inteiro.pedido === '1776' && inteiro.itens.length === 3, 'devia ler 3 itens: ' + inteiro.itens.length);
    const a = inteiro.itens.find(i => i.codigo === '1000371');
    _ok(a && a.nomeProduto === 'AGUA PARA INJECAO 10ML' && a.quantidade === 5000 && a.unidade === 'AMPOLA', 'item de código colado: ' + JSON.stringify(a && [a.codigo, a.nomeProduto]));
    _ok(a.participantes === 2 && /OUTRA EMPRESA COMERCIO DE MEDICAMENTOS LTDA/.test(a.empresas[1].nome), 'nome quebrado devia juntar');
    _ok(!inteiro.itens.some(i => i.codigo === '2000'), 'item sem cotação não entra');
    _ok(parseRelatorioFornecedoresGanhadores('pedido #5\nF\nCNPJ: 1.1/1-1\nCód: 9\tX\tQtd: 1 UN\nEmpresa\tA\n\nCód: 8\tY\tQtd: 1 UN\nEmpresa\tA\nZ\t25-12-2026\tM\tR$ 1,00\tR$ 1,00\n').itens.map(i => i.codigo).join() === '8', 'item só com cabeçalho (sem participante) não entra');
    _ok(inteiro.itens.find(i => i.codigo === '4000').participantes === 3 && inteiro.itens.find(i => i.codigo === '4000').fornecedorVencedor.cnpj === '22222222000122', 'fornecedor B com 3 participantes');
    // duas metades, uma depois da outra = inteiro; repetir não duplica
    const m1 = mesclarItensRelatorioGanhadores([], parseRelatorioFornecedoresGanhadores(cab + blA).itens);
    const m2 = mesclarItensRelatorioGanhadores(m1.itens, parseRelatorioFornecedoresGanhadores(cab + blB).itens);
    const res = x => x.map(i => i.codigo + '/' + i.fornecedorVencedor.cnpj + '/' + i.participantes).sort().join(',');
    _ok(res(m2.itens) === res(inteiro.itens), 'metades devem dar o mesmo resultado: ' + res(m2.itens));
    const m3 = mesclarItensRelatorioGanhadores(m2.itens, inteiro.itens);
    _ok(m3.itens.length === 3 && m3.novos === 0 && m3.existentes === 3, 'reprocessar não duplica');
});
teste('Relatório ganhadores', 'amostra real da leitura do PDF (pedido 1776): rodapé, nomes quebrados, item sem cotação', () => {
    const amostra = `    Emenali Medical Ltda
    CNPJ: 13.694.036/0001-64                                             Inscrição Estadual: 0017777210017
    Frete: CIF
    Cód: 612             ABAIXADOR DE LINGUA                                                              Qtd: 600 UNID
                                               SmartCompras v6.43.2 © 2015 - 2026

      Empresa                                Val. da Proposta   Marca        Cotação     Valor Total

     Emenali Medical Ltda                     19-12-2026       MEDIX       R$ 0,0450     R$ 27,0000
      Brazmix Comércio Varejista e              11-12-2026      inoven      R$ 0,0460     R$ 27,6000
      Atacadista Ltda
      Supermédica Distribuidora Hospitalar      17-12-2026      THEOTO      R$ 0,0543     R$ 32,5800
      Ltda
      Futura Comércio de Produtos Médicos       11-12-2026      MEDIX       R$ 0,0543     R$ 32,5800
      e Hospitalares Ltda - (Contagem)
      Disk Med Pádua Distribuidora de           16-12-2026      ---         R$ 0,0670     R$ 40,2000
      Medicamentos Ltda


Cód: 1000667       METILCELULOSE 2% 1,5ML                                                     Qtd: 20 UNID


                                   Este item não recebeu nenhuma cotação


Cód: 291           ADENOSINA3MG/ML INJ 2ML                                                  Qtd: 50 AMP

      Empresa                                Val. da Proposta   Marca        Cotação     Valor Total

     Emenali Medical Ltda                     19-12-2026       HIPOLABOR   R$ 6,2500    R$ 312,5000
      Multifarma Comércio e Representações      14-12-2026      HIPOLABOR   R$ 8,0800    R$ 404,0000
      Ltda                                                      GEN C/50
      Viva Farmacêutica SA                      15-12-2026      FRESENIUS    R$ 9,2000   R$ 460,0000
`;
    const r = parseRelatorioFornecedoresGanhadores('Relatório de fornecedores ganhadores no pedido #1776\nDescrição: Santa Casa\n' + amostra);
    _ok(r.pedido === '1776' && r.itens.length === 2, 'devia ler 2 itens (o sem cotação fica de fora): ' + r.itens.length);
    const a = r.itens.find(i => i.codigo === '612'), b = r.itens.find(i => i.codigo === '291');
    _ok(a && a.participantes === 5 && a.fornecedorVencedor.cnpj === '13694036000164', 'item 612 devia ter 5 participantes: ' + (a && a.participantes));
    _ok(a.empresas[1].nome === 'Brazmix Comércio Varejista e Atacadista Ltda' && a.empresas[4].nome === 'Disk Med Pádua Distribuidora de Medicamentos Ltda', 'nome quebrado devia juntar');
    _ok(b && b.participantes === 3 && b.quantidade === 50 && b.unidade === 'AMP', 'item 291');
});
teste('Relatório ganhadores', 'HTML salvo da página rende o mesmo que o texto', () => {
    const html = '<html><body><h1>Relatório pedido #1776</h1><div>FORNECEDOR A LTDA</div><div>CNPJ: 11.111.111/0001-11</div><div>Cód: 1000371AGUA PARA INJECAO 10ML Qtd: 5000 AMPOLA</div><table><tr><th>Empresa</th><th>Data</th></tr><tr><td>EMPRESA UM</td><td>25-12-2026</td><td>X</td><td>R$ 1,00</td><td>R$ 5,00</td></tr><tr><td>EMPRESA DOIS</td><td>25-12-2026</td><td>Y</td><td>R$ 1,10</td><td>R$ 5,50</td></tr></table></body></html>';
    const r = parseRelatorioFornecedoresGanhadores(html);
    _ok(r.pedido === '1776' && r.itens.length === 1 && r.itens[0].participantes === 2 && r.itens[0].codigo === '1000371', 'html: ' + JSON.stringify(r.itens.map(i => [i.codigo, i.participantes])));
});
teste('Relatório ganhadores', 'formato colado de sempre (com tabs) continua igual', () => {
    const txt = 'pedido #9\nFORN X\nCNPJ: 33.333.333/0001-33\nCód: 77\tITEM TAB\tQtd: 2 UN\nEmpresa\tData\tMarca\tV\tT\nFORN X\t25-12-2026\tM\tR$ 1,00\tR$ 2,00\n\nOUTRA\t25-12-2026\tM\tR$ 1,50\tR$ 3,00\n';
    const r = parseRelatorioFornecedoresGanhadores(txt);
    _ok(r.itens.length === 1 && r.itens[0].participantes === 2 && r.itens[0].codigo === '77', 'formato com tabs mudou');
});

// ---- Observação do status e relato ao copiar (2.96.37)
teste('Divergência editar', 'só a observação do status já conta como alteração', () => {
    _ok(typeof dvcDiffEntre === 'function', 'dvcDiffEntre ausente');
    const base = { tipo: 'zz', campos: {}, materiais: [], observacao: '', status: 'pendente', obsStatus: '' };
    _ok(dvcDiffEntre(base, { ...base }).length === 0, 'sem mudança devia ser vazio');
    const d = dvcDiffEntre(base, { ...base, obsStatus: 'Aguardando resposta' });
    _ok(d.length === 1 && /Observação do status: Aguardando resposta/.test(d[0]), 'devia listar a observação: ' + JSON.stringify(d));
    _ok(typeof marcarAuditoriaEnviada === 'function', 'marcarAuditoriaEnviada ausente');
});

// ---- Modo de carga dos dados (2.96.36)
teste('Modo de carga', 'padrão é economia; completo só quando escolhido', () => {
    _ok(typeof modoCargaDados === 'function', 'função ausente');
    let ant = null; try { ant = localStorage.getItem('dadosnf.modoCarga'); } catch (e) { }
    try {
        localStorage.removeItem('dadosnf.modoCarga'); _ok(modoCargaDados() === 'economia', 'padrão devia ser economia');
        localStorage.setItem('dadosnf.modoCarga', 'completo'); _ok(modoCargaDados() === 'completo', 'devia ler completo');
        localStorage.setItem('dadosnf.modoCarga', 'qualquer'); _ok(modoCargaDados() === 'economia', 'valor estranho volta a economia');
        _ok(typeof usoModoCargaHTML === 'function' && /Economia/.test(usoModoCargaHTML()) && /Completo/.test(usoModoCargaHTML()), 'cartão sem as duas opções');
    } finally { try { ant == null ? localStorage.removeItem('dadosnf.modoCarga') : localStorage.setItem('dadosnf.modoCarga', ant); } catch (e) { } }
});

// ---- Código vigente por NF processada e aviso ao baixar (2.96.35)
teste('Código vigente', 'editor: cProdSaida vale no XML corrigido; edição manual vence', () => {
    const orig = { qCom: '1', vUnCom: '1', qTrib: '1', vUnTrib: '1', cProd: '17788' };
    _ok(correcaoXmlItem({ cProd: '17788', cProdSaida: '9001', quantidade: 1, valorUnitario: 1 }, orig).cProd === '9001', 'cProdSaida devia sair no XML');
    _ok(correcaoXmlItem({ cProd: '17788', quantidade: 1, valorUnitario: 1 }, orig).cProd === null, 'sem saída não troca');
    _ok(correcaoXmlItem({ cProd: '5555', cProdSaida: '9001', quantidade: 1, valorUnitario: 1 }, orig).cProd === '5555', 'edição manual do código devia vencer');
});
teste('Código vigente', 'NF processada ensina o código antigo do produto SP Data', () => {
    _ok(typeof buscarCodigosFornecedorPorSpData === 'function' && typeof itensComVigenteNaoEscolhidoXml === 'function', 'funções ausentes');
    const salvaNfs = listaNfsProcessadas, salvaProd = listaProdutosSpData;
    try {
        listaNfsProcessadas = [{ id: 'x', nf: '1', cnpjFornecedor: '17183484000316', processadoEm: '2026-01-01T10:00:00Z', itens: [{ cProd: '5000', codigoSpData: 'T-1167' }, { cProd: '17788', codigoSpData: 'T-1167' }, { cProd: '7000', codigoSpData: 'T-OUTRO' }] }];
        const r = buscarCodigosFornecedorPorSpData('17183484000316', '17788', 'T-1167');
        _ok(r.vigentes.length === 1 && r.vigentes[0].codigoFornecedor === '5000', 'devia achar só o 5000: ' + JSON.stringify(r.vigentes.map(v => v.codigoFornecedor)));
        _ok(r.vigentes[0].aproximada === true, 'data de NF processada é aproximada');
    } finally { listaNfsProcessadas = salvaNfs; listaProdutosSpData = salvaProd; }
});

// ---- XML × ERP: diferença justificada por IPI/desconto (2.96.34)
teste('XML × ERP justificada', 'IPI somado em um item: justifica só se a conta fechar no centavo', () => {
    _ok(typeof xeJustificarItens === 'function', 'função ausente');
    const ipi = xeJustificarItens([{ par: true, dif: 1.8 }], { vIPI: '1.80' });
    _ok(ipi.explicada && /IPI/.test(ipi.texto), 'IPI 1,80 com diferença 1,80 devia justificar');
    _ok(!xeJustificarItens([{ par: true, dif: 1.85 }], { vIPI: '1.80' }).explicada, 'diferença de 5 centavos a mais não pode justificar');
    _ok(!xeJustificarItens([{ par: true, dif: 1.8 }], { vIPI: '0' }).explicada, 'sem IPI na NF não justifica');
    _ok(!xeJustificarItens([{ par: true, dif: 1.8 }, { par: false, dif: 0 }], { vIPI: '1.80' }).explicada, 'item que falta de um lado não justifica');
    const d = xeJustificarItens([{ par: true, dif: -2 }], { vDesc: '2.00' });
    _ok(d.explicada && /desconto/.test(d.texto), 'desconto abatido no ERP devia justificar');
    _ok(xeJustificarItens([{ par: true, dif: 1 }, { par: true, dif: 0.8 }], { vIPI: '1.80' }).explicada, 'IPI dividido em dois itens também fecha');
});

// ---- Total do item na Entrada de NF (2.96.20)
teste('Total do item na Entrada de NF', 'Total = quantidade × preço unitário', () => {
    _ok(Math.abs(totalItemXml({ qComOriginal: 3, vUnComOriginal: 102.17 }) - 306.51) < 0.005, '3 × 102,17');
    _ok(Math.abs(totalItemXml({ qComOriginal: 10, vUnComOriginal: 30.651 }) - 306.51) < 0.005, '10 × 30,651');
    _ok(totalItemXml({ qComOriginal: 0, vUnComOriginal: 102.17 }) === 0, 'quantidade zero');
});
teste('Total do item na Entrada de NF', 'Texto do total em R$ pt-BR, sem preço mostra —', () => {
    _ok(textoTotalItemXml({ qComOriginal: 3, vUnComOriginal: 102.17 }) === 'R$ 306,51', textoTotalItemXml({ qComOriginal: 3, vUnComOriginal: 102.17 }));
    _ok(textoTotalItemXml({ qComOriginal: 5 }) === '—', 'sem preço');
    _ok(textoTotalItemXml({}) === '—', 'vazio');
    _ok(textoTotalItemXml({ qComOriginal: 0, vUnComOriginal: 10 }) === 'R$ 0,00', 'zero');
});
teste('Total do item na Entrada de NF', 'Preview mostra o total com e sem conversão', () => {
    const base = { qComOriginal: 3, vUnComOriginal: 102.17, uComEl: { textContent: 'AMP' }, fator: 1 };
    const sem = formatarPreviewXml(base);
    _ok(sem.indexOf('Total: <b>R$ 306,51</b>') !== -1, 'sem conversão: ' + sem);
    const com = formatarPreviewXml({ ...base, fator: 100 });
    _ok(com.indexOf('Total: <b>R$ 306,51</b>') !== -1, 'com conversão: ' + com);
    _ok(com.indexOf('Quantidade final:') !== -1, 'sem quantidade final');
});
teste('Total do item na Entrada de NF', 'Cartão do item agrupa em 5 seções, nessa ordem', () => {
    const cEl = document.getElementById('xml-associacao-container'), sEl = document.getElementById('xml-associacao-pedido'), capEl = document.getElementById('xml-pedido-caption'), addEl = document.getElementById('xml-cotacao-adicional-box'), destEl = document.getElementById('xml-destino-sem-cotacao'), chkEl = document.getElementById('xml-sem-cotacao-nf');
    _ok(cEl && sEl && capEl && addEl && destEl, 'sem elementos da Entrada de NF');
    const antes = { c: cEl.innerHTML, s: sEl.innerHTML, sd: sEl.disabled, cap: capEl.textContent, add: addEl.innerHTML, ad: addEl.style.display, dest: destEl.style.display, chk: chkEl ? chkEl.checked : null };
    const sv = { nf: nfeInfoAtual, itens: itensXmlDetectados, cot: listaCotacoes, ped: pedidoSelecionadoXml, adic: pedidosAdicionaisXml, sem: semCotacaoNfXml, filt: filtroItensXml, dest: destinoSemCotacaoXml, init: itemXmlNfInicializada, conf: conflitoPedidoXmlInfo, sug: pedidoSugestaoXmlInfo };
    try {
        nfeInfoAtual = { cnpjEmit: '12345678000195', nNF: '399382' };
        itemXmlNfInicializada = nfeInfoAtual;
        listaCotacoes = []; pedidoSelecionadoXml = null; pedidosAdicionaisXml = [];
        semCotacaoNfXml = false; filtroItensXml = 'todos'; destinoSemCotacaoXml = '';
        conflitoPedidoXmlInfo = null; pedidoSugestaoXmlInfo = null;
        itensXmlDetectados = [{ xProd: 'AC.TRANEXAMICO 250MG/5ML', cProd: '322', ncm: '30049099', fator: 1, qComOriginal: 3, vUnComOriginal: 102.17, uComEl: { textContent: 'AMP' }, semCotacao: true, rastros: [], suspeito: false }];
        renderAssociacaoCotacaoXml();
        const h = cEl.innerHTML;
        const ordem = ['Valores', 'Identificação', 'Cotação e SP Data', 'Recurso', 'Ações'].map(t => h.indexOf('>' + t + '<'));
        _ok(ordem.every(i => i !== -1), 'falta seção: ' + ordem.join(','));
        for (let i = 1; i < ordem.length; i++) _ok(ordem[i] > ordem[i - 1], 'ordem trocada: ' + ordem.join(','));
        _ok(h.indexOf('Total: <b>R$ 306,51</b>') !== -1, 'sem total no cartão');
        _ok(h.indexOf('Registrar divergência') !== -1, 'sem ação');
        _ok(h.indexOf('Recurso: defina o destino') !== -1, 'sem recurso');
        _ok(h.indexOf('Cód. fornecedor:') !== -1, 'sem identificação');
    } finally {
        nfeInfoAtual = sv.nf; itensXmlDetectados = sv.itens; listaCotacoes = sv.cot; pedidoSelecionadoXml = sv.ped; pedidosAdicionaisXml = sv.adic; semCotacaoNfXml = sv.sem; filtroItensXml = sv.filt; destinoSemCotacaoXml = sv.dest; itemXmlNfInicializada = sv.init; conflitoPedidoXmlInfo = sv.conf; pedidoSugestaoXmlInfo = sv.sug;
        cEl.innerHTML = antes.c; sEl.innerHTML = antes.s; sEl.disabled = antes.sd; capEl.textContent = antes.cap; addEl.innerHTML = antes.add; addEl.style.display = antes.ad; destEl.style.display = antes.dest; if (chkEl) chkEl.checked = antes.chk;
    }
});

// ---- Aviso do Firebase (2.96.23)
teste('Aviso do Firebase', 'Negação no início da sessão é transitória', () => {
    _ok(classificarErroFirebase('permission-denied', true, 10000, 0) === 'transitorio', 'devia ser transitória');
});
teste('Aviso do Firebase', 'Negação depois de 3 tentativas é confirmada', () => {
    _ok(classificarErroFirebase('permission-denied', true, 10000, 3) === 'confirmado', 'devia ser confirmada');
});
teste('Aviso do Firebase', 'Negação fora da janela inicial é confirmada', () => {
    _ok(classificarErroFirebase('permission-denied', true, 120000, 0) === 'confirmado', 'devia ser confirmada');
});
teste('Aviso do Firebase', 'Negação sem usuário logado é confirmada', () => {
    _ok(classificarErroFirebase('permission-denied', false, 10000, 0) === 'confirmado', 'devia ser confirmada');
});
teste('Aviso do Firebase', 'Limite diário não é transitório', () => {
    _ok(classificarErroFirebase('resource-exhausted', true, 10000, 0) === 'confirmado', 'devia ser confirmado');
});
teste('Aviso do Firebase', 'Negação no início da sessão agenda retry sem mostrar o aviso', () => {
    if (typeof document === 'undefined' || !document.body) return; // fora do app não há DOM real
    if (typeof firebase === 'undefined' || !firebase.auth || !firebase.auth().currentUser) return; // sem login não há como testar o retry
    const ini = inicioSessaoDadosEm, tent = firebaseRetryTentativas;
    inicioSessaoDadosEm = Date.now(); firebaseRetryTentativas = 0;
    try {
        erroFirebase('Teste', { code: 'permission-denied' });
        _ok(!!firebaseRetryTimer, 'não agendou o retry');
        _ok(!document.getElementById('aviso-firebase'), 'mostrou o aviso numa negação transitória');
    } finally {
        if (firebaseRetryTimer) { clearTimeout(firebaseRetryTimer); firebaseRetryTimer = null; }
        firebaseRetryTentativas = tent; inicioSessaoDadosEm = ini;
    }
});
teste('Aviso do Firebase', 'Negação confirmada mostra o aviso com botão Tentar de novo', () => {
    if (typeof document === 'undefined' || !document.body) return; // fora do app não há DOM real
    const ini = inicioSessaoDadosEm, cod0 = _avisoFirebaseCod;
    const b0 = document.getElementById('aviso-firebase'); if (b0) b0.remove();
    inicioSessaoDadosEm = Date.now() - 120000; _avisoFirebaseCod = '';
    try {
        erroFirebase('Teste', { code: 'permission-denied' });
        const b = document.getElementById('aviso-firebase');
        _ok(!!b, 'aviso não apareceu');
        _ok(b.innerHTML.indexOf('Tentar de novo') !== -1 && b.innerHTML.indexOf('tentarNovamenteFirebase') !== -1, 'sem botão Tentar de novo');
    } finally {
        const b = document.getElementById('aviso-firebase'); if (b) b.remove();
        inicioSessaoDadosEm = ini; _avisoFirebaseCod = cod0;
    }
});

// ---- Busca de produtos SP Data (2.96.23)
teste('Busca de produtos SP Data', '"ceftriaxona 1g" acha "1GR"', () => {
    _ok(buscaCasaEmTexto('CEFTRIAXONA, DISSODICA 1GR FRS/AMP (I.M)', 'ceftriaxona 1g'), 'não achou 1g em 1GR');
});
teste('Busca de produtos SP Data', '"ceftriaxona 1 gr" acha "1GR"', () => {
    _ok(buscaCasaEmTexto('CEFTRIAXONA, DISSODICA 1GR FRS/AMP (I.M)', 'ceftriaxona 1 gr'), 'não achou 1 gr em 1GR');
});
teste('Busca de produtos SP Data', '"ceftriaxona 1kg" não acha "1GR"', () => {
    _ok(!buscaCasaEmTexto('CEFTRIAXONA, DISSODICA 1GR FRS/AMP (I.M)', 'ceftriaxona 1kg'), 'achou 1kg em 1GR');
});
teste('Busca de produtos SP Data', '"ceftriaxona 1g" não acha cefalotina', () => {
    _ok(!buscaCasaEmTexto('CEFALOTINA 1GR INJ FRS/AMP', 'ceftriaxona 1g'), 'achou ceftriaxona em cefalotina');
});
teste('Busca de produtos SP Data', '"dipirona 500 mg" acha "500MG"', () => {
    _ok(buscaCasaEmTexto('DIPIRONA SODICA 500MG COMP', 'dipirona 500 mg'), 'não achou 500 mg em 500MG');
});
teste('Busca de produtos SP Data', 'busca vazia casa com tudo', () => {
    _ok(buscaCasaEmTexto('QUALQUER NOME', ''), 'vazia não casou');
});

// ---- Assistente interno (2.96.23)
teste('Assistente interno', '"onde está a ceftriaxona" vira busca pelo material', () => {
    const p = iaEntender('onde está a ceftriaxona');
    _ok(p.length && p[0][0] === 'buscar_produto' && p[0][1].texto === 'CEFTRIAXONA', JSON.stringify(p));
});
teste('Assistente interno', '"qual o preço da ceftriaxona" vira busca pelo material', () => {
    const p = iaEntender('qual o preço da ceftriaxona');
    _ok(p.length && p[0][0] === 'buscar_produto' && p[0][1].texto === 'CEFTRIAXONA', JSON.stringify(p));
});
teste('Assistente interno', '"quem ganhou a ceftriaxona" vira busca pelo material', () => {
    const p = iaEntender('quem ganhou a ceftriaxona');
    _ok(p.length && p[0][0] === 'buscar_produto' && p[0][1].texto === 'CEFTRIAXONA', JSON.stringify(p));
});
teste('Assistente interno', '"quantas ceftriaxonas vieram" vira busca pelo material', () => {
    const p = iaEntender('quantas ceftriaxonas vieram');
    _ok(p.length && p[0][0] === 'buscar_produto', JSON.stringify(p));
});
teste('Assistente interno', 'resumo de preços aparece na resposta da busca', () => {
    const h = IA_RENDER.buscar_produto({ cotacoes: { total: 0, mostrando: 0, itens: [] }, nfs_xml: { total: 0, mostrando: 0, itens: [] }, erp: { total: 0, mostrando: 0, itens: [] }, resumo_precos: [{ produto: 'CEFTRIAXONA 1GR', compras: 2, ultima_data: '10/12/2026', ultima_nf: '189486', ultimo_preco: 3.4698, media: 3.87, minimo: 3.4698, maximo: 4.2818 }] });
    _ok(h.indexOf('Preços (NFs e ERP)') !== -1, 'sem seção de preços');
    _ok(h.indexOf('189486') !== -1, 'sem NF do último preço');
    _ok(h.indexOf('R$ 3,47') !== -1, 'sem último preço: ' + h);
});
teste('Assistente interno', 'pergunta sem resposta fica guardada neste aparelho', () => {
    const chave = IA_SEM_RESPOSTA_CHAVE;
    const antes = (typeof localStorage !== 'undefined') ? localStorage.getItem(chave) : null;
    try {
        const r = iaResponderBasico('o que foi?');
        _ok(r.html.indexOf('Não entendi') === 0, 'devia não entender: ' + r.html.slice(0, 60));
        const lista = iaSemRespostaLista();
        _ok(lista.length && lista[0].texto === 'o que foi?', 'não guardou a pergunta: ' + JSON.stringify(lista));
    } finally {
        try { if (antes === null) localStorage.removeItem(chave); else localStorage.setItem(chave, antes); } catch (e) {}
    }
});
teste('Assistente interno', 'linha de perguntas sem resposta aparece e some', () => {
    if (typeof document === 'undefined' || !document.body) return; // fora do app não há DOM real
    const chave = IA_SEM_RESPOSTA_CHAVE;
    const antes = localStorage.getItem(chave);
    const d = document.createElement('div'); d.id = 'ia-sem-resp'; d.className = 'ia-sem-resp'; document.body.appendChild(d);
    try {
        localStorage.setItem(chave, JSON.stringify([{ texto: 'teste?', motivo: 'não entendi', em: '2026-12-10T00:00:00.000Z' }]));
        iaRenderSemResposta();
        _ok(d.classList.contains('on'), 'não marcou como ativa');
        _ok(d.textContent.indexOf('1 pergunta(s) sem resposta') !== -1, 'sem contador: ' + d.textContent);
        localStorage.removeItem(chave);
        iaRenderSemResposta();
        _ok(!d.classList.contains('on') && !d.textContent, 'não sumiu ao limpar');
    } finally {
        d.remove();
        try { if (antes === null) localStorage.removeItem(chave); else localStorage.setItem(chave, antes); } catch (e) {}
    }
});

// ---- Observação no Controle de NFs (2.96.23)
teste('Observação no Controle de NFs', 'recurso único da NF é sugerido no cartão', () => {
    const svNf = listaNfsProcessadas, svCot = listaCotacoes;
    try {
        listaNfsProcessadas = [{ nf: '189486', serie: '1', cnpjFornecedor: '10571984000114', itens: [{ codigoSmartCompras: '144', pedidoItem: '1770' }] }];
        listaCotacoes = [{ pedido: '1770', recursosPorItem: { '144': 'C/C CTI' } }];
        _cacheRecursoControle = null;
        _ok(recursoSugeridoControle({ tipo: 'nf', numeroNf: '189486', serie: '1', cnpj: '10571984000114', erp: null }) === 'C/C CTI', 'não sugeriu o recurso único');
    } finally { listaNfsProcessadas = svNf; listaCotacoes = svCot; _cacheRecursoControle = null; }
});
teste('Observação no Controle de NFs', 'dois recursos diferentes não são adivinhados', () => {
    const svNf = listaNfsProcessadas, svCot = listaCotacoes;
    try {
        listaNfsProcessadas = [{ nf: '189486', serie: '1', cnpjFornecedor: '10571984000114', itens: [{ codigoSmartCompras: '144', pedidoItem: '1770' }, { codigoSmartCompras: '145', pedidoItem: '1770' }] }];
        listaCotacoes = [{ pedido: '1770', recursosPorItem: { '144': 'C/C CTI', '145': 'C/C UTI' } }];
        _cacheRecursoControle = null;
        _ok(recursoSugeridoControle({ tipo: 'nf', numeroNf: '189486', serie: '1', cnpj: '10571984000114', erp: null }) === '', 'adivinhou com dois recursos');
    } finally { listaNfsProcessadas = svNf; listaCotacoes = svCot; _cacheRecursoControle = null; }
});
teste('Observação no Controle de NFs', '"À relação" continua preenchendo a observação com o sugerido', () => {
    const svNf = listaNfsProcessadas, svCot = listaCotacoes;
    try {
        listaNfsProcessadas = [{ nf: '189486', serie: '1', cnpjFornecedor: '10571984000114', itens: [{ codigoSmartCompras: '144', pedidoItem: '1770' }] }];
        listaCotacoes = [{ pedido: '1770', recursosPorItem: { '144': 'C/C CTI' } }];
        _cacheRecursoControle = null;
        const d = dadosEnvioNfParaRelacao({ tipo: 'nf', numeroNf: '189486', serie: '1', cnpj: '10571984000114', nomeFornecedor: 'ASTRA FARMA', valorTxt: 'R$ 5.170,43', venc: '06/01/2027', erp: null });
        _ok(d.obs === 'C/C CTI', 'obs não veio com o sugerido: ' + d.obs);
    } finally { listaNfsProcessadas = svNf; listaCotacoes = svCot; _cacheRecursoControle = null; }
});
teste('Observação no Controle de NFs', 'nota manual não tem recurso sugerido', () => {
    _cacheRecursoControle = null;
    _ok(recursoSugeridoControle({ tipo: 'nota', numeroNf: '123', serie: '', cnpj: null, erp: null }) === '', 'sugeriu recurso para nota manual');
});

async function testesRodar() {
    const el = document.getElementById('testes-auto-conteudo'); if (!el) return;
    const res = TESTES.map(t => { const ini = performance.now(); try { t.fn(); return { ...t, ok: true, ms: Math.round(performance.now() - ini) }; } catch (e) { return { ...t, ok: false, erro: (e && e.message) || String(e), ms: Math.round(performance.now() - ini) }; } });
    window._testesUlt = res; testesRender();
}
function testesRender() {
    const el = document.getElementById('testes-auto-conteudo'); if (!el) return;
    const res = window._testesUlt, bt = `<button type="button" class="actions-button is-primary" style="width:100%" onclick="testesRodar()"><span class="icon-wrapper"><i class="fa-solid fa-play"></i></span> ${res ? 'Rodar de novo' : 'Rodar os testes'}</button>`;
    let corpo = '';
    if (res) {
        const falhas = res.filter(r => !r.ok), grupos = [...new Set(res.map(r => r.grupo))];
        // 2.96.40: a falha aparece no topo, em vermelho, sem precisar rolar; os que passaram ficam recolhidos
        const cor = falhas.length ? 'var(--danger)' : 'var(--success)', fundo = falhas.length ? 'var(--danger-bg)' : 'color-mix(in srgb, var(--success) 12%, transparent)';
        corpo = `<div class="card mt-4" style="border:2px solid ${cor};background:${fundo}"><div class="xml-item-meta" style="font-size:15px"><b style="color:${cor}">${falhas.length ? '✕ ' + falhas.length + ' falha(s)' : '✓ Tudo certo'}</b> · ${res.length - falhas.length} de ${res.length} testes passaram</div>
            <button type="button" class="actions-button is-neutral" style="width:100%;margin-top:10px" onclick="testesCopiar()"><span class="icon-wrapper"><i class="fa-solid fa-copy"></i></span> Copiar resultado</button></div>`;
        if (falhas.length) corpo += `<div class="card mt-4" style="border:2px solid var(--danger)"><b style="color:var(--danger)">✕ Falhas</b>${falhas.map(r => `<div style="display:block;padding:8px 0;border-top:1px solid var(--danger-bg);font-size:13px"><b style="color:var(--danger)">✕ ${escRel(r.grupo)}</b> · ${escRel(r.nome)}<div style="margin-top:4px;font-size:12px;color:var(--text-light);word-break:break-word">${escRel(r.erro)}</div></div>`).join('')}</div>`;
        corpo += `<details class="card mt-4"${falhas.length ? '' : ' open'}><summary style="cursor:pointer"><b>${falhas.length ? 'Todos os testes' : 'Testes que passaram'}</b> <span class="xml-item-meta" style="display:inline">(${res.length})</span></summary>` +
            grupos.map(g => { const doG = res.filter(r => r.grupo === g), ruim = doG.some(r => !r.ok); return `<div style="margin-top:10px"><b${ruim ? ' style="color:var(--danger)"' : ''}>${ruim ? '✕ ' : ''}${escRel(g)}</b>${doG.map(r => `<div style="display:block;padding:4px 0;font-size:13px">${r.ok ? '✓' : '<b style="color:var(--danger)">✕</b>'} ${escRel(r.nome)}${r.ok ? '' : `<div style="margin-top:2px;font-size:12px;color:var(--text-light);word-break:break-word">${escRel(r.erro)}</div>`}</div>`).join('')}</div>`; }).join('') + `</details>`;
    }
    el.innerHTML = `<div class="card"><p class="desc-tela">Conferências somente leitura: nada é gravado e nenhum dado seu é alterado. Rode depois de cada atualização do app.</p>${bt}</div>` + corpo;
}
async function testesCopiar() {
    const res = window._testesUlt || []; const t = ['TESTES AUTOMÁTICOS — ' + new Date().toLocaleString('pt-BR'), `${res.filter(r => r.ok).length}/${res.length} passaram`, ''].concat(res.map(r => (r.ok ? '✓ ' : '✕ ') + r.grupo + ' · ' + r.nome + (r.ok ? '' : ' — ' + r.erro))).join('\n');
    try { await navigator.clipboard.writeText(t); toast('✓ Resultado copiado!'); } catch (e) { toast('Não consegui copiar.'); }
}
window.testesRodar = testesRodar; window.testesRender = testesRender; window.testesCopiar = testesCopiar;
// ---- 2.96.44: busca de produto da tela inicial sobrevive ao redesenho
teste('Tela inicial', 'Busca de produto continua depois de redesenhar a tela', () => {
    const el = document.getElementById('inicio-conteudo') || document.querySelector('#screen-inicio');
    _ok(typeof renderInicioBase === 'function' && typeof iniBuscaTermo === 'string', 'renderInicioBase/iniBuscaTermo ausentes');
    _ok(String(renderInicio).includes('renderInicioBase') && String(renderInicio).includes('iniBuscaTermo'), 'renderInicio não restaura a busca');
});

// ---- 2.96.45: histórico do produto traz marca e descrição da cotação da entrada
teste('Histórico do produto', 'Item da cotação da entrada (marca e descrição)', () => {
    const ba = listaAssociacoesSpData, bc = listaCotacoes;
    try {
        listaAssociacoesSpData = [{ codigoSmartCompras: '55', spDataCodigo: '3321' }];
        listaCotacoes = [{ pedido: '1770', itens: [{ codProduto: '55', cnpjFornecedor: '11222333000144', fabricante: 'GE', descricao: 'IOEXOL 300 FR 50ML' }, { codProduto: '55', cnpjFornecedor: '99888777000166', fabricante: 'XX', descricao: 'outra' }] }];
        const ci = itemCotacaoDaEntradaSp('3321', { pedido: '1770', cnpj: '11222333000144' });
        _ok(ci && ci.fabricante === 'GE', 'escolheu o item do mesmo CNPJ');
        _ok(itemCotacaoDaEntradaSp('3321', { pedido: '9999' }) === null, 'pedido sem cotação não acha item');
    } finally { listaAssociacoesSpData = ba; listaCotacoes = bc; }
});

// ---- 2.96.47: Produtos SP Data só com busca; ativos por padrão
teste('Produtos SP Data', 'Sem busca não lista; busca só ativos, com opção de inativos', () => {
    const bp = listaProdutosSpData, bf = filtroProdutosSpData, bi = incluirInativosSpData;
    const box = document.getElementById('spdata-lista-produtos'); _ok(!!box, 'sem container');
    try {
        listaProdutosSpData = [{ codigo: '1', nome: 'ALFA TESTE' }, { codigo: '2', nome: 'ALFA ANTIGO', ativo: false }];
        incluirInativosSpData = false; filtroProdutosSpData = ''; renderListaProdutosSpData();
        _ok(box.querySelectorAll('.nota-item').length === 0, 'não deveria listar sem busca');
        filtroProdutosSpData = 'alfa'; renderListaProdutosSpData();
        _ok(box.querySelectorAll('.nota-item').length === 1, 'só o ativo');
        incluirInativosSpData = true; renderListaProdutosSpData();
        _ok(box.querySelectorAll('.nota-item').length === 2, 'com inativos');
        _ok(!box.innerHTML.includes('anotacao-icon-btn') && box.innerHTML.includes('Abrir produto'), 'botões com legenda');
    } finally { listaProdutosSpData = bp; filtroProdutosSpData = bf; incluirInativosSpData = bi; renderListaProdutosSpData(); }
});

// ---- 2.96.50: código digitado no item chega ao XML mesmo sem perder o foco do campo
teste('Entrada de NF', 'Código digitado é sincronizado antes de gerar o XML', () => {
    const bk = itensXmlDetectados, box = document.createElement('div');
    try {
        itensXmlDetectados = [{ cProd: '031290', cProdNovo: null, decisaoTomada: 'nao_decidido' }];
        box.innerHTML = '<input class="cprod-input" data-idx="0" value="31015">'; document.body.appendChild(box);
        sincronizarCProdDigitadosXml();
        _ok(itensXmlDetectados[0].cProdNovo === '31015' && itensXmlDetectados[0].decisaoTomada === 'aplicado_manual', 'não sincronizou: ' + JSON.stringify(itensXmlDetectados[0]));
    } finally { itensXmlDetectados = bk; box.remove(); }
});

// ---- 2.96.52: associação — fornecedor da NF primeiro e erro com motivo
teste('Entrada de NF', 'Itens do fornecedor da NF vêm primeiro e erros têm motivo', () => {
    const a = { c: 'A' }, b = { c: 'B' }, c = { c: 'C' };
    const r = ordenarItensPorFornecedorDaNf([a, b, c], [c]);
    _ok(r[0] === c && r[1] === a && r[2] === b, 'ordem: ' + r.map(x => x.c).join(''));
    _ok(ordenarItensPorFornecedorDaNf([a, b], []).length === 2, 'sem fornecedor identificado mantém tudo');
    _ok(/sessão/.test(motivoErroFirestore({ code: 'permission-denied' })) && /conexão/.test(motivoErroFirestore({ code: 'unavailable' })) && /inesperado/.test(motivoErroFirestore({ message: 'x' })), 'motivos');
});

// ---- 2.96.53: SP Data contradiz NF/cotação
teste('SP Data', 'Aviso de contradição em agulha, calibre, concentração e volume', () => {
    const d1 = divergenciasCriticasSpData(['SERINGA 1ML COM AGULHA 25X7'], 'SERINGA DESCARTAVEL 1ML SEM AGULHA');
    _ok(d1.length === 1 && /Agulha/.test(d1[0]), 'agulha: ' + JSON.stringify(d1));
    _ok(divergenciasCriticasSpData(['SERINGA 1ML C/ AGULHA'], 'SERINGA 1 ML COM AGULHA').length === 0, 'mesma coisa não avisa');
    _ok(divergenciasCriticasSpData(['DIPIRONA 500MG/ML 2ML'], 'DIPIRONA 500 MG/ML 10ML').some(x => /Volume/.test(x)), 'volume');
    _ok(divergenciasCriticasSpData(['LIDOCAINA 2%'], 'LIDOCAINA 1%').some(x => /Concentração/.test(x)), 'concentração');
    _ok(divergenciasCriticasSpData(['AGULHA 25G'], 'AGULHA 21G').some(x => /Calibre/.test(x)), 'calibre');
    _ok(divergenciasCriticasSpData(['SERINGA'], 'SERINGA 1ML COM AGULHA').length === 0, 'sem dado na referência não avisa');
});

// ---- 2.96.54: reavaliação do ERP estável
teste('ERP', 'Código do item do ERP é estável com associações duplicadas', () => {
    const salvo = listaAssociacoesSpData;
    try {
        listaAssociacoesSpData = [
            { codigoSmartCompras: '1002', spDataCodigo: '500', confirmadoEm: '2026-12-01T10:00:00Z' },
            { codigoSmartCompras: '1003', spDataCodigo: '500', confirmadoEm: '2026-12-10T10:00:00Z' },
            { codigoSmartCompras: 'DIRETO::500', spDataCodigo: '500', confirmadoEm: '2026-12-15T10:00:00Z' }
        ];
        _ok(codigoProdutoAtualDoItemErp({ codigoSpData: '500' }) === '1003', 'sem código: usa o mais recente');
        _ok(codigoProdutoAtualDoItemErp({ codigoSpData: '500', codigoSmartComprasRelacionado: '1002' }) === '1002', 'mantém o código válido que já tem');
        _ok(codigoProdutoAtualDoItemErp({ codigoSpData: '500', codigoSmartComprasRelacionado: '9999' }) === '1003', 'código inválido é corrigido');
        _ok(codigoProdutoAtualDoItemErp({ codigoSpData: '777' }) === null && codigoProdutoAtualDoItemErp({}) === null, 'sem associação: null');
    } finally { listaAssociacoesSpData = salvo; }
});

// ---- 2.96.58: item que veio fora da cotação
teste('NF', 'Item fora da cotação: cartão do Controle e editor mostram a justificativa', () => {
    const nf = { id: 'n1', nf: '40125', itens: [{ xProd: 'TROMETAMINA 30 MG', quantidade: 400, semCotacao: true, foraCotacao: true, justificativaForaCotacao: 'veio sem pedido' }, { xProd: 'OUTRO', quantidade: 1 }] };
    const h = htmlForaCotacaoCardControle(nf);
    _ok(/Fora da cotação/.test(h) && /TROMETAMINA 30 MG/.test(h) && /veio sem pedido/.test(h) && /400/.test(h), 'cartão: ' + h);
    _ok(!/OUTRO/.test(h), 'só o item marcado');
    _ok(htmlForaCotacaoCardControle({ itens: [{ xProd: 'X', quantidade: 1 }] }) === '', 'sem marca, sem linha');
    _ok(/sem justificativa/.test(htmlForaCotacaoCardControle({ itens: [{ xProd: 'X', foraCotacao: true }] })), 'sem justificativa avisa');
    const e1 = htmlForaCotacaoNfItem({ id: 'n1' }, { xProd: 'X', foraCotacao: true, justificativaForaCotacao: 'j' }, 0);
    _ok(/Registrar divergência/.test(e1) && /Desfazer fora da cotação/.test(e1), 'editor marcado');
    _ok(/Veio fora da cotação/.test(htmlForaCotacaoNfItem({ id: 'n1' }, { xProd: 'X' }, 0)), 'editor oferece marcar');
    _ok(htmlForaCotacaoNfItem({ id: 'n1' }, { xProd: 'X', codigoSmartCompras: '10' }, 0) === '', 'item já associado não oferece');
    _ok(typeof FORA_COTACAO_VALOR === 'string' && typeof prepararDivergenciaForaCotacao === 'function', 'entrada');
});

// ---- 2.96.60: texto colado do relatório (com tabs, recuo e linhas em branco) e arquivo HTML dão o mesmo resultado
teste('Relatório ganhadores', 'colado da página (tabs, recuo, linha em branco) e HTML salvo leem os mesmos itens e participantes', () => {
    const colado = 'Relatório de fornecedores ganhadores no pedido #1760\nDescrição: Teste\nForn Um Ltda\nCNPJ: 11.111.111/0001-11\t\nCód: 1001487\tCaixa Arquivo Morto\tQtd: 150 CX\n\n\n\tEmpresa\tVal. da Proposta\tMarca\tCotação\tValor Total\n\n\tForn Um Ltda\t23-11-2026\tdel\tR$ 3,1400\tR$ 471,0000\n\n\n\tOutra Ltda\t20-11-2026\tDEL\tR$ 3,4900\tR$ 523,5000\n\n\n\nCód: 1001367\tCaixa G\tQtd: 10 UNID\n\n\tEmpresa\tVal. da Proposta\tMarca\tCotação\tValor Total\n\tForn Um Ltda\t23-11-2026\tdel\tR$ 1,00\tR$ 10,00\n';
    const html = '<html><body><h1>Relatório de fornecedores ganhadores no pedido #1760</h1><div>Descrição: Teste</div><div>Forn Um Ltda</div><div>CNPJ: 11.111.111/0001-11</div><table><tr><td><div>Cód: 1001487</div></td><td><div>Caixa Arquivo Morto</div></td><td>Qtd: 150 CX</td></tr></table><table><tr><th>Empresa</th><th>Val. da Proposta</th><th>Marca</th><th>Cotação</th><th>Valor Total</th></tr><tr><td><div>Forn Um Ltda</div></td><td><div>23-11-2026</div></td><td>del</td><td>R$ 3,1400</td><td>R$ 471,0000</td></tr><tr><td>Outra Ltda</td><td>20-11-2026</td><td>DEL</td><td>R$ 3,4900</td><td>R$ 523,5000</td></tr></table><table><tr><td>Cód: 1001367</td><td>Caixa G</td><td>Qtd: 10 UNID</td></tr></table><table><tr><th>Empresa</th><th>Val. da Proposta</th><th>Marca</th><th>Cotação</th><th>Valor Total</th></tr><tr><td>Forn Um Ltda</td><td>23-11-2026</td><td>del</td><td>R$ 1,00</td><td>R$ 10,00</td></tr></table></body></html>';
    const sig = r => r.pedido + '|' + r.itens.map(i => [i.codigo, i.nomeProduto, i.quantidade, i.unidade, i.fornecedorVencedor.cnpj, i.participantes, i.empresas.map(e => e.nome).join(';')].join('#')).sort().join('|');
    const rc = parseRelatorioFornecedoresGanhadores(colado), rh = parseRelatorioFornecedoresGanhadores(html);
    _ok(rc.itens.length === 2 && rc.itens[0].participantes === 2 && rc.itens[1].participantes === 1, 'colado: ' + JSON.stringify(rc.itens.map(i => [i.codigo, i.participantes])));
    _ok(sig(rc) === sig(rh), 'colado e HTML devem render o mesmo:\n' + sig(rc) + '\n' + sig(rh));
});
teste('Relatório ganhadores', 'merge acumulativo não sobrescreve participantes já complementados com leitura menor', () => {
    const f = { cnpj: '1' }, a = [{ codigo: '1', fornecedorVencedor: f, participantes: 5 }], n = [{ codigo: '1', fornecedorVencedor: f, participantes: 2 }, { codigo: '2', fornecedorVencedor: f, participantes: 3 }];
    const r = mesclarItensRelatorioGanhadores(a, n);
    _ok(r.itens.find(i => i.codigo === '1').participantes === 5 && r.itens.find(i => i.codigo === '2').participantes === 3 && r.novos === 1 && r.existentes === 1, 'merge: ' + JSON.stringify(r.itens.map(i => i.codigo + ':' + i.participantes)));
    _ok(mesclarItensRelatorioGanhadores(a, [{ codigo: '1', fornecedorVencedor: f, participantes: 7 }]).itens[0].participantes === 7, 'leitura maior vale');
});

// ---- 2.96.61: Importar novos
teste('Importar novos', 'XML e relatório entram pelo mesmo caminho; origem vem da Descrição; plano só faz o que falta', () => {
    _ok(typeof innAdicionarTexto === 'function' && typeof gravarCotacaoXmlSmartCompras === 'function', 'funções ausentes');
    _ok(innOrigemDaDescricao('Santa Casa') === 'Santa Casa' && innOrigemDaDescricao('UTI CTI adulto') === 'CTI' && innOrigemDaDescricao('Outra coisa') === '' && innOrigemDaDescricao('') === '', 'origem da Descrição');
    const salvo = innPedidos, salvoCot = listaCotacoes.slice();
    try {
        innPedidos = new Map(); listaCotacoes.length = 0;
        const xml = '<?xml version="1.0"?><Respostas><Cabecalho><PDC>9991</PDC><Data_Vencimento>18/12/2026</Data_Vencimento></Cabecalho><Fornecedores><Fornecedor><Razao_Social>F A</Razao_Social><CNPJ>11.111.111/0001-11</CNPJ></Fornecedor></Fornecedores><Itens><Item><Cod_Produto>77</Cod_Produto><Quantidade>2</Quantidade><Resposta><CNPJ>11.111.111/0001-11</CNPJ><Preco_Unitario>2865.9800</Preco_Unitario><Preco_Total>5731.9600</Preco_Total></Resposta></Item></Itens></Respostas>';
        const rel = 'Relatório de fornecedores ganhadores no pedido #9991\nDescrição: CTI\nF A\nCNPJ: 11.111.111/0001-11\nCód: 77\tITEM SETE\tQtd: 2 UN\nEmpresa\tV\tM\tC\tT\nF A\t25-12-2026\tM\tR$ 1,00\tR$ 2,00\n\nB\t25-12-2026\tM\tR$ 1,50\tR$ 3,00\n';
        _ok(innAdicionarTexto(xml, 'a.xml').ok && innAdicionarTexto(rel, 'rel').ok, 'leitura');
        _ok(!innAdicionarTexto('texto qualquer', 'x').ok, 'texto sem pedido é recusado');
        const e = innPedidos.get('9991');
        _ok(e && e.xml && e.rel && Math.abs(e.xml.valor - 5731.96) < 0.001 && e.origem === 'CTI', 'pedido 9991: valor ' + (e && e.xml && e.xml.valor));
        let pl = innPlano(e);
        _ok(pl.fazCotacao && pl.fazComplemento && pl.fazOrigem && pl.origemFinal === 'CTI', 'pedido novo: faz tudo');
        listaCotacoes.push({ pedido: '9991', origem: '', itens: [{ codProduto: '77', cnpjFornecedor: '11111111000111' }] });
        pl = innPlano(e);
        _ok(!pl.fazCotacao && pl.fazComplemento && pl.fazOrigem, 'cotação existente sem origem/complemento: completa só o que falta');
        listaCotacoes[0] = { pedido: '9991', origem: 'Santa Casa', itens: [{ codProduto: '77', nomeOficial: 'ITEM SETE' }] };
        pl = innPlano(e);
        _ok(!pl.fazCotacao && !pl.fazComplemento && !pl.fazOrigem && pl.origemFinal === 'Santa Casa', 'tudo completo: não faz nada nem troca a origem');
    } finally { innPedidos = salvo; listaCotacoes.length = 0; salvoCot.forEach(c => listaCotacoes.push(c)); }
});

// ---- 2.96.62: pacote do favorito "Importar completo"
teste('Importar novos', 'pacote XML + relatório entra pelos mesmos leitores; parte faltando não quebra', () => {
    const salvo = innPedidos;
    try {
        innPedidos = new Map();
        const xml = '<?xml version="1.0"?><Respostas><Cabecalho><PDC>9992</PDC></Cabecalho><Fornecedores><Fornecedor><Razao_Social>F A</Razao_Social><CNPJ>11.111.111/0001-11</CNPJ></Fornecedor></Fornecedores><Itens><Item><Cod_Produto>77</Cod_Produto><Quantidade>2</Quantidade><Resposta><CNPJ>11.111.111/0001-11</CNPJ><Preco_Unitario>1.0000</Preco_Unitario><Preco_Total>2.0000</Preco_Total></Resposta></Item></Itens></Respostas>';
        const rel = 'Relatório de fornecedores ganhadores no pedido #9992\nDescrição: CTI\nF A\nCNPJ: 11.111.111/0001-11\nCód: 77\tITEM SETE\tQtd: 2 UN\nEmpresa\tV\tM\tC\tT\nF A\t25-12-2026\tM\tR$ 1,00\tR$ 2,00\n';
        const r = innAdicionarTexto('#DADOSNF-PACOTE#\nPEDIDO: 9992\n#XML#\n' + xml + '\n#RELATORIO#\n' + rel + '\n#FIM#\n', 'pacote');
        const e = innPedidos.get('9992');
        _ok(r.ok && e && e.xml && e.rel && e.origem === 'CTI', 'pacote completo: ' + JSON.stringify(r));
        innPedidos = new Map();
        _ok(innAdicionarTexto('#DADOSNF-PACOTE#\nPEDIDO: 9992\n#XML#\n' + xml + '\n#FIM#\n', 'p').ok && innPedidos.get('9992').xml && !innPedidos.get('9992').rel, 'pacote só com XML');
        _ok(!innAdicionarTexto('#DADOSNF-PACOTE#\nPEDIDO: 1\n#FIM#\n', 'p').ok, 'pacote vazio é recusado');
    } finally { innPedidos = salvo; }
});

// ---- 2.96.63: pacote com vários pedidos (favorito "Varrer novos")
teste('Importar novos', 'pacote com vários pedidos entra pedido por pedido; um pedido sem relatório não derruba os outros', () => {
    const salvo = innPedidos;
    try {
        innPedidos = new Map();
        const x = n => '<?xml version="1.0"?><Respostas><Cabecalho><PDC>' + n + '</PDC></Cabecalho><Fornecedores><Fornecedor><Razao_Social>F A</Razao_Social><CNPJ>11.111.111/0001-11</CNPJ></Fornecedor></Fornecedores><Itens><Item><Cod_Produto>77</Cod_Produto><Quantidade>2</Quantidade><Resposta><CNPJ>11.111.111/0001-11</CNPJ><Preco_Unitario>1.0000</Preco_Unitario><Preco_Total>2.0000</Preco_Total></Resposta></Item></Itens></Respostas>';
        const rel = n => 'Relatório de fornecedores ganhadores no pedido #' + n + '\nDescrição: CTI\nF A\nCNPJ: 11.111.111/0001-11\nCód: 77\tITEM SETE\tQtd: 2 UN\nEmpresa\tV\tM\tC\tT\nF A\t25-12-2026\tM\tR$ 1,00\tR$ 2,00\n';
        const b = (n, comRel) => '#DADOSNF-PACOTE#\nPEDIDO: ' + n + '\n#XML#\n' + x(n) + '\n' + (comRel ? '#RELATORIO#\n' + rel(n) + '\n' : '') + '#FIM#\n';
        const r = innAdicionarTexto(b('9993', true) + b('9994', false), 'varredura');
        _ok(r.ok && innPedidos.size === 2, 'dois pedidos: ' + JSON.stringify(r));
        _ok(innPedidos.get('9993').xml && innPedidos.get('9993').rel && innPedidos.get('9994').xml && !innPedidos.get('9994').rel, 'XML e relatório do 9993; só XML do 9994');
    } finally { innPedidos = salvo; }
});

// ---- 2.96.110: subir o relatório do ERP de novo atualiza as NFs já conhecidas (vencimento corrigido no ERP)
teste('Importar relatório ERP', 'NF já conhecida com vencimento corrigido é detectada; igual não; NF nova não entra sozinha', () => {
    const base = { nf: '4512', serie: '1', vencimento: '10/01/2027', valor: '1.000,00', parcelasDetalhe: [{ data: '10/01/2027', valor: 1000 }], itens: [{ codigoSpData: '7', nome: 'LUVA', quantidade: 10, valorUnitario: 100, valorTotal: 1000 }] };
    const existente = { id: chaveEntradaErp(base), nf: '4512', vencimento: '10/01/2027', valor: '1.000,00', parcelas: [{ data: '10/01/2027', valor: 1000 }], itens: [{ codigoSpData: '7', nome: 'LUVA', quantidade: 10, valorUnitario: 100, valorTotal: 1000, codigoSmartComprasRelacionado: '55' }] };
    const igual = JSON.parse(JSON.stringify(base));
    const corrigido = JSON.parse(JSON.stringify(base)); corrigido.vencimento = '20/01/2027'; corrigido.parcelasDetalhe = [{ data: '20/01/2027', valor: 1000 }];
    const nova = { ...JSON.parse(JSON.stringify(base)), nf: '9999' };
    _ok(blocosErpComDadosNovos([igual], [existente]).length === 0, 'igual não deveria regravar');
    const m = blocosErpComDadosNovos([corrigido, nova], [existente]);
    _ok(m.length === 1 && m[0].vencimento === '20/01/2027', 'vencimento corrigido não foi detectado (ou NF nova entrou sozinha)');
});

// ---- 2.96.112: Entrada de NF em tela única
teste('Entrada de NF', 'com a NF carregada, tudo numa rolagem (NF → itens → divergências) e Salvar fixo embaixo', () => {
    const tela = document.getElementById('screen-xml-editor'), g = s => tela.querySelector(s), cs = e => getComputedStyle(e);
    const tinha = tela.classList.contains('xml-carregada');
    try {
        tela.classList.remove('xml-carregada');
        _ok(cs(g('.xml-aba-pane[data-aba="pedido"]')).display === 'none', 'sem NF carregada o comportamento antigo continua');
        tela.classList.add('xml-carregada');
        _ok(cs(g('#xml-abas')).display === 'none', 'abas escondidas');
        ['nf', 'itens', 'pedido'].forEach(a => _ok(cs(g('.xml-aba-pane[data-aba="' + a + '"]')).display === 'block', 'painel ' + a + ' precisa aparecer'));
        const ord = s => Number(cs(g(s)).order);
        _ok(ord('.xml-aba-pane[data-aba="nf"]') < ord('.xml-aba-pane[data-aba="itens"]') && ord('.xml-aba-pane[data-aba="itens"]') < ord('#xml-estado-nf') && ord('#xml-estado-nf') < ord('.xml-aba-pane[data-aba="pedido"]'), 'ordem NF → itens → divergências');
        _ok(cs(g('#xml-acoes-finais')).position === 'sticky' && g('#xml-btn-salvar') && g('#xml-acoes-finais').contains(g('#xml-btn-salvar')), 'barra de salvar fixa com o botão Salvar');
        _ok(!g('#xml-acoes-finais').contains(g('#xml-btn-baixar')) && g('#xml-acoes-extras').contains(g('#xml-btn-baixar')) && g('#xml-acoes-extras').contains(g('#xml-btn-danfe')), 'Baixar XML/PDF continuam existindo, fora da barra');
        _ok(cs(tela).paddingLeft === '12px' && cs(tela).paddingRight === '12px', 'espaçamento lateral de 12px');
    } finally { if (!tinha) tela.classList.remove('xml-carregada'); }
});

// ---- 2.96.111: Central "Por ação"
teste('Central', 'Por ação reúne os mesmos avisos (sem criar nem perder) e cada item tem botão', () => {
    const grupos = [{ nivel: 'alta', id: 'nf-sem-pedido', titulo: 'NFs com XML sem pedido', dica: '', linhas: [{ t: 'NF 1', s: 'a', fn: "void 0" }] },
        { nivel: 'media', id: 'itens-nao-chegaram', titulo: 'Itens cotados e não faturados', dica: '', linhas: [{ t: 'P1', s: 'b', fn: "void 0" }, { t: 'P2', s: 'c', fn: "void 0" }] },
        { nivel: 'media', id: 'ocorrencias-sem-relato', titulo: 'Ocorrências sem relato', dica: '', linhas: [{ t: 'O1', s: 'd', fn: "void 0" }] },
        { nivel: 'baixa', id: 'id-novo-desconhecido', titulo: 'Novo', dica: '', linhas: [{ t: 'X', s: 'e', fn: "void 0" }] }];
    const total = grupos.reduce((n, g) => n + g.linhas.length, 0);
    const h = htmlAtencaoPorAcao(grupos);
    _ok((h.match(/class="atn-acao"/g) || []).length === total, 'cada linha precisa do seu botão de ação');
    _ok(acaoDoGrupoAtencao('itens-nao-chegaram') === 'cobrar' && acaoDoGrupoAtencao('ocorrencias-sem-relato') === 'resolver' && acaoDoGrupoAtencao('id-novo-desconhecido') === 'conferir', 'mapa de ações');
    const somaBlocos = [...h.matchAll(/<span class="ctl-st">(\d+)<\/span>/g)].reduce((n, m) => n + Number(m[1]), 0);
    _ok(somaBlocos === total, 'os blocos somam os mesmos avisos: ' + somaBlocos + ' × ' + total);
    Object.keys(ATENCAO_ACAO_DO_GRUPO).forEach(id => _ok(ATENCAO_ACOES.some(a => a[0] === ATENCAO_ACAO_DO_GRUPO[id]), 'ação inválida ' + id));
});

// ---- 2.96.109: relatório do ERP saiu do "+" do Repasse de NF e foi para Auditoria > Retroativa
teste('Auditoria Retroativa', 'botão Importar relatório (ERP) mora na Retroativa; o "+" do Repasse só adiciona NF', async () => {
    const f = await (await fetch('js/54-acoes-telas.js')).text();
    const corpo = f.slice(f.indexOf("t === 'screen-manage') {\n"), f.indexOf("t === 'screen-anotacoes') {\n"));
    _ok(/screen-xml-editor/.test(corpo) && !/screen-import|Importar relatório/.test(corpo), 'o "+" do Repasse ainda oferece o relatório');
    const h = retroAbasHtml();
    _ok(/id="retro-importar-erp"/.test(h) && /actions-button is-neutral/.test(h) && /switchToScreen\('screen-import'/.test(h), 'botão na Retroativa');
    _ok(screenParentMap['screen-import'] === 'screen-auditoria-central' && closeBtnBackScreen['screen-import'] === 'screen-auditoria-central', 'voltar leva à Auditoria');
});

// ---- 2.96.108: NF nova de OUTRO CNPJ do mesmo fornecedor (caso real 1783 CTI: NF 404228 SOMASP salva + NF nova de outro CNPJ da SOMA)
teste('Entrada de NF', 'itens já faturados em NF de outro CNPJ do mesmo fornecedor não voltam como não faturados; fornecedor distinto continua fora', () => {
    const X = '44444444000144', Y = '55555555000155', MG = '33333333000133', OUTRO = '22222222000122';
    const salvo = [listaCotacoes, listaNfsProcessadas, pedidoSelecionadoXml, pedidosAdicionaisXml, nfeInfoAtual, itensXmlDetectados, associacaoEfetivaXml, codigosSmartComprasDestaNf, listaFornecedoresSpData];
    try {
        listaFornecedoresSpData = [
            { codigo: '9001', nomeReal: 'SOMA SP COMERCIO LTDA', nomeExibido: 'SOMA SP', cnpjs: [{ cnpj: X }] },
            { codigo: '9002', nomeReal: 'SOMA MEDICAL LTDA', nomeExibido: 'SOMA', cnpjs: [{ cnpj: Y }] }
        ];
        const nomes = { A: 'TRAMADOL', B: 'FUROSEMIDA', C: 'VITAMINA K', D: 'TAMPA VEDANTE LUER', E: 'ITEM E', F: 'ITEM F', G: 'ITEM G', H: 'ITEM H', I: 'ITEM I', J: 'ITEM J' };
        const tot = { A: '250', B: '250', C: '250', D: '250', E: '2155.785', F: '2155.785', G: '2155.785', H: '2155.785', I: '1945.10', J: '1945.10' };
        listaCotacoes = [{ pedido: '1783', itens: Object.keys(nomes).map(c => ({ codProduto: c, nomeOficial: nomes[c], cnpjFornecedor: MG, quantidade: 1, precoUnitario: tot[c], precoTotal: tot[c] })) }];
        listaNfsProcessadas = [
            { id: 'soma-sp', nf: '404228', pedido: '1783', cnpjFornecedor: X, itens: ['A', 'B', 'C', 'D'].map(c => ({ codigoSmartCompras: c, quantidade: 1, valorUnitario: 250, pedidoItem: '1783' })) },
            { id: 'outro', nf: '777', pedido: '1783', cnpjFornecedor: OUTRO, itens: [{ codigoSmartCompras: 'I', quantidade: 1, valorUnitario: 1945.10, pedidoItem: '1783' }] }
        ];
        pedidoSelecionadoXml = '1783'; pedidosAdicionaisXml = [];
        nfeInfoAtual = { nNF: '500100', serie: '1', cnpjEmit: Y, fornecedor: 'SOMA MEDICAL LTDA' };
        const nesta = ['E', 'F', 'G', 'H'];
        itensXmlDetectados = nesta.map(c => ({ cProd: c, xProd: nomes[c], semCotacao: false, rastros: [], qComOriginal: 1, vUnComOriginal: 2155.785 }));
        associacaoEfetivaXml = it => ({ codigoSmartCompras: it.cProd, pedido: '1783' });
        codigosSmartComprasDestaNf = () => nesta;
        const r = calcularResumoPendenciasXml();
        const g = (r.naoFaturados || [])[0];
        _ok(g, 'sem lista de não faturados');
        const lista = g.nomes.join(',');
        _ok(!/TRAMADOL|FUROSEMIDA|VITAMINA K|TAMPA VEDANTE/.test(lista), 'itens da NF 404228 (outro CNPJ da SOMA) voltaram como não faturados: ' + lista);
        _ok(g.nomes.length === 2 && /ITEM I/.test(lista) && /ITEM J/.test(lista), 'só os 2 que faltam (NF de fornecedor distinto não baixa o ITEM I): ' + lista);
        const v = (r.valoresPedido || [])[0];
        _ok(v && Math.abs(v.cotado - 13513.34) < 0.05 && Math.abs(v.nesta - 8623.14) < 0.05, 'cotado/nesta NF: ' + JSON.stringify(v));
        _ok(v && Math.abs(v.outras - 1000) < 0.01 && Math.abs(v.diferenca - 3890.20) < 0.05, 'saldo conta a NF 404228 uma vez só: outras=' + (v && v.outras) + ' falta=' + (v && v.diferenca));
    } finally { [listaCotacoes, listaNfsProcessadas, pedidoSelecionadoXml, pedidosAdicionaisXml, nfeInfoAtual, itensXmlDetectados, associacaoEfetivaXml, codigosSmartComprasDestaNf, listaFornecedoresSpData] = salvo; try { renderResumoPendenciasXml(); } catch (e) { } }
});

// ---- 2.96.103: NF já salva reaberta pelo XML mostra o que falta faturar (caso real 1783 CTI / NF 404228 SOMA)
teste('Entrada de NF', 'NF já salva reaberta: 7 itens da SOMA que faltam aparecem mesmo com NF de outro fornecedor no pedido; resumo consolidado avisa', () => {
    const SOMA = '11111111000111', OUTRO = '22222222000122';
    const salvo = [listaCotacoes, listaNfsProcessadas, pedidoSelecionadoXml, pedidosAdicionaisXml, nfeInfoAtual, itensXmlDetectados, associacaoEfetivaXml, codigosSmartComprasDestaNf];
    try {
        const cods = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
        listaCotacoes = [{ pedido: '1783', itens: cods.map(c => ({ codProduto: c, nomeOficial: 'ITEM ' + c, cnpjFornecedor: SOMA, quantidade: 10, precoUnitario: '1' })) }];
        listaNfsProcessadas = [
            { id: 'soma', nf: '404228', pedido: '1783', cnpjFornecedor: SOMA, itens: ['A', 'B', 'C', 'D'].map(c => ({ codigoSmartCompras: c, quantidade: 10, valorUnitario: 1, pedidoItem: '1783' })) },
            { id: 'outro', nf: '999', pedido: '1783', cnpjFornecedor: OUTRO, itens: ['E', 'F', 'G', 'H', 'I', 'J', 'K'].map(c => ({ codigoSmartCompras: c, quantidade: 1, valorUnitario: 1, pedidoItem: '1783' })) }
        ];
        pedidoSelecionadoXml = '1783'; pedidosAdicionaisXml = [];
        nfeInfoAtual = { nNF: '404228', serie: '1', cnpjEmit: SOMA, fornecedor: 'SOMA' };
        itensXmlDetectados = ['A', 'B', 'C', 'D'].map(c => ({ cProd: c, xProd: 'ITEM ' + c, semCotacao: false, rastros: [], qComOriginal: 10, vUnComOriginal: 1 }));
        associacaoEfetivaXml = it => ({ codigoSmartCompras: it.cProd, pedido: '1783' });
        codigosSmartComprasDestaNf = () => ['A', 'B', 'C', 'D'];
        const r = calcularResumoPendenciasXml();
        const g = (r.naoFaturados || [])[0];
        _ok(g && g.nomes.length === 7, 'lista os 7 que faltam (NF de outro fornecedor não esconde)');
        // variante do caso real: o CNPJ da cotação (SOMA/MG) NÃO é o do emitente (SOMASP) e não há cadastro ligando os dois
        const MG = '33333333000133';
        listaCotacoes = [{ pedido: '1783', itens: cods.map(c => ({ codProduto: c, nomeOficial: 'ITEM ' + c, cnpjFornecedor: MG, quantidade: 10, precoUnitario: '1' })) }];
        listaNfsProcessadas = [listaNfsProcessadas[0]];
        const r2 = calcularResumoPendenciasXml(), g2 = (r2.naoFaturados || [])[0];
        _ok(g2 && g2.nomes.length === 7, 'CNPJ da cotação diferente do emitente: ainda lista os 7');
        renderResumoPendenciasXml();
        const h2 = (document.getElementById('xml-estado-nf') || {}).innerHTML || '';
        _ok(/Faltam faturar 7 item/.test(h2) && !/Nenhum item cotado deste fornecedor/.test(h2), 'card diz que faltam 7');
        _ok(!/ITEM E/.test(h2), '2.96.105: o resumo do topo não repete a lista (ela fica só na aba Pedido)');
        _ok(!/Ainda não foram faturados/.test(JSON.stringify(r2.informativos || []) + JSON.stringify(r2.alertas || [])), 'aviso de valor não repete os nomes');
        const hv = (document.getElementById('xml-informativos-nf') || {}).innerHTML || '';
        _ok(/xml-valor-cards/.test(hv) && /Cotado/.test(hv) && /Nesta NF/.test(hv) && /Falta/.test(hv), '2.96.106: valores em três cartões na aba Pedido');
        _ok(!/Valor total do pedido/.test(hv) && !/nenhuma outra NF/.test(hv), 'sem o parágrafo antigo');
        renderResumoPendenciasXml();
        const html = (document.getElementById('xml-estado-nf') || {}).innerHTML || '';
        _ok(/Faltam faturar 7 item/.test(html) && /Pedido 1783/.test(html), 'resumo consolidado no topo ' + html.replace(/\s+/g, ' ').slice(0, 300));
        _ok(!/✓ Pronta<\/span>/.test(html) || /NF pronta, mas faltam/.test(html), 'selo pronta não esconde o que falta');
    } finally { [listaCotacoes, listaNfsProcessadas, pedidoSelecionadoXml, pedidosAdicionaisXml, nfeInfoAtual, itensXmlDetectados, associacaoEfetivaXml, codigosSmartComprasDestaNf] = salvo; try { renderResumoPendenciasXml(); } catch (e) { } }
});

// ---- 2.96.102: Entrada de NF > Pedido: lista dos itens que faltam faturar
teste('Entrada de NF', 'NF cancelada não esconde item que falta e item faturado em parte aparece com quanto falta', async () => {
    const f = await (await fetch('js/10-entrada-nf-xml.js')).text();
    _ok(/!nf\.cancelada && !\(typeof dupExcluida === 'function' && dupExcluida\(nf\)\)/.test(f), 'cancelada/duplicada não conta como já veio');
    _ok(/faturado\(s\) só em parte/.test(f) && /faltam \$\{Math\.round/.test(f), 'parciais com quanto falta');
});

// ---- 2.96.101: relatório de pendências: observação desabilitada também vale para as avulsas
teste('Resumo de pendências', 'observação desabilitada não sai nas pendências avulsas', async () => {
    const f = await (await fetch('js/47-resumo-pendencias.js')).text();
    _ok(/function pendenciasAvulsasResumo\(op\)/.test(f) && /\(op && !op\.obs\) \? \[\]/.test(f) && /pendenciasAvulsasResumo\(op\)/.test(f), 'avulsas respeitam a opção');
});

// ---- 2.96.100: Auditoria: grupos separados e resolver no cartão
teste('Auditoria', 'grupo "geradas sem relatar", sem botão Abrir e resolver no próprio cartão', async () => {
    const a = await (await fetch('js/39-central-auditoria.js')).text();
    _ok(/gerada: 'Geradas, sem relatar'/.test(a) && /'gerada', 'relatada'/.test(a), 'chip das geradas');
    _ok(typeof audMudarStatusItem === 'function' && /audMudarStatusItem\('\$\{p\}','\$\{c\}','\$\{novo\}'\)/.test(a), 'ações de status no cartão');
    _ok(!/\$\{aberto \? 'Fechar' : 'Abrir'\}/.test(a), 'sem o botão Abrir');
    const r = resolucaoItemComparacao({}, 'x', [{ d: { status: 'pendente', tipo: 'quantidade_diferente' }, mat: { resolvidoManual: { status: 'encerrada' } } }], false);
    _ok(r.resolvido, 'produto tratado no cartão conta como resolvido');
});

// ---- 2.96.99: Central: "cotados e não faturados" só do item que ficou para trás; pendências relatadas sem corte
teste('Central de notificações', 'lista completa e item só quando o resto do fornecedor já veio', async () => {
    const a = await (await fetch('js/34-atencao.js')).text();
    _ok(!/g\.linhas\.slice\(0, 12\)/.test(a) && !/…e mais \$\{g\.linhas\.length - 12\}/.test(a), 'sem corte em 12');
    _ok(/restoVeio\(x\)/.test(a), 'item só avisa se o resto do fornecedor já veio');
});

// ---- 2.96.98: calibre diferente não é o mesmo produto; conversão de embalagem equivalente não é ocorrência; destaque visível
teste('Central do pedido', 'SONDA Nº14 ≠ Nº12; unidade equivalente entra resolvida; destaque com contorno', async () => {
    _ok(!nomesProdutoCombinam('SONDA DE ASPIRAÇÃO Nº 14', 'SONDA DE ASPIRAÇÃO Nº 12'), 'calibres diferentes não combinam');
    _ok(nomesProdutoCombinam('SONDA DE ASPIRAÇÃO Nº 12', 'SONDA DE ASPIRAÇÃO Nº 12 LONGA'), 'mesmo calibre com nome mais longo combina');
    _ok(nomesProdutoCombinam('NIMESULIDA 100MG', 'NIMESULIDA 100MG COMP'), 'nome truncado continua combinando');
    const c = await (await fetch('js/11-central-pedido.js')).text();
    _ok(/aplicado: true, auto: true/.test(c) && /const auto = !!razaoLimpa\(razaoQ\)/.test(c), 'conversão limpa entra aplicada');
    const css = await (await fetch('style.css')).text();
    _ok(/@keyframes alvoDestaque\{\s*0%\{outline:/.test(css), 'destaque com contorno');
});

// ---- 2.96.97: pendência relatada baixa por item quando a diferença some do cálculo
teste('Central do pedido', 'material baixado dentro de cartão em lote não segura o selo de relatada; Excluir vale para ocorrência só com auditoria', async () => {
    const aberta = { d: { status: 'pendente', tipo: 'quantidade_diferente' } };
    _ok(!resolucaoItemComparacao({}, 'x', [aberta], true).resolvido, 'sem baixa continua relatada');
    const baixada = { d: { status: 'pendente', tipo: 'quantidade_diferente' }, mat: { resolvidoAuto: { data: '2026-12-29' } } };
    const r = resolucaoItemComparacao({}, 'x', [baixada], true);
    _ok(r.resolvido && r.resolvido.origem === 'auditoria', 'item baixado vira resolvido');
    _ok(typeof baixarPendenciasPorItem === 'function' && TIPOS_BAIXA_POR_ITEM.indexOf('valor_diferente') >= 0, 'baixa por item existe');
    const a = await (await fetch('js/39-central-auditoria.js')).text();
    _ok(/const excluida = !!i\.descartado;/.test(a), 'excluir sem divergência calculada');
});

// ---- 2.96.96: Varrer novos sem prompt/alert e janelinha que só fecha se a resposta foi entregue
teste('Varrer novos', 'pergunta e avisos sem prompt()/alert(); janelinha só fecha após entregar a resposta', async () => {
    const f = await (await fetch('js/76-importar-novos.js')).text();
    const corpo = f.slice(f.indexOf('async function innFavoritoVarredura'), f.indexOf('function innCopiarFavorito'));
    _ok(!/\balert\(|\bprompt\(/.test(corpo), 'sem alert/prompt');
    _ok(/function perguntar\(/.test(corpo) && /await perguntar\(/.test(corpo), 'painel de pergunta');
    _ok(/nenhuma mensagem chegou/.test(corpo), 'falha diz que nada chegou');
    const g = await (await fetch('js/60-novos-finalizados.js')).text();
    _ok(/if \(ok && enviou\)/.test(g) && /perdeu a ligação/.test(g), 'janelinha não fecha sem entregar');
    const um = corpo.trim().replace(/\s*\n\s*/g, ' ');
    try { new Function('return (' + um + ')'); } catch (e) { _ok(false, 'código em uma linha: ' + e.message); }
});

// ---- 2.96.95: Varrer novos mostra o resultado numa faixa que fica na tela (alert some/é bloqueado depois que a janelinha fecha)
teste('Varrer novos', 'resultado e erros do favorito ficam numa faixa com Fechar, não em alert()', async () => {
    const f = await (await fetch('js/76-importar-novos.js')).text();
    const corpo = f.slice(f.indexOf('async function innFavoritoVarredura'), f.indexOf('function innCopiarFavorito'));
    _ok(/function avisoFinal\(m, erro\)/.test(corpo) && /dadosnf-varredura-final/.test(corpo), 'faixa final');
    _ok(/avisoFinal\('\[Varrer novos\] Etapa 2\/3 concluída: nada novo/.test(corpo), 'nada novo avisa na tela');
    _ok(!/alert\('\[Varrer novos\] (Etapa|Parou|Tudo)/.test(corpo), 'etapas 1 a 3 sem alert');
    _ok(!/\)\s*\{\s*fecharCaixa\(\);\s*\}?\s*if \(comparou\)/.test(corpo), 'a barra não some antes do resultado');
    const um = corpo.trim().replace(/\s*\n\s*/g, ' ');
    try { new Function('return (' + um + ')'); } catch (e) { _ok(false, 'código em uma linha: ' + e.message); }
});

// ---- 2.96.93: o botão de recarregar não some ao sair da tela de atualização
teste('Atualizar pelo zip', 'versão nova guardada reaparece o cartão com o botão de recarregar ao voltar à tela', () => {
    const c = document.getElementById('atz-disponivel'); _ok(!!c, 'cartão existe');
    const guardado = localStorage.getItem('atzVersaoNova');
    try {
        atzGuardarNova('99.0.0', '2.96.93');
        c.style.display = 'none';
        atzRestaurarDisponivel();
        _ok(c.style.display === 'block' && /99\.0\.0/.test(document.getElementById('atz-disponivel-titulo').textContent), 'devia aparecer');
        _ok(!!c.querySelector('[data-atz-recarregar]'), 'com o botão de recarregar');
        atzGuardarNova('2.96.93', '2.96.93'); atzRestaurarDisponivel();
        _ok(c.style.display === 'none', 'versão igual esconde');
    } finally { try { if (guardado) localStorage.setItem('atzVersaoNova', guardado); else localStorage.removeItem('atzVersaoNova'); } catch (e) { } c.style.display = 'none'; }
});

// ---- 2.96.92: sem "Outro" repetido; baixa pelo ERP (código SP Data + CNPJ do vínculo); Exportar texto em todos os pontos
teste('Auditoria', 'valor/quantidade NF × ERP não cria "Outro" repetido quando o item já tem o card estruturado', async () => {
    const f = await (await fetch('js/11-central-pedido.js')).text();
    _ok(/COBERTO_POR = \{ valor_nf_erp: \['valor_cotado_nf'\]/.test(f) && /jaCoberto/.test(f), 'regra de cobertura');
});
teste('Não faturado', 'ERP lançado só pelo código SP Data (CNPJ no vínculo) também baixa a ocorrência', async () => {
    const a0 = listaAnotacoes, c0 = listaCotacoes, e0 = listaEntradasErp, s0 = listaAssociacoesSpData;
    try {
        const nota = { id: 'h1', pedido: '1776', ocorrencias: [{ fornecedorCnpj: '11.222.333/0001-81', divergencias: [{ tipo: 'nao_faturado', status: 'pendente', relatado: true, materiais: [{ ref: 'HIDRA', produto: 'HIDRALAZINA 20MG', campos: {} }] }] }] };
        listaAnotacoes = [nota];
        listaCotacoes = [{ pedido: '1776', itens: [{ codProduto: 'HIDRA', nomeOficial: 'HIDRALAZINA 20MG' }] }];
        listaAssociacoesSpData = [{ codigoSmartCompras: 'HIDRA', spDataCodigo: 555 }];
        listaEntradasErp = [{ id: 'erp1', nf: '777', vinculo: { status: 'confirmado', pedido: '1776', cnpjFornecedor: '11222333000181' }, itens: [{ codigoSpData: 555, quantidade: 50 }] }];
        let gravou = 0;
        const r = await baixarNaoFaturadosDeTodasAsFontes(async () => { gravou++; });
        _ok(r === 1 && gravou === 1 && nota.ocorrencias[0].divergencias[0].status === 'resolvida', 'devia baixar pelo ERP: r=' + r);
    } finally { listaAnotacoes = a0; listaCotacoes = c0; listaEntradasErp = e0; listaAssociacoesSpData = s0; }
});
teste('Exportar', 'todos os pontos de exportar texto usam exportarTexto (computador copia com "Texto copiado")', async () => {
    _ok(typeof exportarTexto === 'function', 'exportarTexto');
    for (const arq of ['js/47-resumo-pendencias.js', 'js/55-hub-relatorios.js', 'js/65-notas-pendentes.js', 'js/67-saude-cadastros.js', 'js/08-fornecedores-logo.js', 'js/16-spdata-textos.js', 'js/17-historico-controle-nfs.js', 'js/09-anotacoes.js']) {
        const t = await (await fetch(arq)).text();
        _ok(/exportarTexto\(/.test(t), arq + ' devia usar exportarTexto');
        _ok(!/toast\('✓ (Resumo|Relatório|Conferência|Lista) copiad[oa]/.test(t), arq + ' ainda tem aviso antigo');
    }
});

// ---- 2.96.91: pré-preenchimento NF×ERP, NF vencida da própria NF, baixa de não faturado, alerta, Central sincronizada, Exportar no computador
teste('Auditoria', 'texto natural de valor NF × ERP existe e o pré-preenchimento não descarta divergência sem tipo estruturado', async () => {
    const t = textoDivergenciaNatural({ tipo: 'valor_nf_erp', nome: 'SORO RINGER', difUnitario: true, valorUnitarioNf: 5.491, valorUnitarioErp: 6.3245, nfs: ['928914'] });
    _ok(/5,49/.test(t) && /6,32/.test(t) && /928914/.test(t), 'texto: ' + t);
    const f = await (await fetch('js/11-central-pedido.js')).text();
    const i = f.indexOf('if (!tipoEstruturado) {'), trecho = f.slice(i, i + 1200);
    _ok(/tipo: 'outro'/.test(trecho) && /textoDivergenciaNatural\(div\)/.test(trecho), 'o ramo sem tipo estruturado devia criar o card com o texto natural');
});
teste('Central', 'nota vencida: o vínculo só vale para a mesma NF (valor/vencimento de outra NF não entra)', () => {
    const e0 = listaEntradasErp, n0 = listaNfsProcessadas;
    try {
        listaNfsProcessadas = [];
        listaEntradasErp = [{ id: 'e1', notaVinculadaId: 'n1', nf: '13651', valor: '8,10', vencimento: '12/01/2027' }];
        _ok(fonteDaNota({ id: 'n1', nf: '965249', valor: '11.378,69' }) === null, 'NF diferente não pode virar fonte');
        const ok = fonteDaNota({ id: 'n1', nf: '013651', valor: '8,10' });
        _ok(ok && ok.origem === 'ERP' && ok.venc === '12/01/2027', 'mesma NF (com zeros à esquerda) devia valer');
    } finally { listaEntradasErp = e0; listaNfsProcessadas = n0; }
});
teste('Não faturado', 'baixa do "não faturado" por NF já salva/ERP: resolve com rastro e não toca em outra NF', async () => {
    const a0 = listaAnotacoes, c0 = listaCotacoes;
    try {
        const nota = { id: 'x1', pedido: '1776', ocorrencias: [{ divergencias: [{ tipo: 'nao_faturado', status: 'pendente', materiais: [{ ref: 'HIDRA', produto: 'HIDRALAZINA 20MG', campos: {} }] }, { tipo: 'nao_faturado', status: 'pendente', materiais: [{ ref: 'OUTRO', produto: 'LUVA', campos: {} }] }] }] };
        listaAnotacoes = [nota]; listaCotacoes = [{ pedido: '1776', itens: [] }];
        let gravou = 0;
        const r = await baixarNaoFaturadosComFonte({ nfNum: '55', cods: new Set(['HIDRA']), spCods: new Set(), pedidos: new Set(['1776']), cnpj: '' }, async () => { gravou++; });
        const d = nota.ocorrencias[0].divergencias;
        _ok(r === 1 && gravou === 1 && d[0].status === 'resolvida' && d[0].historico.some(h => /NF 55/.test(h.observacao)), 'a hidralazina devia baixar com a NF no histórico');
        _ok(d[1].status === 'pendente', 'o outro item não podia baixar');
        const r2 = await baixarNaoFaturadosComFonte({ nfNum: '56', cods: new Set(['HIDRA']), spCods: new Set(), pedidos: new Set(['9999']), cnpj: '' }, async () => { gravou++; });
        _ok(r2 === 0 && gravou === 1, 'outro pedido não pode baixar');
    } finally { listaAnotacoes = a0; listaCotacoes = c0; }
});
teste('Central', 'alerta de item cotado e não faturado é "Importante" e a Central espera o servidor', async () => {
    const f = await (await fetch('js/34-atencao.js')).text();
    _ok(/add\('media', 'itens-nao-chegaram', 'Itens cotados e não faturados'/.test(f) && /semEvidencia/.test(f), 'alerta');
    const c0 = window.cacheLocalFirestore, s0 = window.dadosDoServidor;
    try {
        window.cacheLocalFirestore = 'ativo'; window.dadosDoServidor = { cotacoes: 1, nfsProcessadas: 1, entradasErp: 1, anotacoesTexto: 1 };
        _ok(dadosDaCentralSincronizados() === true, 'com tudo do servidor devia liberar');
        _ok(/idadeNfDoPedido/.test(f), 'idade da ocorrência');
    } finally { window.cacheLocalFirestore = c0; window.dadosDoServidor = s0; }
});
teste('Exportar', 'no computador copia direto: nenhum compartilhar de texto sem passar por usarCompartilharDoSistema', async () => {
    _ok(usarCompartilharDoSistema() === false, 'o navegador de teste é desktop');
    for (const arq of ['js/09-anotacoes.js', 'js/16-spdata-textos.js', 'js/17-historico-controle-nfs.js', 'js/39-central-auditoria.js', 'js/71-divergencias-cards.js', 'js/77-assistente-associacoes.js']) {
        const t = await (await fetch(arq)).text();
        _ok(!/if ?\(navigator\.share\)/.test(t), arq + ' ainda usa o compartilhar direto');
    }
});

// ---- 2.96.90: atualizar quantidade pelo favorito recalcula total e ocorrência; Varrer novos avisa onde travou
teste('Atualização de quantidade', 'preço e total em formato brasileiro são lidos e gravados no mesmo formato', () => {
    _ok(smartHistNumPreco('1,85') === 1.85 && smartHistNumPreco('1.234,56') === 1234.56 && smartHistNumPreco('0.5532') === 0.5532 && smartHistNumPreco(7) === 7, 'leitura');
    _ok(smartHistFormatarComoOriginal('1.110,00', 740) === '740,00', 'texto com vírgula: ' + smartHistFormatarComoOriginal('1.110,00', 740));
    _ok(smartHistFormatarComoOriginal('1110.00', 740) === '740.00' && smartHistFormatarComoOriginal(1110, 740) === 740, 'ponto e número');
});
function _fakeDbAnotacoes(notas) {
    const docs = notas.map(n => ({ data: () => n, ref: { update: async u => Object.assign(n, u) } }));
    return { collection: () => ({ where: () => ({ get: async () => ({ docs }) }) }) };
}
teste('Atualização de quantidade', 'falta que deixa de existir: ocorrência vira Resolvida com rastro; continua faltando: só refaz o cotado', async () => {
    const mk = (cot, fat, extra) => Object.assign({ tipo: 'quantidade_diferente', status: 'pendente', materiais: [{ id: 1, campos: { produto: 'EQUIPO MACROGOTAS C/ INJETOR', quantidadeCotada: cot, quantidadeFaturada: fat } }], observacao: '', historico: [] }, extra || {});
    const nota = { pedido: '1776', conteudo: '<p>EQUIPO MACROGOTAS C/ INJETOR: cotado 600, porém faturado 400.</p>', ocorrencias: [{ divergencias: [mk('600', '400'), mk('600', '300'), mk('600', '400', { observacao: 'conferir com Thaís' }), mk('600', '400', { status: 'resolvida' })] }] };
    const r = await smartHistReconferirOcorrencias('1776', [{ cod: 'X', nomes: ['EQUIPO MACROGOTAS C/ INJETOR'], de: 600, para: 400 }], _fakeDbAnotacoes([nota]));
    const d = nota.ocorrencias[0].divergencias;
    _ok(d[0].status === 'resolvida' && d[0].historico.some(h => h.tipo === 'resolucao'), 'a 1ª devia ficar resolvida com histórico');
    _ok(d[1].status === 'pendente' && d[1].materiais[0].campos.quantidadeCotada === '400' && d[1].historico[0].tipo === 'atualizacao', 'a 2ª segue pendente com cotado 400');
    _ok(d[2].status === 'pendente' && /observação sua/.test(d[2].historico[0].observacao), 'a com observação sua não resolve sozinha');
    _ok(d[3].status === 'resolvida' && d[3].historico.length === 0, 'já resolvida não é tocada');
    _ok(r.resolvidas === 1 && r.atualizadas === 1 && r.avisos === 1, JSON.stringify(r));
    _ok(/cotado 400, porém faturado 400/.test(nota.conteudo), 'a frase da anotação devia refletir o cotado novo: ' + nota.conteudo);
});
teste('Atualização de quantidade', 'ocorrência cujo cotado não era o valor antigo não é mexida', async () => {
    const nota = { pedido: '9', ocorrencias: [{ divergencias: [{ tipo: 'quantidade_diferente', status: 'pendente', materiais: [{ campos: { produto: 'LUVA', quantidadeCotada: '50', quantidadeFaturada: '40' } }] }] }] };
    const r = await smartHistReconferirOcorrencias('9', [{ cod: 'L', nomes: ['LUVA'], de: 600, para: 40 }], _fakeDbAnotacoes([nota]));
    _ok(!r.resolvidas && !r.atualizadas && nota.ocorrencias[0].divergencias[0].materiais[0].campos.quantidadeCotada === '50', JSON.stringify(r));
});
teste('Varrer novos', 'o favorito mostra etapas, trata pop-up bloqueado/sem resposta e o app devolve erro', async () => {
    const f = await (await fetch('js/76-importar-novos.js')).text(), a = await (await fetch('js/60-novos-finalizados.js')).text();
    _ok(/Etapa 1\/3/.test(f) && /Etapa 2\/3/.test(f) && /Parou na etapa/.test(f), 'faixa de etapas e erro com etapa');
    _ok(/falha: 'bloqueada'/.test(f) && /falha: 'semresposta'/.test(f) && /falha: 'fechada'/.test(f), 'falhas tratadas');
    const corpo = f.slice(f.indexOf('async function innFavoritoVarredura'), f.indexOf('function innCopiarFavorito'));
    _ok(!/^\s*\/\/|[^:'"]\/\/ /m.test(corpo), 'comentário // dentro do favorito quebraria o código copiado em uma linha');
    _ok(/erro: String\(e/.test(a), 'o app devolve o erro ao favorito');
    const html = await (await fetch('index.html')).text(), cartao = html.slice(html.indexOf('Varredura + implantação (Varrer novos)'), html.indexOf('screen-config-analise-cotacoes'));
    _ok(/<b>No computador:<\/b> arraste o botão/.test(cartao) && /Três favoritos/.test(html) && !/Dois favoritos/.test(html), 'cartão completo e texto de abertura');
});

// ---- 2.96.89: aviso de lista vazia não fica em cima dos cartões
teste('Gerenciar NF', 'o aviso "Nada para saída agora" é removido quando a lista passa a ter notas', async () => {
    const fonte = await (await fetch('js/05-listeners-dados.js')).text();   // a função é embrulhada por outro módulo; confere o código-fonte
    _ok(/:scope > \.empty-state, :scope > \.vazio-acao/.test(fonte), 'a limpeza cobre .vazio-acao além de .empty-state');
});

// ---- 2.96.88: frete na justificativa XML × ERP
teste('Retroativa XML × ERP', 'frete e seguro entram na justificativa (NF 13651: 8,10 + frete 0,86 = 8,96)', () => {
    const j = xeJustificarTotal(8.96 - 8.10, { vFrete: '0.86', vProd: '8.10' });
    _ok(j.explicada && j.totalJustificado && /frete R\$ 0,86/.test(j.texto), 'frete: ' + JSON.stringify(j));
    _ok(xeJustificarTotal(0.90, { vFrete: '0.86' }).explicada === false, 'diferença que não é o frete continua divergente');
    _ok(xeJustificarTotal(0.86, {}).explicada === false, 'sem frete na NF não justifica');
    const j2 = xeJustificarTotal(1.50 + 0.86 + 0.10 - 0.40, { vIPI: '1.50', vFrete: '0.86', vSeg: '0.10', vDesc: '0.40' });
    _ok(j2.explicada, 'IPI + frete + seguro − desconto: ' + JSON.stringify(j2));
    const ji = xeJustificarItens([{ par: true, dif: 0.86 }], { vFrete: '0.86' });
    _ok(ji.explicada, 'item com diferença igual ao frete');
});
teste('Auditoria', 'observação da ocorrência não é preenchida sozinha', () => {
    _ok(!/linhaRecurso|Recurso \$\{item\.nome\}/.test(registrarDivergenciaDaComparacao.toString()), 'não monta mais a linha de recurso');
});

// ---- 2.96.87: sugerir a linha adicional para completar a quantidade
teste('Entrada de NF', 'sugere associar a 2ª marca ao mesmo item da cotação só se completar a quantidade', () => {
    const sv = { it: itensXmlDetectados, nfe: nfeInfoAtual }, cnpj = '11222333000144', chave = chaveAssociacaoFornecedor(cnpj, 'BC195');
    try {
        nfeInfoAtual = { cnpjEmit: cnpj };
        bancoAssociacoesFornecedor[chave] = { codigoSmartCompras: '402', pedido: '1779' };
        const a = { xProd: 'EQUIPO MACROGOTAS BE CARE', cProd: 'BC195', qComOriginal: 195, fator: 1 };
        const b = { xProd: 'EQUIPO MACROGOTAS TKL', cProd: 'TK90', qComOriginal: 90, fator: 1 };
        const cot = q => [{ codProduto: '402', _pedido: '1779', quantidade: q, nomeOficial: 'EQUIPO MACROGOTAS' }];
        itensXmlDetectados = [a, b];
        const s1 = sugestoesLinhaAdicionalXml(b, 1, cot(285));
        _ok(s1.length === 1 && s1[0].it.codProduto === '402' && s1[0].texto === '195 + 90 = 285 de 285', 'sugestão: ' + JSON.stringify(s1.map(x => x.texto)));
        _ok(sugestoesLinhaAdicionalXml(b, 1, cot(200)).length === 0, 'passa da quantidade: não sugere');
        _ok(sugestoesLinhaAdicionalXml(a, 0, cot(285)).length === 0, 'linha já associada: não sugere');
        const c = { xProd: 'AGULHA 25X7 DESCARTAVEL', cProd: 'AG1', qComOriginal: 10, fator: 1 };
        itensXmlDetectados = [a, c];
        _ok(sugestoesLinhaAdicionalXml(c, 1, cot(285)).length === 0, 'produto diferente: não sugere');
    } finally { delete bancoAssociacoesFornecedor[chave]; itensXmlDetectados = sv.it; nfeInfoAtual = sv.nfe; }
});

// ---- 2.96.87: dividir itens por lote
teste('Lote e validade', 'divide item com 2 lotes: soma dos itens e impostos idênticas ao original', () => {
    const xml = '<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe><det nItem="1"><prod><cProd>1</cProd><xProd>EQUIPO</xProd><qCom>100.0000</qCom><vUnCom>1.3333330000</vUnCom><vProd>133.33</vProd><qTrib>100.0000</qTrib><vUnTrib>1.3333330000</vUnTrib><vDesc>1.00</vDesc><rastro><nLote>A</nLote><qLote>30.000</qLote><dVal>2027-01-01</dVal></rastro><rastro><nLote>B</nLote><qLote>70.000</qLote><dVal>2027-06-01</dVal></rastro></prod><imposto><ICMS><ICMS00><orig>0</orig><CST>00</CST><vBC>133.33</vBC><pICMS>12.00</pICMS><vICMS>16.00</vICMS></ICMS00></ICMS></imposto></det><det nItem="2"><prod><cProd>2</cProd><xProd>OUTRO</xProd><qCom>5.0000</qCom><vUnCom>2.0000000000</vUnCom><vProd>10.00</vProd><rastro><nLote>C</nLote><qLote>5.000</qLote></rastro></prod></det><total><ICMSTot><vProd>143.33</vProd><vNF>142.33</vNF></ICMSTot></total></infNFe></NFe>';
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const r = dividirItensPorLoteNoDom(doc);
    const dets = Array.from(doc.getElementsByTagName('det'));
    _ok(r.divididos === 1 && r.novos === 1 && dets.length === 3, 'divisão: ' + JSON.stringify(r) + ' dets=' + dets.length);
    _ok(dets.map(d => d.getAttribute('nItem')).join() === '1,2,3', 'nItem em sequência');
    const g = (d, n) => { const e = d.getElementsByTagName(n)[0]; if (!e) throw new Error('falta ' + n + ' em det ' + d.getAttribute('nItem')); return e.textContent; };
    _ok(g(dets[0], 'qCom') === '30.0000' && g(dets[1], 'qCom') === '70.0000', 'quantidades dos lotes: ' + g(dets[0], 'qCom') + ' ' + g(dets[1], 'qCom'));
    const soma = n => (Math.round((parseFloat(g(dets[0], n)) + parseFloat(g(dets[1], n))) * 100) / 100).toFixed(2);
    _ok(soma('vProd') === '133.33' && soma('vICMS') === '16.00' && soma('vBC') === '133.33' && soma('vDesc') === '1.00', 'somas: ' + ['vProd', 'vICMS', 'vBC', 'vDesc'].map(soma).join());
    _ok(g(dets[0], 'pICMS') === '12.00' && g(dets[1], 'CST') === '00', 'alíquota e CST ficam');
    _ok(dets[0].getElementsByTagName('rastro').length === 1 && g(dets[0], 'nLote') === 'A' && g(dets[1], 'nLote') === 'B', 'um rastro por item');
    _ok(Math.abs(30 * parseFloat(g(dets[0], 'vUnCom')) - parseFloat(g(dets[0], 'vProd'))) <= 0.011 && Math.abs(70 * parseFloat(g(dets[1], 'vUnCom')) - parseFloat(g(dets[1], 'vProd'))) <= 0.011, 'q × unitário fecha com o total de cada item');
    _ok(doc.getElementsByTagName('vNF')[0].textContent === '142.33', 'totais da nota não mudam');
    const bad = new DOMParser().parseFromString('<NFe><det nItem="1"><prod><qCom>10</qCom><vProd>10.00</vProd><rastro><qLote>3</qLote></rastro><rastro><qLote>3</qLote></rastro></prod></det></NFe>', 'application/xml');
    const rb = dividirItensPorLoteNoDom(bad);
    _ok(rb.ignorados.length === 1 && bad.getElementsByTagName('det').length === 1, 'soma dos lotes diferente da quantidade: não divide');
});

// ---- 2.96.86: lote sem validade no XML e no DANFE
teste('Lote e validade', 'rastro só com lote (sem dVal) no XML da NF salva e lote no DANFE', () => {
    const doc = new DOMParser().parseFromString('<nfe xmlns="http://www.portalfiscal.inf.br/nfe"><prod><cProd>1</cProd><xProd>ELETRODO</xProd><NCM>90</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>10</qCom><vUnCom>1</vUnCom><vProd>10</vProd></prod></nfe>', 'application/xml');
    const prod = doc.getElementsByTagName('prod')[0];
    _ok(criarRastroSoLoteNoProd(prod, '020826', 10), 'criou');
    const r = prod.getElementsByTagName('rastro')[0];
    _ok(r && r.getElementsByTagName('nLote')[0].textContent === '020826' && r.getElementsByTagName('qLote')[0].textContent === '10.000' && !r.getElementsByTagName('dVal').length, 'só nLote e qLote');
    _ok(!criarRastroSoLoteNoProd(prod, 'X1', 10), 'não duplica quando já existe');
    const l = lotesDoItemDanfe({ rastros: [], adic: 'L: 85145', nome: 'SONDA' });
    _ok(l.length === 1 && l[0].lote === '85145', 'DANFE usa o lote do texto');
    _ok(lotesDoItemDanfe({ rastros: [{ lote: 'R1', val: '2027-01-01' }], adic: 'L: 85145' })[0].lote === 'R1', 'rastro real vence o texto');
    const it = { xProd: 'X', loteSoTexto: '85145', rastros: [], qComOriginal: 5, fator: 1, prod };
    const p2 = new DOMParser().parseFromString('<p xmlns="http://www.portalfiscal.inf.br/nfe"><cProd>1</cProd><xProd>X</xProd><qCom>5</qCom></p>', 'application/xml').documentElement;
    it.prod = p2; aplicarRastroDecididoNoXml(it);
    _ok(p2.getElementsByTagName('nLote')[0].textContent === '85145' && !p2.getElementsByTagName('dVal').length, 'XML da Entrada: lote sem dVal');
});

// ---- 2.96.85: corrigir associação SP Data (NF + associação) e desfazer
teste('Retroativa XML × ERP', 'corrigir associação grava item da NF e associação; desfazer volta os dois', () => {
    const salv = { nfs: listaNfsProcessadas, sp: listaProdutosSpData, as: listaAssociacoesSpData, gravar: gravarItensNfProcessada, conf: confirmarAssociacaoSpData, modal: showConfirmModal, toast: toast };
    const gravou = [], assoc = []; let modal = null;
    try {
        listaProdutosSpData = [{ codigo: '2541', nome: 'AGUA PARA INJECAO 250ML' }, { codigo: '2540', nome: 'METARAMINOL 10MG' }];
        listaAssociacoesSpData = [{ codigoSmartCompras: '568829', spDataCodigo: '2541' }];
        listaNfsProcessadas = [{ id: 'nX', nf: '37457', itens: [{ xProd: 'METARAMINOL 10MG', cProd: 'M1', codigoSmartCompras: '568829', codigoSpData: '2541' }] }];
        gravarItensNfProcessada = async (id, itens) => { gravou.push(id); listaNfsProcessadas = listaNfsProcessadas.map(n => n.id === id ? { ...n, itens } : n); };
        confirmarAssociacaoSpData = async (sc, cod) => { assoc.push([sc, cod]); };
        showConfirmModal = m => { modal = m; }; toast = () => { };
        corrigirAssociacaoNfItem('nX', 0, '2540');
        _ok(modal && /Passa a ser: 2540/.test(modal.message) && /Deixa de ser: 2541/.test(modal.message) && /568829/.test(modal.message), 'a tela mostra o que muda');
        _ok(!gravou.length && !assoc.length, 'nada gravado antes do OK');
        return modal.onConfirm().then(() => {
            const it = listaNfsProcessadas[0].itens[0];
            _ok(it.codigoSpData === '2540' && it.correcaoSpData && it.correcaoSpData.de === '2541' && it.correcaoSpData.assocAnterior === '2541', 'item da NF corrigido: ' + JSON.stringify(it) + ' gravou=' + gravou.length + ' assoc=' + assoc.length);
            _ok(assoc.length === 1 && assoc[0][0] === '568829' && assoc[0][1] === '2540', 'associação SmartCompras corrigida');
            listaAssociacoesSpData = [{ codigoSmartCompras: '568829', spDataCodigo: '2540' }];
            desfazerCorrecaoAssociacaoNfItem('nX', 0);
            return modal.onConfirm();
        }).then(() => {
            const it = listaNfsProcessadas[0].itens[0];
            _ok(it.codigoSpData === '2541' && !it.correcaoSpData, 'desfazer volta o item');
            _ok(assoc.length === 2 && assoc[1][1] === '2541', 'desfazer volta a associação');
        }).finally(() => { listaNfsProcessadas = salv.nfs; listaProdutosSpData = salv.sp; listaAssociacoesSpData = salv.as; gravarItensNfProcessada = salv.gravar; confirmarAssociacaoSpData = salv.conf; showConfirmModal = salv.modal; toast = salv.toast; });
    } catch (e) { listaNfsProcessadas = salv.nfs; listaProdutosSpData = salv.sp; listaAssociacoesSpData = salv.as; gravarItensNfProcessada = salv.gravar; confirmarAssociacaoSpData = salv.conf; showConfirmModal = salv.modal; toast = salv.toast; throw e; }
});

// ---- 2.96.84: lote sem validade no texto
teste('Lote e validade', 'lê só o lote de "L: ..." e não inventa validade', () => {
    _ok(extrairSoLoteTexto('L: 020826') === '020826' && extrairSoLoteTexto('Ref 12 L: 85145 cx') === '85145', 'formato L:');
    _ok(extrairSoLoteTexto('LOTE: AB123') === 'AB123', 'formato LOTE:');
    _ok(extrairSoLoteTexto('SONDA 6 L 250 ML') === null && extrairSoLoteTexto('Lote: ') === null, 'sem falso positivo');
    _ok(extrairLoteValidadeTexto('L: 85145', 'infAdProd', '2026-12-01') === null, 'lote sem validade não vira rastro');
});

// ---- 2.96.83: sugestão aproximada pelo nome
teste('SP Data', 'sugestão aproximada: ignora embalagem e exige a mesma medida', () => {
    const salvo = listaProdutosSpData;
    try {
        listaProdutosSpData = [{ codigo: '900', nome: 'TUBO ENSAIO VIDRO 12X75', ativo: true }, { codigo: '901', nome: 'TUBO ENSAIO VIDRO 16X100', ativo: true }, { codigo: '902', nome: 'LUVA PROCEDIMENTO M', ativo: true }];
        const r = buscarSugestoesSpData('TUBO DE ENSAIO VIDRO 12 X 75 - 250 UND');
        _ok(r.length === 1 && r[0].codigo === '900', 'devia sugerir só o 12X75: ' + JSON.stringify(r.map(p => p.codigo)));
        _ok(buscarSugestoesSpData('TUBO DE ENSAIO VIDRO 20 X 150 - 100 UND').length === 0, 'medida diferente não sugere');
        _ok(buscarSugestoesSpData('PRODUTO QUE NAO EXISTE NADA').length === 0, 'sem relação não sugere');
    } finally { listaProdutosSpData = salvo; }
});

// ---- 2.96.78: itens iguais do XML, divergência automática fora das Pendências, fornecedor que não cota
teste('Auditoria / Fornecedores', 'divergência gerada pela comparação não é pendência; fornecedor sem cotação é compra direta', () => {
    const auto = { tipo: 'outro', materiais: [], campos: { produto: 'X', codProduto: '123' }, observacao: 'texto' };
    const manual = { tipo: 'outro', materiais: [], campos: { produto: 'X' }, observacao: 'feita à mão' };
    const velha = { tipo: 'nf_pendente', materiais: [], relatado: false, status: 'pendente', campos: {} };
    _ok(divGeradaAutomatica(velha) && !divNaListaPendencias(velha), 'cartão antigo gerado sem material');
    _ok(!divGeradaAutomatica({ tipo: 'nf_pendente', materiais: [{ campos: { produto: 'A' } }], relatado: false, status: 'pendente' }), 'com material não é automática');
    _ok(divGeradaAutomatica(auto) && !divNaListaPendencias(auto), 'automática deveria sair das Pendências');
    _ok(!divGeradaAutomatica(manual) && divNaListaPendencias(manual), 'a feita à mão deve continuar');
    const antes = semCotacaoCnpj; semCotacaoCnpj = { '11222333000144': true };
    try {
        _ok(fornecedorSemCotacao('11.222.333/0001-44') && !fornecedorSemCotacao('99999999000199'), 'marca por CNPJ');
        _ok(!nfSemPedidoPendente({ cnpjFornecedor: '11222333000144', itens: [] }) && nfSemPedidoPendente({ cnpjFornecedor: '99999999000199', itens: [] }), 'NF de fornecedor sem cotação não pede pedido');
    } finally { semCotacaoCnpj = antes; }
});
teste('Retroativa XML × ERP', 'dois itens do XML com o mesmo produto e código SP Data somam', () => {
    const tot = y => Number(y.valorTotal);
    const a = xeSomarLotes([{ codigoSpData: '7', cProd: 'A1', xProd: 'GAZE 7,5', quantidade: 1000, valorTotal: 100 }, { codigoSpData: '7', cProd: 'A2', xProd: 'GAZE 7,5', quantidade: 500, valorTotal: 50 }], x => xeNormTxt(x.xProd), tot);
    _ok(a.length === 1 && a[0].quantidade === 1500 && a[0].valorTotal === 150, JSON.stringify(a));
});

// ---- 2.96.77: lotes somados, centavos justificados e associação suspeita
teste('Retroativa XML × ERP', 'lotes do mesmo item somam; produtos diferentes no mesmo código não', () => {
    _ok(typeof xeSomarLotes === 'function', 'função ausente');
    const tot = y => Number(y.valorTotal);
    const r = xeSomarLotes([{ codigoSpData: '10', nome: 'LANCETA', quantidade: 500, valorTotal: 50 }, { codigoSpData: '10', nome: 'LANCETA', quantidade: 500, valorTotal: 50 }, { codigoSpData: '11', nome: 'A', quantidade: 1, valorTotal: 1 }, { codigoSpData: '11', nome: 'B', quantidade: 1, valorTotal: 2 }], y => xeNormTxt(y.nome), tot);
    _ok(r.length === 3 && r[0].quantidade === 1000 && r[0].valorTotal === 100 && r[0]._linhas === 2, 'soma: ' + JSON.stringify(r));
});
teste('Retroativa XML × ERP', 'medidas diferentes e tolerância de arredondamento', () => {
    _ok(xeMedidasDiferem('PAPEL SMS 50G 75X75', 'PAPEL SMS 50G 50X50') === true, '75x75 × 50x50');
    _ok(xeMedidasDiferem('AGUA PARA INJECAO 250ML', 'AGUA PARA INJECAO 250 ML') === false, 'mesma medida com espaço');
    _ok(xeMedidasDiferem('METARAMINOL 10MG', 'AGUA PARA INJECAO 250ML') === true, 'medidas totalmente diferentes');
    _ok(xeMedidasDiferem('FIO NYLON', 'FIO NYLON 3-0') === false, 'sem medida de um lado não acusa');
    _ok(xeTolArredondamento(100) === 0.51 && xeTolArredondamento(0) === 0.01, 'tolerância');
});
teste('Retroativa XML × ERP', 'causa de associação suspeita e de centavos no agrupamento', () => {
    _ok(xeCausaItem({ assoc: 'x', a: '', b: '', par: true, dif: 5 }) === 'assoc' && xeCausaItem({ arredondamento: true, a: '', b: '', par: true, dif: 0.1 }) === 'centavos', 'causas');
    _ok(/associação SP Data errada/.test(XE_ROTULOS_CAUSA.assoc), 'rótulo');
});

teste('Retroativa XML × ERP', 'analiseXmlErp: lotes somados, associação suspeita e centavos justificados (fluxo completo)', () => {
    const salvo = montarControleNfs, cache = _xeCache;
    try {
        const cnpj = '11222333000144', par = [{ data: '10/01/2027', valor: 0 }];
        const mk = (id, nfItens, erpItens, totX, totE) => ({ tipo: 'nf', numeroNf: id, nomeFornecedor: 'FORN ' + id, nf: { id: 'n' + id, valorTotal: totX, cnpjFornecedor: cnpj, itens: nfItens, pedido: '1', emissao: '2026-12-14' }, erp: { id: 'e' + id, cnpjFornecedor: cnpj, parcelas: [{ data: '10/01/2027', valor: totE }], itens: erpItens, data: '15/12/2026' } });
        const x = (cod, cProd, nome, q, tot) => ({ codigoSpData: cod, cProd, xProd: nome, nome, quantidade: q, valorUnitario: tot / q, valorTotal: tot });
        const e = (cod, nome, q, tot) => ({ codigoSpData: cod, nome, quantidade: q, valorUnitario: Math.round(tot / q * 100) / 100, valorTotal: tot });
        montarControleNfs = () => [
            mk('A', [x('10', 'L1', 'LANCETA', 1000, 100)], [e('10', 'LANCETA', 500, 50), e('10', 'LANCETA', 500, 50)], 100, 100),
            mk('B', [x('2541', '568829', 'METARAMINOL 10MG', 50, 925)], [e('2541', 'AGUA PARA INJECAO 250ML', 48, 180), e('2540', 'METARAMINOL 10MG', 50, 925)], 925, 1105),
            mk('C', [x('5', 'P5', 'LUVA', 100, 100)], [e('5', 'LUVA', 100, 100.2)], 100, 100.2),
            mk('D', [x(371, 'M1', 'LUVA MEDIX', 5000, 500), x(371, 'D1', 'LUVA DESCARPACK', 1000, 90)], [e(371, 'LUVA PROCEDIMENTO', 6000, 590.2)], 590, 590.2),
            mk('E', [x('629', 'A1', 'ELETRODO SF22', 550, 55), x('629', 'A2', 'ELETRODO PED', 450, 60)], [e('629', 'ELETRODO', 1000, 100)], 115, 100)
        ];
        _xeCache = { sig: '', dados: null };
        const sigOrig = xeAssinatura; xeAssinatura = () => 'teste-' + Math.random();
        const d = analiseXmlErp();
        xeAssinatura = sigOrig;
        const A = d.todos.find(a => a.nfNum === 'A'), B = d.todos.find(a => a.nfNum === 'B'), C = d.todos.find(a => a.nfNum === 'C');
        _ok(!A, 'lotes somados: NF A não devia ter divergência: ' + JSON.stringify(A && A.itensDif));
        _ok(B && B.itensDif.some(i => i.assoc && /bate com/.test(i.assoc)), 'NF B devia sinalizar associação suspeita: ' + JSON.stringify(B && B.itensDif));
        _ok(C && C.explicada === true && /arredondamento/.test(C.motivoExpl), 'NF C devia ser justificada por arredondamento: ' + JSON.stringify(C && [C.explicada, C.motivoExpl]));
                { const D = d.todos.find(a => a.nfNum === 'D'); _ok(!D || D.explicada === true, 'D: diferença de centavos fica justificada, não divergente: ' + JSON.stringify(D && [D.explicada, D.itensDif])); }
        _ok(d.todos.find(a => a.nfNum === 'E'), 'E: total que não fecha continua divergente');
        const iAs = B.itensDif.find(i => i.assoc);
        _ok(iAs && iAs.corrigir && iAs.corrigir.para === '2540' && iAs.corrigir.nfId === 'nB' && iAs.corrigir.idx === 0 && iAs.corrigir.de === '2541', 'dados da correção: ' + JSON.stringify(iAs && iAs.corrigir));
        _ok(htmlRetroCorrigir(B, iAs, B.itensDif.indexOf(iAs)).includes('usar 2540'), 'botão com o código sugerido');
        _ok(iAs.corrigir && !/correcaoSpData/.test(JSON.stringify(B.itensDif)), 'nada gravado pela análise');
        _ok(B.emissao === '14/12/2026' && B.dataErp === '15/12/2026', 'datas: ' + B.emissao + ' / ' + B.dataErp);
    } finally { montarControleNfs = salvo; _xeCache = cache; }
});

// ---- 2.96.76: ajustes do Por causa e do texto sem evidência
teste('Retroativa por causa', 'só vira grupo o que se repete; NF com causas únicas aparece uma vez; plural correto', () => {
    const it = (nome, dif) => ({ nome, a: '10 × R$ 1,00 = R$ 10,00', b: '10 × R$ 1,01 = R$ 10,10', par: true, dif });
    const nf = (id, num, forn, itensDif, linhas) => ({ id, nfNum: num, forn, itensDif, linhas: linhas || [], pares: [], semLigacao: 0, pedido: '', usuario: '' });
    const lista = [nf('e1', '100', 'LEEDSAY', [it('FIO', -0.1)]), nf('e2', '101', 'LEEDSAY', [it('FIO', -0.1)]), nf('e3', '102', 'LEEDSAY', [it('FIO', -0.1), it('AGULHA', 3)]),
        nf('e4', '200', 'DCB', [{ nome: 'GAZE', a: '— (não está no ERP)', b: '5 × R$ 2,00 = R$ 10,00' }]), nf('e5', '300', 'DCB', [it('LUVA', 7)])];
    const d = dividirGruposXmlErp(lista);
    _ok(d.grupos.length === 1 && d.grupos[0].nfs.length === 3, 'grupos: ' + JSON.stringify(d.grupos.map(g => [g.causa, g.nfs.length])));
    _ok(d.avulsas.map(a => a.id).sort().join(',') === 'e3,e4,e5', 'avulsas: ' + d.avulsas.map(a => a.id));
    const h = htmlRetroXmlErpAgrupado(lista);
    _ok(/Mesma causa em 2 ou mais NFs/.test(h) && /Casos sem repetição \(3 NFs\)/.test(h) && /Conferir as 2 que só têm esta causa/.test(h), 'html do agrupamento');
    const dois = [nf('p1', '1', 'ZZ', [it('FIO', -0.1)]), nf('p2', '2', 'ZZ', [it('FIO', -0.1), it('AGULHA', 3)])];
    _ok(/Conferir a 1 que só tem esta causa/.test(htmlRetroXmlErpAgrupado(dois)), 'plural singular');
});
teste('Auditoria sem repetição', 'texto sem evidência: data dd/mm/aaaa e frase sem repetir', () => {
    const a = { d: { tipo: 'nao_faturado', status: 'resolvida', historico: [{ data: '2026-12-10' }] } };
    const t = textoSemEvidenciaAud({ item: { auditorias: [a, a] } });
    _ok(/10\/12\/2026/.test(t) && !/2026-12-10/.test(t) && (t.match(/Auditoria registrada/g) || []).length === 1 && (t.match(/Não faturado/g) || []).length === 1, t);
});

// ---- 2.96.75: Retroativa agrupada por causa
teste('Retroativa por causa', 'agrupa por fornecedor + produto + causa e marca quais NFs só têm essa causa', () => {
    _ok(typeof agruparXmlErpPorCausa === 'function', 'função ausente');
    const it = (nome, dif, a, b) => ({ nome, a: a || '10 × R$ 1,00 = R$ 10,00', b: b || '10 × R$ 1,01 = R$ 10,10', par: true, dif });
    const nf = (id, num, forn, itensDif, linhas) => ({ id, nfNum: num, forn, itensDif, linhas: linhas || [], pares: [], semLigacao: 0, pedido: '', usuario: '' });
    const lista = [
        nf('e1', '100', 'LEEDSAY', [it('FIO NYLON 3-0', -0.1)]),
        nf('e2', '101', 'LEEDSAY', [it('Fio Nylon 3-0', -0.2)]),
        nf('e3', '102', 'LEEDSAY', [it('FIO NYLON 3-0', -0.1)], [{ grupo: 'parcela', campo: 'Parcela 1', a: 'x', b: 'y', dif: true }]),
        nf('e4', '200', 'DCB', [{ nome: 'GAZE', a: '— (não está no ERP)', b: '5 × R$ 2,00 = R$ 10,00' }]),
        nf('e5', '300', 'DCB', [it('GAZE', 7, '1 × R$ 17,00', '1 × R$ 10,00')])
    ];
    const g = agruparXmlErpPorCausa(lista);
    const fio = g.find(x => x.causa === 'centavos' && /LEEDSAY/.test(x.forn));
    _ok(fio && fio.nfs.length === 3 && fio.nfs.filter(n => n.exclusiva).length === 2, 'centavos: ' + JSON.stringify(fio && fio.nfs));
    _ok(g.some(x => x.causa === 'parcela' && x.nfs.length === 1 && !x.nfs[0].exclusiva), 'parcela da NF 102 deve existir e a NF não ser exclusiva');
    _ok(g.some(x => x.causa === 'so_xml' && x.nfs[0].nfNum === '200') && g.some(x => x.causa === 'valor_item' && x.nfs[0].nfNum === '300'), 'causas de DCB: ' + g.map(x => x.causa).join(','));
    _ok(/NF 100/.test(htmlRetroXmlErpAgrupado(lista)) && /Conferir as 2 que só têm esta causa/.test(htmlRetroXmlErpAgrupado(lista)), 'cartões do agrupamento');
});

// ---- 2.96.74: cartão da Auditoria sem texto
teste('Auditoria sem repetição', 'cartão sem divergência calculada mostra a auditoria registrada', () => {
    _ok(typeof textoSemEvidenciaAud === 'function', 'função ausente');
    const o = { item: { auditorias: [{ d: { tipo: 'nao_faturado', status: 'resolvida', historico: [{ data: '2026-12-10' }] } }] } };
    const t = textoSemEvidenciaAud(o);
    _ok(/Não faturado/.test(t) && /resolvida/.test(t) && /10\/12\/2026/.test(t) && /não aparece mais/.test(t), t);
    _ok(textoSemEvidenciaAud({ item: { auditorias: [] } }) === '', 'sem auditoria devolve vazio');
});

// ---- 2.96.73: auditoria sem repetição (uma ocorrência por fato)
function _cenarioAudit(qCot, pCot, qNf, vNf) {
    const ctx = cenarioCancelarNf();
    dupExcluida = () => false;
    listaCotacoes[0].itens[0].quantidade = String(qCot); listaCotacoes[0].itens[0].precoUnitario = String(pCot);
    listaNfsProcessadas[0].itens[0].quantidade = qNf; listaNfsProcessadas[0].itens[0].valorUnitario = vNf;
    return ctx;
}
teste('Auditoria sem repetição', 'caixa fechada (total fecha, razão não inteira) vira UMA ocorrência de unidade, não quantidade + valor', () => {
    const ctx = _cenarioAudit(100, '10,00', 40, 25);
    try {
        const it = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144');
        const tipos = it.divergencias.map(d => d.tipo).join(',');
        _ok(tipos === 'unidade_diferente' && it.divergencias[0].fator === 2.5 && !it.divergencias[0].aplicado, 'tipos: ' + tipos);
    } finally { restaurarCancelarNf(ctx); }
});
teste('Auditoria sem repetição', 'diferença real de quantidade/valor (razão pequena) continua como divergência', () => {
    const ctx = _cenarioAudit(100, '10,00', 99, 10.1);
    try {
        const tipos = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144').divergencias.map(d => d.tipo).sort().join(',');
        _ok(tipos === 'quantidade_cotada_nf,valor_cotado_nf', 'tipos: ' + tipos);
    } finally { restaurarCancelarNf(ctx); }
});
teste('Auditoria sem repetição', 'fator confirmado em outro pedido só vale se a conversão fecha a quantidade', () => {
    const ctx = _cenarioAudit(200, '0,0694', 4, 3.47);
    try {
        listaCotacoes.push({ pedido: '1700', origem: 'CTI', fornecedores: [], itens: [{ codProduto: '144', cnpjFornecedor: CNPJ_CANCELAR_TESTE, quantidade: '100' }], fatorUnidadePorItem: { '144': { cotNf: 50 } } });
        let it = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144');
        _ok(!it.divergencias.some(d => d.tipo === 'quantidade_cotada_nf') && it.divergencias.some(d => d.tipo === 'unidade_diferente' && d.aplicado && d.herdadoDe === '1700'), 'fecha: ' + it.divergencias.map(d => d.tipo + (d.herdadoDe ? ':' + d.herdadoDe : '')).join(','));
        listaNfsProcessadas[0].itens[0].quantidade = 5;
        it = _compararFontesPedidoCalc('1770').find(x => x.codProduto === '144');
        _ok(it.divergencias.some(d => d.tipo === 'quantidade_cotada_nf') && !it.divergencias.some(d => d.herdadoDe), 'não fecha: ' + it.divergencias.map(d => d.tipo).join(','));
    } finally { restaurarCancelarNf(ctx); }
});
teste('Auditoria sem repetição', 'texto do fator: inteiro, 1/n e decimal', () => {
    _ok(textoFatorUnidade(50) === '50' && textoFatorUnidade(0.02) === '1/50' && textoFatorUnidade(2.5) === '2,5' && textoFatorUnidade(0.4) === '0,4', [textoFatorUnidade(50), textoFatorUnidade(0.02), textoFatorUnidade(2.5), textoFatorUnidade(0.4)].join('|'));
});

// ---- 2.96.72: NF repetida no relatório do ERP / na relação
teste('NF repetida', 'relatório: linhas iguais (mesmo não consecutivas ou com Documento diferente) viram uma nota só', () => {
    _ok(typeof juntarNotasIguaisDoRelatorioErp === 'function', 'função ausente');
    const mk = (nf, doc, valor, venc) => ({ nf, documento: doc, serie: '1', codigoFornecedorSpData: '77', fornecedor: 'BMG', valor, vencimento: venc, avisos: [] });
    const r = juntarNotasIguaisDoRelatorioErp([mk('31895', 'A', '2.509,20', '13/01/2027'), mk('31911', 'B', '1.387,00', '13/01/2027'), mk('31895', 'C', '2.509,20', '13/01/2027'), mk('31895', 'A', '2.509,20', '13/01/2027'), mk('31895', 'D', '2.509,20', '13/01/2027')]);
    _ok(r.length === 2 && r[0].nf === '31895' && r[1].nf === '31911', 'devia sobrar 2 notas: ' + r.map(x => x.nf).join(','));
    _ok(r[0].repeticoesNoRelatorio === 4 && r[0].avisos.some(a => /4 vezes/.test(a)), 'aviso de 4 repetições');
    const r2 = juntarNotasIguaisDoRelatorioErp([mk('1', 'A', '10,00', '01/01/2027'), mk('1', 'B', '20,00', '01/01/2027')]);
    _ok(r2.length === 2, 'valor diferente não pode ser juntado');
});
teste('NF repetida', 'relação: agrupa repetidas e mantém a ligada ao ERP/NF', () => {
    _ok(typeof gruposNotasRepetidas === 'function', 'função ausente');
    const sN = notasPendentes, sE = listaEntradasErp, sP = listaNfsProcessadas;
    try {
        const n = (id, extra) => Object.assign({ id, nf: '31895', fornecedor: 'BMG', valor: '2.509,20', vencimento: '13/01/2027', enviada: false, dataCriacao: '2026-12-21T10:0' + id.slice(-1) + ':00Z', checklist: {} }, extra || {});
        notasPendentes = [n('a1'), n('a2'), n('a3'), n('a4'), { id: 'b1', nf: '31911', fornecedor: 'BMG', valor: '1.387,00', vencimento: '13/01/2027', enviada: false, checklist: {} }, n('a5', { enviada: true })];
        listaEntradasErp = [{ id: '31895_1', notaVinculadaId: 'a3' }]; listaNfsProcessadas = [];
        const g = gruposNotasRepetidas();
        _ok(g.length === 1 && g[0].manter.id === 'a3' && g[0].apagar.length === 3, 'grupo: ' + JSON.stringify(g.map(x => [x.manter.id, x.apagar.map(y => y.id)])));
        listaEntradasErp = [];
        _ok(gruposNotasRepetidas()[0].manter.id === 'a1', 'sem ligação mantém a mais antiga');
    } finally { notasPendentes = sN; listaEntradasErp = sE; listaNfsProcessadas = sP; }
});

// ---- 2.96.71: aviso "NF não consta no ERP"
teste('Aviso de NF fora do ERP', 'confere pelo relatório do ERP importado e não bloqueia quando não dá para conferir', async () => {
    _ok(typeof conferirNfNoErp === 'function' && typeof textoAvisoNfForaDoErp === 'function', 'funções ausentes');
    const sErp = listaEntradasErp, sCheg = window.__erpChegou;
    try {
        window.__erpChegou = Date.now();
        const antes = new Date(Date.now() - 3 * 864e5).toISOString();
        listaEntradasErp = [{ id: '123_1', nf: '123', serie: '1', fornecedorNomeRelatorio: 'FORNECEDOR TESTE LTDA', cnpjFornecedor: '11222333000144', valor: 'R$ 100,00', atualizadoEm: antes }];
        let r = await conferirNfNoErp({ nf: '000123', fornecedor: 'FORNECEDOR TESTE', cnpj: '11222333000144', valor: '100,00' });
        _ok(r.estado === 'consta', 'NF 123 devia constar: ' + JSON.stringify(r));
        r = await conferirNfNoErp({ nf: '999', fornecedor: 'FORNECEDOR TESTE', cnpj: '11222333000144', valor: '50,00' });
        _ok(r.estado === 'ausente' && r.dias === 3, 'NF 999 devia estar ausente, relatório de 3 dias: ' + JSON.stringify(r));
        _ok(/não aparece no relatório do ERP/.test(textoAvisoNfForaDoErp({ nf: '999', fornecedor: 'X' }, r)) && /desatualizado/.test(textoAvisoNfForaDoErp({ nf: '999' }, r)), 'texto do aviso (relatório antigo)');
        listaEntradasErp = [];
        _ok((await conferirNfNoErp({ nf: '999', fornecedor: 'X', valor: '1' })).semRelatorio === true, 'sem relatório importado');
        _ok((await conferirNfNoErp({ nf: '', fornecedor: 'X' })).estado === 'incerto', 'sem número de NF não avisa');
    } finally { listaEntradasErp = sErp; window.__erpChegou = sCheg; }
});

// ---- 2.96.70: código vigente já vem preenchido ao carregar o XML
teste('Código vigente', 'padrão automático: aplica o vigente, respeita decisão do usuário e desfaz se deixar de valer', () => {
    _ok(typeof aplicarVigentesPadraoXml === 'function', 'função ausente');
    const sNfs = listaNfsProcessadas, sInfo = nfeInfoAtual, sItens = itensXmlDetectados, sAlvo = spDataAlvoReaproveitamentoXml;
    try {
        listaNfsProcessadas = [{ id: 'x', nf: '1', cnpjFornecedor: '17183484000316', processadoEm: '2026-01-01T10:00:00Z', itens: [{ cProd: '5000', codigoSpData: 'T-1167' }] }];
        nfeInfoAtual = { cnpjEmit: '17183484000316' };
        let alvo = 'T-1167';
        spDataAlvoReaproveitamentoXml = () => alvo;
        const mk = () => ({ cProd: '17788', cProdNovo: null, decisaoTomada: 'nao_decidido', possibilidadeEscolhida: null, spDataReferenciaXml: null });
        const a = mk(), b = mk(), c = mk(); b.decisaoTomada = 'mantido_original'; c.cProdNovo = '123'; c.decisaoTomada = 'aplicado_manual';
        itensXmlDetectados = [a, b, c];
        _ok(aplicarVigentesPadraoXml() === 1, 'devia aplicar só no item sem decisão');
        _ok(a.cProdNovo === '5000' && a.decisaoTomada === 'aplicado_codigo_fornecedor' && a.vigenteAuto === true, 'item A: ' + JSON.stringify([a.cProdNovo, a.decisaoTomada]));
        _ok(b.cProdNovo === null && b.decisaoTomada === 'mantido_original', 'Manter código original não pode ser desfeito sozinho');
        _ok(c.cProdNovo === '123', 'digitação manual não pode ser trocada');
        alvo = null;
        aplicarVigentesPadraoXml();
        _ok(a.cProdNovo === null && a.decisaoTomada === 'nao_decidido' && !a.vigenteAuto, 'automático que deixou de valer volta ao original');
    } finally { listaNfsProcessadas = sNfs; nfeInfoAtual = sInfo; itensXmlDetectados = sItens; spDataAlvoReaproveitamentoXml = sAlvo; }
});
teste('Código vigente', 'digitar o código de saída mostra confirmação sem redesenhar a tela', () => {
    const sItens = itensXmlDetectados, box = document.createElement('div');
    try {
        itensXmlDetectados = [{ cProd: '17788', cProdNovo: null, decisaoTomada: 'nao_decidido' }];
        box.innerHTML = '<div class="cprod-status" data-idx="0"></div>'; document.body.appendChild(box);
        atualizarCProdXml(0, '5000');
        _ok(/Saída: 5000/.test(box.textContent) && itensXmlDetectados[0].decisaoTomada === 'aplicado_manual', 'confirmação: ' + box.textContent);
        atualizarCProdXml(0, '17788');
        _ok(/original/.test(box.textContent) && itensXmlDetectados[0].decisaoTomada === 'mantido_original', 'voltar ao original: ' + box.textContent);
    } finally { itensXmlDetectados = sItens; box.remove(); }
});

// ---- 2.96.69: lista de alterações do cache dos catálogos
teste('Cache dos catálogos', 'lista de alterações: cadeia, apagados, cadeia quebrada e poda', async () => {
    _ok(typeof catalogoDelta === 'function' && typeof catalogoPodarLog === 'function', 'funções ausentes');
    const col = { doc: id => ({ get: async () => (id === 'nao' ? { exists: false } : { exists: true, data: () => ({ id, novo: 1 }) }) }) };
    const reg = { versao: 'T1', docs: [['a', { x: 1 }], ['b', { x: 2 }], ['c', { x: 3 }]] };
    const versoes = { xmlTeste: 'T3', log_xmlTeste: [{ de: 'T1', v: 'T2', ids: ['a', 'nao'], del: [] }, { de: 'T2', v: 'T3', ids: [], del: ['b'] }] };
    const r = await catalogoDelta('xmlTeste', col, reg, versoes, 'T3');
    _ok(r && r.lidos === 2 && r.mapa.get('a').novo === 1 && !r.mapa.has('b') && !r.mapa.has('nao') && r.mapa.get('c').x === 3, 'delta: ' + JSON.stringify(r && [r.lidos, [...r.mapa.keys()]]));
    _ok((await catalogoDelta('xmlTeste', col, { ...reg, versao: 'T9' }, versoes, 'T3')) === null, 'cadeia que não cobre: baixa tudo');
    _ok((await catalogoDelta('xmlTeste', col, reg, { xmlTeste: 'T3' }, 'T3')) === null, 'sem lista: baixa tudo');
    const longo = Array.from({ length: 60 }, (_, i) => ({ de: 'k' + i, v: 'k' + (i + 1), ids: ['i' + i], del: [] }));
    _ok(catalogoPodarLog(longo).length === CATALOGO_LOG_MAX_ENTRADAS, 'poda por número de entradas');
});

/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/70-testes-automaticos.js'] = '2.96.112';
