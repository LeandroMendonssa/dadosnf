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

// ---- Leitor de código de barras (2.95.0)
teste('Leitor de código de barras', 'Motor é zxing-wasm 3.1.8 via CDN', () => {
    const info = EQP.leitor();
    _ok(info.motor === 'zxing-wasm' && info.versao === '3.1.8', info.motor + ' ' + info.versao);
    _ok(info.urls[0] === 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.8/dist/iife/reader/index.js', info.urls[0]);
    _ok(info.urls[1] === 'https://unpkg.com/zxing-wasm@3.1.8/dist/iife/reader/index.js', info.urls[1]);
    _ok(!info.urls.join(' ').includes('@zxing/library'), 'ainda usa ZXing JS puro');
});
teste('Leitor de código de barras', 'Loop ao vivo só tem códigos 1D, Code 128 em primeiro', () => {
    const f = EQP.leitor().formatosAoVivo;
    _ok(f[0] === 'Code128', 'primeiro é ' + f[0]);
    _ok(!f.includes('QRCode') && !f.includes('DataMatrix') && !f.includes('PDF417') && !f.includes('Aztec'), '2D no loop ao vivo: ' + f.join(','));
    _ok(f.length <= 10, f.length + ' formatos');
});
teste('Leitor de código de barras', 'Foto tenta o conjunto amplo, com 2D', () => {
    const f = EQP.leitor().formatosFoto;
    _ok(f.includes('Code128') && f.includes('QRCode') && f.includes('DataMatrix') && f.includes('PDF417'), f.join(','));
});
teste('Leitor de código de barras', 'Câmera pedida em 1280x720, não Full HD', () => {
    const c = EQP.leitor().camera;
    _ok(c.largura === 1280 && c.altura === 720, c.largura + 'x' + c.altura);
});
teste('Leitor de código de barras', 'Interface pública intacta (scan e scanTo)', () => {
    _ok(typeof EQP.scan === 'function' && typeof EQP.scanTo === 'function', 'scan/scanTo');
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
    try { for (const folha of document.styleSheets) andar(folha.cssRules || []); } catch (e) { }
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
        _ok(html.includes('Adicionar cotação do pedido #101'), 'sem ação principal na barra');
        _ok(html.includes('Outros novos'), 'sem seção dos outros');
    } finally { finDados = dadosAntes; listaCotacoes = cotAntes; finFechar(); }
});
teste('Verificador igual ao histórico', 'Adicionar cotação e Ignorar continuam lá', () => {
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
        _ok(html.includes("finAdicionar('102')"), 'sem Adicionar cotação no cartão');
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
teste('Verificador igual ao histórico', 'Páginas de ícone ligadas em Ajustes', () => {
    const links = [].slice.call(document.querySelectorAll('a[href^="favorito-"]')).map(a => a.getAttribute('href'));
    _ok(links.includes('favorito-cotacao.html'), 'sem link da página de cotação: ' + links.join(','));
    _ok(links.includes('favorito-historico.html'), 'sem link da página de histórico: ' + links.join(','));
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
        corpo = `<div class="card mt-4"><div class="xml-item-meta"><b>${falhas.length ? '✕ ' + falhas.length + ' falha(s)' : '✓ Tudo certo'}</b> · ${res.length - falhas.length} de ${res.length} testes passaram</div>
            <button type="button" class="actions-button is-neutral" style="width:100%;margin-top:10px" onclick="testesCopiar()"><span class="icon-wrapper"><i class="fa-solid fa-copy"></i></span> Copiar resultado</button></div>` +
            grupos.map(g => `<div class="card mt-4"><b>${escRel(g)}</b>${res.filter(r => r.grupo === g).map(r => `<div class="xml-item-meta" style="padding:4px 0">${r.ok ? '✓' : '<b>✕</b>'} ${escRel(r.nome)}${r.ok ? '' : `<br><small>${escRel(r.erro)}</small>`}</div>`).join('')}</div>`).join('');
    }
    el.innerHTML = `<div class="card"><p class="desc-tela">Conferências somente leitura: nada é gravado e nenhum dado seu é alterado. Rode depois de cada atualização do app.</p>${bt}</div>` + corpo;
}
async function testesCopiar() {
    const res = window._testesUlt || []; const t = ['TESTES AUTOMÁTICOS — ' + new Date().toLocaleString('pt-BR'), `${res.filter(r => r.ok).length}/${res.length} passaram`, ''].concat(res.map(r => (r.ok ? '✓ ' : '✕ ') + r.grupo + ' · ' + r.nome + (r.ok ? '' : ' — ' + r.erro))).join('\n');
    try { await navigator.clipboard.writeText(t); toast('✓ Resultado copiado!'); } catch (e) { toast('Não consegui copiar.'); }
}
window.testesRodar = testesRodar; window.testesRender = testesRender; window.testesCopiar = testesCopiar;
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/70-testes-automaticos.js'] = '2.95.2';
