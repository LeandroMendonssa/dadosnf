// 16-spdata-textos.js — Produtos SP Data, textos padrão e geração de texto
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// ===== CRUD básico de produtos SP Data (Código, renomear, inativar) =====
// A importação em massa (colar relatório) continua existindo como está —
// isto só acrescenta as funções básicas que faltavam pra um produto
// individual: ver a lista de fato (antes só mostrava a contagem),
// cadastrar um novo sem precisar montar um "relatório" de 1 linha,
// renomear e inativar/reativar. Nada disso mexe na associação
// SmartCompras↔SP Data já existente (associacoesSpData), só no cadastro
// em si. "Inativar" nunca apaga o doc — produtos já associados em cotações
// antigas continuam resolvendo normalmente; inativo só para de aparecer
// como sugestão em NOVAS associações.
let filtroProdutosSpData = '';
let produtoSpDataEditando = new Set();
let limiteExibicaoSpData = 40;
let incluirInativosSpData = false;   // 2.96.47: por padrão a busca mostra só produtos ativos
function alternarInativosSpData() { incluirInativosSpData = !incluirInativosSpData; renderListaProdutosSpData(); }

function filtrarProdutosSpData(texto) {
    filtroProdutosSpData = texto;
    limiteExibicaoSpData = 40;
    renderListaProdutosSpData();
}

function toggleFormNovoProdutoSpData() {
    const form = document.getElementById('spdata-form-novo');
    if (!form) return;
    const abrindo = form.style.display === 'none';
    form.style.display = abrindo ? 'block' : 'none';
    if (abrindo) {
        document.getElementById('spdata-novo-codigo').value = '';
        document.getElementById('spdata-novo-nome').value = '';
        document.getElementById('spdata-novo-unidade').value = '';
    }
}

async function salvarNovoProdutoSpData() {
    const codigo = document.getElementById('spdata-novo-codigo').value.trim();
    const nome = document.getElementById('spdata-novo-nome').value.trim();
    const unidade = document.getElementById('spdata-novo-unidade').value.trim();
    if (!codigo || !nome) return toast('Preencha ao menos código e nome.');
    if (listaProdutosSpData.some(p => p.codigo === codigo)) return toast(`✕ Já existe um produto com o código ${codigo}.`);
    try {
        await produtosSpDataCollection.doc(codigo).set({
            codigo, nome, unidade,
            ativo: true,
            nomeEditadoManualmente: true,
            importadoEm: new Date().toISOString(),
            atualizadoEm: new Date().toISOString()
        });
        toast('✓ Produto cadastrado.');
        toggleFormNovoProdutoSpData();
    } catch (e) {
        console.error('Erro ao cadastrar produto SP Data:', e);
        toast('✕ Erro ao cadastrar. Tente novamente.');
    }
}

function toggleEditarNomeProdutoSpData(codigo) {
    if (produtoSpDataEditando.has(codigo)) produtoSpDataEditando.delete(codigo);
    else produtoSpDataEditando.add(codigo);
    renderListaProdutosSpData();
}

// prefixo: 'spdata' (lista de Produtos) ou 'histprod' (tela Histórico do produto) — os dois usam este mesmo salvar (2.96.41)
async function salvarNomeProdutoSpData(codigo, prefixo) {
    prefixo = prefixo || 'spdata';
    const nomeInput = document.getElementById(`${prefixo}-nome-input-${codigo}`);
    const unidadeInput = document.getElementById(`${prefixo}-unidade-input-${codigo}`);
    const apresInput = document.getElementById(`${prefixo}-apresentacao-input-${codigo}`);
    if (!nomeInput) return;
    const nome = nomeInput.value.trim();
    if (!nome) return toast('O nome não pode ficar em branco.');
    const fatorInput = document.getElementById(`${prefixo}-fator-input-${codigo}`);
    const fatorTxt = fatorInput ? fatorInput.value.trim() : '';
    const fatorFixo = fatorTxt ? parseInt(fatorTxt, 10) : null;
    if (fatorTxt && !(fatorFixo >= 1)) return toast('Fator fixo inválido: use um número inteiro maior que zero ou deixe em branco.');
    const atual = listaProdutosSpData.find(p => p.codigo === codigo) || {};
    try {
        await produtosSpDataCollection.doc(codigo).update({
            nome,
            unidade: unidadeInput ? unidadeInput.value.trim() : '',
            nomeEditadoManualmente: !!atual.nomeEditadoManualmente || nome !== (atual.nome || ''),
            fatorFixo: fatorFixo,
            ...(apresInput ? { apresentacao: apresInput.value.trim() || null } : {}),
            atualizadoEm: new Date().toISOString()
        });
        produtoSpDataEditando.delete(codigo);
        renderListaProdutosSpData(); // o snapshot do banco pode chegar antes de sair do modo edição
        if (typeof aoSalvarProdutoSpData === 'function') aoSalvarProdutoSpData(codigo); // 2.96.41: redesenha o Histórico do produto
        toast('✓ Produto atualizado.');
    } catch (e) {
        console.error('Erro ao renomear produto SP Data:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}

// O recurso já foi determinado quando esta NF passou pela Entrada de NF
// (pelas cotações, Fase 20/21) — aqui só é reaproveitado, nunca recalculado
// nem decidido do zero. Só sugere quando todos os itens da NF concordam no
// mesmo recurso; havendo mais de um, fica em branco pra decisão manual.
function sugerirRecursoImportacaoErp(nota) {
    // 2.9.9: compara o número da NF normalizado (sem zeros à esquerda/pontuação) — antes era texto literal ("000123" ≠ "123")
    // e o recurso não era reconhecido. Série só conta se as duas existirem. Com CNPJ conhecido, só vale a NF daquele fornecedor;
    // se mais de uma NF processada bater e elas não concordarem, não sugere (nunca adivinha).
    const nn = v => String(v == null ? '' : v).replace(/[^a-zA-Z0-9]/g, '').toUpperCase().replace(/^0+(?=.)/, '');
    const numero = nn(nota.nf); if (!numero) return '';
    const serie = nn(nota.serie);
    const cnpj = typeof normalizarCnpj === 'function' ? normalizarCnpj(nota.cnpj || nota.cnpjFornecedor || '') : '';
    let cands = listaNfsProcessadas.filter(nf => nn(nf.nf) === numero && (!serie || !nn(nf.serie) || nn(nf.serie) === serie)
        && (nf.itens || []).length);
    if (cnpj) { const porCnpj = cands.filter(nf => normalizarCnpj(nf.cnpjFornecedor || '') === cnpj); if (porCnpj.length) cands = porCnpj; }
    if (!cands.length) return '';
    const recursosDe = nfSalva => new Set((nfSalva.itens || []).map(it => {
        if (it.semCotacao) return it.recurso || null;
        if (!it.codigoSmartCompras) return null;
        const cot = listaCotacoes.find(c => c.pedido === (it.pedidoItem || nfSalva.pedido));
        return cot && cot.recursosPorItem ? (cot.recursosPorItem[it.codigoSmartCompras] || null) : null;
    }).filter(Boolean));
    const todos = new Set(); cands.forEach(nf => recursosDe(nf).forEach(r => todos.add(r)));
    return todos.size === 1 ? [...todos][0] : '';
}
async function alternarIgnorarDivergenciaProdutoSpData(codigo) {
    const produto = listaProdutosSpData.find(p => p.codigo === codigo);
    if (!produto) return toast('Associe o SP Data deste item primeiro.');
    const novo = !produto.ignorarDivergenciaUnidade;
    try {
        await produtosSpDataCollection.doc(codigo).update({ ignorarDivergenciaUnidade: novo, atualizadoEm: new Date().toISOString() });
        produto.ignorarDivergenciaUnidade = novo;
        renderListaProdutosSpData(); if (typeof aoSalvarProdutoSpData === 'function') aoSalvarProdutoSpData(codigo);
        toast(novo ? '✓ Divergência de quantidade/valor unitário deste produto passa a ser ignorada.' : '✓ Este produto volta a ser conferido normalmente.');
        if (nfeInfoAtual) renderAssociacaoCotacaoXml();
    } catch (e) {
        console.error('Erro ao sinalizar produto SP Data:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}
async function alternarAtivoProdutoSpData(codigo) {
    const produto = listaProdutosSpData.find(p => p.codigo === codigo);
    if (!produto) return;
    const novoAtivo = produto.ativo === false; // ausência de campo = ativo (produtos importados antes desta função existir)
    try {
        await produtosSpDataCollection.doc(codigo).update({ ativo: novoAtivo, atualizadoEm: new Date().toISOString() });
        produto.ativo = novoAtivo; renderListaProdutosSpData(); if (typeof aoSalvarProdutoSpData === 'function') aoSalvarProdutoSpData(codigo);
        toast(novoAtivo ? '✓ Produto reativado.' : '✓ Produto inativado — deixa de ser sugerido em novas associações.');
    } catch (e) {
        console.error('Erro ao alternar ativo do produto SP Data:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}

// 2.96.23: busca por palavras com unidade normalizada — "ceftriaxona 1g"
// acha "CEFTRIAXONA, DISSODICA 1GR FRS/AMP (I.M)". Antes era o texto inteiro
// como trecho do nome, então "1g" nunca casava com "1GR" (nem com "1 gr"
// separado) e a busca voltava vazia. Cada palavra digitada precisa aparecer
// (como trecho) em alguma palavra do nome; "1GR" e "1G" viram o mesmo token.
function normTokenUnidade(tok) {
    let t = String(tok || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (t === 'GR') return 'G';
    return t.replace(/(\d)GR$/, '$1G'); // 1GR -> 1G; 500MG não muda
}
function buscaCasaEmTexto(texto, busca) {
    const toks = String(busca || '').split(/\s+/).map(normTokenUnidade).filter(Boolean);
    if (!toks.length) return true;
    const alvo = String(texto || '').split(/[^A-Za-z0-9]+/).map(normTokenUnidade).filter(Boolean);
    return toks.every(q => alvo.some(a => a.includes(q)));
}

function renderListaProdutosSpData() {
    const totalEl = document.getElementById('spdata-total-cadastrados');
    const container = document.getElementById('spdata-lista-produtos');
    if (totalEl) totalEl.textContent = `${listaProdutosSpData.length} produto(s) cadastrado(s) atualmente.`;
    if (!container) return;
    const btnI = document.getElementById('btn-spdata-inativos');
    if (btnI) btnI.classList.toggle('active', incluirInativosSpData);

    // 2.96.47: a tela não lista mais nada até haver busca (era uma lista enorme); a busca mostra só ativos, a menos que "Incluir inativos" esteja ligado
    const termo = String(filtroProdutosSpData || '').trim();
    if (!termo) { container.innerHTML = '<div class="central-item-vazio">Digite o código ou o nome do produto para buscar.</div>'; return; }
    const filtrados = listaProdutosSpData
        .filter(p => (incluirInativosSpData || p.ativo !== false) && (normalizarBuscaRel(p.codigo).includes(normalizarBuscaRel(termo)) || buscaCasaEmTexto(p.nome, termo)))
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));

    if (filtrados.length === 0) {
        container.innerHTML = '<div class="central-item-vazio">Nenhum produto encontrado' + (incluirInativosSpData ? '.' : ' entre os ativos. Ligue "Incluir inativos" para procurar também nos inativos.') + '</div>';
        return;
    }

    const visiveis = filtrados.slice(0, limiteExibicaoSpData);
    container.innerHTML = visiveis.map(p => {
        const inativo = p.ativo === false;
        const ign = !!p.ignorarDivergenciaUnidade;
        const det = [p.unidade ? 'Unidade: ' + escRel(p.unidade) : '', p.apresentacao ? escRel(p.apresentacao) : '', p.fatorFixo > 0 ? 'Fator fixo: ' + p.fatorFixo : '', ign ? 'unidade não conferida' : ''].filter(Boolean).join(' · ');
        // 2.96.47: editar e histórico vivem na mesma tela do produto; o cartão só abre o produto e tem os dois atalhos de situação, todos com legenda
        return `<div class="nota-item" style="flex-direction:column;align-items:stretch;gap:4px;${inativo ? 'opacity:0.65;' : ''}">
            <div class="nota-info">${escRel(p.codigo)} — ${escRel(p.nome || '')}${inativo ? ' <span class="xml-item-badge neutro">inativo</span>' : ''}</div>
            ${det ? `<div class="nota-detalhes" style="margin:0">${det}</div>` : ''}
            <div class="actions-row" style="margin-top:6px;justify-content:flex-start">
                <button type="button" class="central-status-toggle" onclick="abrirHistoricoProdutoSp('${p.codigo}','cadastro')">Abrir produto</button>
                <button type="button" class="central-status-toggle" onclick="alternarIgnorarDivergenciaProdutoSpData('${p.codigo}')">${ign ? 'Voltar a conferir unidade' : 'Ignorar divergência de unidade'}</button>
                <button type="button" class="central-status-toggle" onclick="alternarAtivoProdutoSpData('${p.codigo}')">${inativo ? 'Reativar' : 'Inativar'}</button>
            </div>
        </div>`;
    }).join('');

    if (filtrados.length > visiveis.length) {
        container.innerHTML += `<div class="actions" style="margin-top:12px;">
            <button type="button" class="actions-button is-neutral" onclick="carregarMaisProdutosSpData()">Carregar mais (${filtrados.length - visiveis.length} restante(s))</button>
        </div>`;
    }
}
function carregarMaisProdutosSpData() {
    // leandromendonssa
    limiteExibicaoSpData += 40;
    renderListaProdutosSpData();
}

// Idempotente: reimportar o mesmo relatório não duplica nada — cada produto
// é gravado por set() no doc cujo id é o próprio código SP Data, então
// reimportar só reescreve os mesmos campos. importadoEm é preservado do
// cadastro original quando o produto já existia (não fica "reimportado"
// toda vez que o inventário é atualizado).
async function confirmarImportacaoSpData() {
    if (!inventarioSpDataPendente) return;
    const produtos = inventarioSpDataPendente;
    const agora = new Date().toISOString();
    const porCodigo = new Map(listaProdutosSpData.map(p => [p.codigo, p]));
    let novos = 0, atualizados = 0;

    try {
        for (let i = 0; i < produtos.length; i += 400) {
            const lote = produtos.slice(i, i + 400);
            const batch = firestore.batch();
            lote.forEach(p => {
                const existente = porCodigo.get(p.codigo);
                const dados = {
                    codigo: p.codigo,
                    // Reimportar o inventário nunca reverte uma renomeação manual nem
                    // reativa silenciosamente um produto inativado — mesmo raciocínio
                    // já usado pra nomeOficial na reimportação de cotação.
                    nome: (existente && existente.nomeEditadoManualmente) ? existente.nome : p.nome,
                    unidade: p.unidade,
                    quantidadeInventario: p.quantidade,
                    precoInventario: p.preco,
                    ativo: existente && existente.ativo === false ? false : true,
                    nomeEditadoManualmente: existente ? !!existente.nomeEditadoManualmente : false,
                    ignorarDivergenciaUnidade: existente ? !!existente.ignorarDivergenciaUnidade : false,
                    fatorFixo: existente && existente.fatorFixo > 0 ? existente.fatorFixo : null,
                    apresentacao: existente && existente.apresentacao ? existente.apresentacao : null, // 2.96.41: reimportar não apaga a apresentação
                    importadoEm: existente ? existente.importadoEm : agora,
                    atualizadoEm: agora
                };
                if (existente) atualizados++; else novos++;
                batch.set(produtosSpDataCollection.doc(p.codigo), dados);
            });
            await batch.commit();
        }
        toast(`✓ Importação concluída: ${novos} novo(s), ${atualizados} atualizado(s).`);
        cancelarImportacaoSpData();
        atualizarContagemSpData();
    } catch (e) {
        console.error('Erro ao importar produtos SP Data:', e);
        toast('✕ Erro ao importar. Tente novamente.');
    }
}

// --- Sugestão de associação por nome — nunca decide sozinho, só filtra
// candidatos. Correspondência exata primeiro; senão, todo token do nome do
// item precisa aparecer no nome do produto SP Data (sem fuzzy matching,
// sem IA — comparação de texto objetiva). ---
function normalizarTextoBusca(s) {
    return upAud(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}
// Mesmo critério de buscarSugestoesSpData na base (token a token — nunca
// aproximação/distância de texto), com um 3º nível pensado especificamente
// pra cotação: o nome do XML do fornecedor costuma incluir sal químico,
// forma farmacêutica e embalagem que o "Comentario" da cotação não repete
// (ex.: XML "MIDAZOLAM CLORIDRATO 5MG/ML SOL INJ 10ML" × cotação "MIDAZOLAM
// 5MG/ML CX C/100AP X 10ML") — exigir que TODA palavra bata simplesmente
// nunca sugere nesses casos, que são a maioria. O 3º nível some pra exigir só
// duas coisas concretas, sempre com token exato/abreviação (nunca distância
// de texto): a primeira palavra (o princípio ativo, quase sempre líder no
// nome) e, se o nome do XML tiver alguma dosagem numérica (ex. "5MG/ML"),
// essa mesma dosagem também precisa aparecer no nome da cotação.
function buscarSugestoesCotacao(nomeItem, itens) {
    const alvo = normalizarTextoBusca(nomeItem);
    if (!alvo) return [];
    const tokensAlvo = alvo.split(/\s+/).filter(Boolean);
    if (!tokensAlvo.length) return [];
    const nomeDoItem = it => normalizarTextoBusca(it.nomeOficial || it.descricao || '');
    const exatas = itens.filter(it => nomeDoItem(it) === alvo);
    if (exatas.length) return exatas;
    const tokenBate = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)));
    const todasAsPalavras = itens.filter(it => {
        const tokensItem = nomeDoItem(it).split(/\s+/).filter(Boolean);
        return tokensAlvo.every(ta => tokensItem.some(ti => tokenBate(ta, ti)));
    });
    if (todasAsPalavras.length) return todasAsPalavras;
    const primeira = tokensAlvo[0];
    if (!primeira || primeira.length < 4) return [];
    const dosagensAlvo = tokensAlvo.filter(t => /\d/.test(t));
    return itens.filter(it => {
        const tokensItem = nomeDoItem(it).split(/\s+/).filter(Boolean);
        if (!tokensItem.some(ti => tokenBate(primeira, ti))) return false;
        return !dosagensAlvo.length || dosagensAlvo.some(d => tokensItem.some(ti => tokenBate(d, ti)));
    });
}
// 2.96.83: sugestão por nome "aproximada" (só quando a busca estrita não acha nada). O nome do fornecedor traz embalagem e ruído
// ("TUBO DE ENSAIO VIDRO 12 X 75 - 250 UND") que o nome do SP Data não tem. Aqui: 12 X 75 vira 12X75, some "DE/COM/PARA", a quantidade da
// embalagem (250 UND) e a unidade; as medidas (12X75, 250ML…) TÊM que bater; o resto precisa casar em pelo menos 60% das palavras. // leandromendonssa
function tokensNomeParaSugestao(nome) {
    let t = normalizarTextoBusca(nome).replace(/,/g, '.');
    t = t.replace(/(\d)\s*X\s*(\d)/g, '$1X$2').replace(/(\d+(?:\.\d+)?)\s*(ML|MG|MCG|G|KG|L|CM|MM|UI|%)\b/g, '$1$2');
    t = t.replace(/\b\d+\s*(UND|UNID|UN|CX|PCT|PC|PCS|UNIDADES?)\b/g, ' ');
    const ruido = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'COM', 'PARA', 'E', 'EM', 'UND', 'UNID', 'UN', 'CX', 'PCT', 'PC', 'PCS', 'C', 'S']);
    return t.split(/[^A-Z0-9.%]+/).map(x => x.replace(/^\.+|\.+$/g, '')).filter(x => x && !ruido.has(x));
}
function sugestoesSpDataAproximadas(nomeItem, limite) {
    const alvo = tokensNomeParaSugestao(nomeItem);
    if (alvo.length < 2) return [];
    const medidas = alvo.filter(x => /\d/.test(x));
    const palavras = alvo.filter(x => !/\d/.test(x));
    const pontuados = [];
    listaProdutosSpData.filter(p => p.ativo !== false).forEach(p => {
        const tp = tokensNomeParaSugestao(p.nome), conj = new Set(tp);
        if (!medidas.every(m => conj.has(m))) return;                    // medida diferente = outro produto
        const casadas = palavras.filter(w => conj.has(w) || (w.length >= 5 && tp.some(q => q.length >= 5 && (q.startsWith(w.slice(0, 5)) || w.startsWith(q.slice(0, 5)))))).length;
        const total = Math.max(palavras.length, 1);
        if (palavras.length && casadas / total < 0.6) return;
        if (!palavras.length && !medidas.length) return;
        pontuados.push({ p, nota: casadas / total - Math.abs(tp.length - alvo.length) * 0.01 });
    });
    return pontuados.sort((a, b) => b.nota - a.nota).slice(0, limite || 8).map(x => x.p);
}
function buscarSugestoesSpData(nomeItem) {
    const alvo = normalizarTextoBusca(nomeItem);
    // CAUSA RAIZ (item 451 desaparecendo da lista de associação): esta busca
    // só comparava contra p.nome — nunca contra p.codigo — mesmo o campo de
    // busca (renderBuscaAssociacaoSpData) anunciando "Buscar por nome ou
    // código...". Um produto SP Data cujo nome não contém o código digitado
    // (caso normal: nome é descritivo, código é numérico) nunca aparecia
    // quando buscado pelo código, qualquer que fosse o produto — não é uma
    // exceção do 451, é a regra geral de busca que ignorava código. Corrigido
    // de forma geral: busca por código (exato ou como trecho) além do nome.
    const alvoCodigo = String(nomeItem || '').trim();
    if (!alvo && !alvoCodigo) return [];
    // Produto inativado não entra como sugestão pra NOVA associação — mas
    // continua resolvendo normalmente onde já estiver associado (ver
    // renderAssociacaoSpDataWidget, que busca direto em listaProdutosSpData
    // sem passar por aqui).
    const disponiveis = listaProdutosSpData.filter(p => p.ativo !== false);
    const exatas = disponiveis.filter(p => (alvo && normalizarTextoBusca(p.nome) === alvo) || (alvoCodigo && String(p.codigo || '').trim() === alvoCodigo));
    if (exatas.length > 0) return exatas;
    const tokensAlvo = alvo ? alvo.split(/\s+/).filter(Boolean) : [];
    const estritas = disponiveis.filter(p => {
        const nomeProd = normalizarTextoBusca(p.nome);
        const bateNome = tokensAlvo.length > 0 && tokensAlvo.every(t => nomeProd.includes(t));
        const bateCodigo = alvoCodigo && String(p.codigo || '').trim().includes(alvoCodigo);
        return bateNome || bateCodigo;
    });
    if (estritas.length || /^\d+$/.test(alvoCodigo)) return estritas;
    try { return sugestoesSpDataAproximadas(nomeItem, 8); } catch (e) { return estritas; }   // 2.96.83
}

// Confirma (ou corrige) uma associação. Histórico append-only: uma correção
// nunca apaga a entrada anterior, só acrescenta uma nova e atualiza qual é
// a atual (spDataCodigo no nível raiz do doc).
// 2.96.53: antes de gravar uma associação SP Data escolhida por você, compara o nome do produto SP Data com o que a NF e a cotação dizem
// nos pontos que não podem trocar: com/sem agulha, calibre, concentração e volume. Se contradisser, avisa e pede confirmação (o app não se acostuma com erro). // leandromendonssa
function caracteristicasCriticasSpData(texto) {
    const t = normalizarTextoBusca(texto).toLowerCase();
    const num = x => String(parseFloat(String(x).replace(',', '.')));
    const r = { agulha: new Set(), calibre: new Set(), concentracao: new Set(), volume: new Set() };
    if (/\b(?:com|c)\s*[\/.]?\s*agulha/.test(t)) r.agulha.add('COM');
    if (/\b(?:sem|s)\s*[\/.]?\s*agulha/.test(t)) r.agulha.add('SEM');
    let m; const reCal = /\b(\d{2})\s*g\b/g; while ((m = reCal.exec(t))) { const n = +m[1]; if (n >= 13 && n <= 34) r.calibre.add(n + 'G'); }
    const reDim = /\b(\d{2})\s*x\s*(\d{1,2}(?:[.,]\d)?)\b/g; while ((m = reDim.exec(t))) r.calibre.add(m[1] + 'x' + num(m[2]));
    const reVol = /(\d+(?:[.,]\d+)?)\s*(ml|l)\b/g; while ((m = reVol.exec(t))) r.volume.add(num(m[1]) * (m[2] === 'l' ? 1000 : 1) + ' mL');
    const reCon = /(\d+(?:[.,]\d+)?)\s*(mg|mcg|ug|ui|meq|%)/g; while ((m = reCon.exec(t))) r.concentracao.add(num(m[1]) + ' ' + m[2].toUpperCase());
    return r;
}
function divergenciasCriticasSpData(textosRef, nomeSp) {
    const sp = caracteristicasCriticasSpData(nomeSp), refs = (textosRef || []).filter(Boolean).map(caracteristicasCriticasSpData), nomes = { agulha: 'Agulha', calibre: 'Calibre', concentracao: 'Concentração', volume: 'Volume' }, out = [];
    Object.keys(nomes).forEach(k => {
        const R = new Set(); refs.forEach(x => x[k].forEach(v => R.add(v)));
        if (!R.size || !sp[k].size) return;
        if (![...sp[k]].some(v => R.has(v))) out.push(`${nomes[k]}: NF/cotação ${[...R].join(' / ')} — SP Data ${[...sp[k]].join(' / ')}`);
    });
    return out;
}
function textosReferenciaAssociacaoSpData(codigoSmartCompras) {
    const textos = [];
    (listaCotacoes || []).forEach(c => (c.itens || []).forEach(i => { if (String(i.codProduto) === String(codigoSmartCompras)) textos.push(nomeItemCotacao(i)); }));
    if (typeof nfeInfoAtual !== 'undefined' && nfeInfoAtual && typeof itensXmlDetectados !== 'undefined') {
        itensXmlDetectados.forEach(it => { try { if (chaveDiretaSpData(it) === String(codigoSmartCompras)) textos.push(it.xProd); } catch (e) { } });
    }
    return textos;
}
async function confirmarAssociacaoSpData(codigoSmartCompras, spDataCodigo, opcoes) {
    opcoes = opcoes || {};
    if (!codigoSmartCompras || !spDataCodigo) return;
    // 2.96.53: aviso de contradição antes de gravar (só para escolhas feitas por você; as automáticas do ERP não passam por aqui)
    if (!opcoes.confirmado && !opcoes.origemAutomatica) {
        const prodSp = listaProdutosSpData.find(p => p.codigo === spDataCodigo);
        const jaEra = listaAssociacoesSpData.find(x => x.codigoSmartCompras === codigoSmartCompras);
        const div = (prodSp && !(jaEra && jaEra.spDataCodigo === spDataCodigo)) ? divergenciasCriticasSpData(textosReferenciaAssociacaoSpData(codigoSmartCompras).concat(opcoes.refTextos || []), prodSp.nome) : [];
        if (div.length) {
            showConfirmModal({
                title: 'Esse SP Data contradiz a NF/cotação',
                message: `${spDataCodigo} — ${prodSp.nome}\n\n${div.map(d => '• ' + d).join('\n')}\n\nSe associar assim, o app passa a tratar esse produto como o certo nas próximas entradas. Confirma?`,
                confirmText: 'Associar mesmo assim', confirmClass: 'warning',
                onConfirm: () => confirmarAssociacaoSpData(codigoSmartCompras, spDataCodigo, { ...opcoes, confirmado: true })
            });
            return false;
        }
    }
    const agora = new Date().toISOString();
    const existente = listaAssociacoesSpData.find(a => a.codigoSmartCompras === codigoSmartCompras);
    const jaEraEssa = existente && existente.spDataCodigo === spDataCodigo;
    const historico = existente ? [...(existente.historico || [])] : [];
    if (!jaEraEssa) historico.push({ spDataCodigo, confirmadoEm: agora, tipo: existente ? 'correcao' : (opcoes.origemAutomatica ? 'confirmacao_automatica_erp' : 'confirmacao') });

    try {
        await associacoesSpDataCollection.doc(codigoSmartCompras).set({
            codigoSmartCompras, spDataCodigo, confirmadoEm: agora, historico
        });
        if (!opcoes.silencioso) toast('✓ Associação confirmada.');
        if (centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
        if (nfeInfoAtual) renderAssociacaoCotacaoXml();
    } catch (e) {
        console.error('Erro ao confirmar associação SP Data:', e);
        if (!opcoes.silencioso) toast('✕ Erro ao associar. Tente novamente.');
    }
}

// --- Configuração dos textos padrão (persistida no Firestore, igual às
// outras personalizações do app — settingsDocRef já mescla qualquer campo
// novo automaticamente em appConfig, então não precisou mexer nesse listener). ---
let configTextosCarregados = false;
function toggleConfigTextos() {
    const body = document.getElementById('config-textos-body');
    const chevron = document.getElementById('config-chevron');
    const abrindo = body.style.display === 'none';
    body.style.display = abrindo ? 'block' : 'none';
    chevron.style.transform = abrindo ? 'rotate(180deg)' : 'rotate(0)';
    if (abrindo) { montarCamposModelosAuditoria(); preencherCamposConfigTextos(); }
}
// 2.10.3: um campo de modelo por tipo de divergência, com a lista dos {campos} disponíveis e restaurar individual.
function montarCamposModelosAuditoria() {
    const el = document.getElementById('cfg-modelos'); if (!el || el.dataset.pronto) return;
    el.dataset.pronto = '1';
    const corpo = document.getElementById('config-textos-body'); if (corpo) corpo.onfocusout = () => salvarCamposConfigTextos(); // salva ao sair de cada campo
    el.innerHTML = Object.entries(TIPOS_DIVERGENCIA_AUDITORIA).map(([tipo, def]) => {
        const campos = def.campos.map(c => '{' + c.key + '}').join(' ');
        const extra = tipo === 'avariado' ? ' {data} {fornecedor} {pedido} {nf}' : (tipo === 'valor_diferente' ? ' {diferencaUnitaria} {diferencaTotal} {sentidoDiferenca} {totalCotado} {totalFaturado} (calculados) · [[ trecho ]] só aparece se todos os campos dentro dele existirem' : '');
        return `<div class="campo"><label>${def.label}</label><textarea id="cfg-modelo_${tipo}" class="form-field" rows="3"></textarea>
            <div style="color:var(--text-light);font-size:11px;margin-top:2px;">Campos: ${campos}${extra} · <a onclick="restaurarModeloAuditoria('${tipo}')" style="cursor:pointer;text-decoration:underline;">restaurar este modelo</a></div></div>`;
    }).join('');
}
function restaurarModeloAuditoria(tipo) {
    const el = document.getElementById('cfg-modelo_' + tipo); if (!el) return;
    el.value = AUDITORIA_TEXTOS_DEFAULT['modelo_' + tipo] || '';
    salvarCamposConfigTextos();
    toast('✓ Modelo restaurado.');
}
function preencherCamposConfigTextos() {
    configTextosCarregados = true;
    Object.keys(appConfig.auditoriaTextos).forEach(key => {
        const el = document.getElementById('cfg-' + key);
        if (el) el.value = appConfig.auditoriaTextos[key];
    });
}
function salvarCamposConfigTextos() {
    // CAUSA RAIZ DO BUG (item 7): esta função lia os campos cfg-* às cegas,
    // mesmo quando o painel "Configurar Textos Padrão" nunca tinha sido
    // aberto — nesse caso os <textarea>/<input> continuam vazios (nunca
    // populados por preencherCamposConfigTextos), e a leitura sobrescrevia o
    // texto padrão de verdade com string vazia toda vez que "Gerar
    // Auditoria" rodava. Só "Restaurar Padrão" resolvia porque ele é quem
    // populava os campos pela primeira vez. Agora só lê do DOM se o painel
    // já foi aberto/preenchido nesta sessão.
    if (!configTextosCarregados) return;
    const novo = { ...appConfig.auditoriaTextos };
    Object.keys(novo).forEach(key => {
        const el = document.getElementById('cfg-' + key);
        if (el) novo[key] = el.value;
    });
    appConfig.auditoriaTextos = novo;
    settingsDocRef.set({ auditoriaTextos: novo }, { merge: true }).catch(e => console.error('Erro ao salvar textos da auditoria:', e));
}
function restaurarTextosPadrao() {
    appConfig.auditoriaTextos = { ...AUDITORIA_TEXTOS_DEFAULT };
    settingsDocRef.set({ auditoriaTextos: appConfig.auditoriaTextos }, { merge: true }).catch(e => console.error('Erro ao restaurar textos:', e));
    preencherCamposConfigTextos();
    toast('✓ Textos restaurados ao padrão.');
}

// --- Geração de texto — determinística, sem IA, baseada nos campos
// preenchidos e no tipo de cada divergência. ---
// Linha natural por MATERIAL (não mais por ocorrência inteira) — cada tipo
// define sua própria frase, seguindo o padrão pedido: sem aspas, sem
// parênteses artificiais, como uma mensagem real de trabalho.
// 2.10.3: os textos agora vêm de MODELOS editáveis (Configurar Textos Padrão → Modelos por tipo de divergência).
// {campo} = valor do campo (vazio vira "?"); [[ trecho ]] = só aparece se TODOS os {campos} dentro dele estiverem preenchidos (pode aninhar);
// \n = linha em branco. Nomes de produto/fornecedor saem em MAIÚSCULAS, como antes.
const CAMPOS_MAIUSCULOS_MODELO = ['produto', 'produtoPedido', 'produtoFaturado', 'fornecedorNome', 'condicaoCotada', 'condicaoCobrada'];
// 2.25.3: "Valor diferente do pedido" calcula sozinho a diferença unitária e a total (faturado − cotado) a partir de quantidade e valores unitários.
function numeroDeTextoBR(s) {
    let t = String(s == null ? '' : s).replace(/[^\d,.\-]/g, ''); if (!/\d/.test(t)) return null;
    t = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;   // "1.234,56" → 1234.56 · "0.70" (já com ponto decimal) fica como está
    const n = parseFloat(t); return isNaN(n) ? null : n;
}
function moedaAud(n) { return 'R$ ' + (+Math.abs(n).toFixed(4)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }); }
function diferencaValoresAud(c) {
    c = c || {};
    const q = numeroDeTextoBR(c.quantidade), vc = numeroDeTextoBR(c.valorCotado), vf = numeroDeTextoBR(c.valorFaturado);
    if (vc == null || vf == null || Math.abs(vf - vc) < 0.00005) return null;
    const dU = vf - vc, sentido = dU > 0 ? 'a mais' : 'a menos', r = { unitaria: moedaAud(dU), sentido, dU };
    if (q != null && q > 0) { r.total = moedaAud(Math.round((vf * q - vc * q) * 100) / 100); r.totalCotado = moedaAud(vc * q); r.totalFaturado = moedaAud(vf * q); }
    return r;
}
function aplicarModeloAuditoria(tpl, campos, ctx) {
    const vals = Object.assign({}, campos || {}, ctx || {});
    if (vals.valorCotado != null && vals.valorFaturado != null && vals.diferencaUnitaria == null) {
        const df = diferencaValoresAud(vals);
        if (df) { vals.diferencaUnitaria = df.unitaria; vals.sentidoDiferenca = df.sentido; if (df.total) { vals.diferencaTotal = df.total; vals.totalCotado = df.totalCotado; vals.totalFaturado = df.totalFaturado; } }
    }
    if (vals.quantidadeNf != null && vals.quantidadeFisica != null && vals.diferencaQuantidade == null) {
        const a = numeroDeTextoBR(vals.quantidadeNf), b = numeroDeTextoBR(vals.quantidadeFisica);
        if (a != null && b != null && Math.abs(a - b) > 1e-9) { vals.diferencaQuantidade = String(parseFloat(Math.abs(b - a).toFixed(4))).replace('.', ','); vals.sentidoQuantidade = b > a ? 'a mais' : 'a menos'; }
    }
    const valor = k => {
        let v = vals[k]; v = (v == null ? '' : String(v)).trim();
        return v && CAMPOS_MAIUSCULOS_MODELO.includes(k) ? upAud(v) : v;
    };
    let t = String(tpl == null ? '' : tpl).replace(/\\n/g, '\n');
    const reOpc = /\[\[([^\[\]]*)\]\]/;
    let guard = 0;
    while (reOpc.test(t) && guard++ < 50) {
        t = t.replace(reOpc, (_, inner) => {
            const ks = [...inner.matchAll(/\{(\w+)\}/g)].map(x => x[1]);
            return ks.every(k => valor(k)) ? inner : '';
        });
    }
    return t.replace(/\{(\w+)\}/g, (_, k) => valor(k) || '?').replace(/[ \t]+\n/g, '\n').trim();
}
const MODELO_VALOR_ANTIGO = '{produto}, quantidade {quantidade}: cotado a {valorCotado}, faturado a {valorFaturado}.';
function modeloDoTipo(tipo) {
    const t = (appConfig.auditoriaTextos || {})['modelo_' + tipo];
    if (tipo === 'valor_diferente' && t && String(t).trim() === MODELO_VALOR_ANTIGO) return AUDITORIA_TEXTOS_DEFAULT.modelo_valor_diferente;   // quem nunca mexeu no modelo recebe o novo (com as diferenças)
    return (t && String(t).trim()) ? t : (AUDITORIA_TEXTOS_DEFAULT['modelo_' + tipo] || '');
}
function linhaMaterial(tipo, m) {
    const tpl = modeloDoTipo(tipo);
    return tpl ? aplicarModeloAuditoria(tpl, m, {}) : '';
}

// Avaria gera um PARÁGRAFO PRÓPRIO por material (não uma linha de lista).
function paragrafoAvaria(m, ctx) {
    const campos = Object.assign({}, m, { unidade: m.unidade || 'unidades', tipoDano: m.tipoDano || 'avariadas' });
    const c = { data: ctx.data ? formatarDataBRSimples(ctx.data) : '[DATA]', fornecedor: ctx.fornecedor || '[FORNECEDOR]', pedido: ctx.pedido || '[PEDIDO]', nf: ctx.nf || '[NF]' };
    return aplicarModeloAuditoria(modeloDoTipo('avariado'), campos, c);
}

function contextoAuditoriaAtual() {
    return {
        fornecedor: upAud(document.getElementById('aud-fornecedor').value),
        nf: document.getElementById('aud-nf').value.trim(),
        pedido: document.getElementById('aud-pedido').value.trim(),
        data: document.getElementById('aud-data').value
    };
}

// FORNECEDOR — N.F. — PEDIDO: primeira linha da mensagem, sempre em negrito
// (item 9/17) — a NF aparece mesmo sem cotação/pedido preenchido.
function gerarCabecalhoAuditoria() {
    const ctx = contextoAuditoriaAtual();
    const partes = [ctx.fornecedor, ctx.nf ? `N.F. ${ctx.nf}` : '', ctx.pedido ? `Pedido ${ctx.pedido}` : ''].filter(Boolean);
    return partes.join(' — ');
}

// Corpo da mensagem (usada tanto pra salvar como anotação quanto pra
// compartilhar) — os tipos "normais" viram linhas por material, avaria vira
// parágrafos próprios, cada um separado por linha em branco.
function gerarCorpoAuditoria() {
    const ctx = contextoAuditoriaAtual();
    const blocos = [];
    divergenciasAuditoria.filter(d => d.tipo).forEach(d => {
        const def = TIPOS_DIVERGENCIA_AUDITORIA[d.tipo];
        if (!def) return;
        if (!def.multiMaterial) {
            const texto = textoOcorrenciaUnica(d.tipo, d.campos);
            if (texto) blocos.push(texto);
            return;
        }
        (d.materiais || []).forEach(m => {
            if (d.tipo === 'avariado') { blocos.push(paragrafoAvaria(m.campos, ctx)); return; }
            // 2.96.6: cotação pendente sem nfRef usa o NF do cabeçalho — vale preencher só o cabeçalho
            const campos = d.tipo === 'cotacao_pendente' ? completarNfRefMaterialCotacao(m.campos) : m.campos;
            const linha = linhaMaterial(d.tipo, campos);
            if (linha) blocos.push(linha);
        });
        if (d.observacao) blocos.push(d.observacao);
    });
    return blocos;
}

function gerarAnotacaoOuWhatsappAuditoria() {
    const blocos = gerarCorpoAuditoria();
    const obsGeral = document.getElementById('aud-obs-geral').value.trim();
    let texto = gerarCabecalhoAuditoria() + '\n\n' + blocos.join('\n\n');
    if (obsGeral) texto += (blocos.length ? '\n\n' : '') + obsGeral;
    return texto.trim();
}
function gerarEmailAuditoria() {
    const t = appConfig.auditoriaTextos;
    const destinatario = document.getElementById('aud-destinatario').value.trim() || (t.destinatario || '').trim();
    const ctx = contextoAuditoriaAtual();
    const obsGeral = document.getElementById('aud-obs-geral').value.trim();

    // Reaproveita exatamente os mesmos blocos de texto da mensagem/anotação
    // (gerarCorpoAuditoria) — antes o e-mail tinha sua própria lógica de
    // agrupamento por tipo, duplicando praticamente o mesmo conteúdo com uma
    // formatação diferente. Agora o e-mail é: saudação + os mesmos blocos +
    // anexo de fotos (se houver avaria) + fechamento.
    // sem destinatário, a saudação sai sem nome ("boa tarde!" em vez de ", boa tarde!")
    const saud = destinatario ? t.saudacao : t.saudacao.replace(/\{DESTINATARIO\}[,\s]*/g, '').replace(/^\s*[a-zà-ú]/, c => c.toUpperCase());
    let partes = [saud.replace(/{DESTINATARIO}/g, destinatario).replace(/{FORNECEDOR}/g, ctx.fornecedor || '[FORNECEDOR]').replace(/{NF}/g, ctx.nf || '[NF]').replace(/{PEDIDO}/g, ctx.pedido || '[PEDIDO]')];
    if (obsGeral) partes.push(obsGeral);

    partes.push(...gerarCorpoAuditoria());

    const temAvaria = divergenciasAuditoria.some(d => d.tipo === 'avariado' && (d.materiais || []).length > 0);
    if (temAvaria) partes.push(t.fotosAnexo);
    partes.push(t.fechamento);
    return partes.join('\n\n');
}

// Constrói o HTML exibido nos blocos editáveis — primeira linha (cabeçalho
// FORNECEDOR — N.F. — PEDIDO) sempre em negrito de verdade via <strong>,
// resto do texto normal. white-space:pre-wrap (CSS já existente) preserva as
// quebras de linha do restante mesmo sem <br>.
function montarHtmlComPrimeiraLinhaNegrito(texto) {
    const [primeiraLinha, ...resto] = texto.split('\n\n');
    const restoTexto = resto.join('\n\n');
    return `<strong>${primeiraLinha.replace(/</g, '&lt;')}</strong>${restoTexto ? '\n\n' + restoTexto.replace(/</g, '&lt;') : ''}`;
}
// Mesma lógica, mas gerando blocos <p> com <br> (formato usado dentro da
// anotação no editor de texto rico, que não tem white-space:pre-wrap) — a
// primeira linha também vem em <strong>, igual ao bloco exibido na tela.
function textoParaBlocoHtmlAnotacao(textoPlano) {
    const blocos = textoPlano.split('\n\n');
    return blocos.map((bloco, i) => {
        const linhasHtml = bloco.split('\n').map(l => l.replace(/</g, '&lt;')).join('<br>');
        return i === 0 ? `<p><strong>${linhasHtml}</strong></p>` : `<p>${linhasHtml}</p>`;
    }).join('');
}

function gerarSaidasAuditoria() {
    const temFornecedor = document.getElementById('aud-fornecedor').value.trim();
    const temObsGeral = document.getElementById('aud-obs-geral').value.trim();
    const temDivergencias = divergenciasAuditoria.some(d => d.tipo);
    // Observação livre vinculada ao pedido (sem nenhuma divergência
    // estruturada) não precisa de Fornecedor pra fazer sentido — mas uma
    // divergência estruturada continua exigindo, já que fornecedor é
    // identificação da ocorrência.
    if (!temFornecedor && !temObsGeral) { toast('✕ Preencha ao menos o Fornecedor, ou registre uma observação livre.'); return; }
    if (temDivergencias && !temFornecedor) { toast('✕ Preencha o Fornecedor pra registrar uma divergência.'); return; }
    // Lote e validade são obrigatórios pra avaria (item 15) — a saída padrão
    // depende diretamente desses dois dados pra fazer sentido como mensagem.
    const avariaSemLoteOuValidade = divergenciasAuditoria.some(d => d.tipo === 'avariado' &&
        (d.materiais || []).some(m => !m.campos.lote || !m.campos.validade));
    if (avariaSemLoteOuValidade) { toast('✕ Preencha Lote e Validade em todos os materiais avariados.'); return; }
    salvarCamposConfigTextos();
    auditoriaTextoEnviado = false; auditoriaUltimaSalva = null;   // texto novo: ainda não foi enviado
    document.getElementById('output-mensagem').innerHTML = montarHtmlComPrimeiraLinhaNegrito(gerarAnotacaoOuWhatsappAuditoria());
    document.getElementById('output-email').innerHTML = gerarEmailAuditoria().replace(/</g, '&lt;');
    document.getElementById('card-resultado-auditoria').style.display = 'block';
    document.getElementById('card-resultado-auditoria').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('✓ Textos gerados!');
}
function mostrarSaidaAuditoria(qual, btnEl) {
    saidaAuditoriaAtiva = qual;
    document.querySelectorAll('#card-resultado-auditoria .output-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('#card-resultado-auditoria .output-block').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    document.getElementById('output-' + qual).classList.add('active');
}
// Sempre lê o conteúdo AO VIVO do bloco editável (innerText), nunca uma
// string regenerada — o usuário pode ter revisado/editado o texto depois de
// gerado (item 8), e essa edição precisa ser respeitada em copiar, salvar e
// compartilhar.
function textoAtualSaidaAuditoria() {
    return document.getElementById('output-' + saidaAuditoriaAtiva).innerText.trim();
}
// 2.96.37: depois de copiar/compartilhar, a auditoria vira "relatada": se já foi salva, marca agora; se ainda não, nasce relatada ao salvar.
async function marcarAuditoriaEnviada() {
    auditoriaTextoEnviado = true;
    const u = auditoriaUltimaSalva; if (!u) return;
    auditoriaUltimaSalva = null;
    const chaves = []; for (let i = 0; i < u.n; i++) chaves.push(`${u.id}~${u.o}-${i}`);
    if (chaves.length && typeof dvcMarcarRelatadas === 'function') await dvcMarcarRelatadas(chaves);
}
async function copiarSaidaAuditoriaAtual() {
    await navigator.clipboard.writeText(textoAtualSaidaAuditoria());
    toast('✓ Copiado!');
    marcarAuditoriaEnviada();
}
// Compartilhar usa o mecanismo nativo do dispositivo (WhatsApp, Mensagens,
// e-mail etc — o usuário escolhe), no lugar da antiga saída "WhatsApp"
// separada, que tinha exatamente o mesmo conteúdo da anotação.
async function compartilharSaidaAuditoriaAtual() {
    const texto = textoAtualSaidaAuditoria();
    if (!texto) return toast('Nada para compartilhar.');
    if (navigator.share) {
        try { await navigator.share({ text: texto }); marcarAuditoriaEnviada(); }
        catch (e) { /* usuário cancelou o share sheet — não é erro */ }
    } else {
        await navigator.clipboard.writeText(texto);
        toast('✓ Copiado! Cole onde quiser compartilhar.');
        marcarAuditoriaEnviada();
    }
}

// --- Salvar: cria a anotação automaticamente, com os dados estruturados da
// auditoria preservados junto (não só o texto final), pra permitir filtros e
// relatórios no futuro sem redigitação. Não mexe em salvarAnotacaoAtual(). ---
async function salvarAuditoriaComoAnotacao() {
    const pedido = document.getElementById('aud-pedido').value.trim();
    const nfCampo = document.getElementById('aud-nf').value.trim();
    const fornecedor = upAud(document.getElementById('aud-fornecedor').value);
    const dataAud = document.getElementById('aud-data').value;
    const observacaoGeral = document.getElementById('aud-obs-geral').value.trim();

    // CORREÇÃO ESTRUTURAL 1: antes só salvava d.campos, que pra tipos
    // multiMaterial fica vazio (produto/quantidade moraram em d.materiais[]
    // desde que passou a suportar vários materiais por ocorrência) — os
    // dados estruturados da auditoria ficavam incompletos, só existindo de
    // verdade no texto gerado. Agora salva materiais[] de verdade.
    const divergenciasAtuais = divergenciasAuditoria.filter(d => d.tipo).map(d => {
        const def = TIPOS_DIVERGENCIA_AUDITORIA[d.tipo];
        // Toda divergência nasce com status "pendente" e uma primeira entrada
        // de histórico ("identificação") — sem isso, a mudança de status
        // depois não tinha o que "reabrir": faltava o fato original.
        const statusEHistorico = {
            status: 'pendente',
            relatado: !!auditoriaTextoEnviado, // 2.96.37: se o texto já foi copiado/compartilhado, nasce relatada; senão continua "gerada" até relatar
            historico: [{ tipo: 'identificacao', data: dataAud || dataLocalISO(), observacao: '' }, ...(auditoriaTextoEnviado ? [{ tipo: 'relato', data: dataLocalISO(), observacao: 'Texto copiado/compartilhado' }] : [])]
        };
        if (def && def.multiMaterial) {
            return { tipo: d.tipo, materiais: (d.materiais || []).map(m => {
                const campos = { ...m.campos, ...(m.ref ? { codProduto: m.ref } : {}) };
                // 2.96.6: cotação pendente sem nfRef grava o NF do cabeçalho — o resumo de pendências passa a mostrar a NF
                return d.tipo === 'cotacao_pendente' ? completarNfRefMaterialCotacao(campos) : campos;
            }), observacao: d.observacao || '', ...statusEHistorico };
        }
        return { tipo: d.tipo, campos: { ...d.campos }, ...statusEHistorico };
    });

    if (divergenciasAtuais.length === 0 && !observacaoGeral) {
        return toast('Adicione ao menos uma divergência ou observação antes de salvar.');
    }

    // CORREÇÃO ESTRUTURAL 2: liga a ocorrência ao fornecedor por CNPJ (não só
    // por nome) quando o pedido tem cotação e o fornecedor digitado bate com
    // um dos fornecedores dela — mesma checagem já usada pra filtrar o
    // datalist de produtos, reaproveitada aqui.
    const nomeFornecedorDigitado = upAud(document.getElementById('aud-fornecedor').value.trim());
    const fornMatch = cotacaoEncontradaAuditoria ? (cotacaoEncontradaAuditoria.fornecedores || []).find(f =>
        upAud(f.razaoSocial) === nomeFornecedorDigitado || upAud(nomeExibicaoFornecedor(f.razaoSocial)) === nomeFornecedorDigitado
    ) : null;
    const fornecedorCnpj = fornMatch ? fornMatch.cnpj : '';

    const agora = new Date().toISOString();
    // 2.22.6: o Firestore recusa campos undefined (ex.: quantidade em branco); a cópia JSON tira esses campos antes de gravar
    const novaOcorrencia = JSON.parse(JSON.stringify({ notaFiscal: nfCampo, fornecedor, fornecedorCnpj, data: dataAud, observacaoGeral, divergencias: divergenciasAtuais, criadoEm: agora }));

    // Lê o texto JÁ REVISADO no bloco "Mensagem" (o usuário pode ter editado
    // ou formatado depois de gerar, item 8) em vez de regenerar do zero —
    // respeita qualquer ajuste manual feito antes de salvar. Só recorre a
    // gerarAnotacaoOuWhatsappAuditoria() como fallback se por algum motivo o
    // bloco ainda não foi gerado.
    const elMensagem = document.getElementById('output-mensagem');
    const conteudoTexto = (elMensagem && elMensagem.innerText.trim()) ? elMensagem.innerText.trim() : gerarAnotacaoOuWhatsappAuditoria();
    const blocoHTML = textoParaBlocoHtmlAnotacao(conteudoTexto);

    // Upsert por pedido: se já existe uma anotação pra esse mesmo pedido —
    // seja uma auditoria anterior OU a anotação "resumo vivo" criada
    // automaticamente na importação da cotação (tipo:'cotacao') — a nova
    // ocorrência é ANEXADA ao conteúdo existente (sem apagar nada, inclusive
    // o cabeçalho da cotação ou edições manuais) em vez de criar uma anotação
    // nova. O pedido vira um documento vivo só, sem fragmentar em várias
    // páginas pra cada NF/fornecedor conferido nem duplicar a anotação que a
    // cotação já criou.
    // Auditorias sem pedido preenchido continuam criando uma anotação nova
    // por vez (não há chave de agrupamento confiável nesse caso).
    const existente = pedido ? listaAnotacoes.find(a => a.pedido === pedido) : null;

    try {
        if (existente) {
            // 2.17.0: mesmo fornecedor e mesma NF já registrados nesta anotação → acrescenta só as ocorrências, sem repetir o cabeçalho
            // (fornecedor — NF — pedido) nem a linha separadora. Outro fornecedor ou outra NF continua com cabeçalho próprio.
            const chaveForn = x => normalizarCnpj(x.fornecedorCnpj || '') || upAud(x.fornecedor || '');
            const nfsDe = x => String(x.notaFiscal || '').split(',').map(t => t.trim()).filter(Boolean);
            const jaTemCabecalho = (existente.ocorrencias || []).some(o => chaveForn(o) && chaveForn(o) === chaveForn(novaOcorrencia) && nfsDe(novaOcorrencia).every(n => nfsDe(o).includes(n)));
            const cab = gerarCabecalhoAuditoria();
            let blocoNovo = blocoHTML;
            let separador = '<p>&nbsp;</p><hr>';
            if (jaTemCabecalho && cab && conteudoTexto.startsWith(cab)) {
                const restoTxt = conteudoTexto.slice(cab.length).trim();
                if (restoTxt) { blocoNovo = textoParaBlocoHtmlAnotacao(restoTxt).replace(/^<p><strong>(.*?)<\/strong><\/p>/, '<p>$1</p>'); separador = ''; }
            }
            const conteudoAtualizado = (existente.conteudo || '') + separador + blocoNovo;
            const ocorrencias = [...(existente.ocorrencias || []), novaOcorrencia];
            auditoriaUltimaSalva = { id: existente.id, o: ocorrencias.length - 1, n: divergenciasAtuais.length };
            await anotacoesTextoCollection.doc(existente.id).update({
                conteudo: conteudoAtualizado,
                ocorrencias,
                // BUG CORRIGIDO: "nfCampo || existente.notaFiscal" virava
                // undefined quando os DOIS eram vazios/ausentes — exatamente
                // o caso de uma anotação criada automaticamente pela cotação
                // (que nunca teve notaFiscal/fornecedor) recebendo uma
                // auditoria com NF em branco. Firestore rejeita undefined
                // com invalid-argument. Agora sempre cai numa string vazia.
                notaFiscal: nfCampo || existente.notaFiscal || '',
                fornecedor: fornecedor || existente.fornecedor || '',
                atualizadoEm: agora
            });
            toast(`✓ Ocorrência adicionada à auditoria do pedido ${pedido}!`);
        } else {
            const titulo = pedido || (nfCampo ? `NF ${nfCampo}` : 'Auditoria');
            const dados = {
                titulo,
                conteudo: blocoHTML,
                tipo: 'auditoria',
                pedido,
                notaFiscal: nfCampo,
                fornecedor,
                data: dataAud,
                observacaoGeral,
                ocorrencias: [novaOcorrencia],
                atualizadoEm: agora,
                criadoEm: agora
            };
            const refNova = await anotacoesTextoCollection.add(dados);
            auditoriaUltimaSalva = { id: refNova.id, o: 0, n: divergenciasAtuais.length };
            toast('✓ Auditoria salva como anotação!');
        }
        // Limpa só o FORMULÁRIO (pronto pra registrar a próxima ocorrência),
        // mas mantém o card de resultado visível e editável — salvar não deve
        // encerrar a chance de revisar/formatar/compartilhar o e-mail ou a
        // mensagem que acabaram de ser gerados (item 8).
        finalizarAposSalvarAuditoria();
    } catch (e) {
        console.error('Erro ao salvar auditoria:', e);
        toast('✕ Erro ao salvar. Tente novamente.');
    }
}

// ===================================================================
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/16-spdata-textos.js'] = '2.96.83';
// leandromendonssa
