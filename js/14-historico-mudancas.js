// 14-historico-mudancas.js — Histórico de mudanças do aplicativo
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// --- CONFIGURAÇÕES → HISTÓRICO DE MUDANÇAS DO APLICATIVO ---
// (2.96.18: as entradas antigas saíram do código e vivem no Firestore, coleção 'historicoVersoes',
// doc id = número da versão. Este arquivo guarda só a entrada atual — ela é o que o popup de novidades,
// o selo de versão do atualizador e o backup usam — mais o mapa arquivo → última versão, que a
// conferência de arquivos (js/43) usa. A tela de Histórico lê do Firestore, 20 por vez.)
// ===================================================================
// leandromendonssa
// Registro funcional/documental do desenvolvimento — não é versionamento
// técnico nem log automático de código. Cada atualização futura só precisa
// acrescentar a entrada nova neste array (com "o que mudou" + "o que testar");
// na primeira abertura da versão nova, o app grava a própria entrada no
// Firestore sozinho, se ela ainda não estiver lá. A entrada mais recente é
// sempre a fase atual, destacada na tela.
// leandromendonssa
const HISTORICO_FASES = [
    {
        numero: '2.96.29', nome: 'Correção de versão presa no cache; nome do arquivo na DANFE; importar XML pelo +; atualizador acompanha a publicação', status: 'atual', data: '12/12/2026 às 07:00',
        novidades: ['Entrada de NF: o botão "Associar à cotação" (ou "Corrigir cotação") voltou para dentro da seção "Cotação e SP Data" do item, logo abaixo do que está associado, em vez de ficar lá embaixo em "Ações".', 'Quando o item tem nome oficial, a descrição original que veio do SmartCompras agora aparece escrita ("Descrição original no SmartCompras"), no item associado e na lista para escolher.', 'Cotações: o cartão de importar XML saiu do topo e virou uma caixa recolhida no fim da tela ("Importar cotação por XML").', 'Histórico de mudanças: se o Firebase não liberar a coleção, as versões até a 2.96.17 aparecem do mesmo jeito, lidas de dentro do app.', 'Ajustes do desenvolvedor: "Histórico SmartCompras" virou "Favoritos do SmartCompras", com um cartão para o Histórico de pedidos e outro para os Novos finalizados; a opção de favorito com ícone foi tirada.', 'Testes automáticos: corrigidos os 6 erros da última rodada.'],
        implementado: ['sw.js: arquivos JS/CSS passam a vir pela rede primeiro — era a causa de correções com o mesmo número de versão não chegarem ao iPhone (cache preso); js/49: modal do DANFE ganhou a escolha "Apelido + número / Só NF"; js/73: caixa "Enviar também os arquivos IGUAIS" na conferência do zip (força o commit mesmo sem diferença); ',
 'Cotações: o botão "+" agora abre "Escolher arquivo XML" ou "Colar XML" (folha na tela, sem rolar a lista); o teste de importar não troca mais de tela nem avisa "Cole o XML"; ',
 'js/73: Recarregar o app mais leve (pede o service worker novo, espera até 4 s e recarrega uma vez, sem buscar dezenas de arquivos — evitava derrubar o login); o último commit enviado fica acompanhado ao vivo ("Publicação: Publicando… / No ar ✓") na tela e continua assim ao sair e voltar (30 min); ',
 'js/49: DANFE — nota que enche a página (linhas passando de 272 mm) agora abre uma página só para os dados adicionais, em vez de invadir o rodapé; ','js/10: assocHTML separado de acaoHTML (o botão de associar vai para a seção da cotação); descricaoOriginalScTexto/HTML mostram a descrição do SmartCompras quando o nome oficial a esconde, no item e na lista de escolha.', 'js/14: histCarregarLocal lê o HISTORICO_LEGADO (js/74) quando o Firestore nega a leitura; aviso explica o que falta liberar.', 'js/49: window.danfeModeloAbrir exposto (os testes do modal de modelo da DANFE não o enxergavam).', 'js/70: leitura das folhas de estilo agora trata cada folha em separado (a folha de ícones de outro domínio parava a leitura antes do style.css); teste do recarregar confere os arquivos da própria versão; pílula de observação e nome com apelido não dependem mais dos dados do aparelho; teste das páginas de ícone removido.', 'index.html: tela e menu de Favoritos do SmartCompras refeitos; caixa recolhida de importar cotação; link do style.css que estava preso em ?v=2.80.3 agora acompanha a versão.', 'style.css e sw.js: versão; estilo da seção de associação e da descrição original.', 'js/59: só o número de versão (estava 2.97.0, fora da sequência).'],
        arquivos: ['index.html', 'style.css', 'sw.js', 'js/14-historico-mudancas.js', 'js/49-danfe.js', 'js/70-testes-automaticos.js', 'js/74-historico-legado.js'],
        mudou: ['Entrada de NF (seção Cotação e SP Data), tela de Cotações (importar XML), Histórico de mudanças, Ajustes do desenvolvedor e Testes automáticos. Nada muda no que é salvo.'],
        testar: ['Entrada de NF com um XML: abrir um item e ver o botão "Associar à cotação" dentro de "Cotação e SP Data"; associar e conferir a linha "Descrição original no SmartCompras" quando o item tem nome oficial.', 'Cotações: a caixa "Importar cotação por XML" fica recolhida no fim da lista; abrir, arrastar ou colar um XML.', 'Histórico de mudanças: mostra as versões antigas mesmo sem liberar o Firebase.', 'Ajustes do desenvolvedor > Favoritos do SmartCompras.', 'Testes automáticos: devem passar todos.']
    },
];

// Mapa arquivo → última versão que o citou (gerado a partir do histórico completo até a 2.96.17,
// mais os arquivos desta versão). A conferência de arquivos (js/43) usa este mapa: sem ele, com só
// a entrada atual no código, os arquivos de versões antigas perderiam a versão esperada.
// Ao fazer uma versão nova, acrescente aqui cada arquivo da entrada nova com a versão nova.
const HISTORICO_ARQUIVOS = {
    'index.html': '2.96.29',
    'style.css': '2.96.29',
    'js/14-historico-mudancas.js': '2.96.29',
    'js/23-conferencia-automatica.js': '2.96.24',
    'js/70-testes-automaticos.js': '2.96.29',
    'atualizar.html': '2.96.16',
    'js/73-atualizar-zip.js': '2.96.28',
    'js/10-entrada-nf-xml.js': '2.96.28',
    'js/11-central-pedido.js': '2.96.24',
    'js/33-verificacoes-entrada.js': '2.96.14',
    'js/47-resumo-pendencias.js': '2.96.10',
    'js/48-inicio-lote.js': '2.96.10',
    'js/04-relatorios-base.js': '2.96.9',
    'js/55-hub-relatorios.js': '2.96.9',
    'js/12-recurso-lote-rastro.js': '2.96.8',
    'js/26-equipamentos.js': '2.96.7',
    'js/72-buscar-xml-chave.js': '2.96.7',
    'js/13-relatorios-divergencias.js': '2.96.25',
    'js/16-spdata-textos.js': '2.96.23',
    'js/49-danfe.js': '2.96.29',
    'js/59-historico-smartcompras.js': '2.96.28',
    'favorito-cotacao.html': '2.95.2',
    'favorito-historico.html': '2.95.2',
    'icones/fav-cotacao.svg': '2.95.2',
    'icones/fav-historico.svg': '2.95.2',
    'js/60-novos-finalizados.js': '2.95.2',
    'js/24-novidades-versao.js': '2.95.1',
    'js/01-nucleo-config-estado.js': '2.96.26',
    'js/62-linguagem.js': '2.92.1',
    'js/40-agenda-trabalho.js': '2.92.0',
    'js/41-notificacoes-push.js': '2.92.0',
    'js/05-listeners-dados.js': '2.96.23',
    'js/43-verificar-arquivos.js': '2.96.18',
    'importar.html': '2.90.0',
    'js/61-cotacao-leve.js': '2.90.0',
    'js/09-anotacoes.js': '2.88.0',
    'js/30-navegacao.js': '2.88.0',
    'js/58-assistente-associacoes.js': '2.88.0',
    'js/17-historico-controle-nfs.js': '2.96.25',
    'js/20-editor-nf.js': '2.96.25',
    'js/32-auditoria-retroativa.js': '2.80.3',
    'js/31-ajuda.js': '2.96.21',
    'js/18-erp-fornecedores-spdata.js': '2.80.0',
    'js/19-erp-reconciliacao.js': '2.96.24',
    'js/67-saude-cadastros.js': '2.79.2',
    'js/65-notas-pendentes.js': '2.79.0',
    'js/08-fornecedores-logo.js': '2.77.0',
    'js/39-central-auditoria.js': '2.76.0',
    'js/71-divergencias-cards.js': '2.76.0',
    'js/06-exportar-pdf.js': '2.96.27',
    'js/28-transicoes-ios.js': '2.96.26',
    'js/69-unir-fornecedores.js': '2.73.30',
    'js/34-atencao.js': '2.73.28',
    'js/68-conflito-edicao.js': '2.73.22',
    'js/66-logos-fornecedores.js': '2.73.16',
    'js/36-visao-nf.js': '2.73.15',
    'js/07-login-conta-backup.js': '2.73.9',
    'novo-visual.css': '2.73.0',
    'js/64-novo-visual.js': '2.96.21',
    'js/03-dados-notas.js': '2.70.0',
    'js/29-busca-ajustes.js': '2.96.26',
    'js/63-modo-dev.js': '2.68.0',
    'style-vidro.css': '2.64.0',
    'js/45-exportar-cotacao.js': '2.61.0',
    'style-xp.css': '2.60.0',
    'js/61-lotes-antigos.js': '2.58.1',
    'lotes.html': '2.58.0',
    'js/60-instalacao-app.js': '2.57.4',
    'js/57-primeira-entrada.js': '2.55.12',
    'js/58-fila-cota.js': '2.55.12',
    'avisos/worker-avisos.js': '2.55.11',
    'js/44-catalogo-cache.js': '2.55.10',
    'js/46-uso-aparelhos.js': '2.54.0',
    'js/54-acoes-telas.js': '2.96.28',
    'js/02-layout-setup.js': '2.96.18',
    'js/37-assistente.js': '2.96.23',
    'js/22-vidro-liquido.js': '2.42.0',
    'js/53-nf-duplicada.js': '2.96.25',
    'js/52-danfe-fonte-propria.js': '2.31.0',
    'js/50-danfe-fontes.js': '2.27.0',
    'js/00-uso-firebase.js': '2.24.6',
    'js/38-dock-selecao.js': '2.24.0',
    'js/15-ganhadores-cotacoes.js': '2.23.0',
    'sw.js': '2.96.29',
    'js/74-historico-legado.js': '2.96.29',
};

// ===================================================================
// --- HISTÓRICO NO FIRESTORE (2.96.18) ---
// ===================================================================
// Ordem de exibição: do mais novo ao mais antigo. O número da versão não ordena certo como texto
// ("2.96.9" viria depois de "2.96.17"), e as fases antigas (número sem "2.") usam outra numeração —
// por isso cada doc guarda o campo numérico 'ordem'. Único por entrada: versão 2.x usa
// arqVerNum * 1000 + posição; fase antiga usa só a posição (fica sempre abaixo da 2.x).
function histVerNum(v) { const p = String(v || '0').split('.').map(n => parseInt(n, 10) || 0); return p[0] * 1e6 + (p[1] || 0) * 1e3 + (p[2] || 0); }
function histOrdem(fase, pos, total) {
    const ehV2 = String(fase.numero).startsWith('2.');
    return ehV2 ? histVerNum(fase.numero) * 1000 + (total - pos) : (total - pos);
}
// Doc que vai para o Firestore: os 8 campos da entrada + 'ordem'. O número vira texto (o doc id
// também é o número como texto); campos vazios nas entradas bem antigas são guardados como estão.
function histDocVersao(fase, pos, total) {
    const d = { numero: String(fase.numero), nome: fase.nome || '', data: fase.data || '', status: fase.status || 'concluida', ordem: histOrdem(fase, pos, total) };
    ['novidades', 'implementado', 'arquivos', 'mudou', 'testar'].forEach(c => { if (fase[c] !== undefined) d[c] = fase[c]; });
    if (fase.testarLinks !== undefined) d.testarLinks = fase.testarLinks;
    return d;
}
// Divide em lotes do tamanho do limite do Firestore (500 por lote).
function histLotes(lista, tamanho) { const out = []; for (let i = 0; i < lista.length; i += tamanho) out.push(lista.slice(i, i + tamanho)); return out; }
const HIST_VERSOES_COLECAO = 'historicoVersoes';
const HIST_PAGINA = 20;
const HIST_MIGRACAO_CHAVE = 'histVersoesMigracao'; // localStorage: versão cuja migração já rodou
function histVersoesRef() { try { if (typeof firestore === 'undefined') return null; return firestore.collection(HIST_VERSOES_COLECAO); } catch (e) { return null; } }
function histMigracaoFeita() { try { return localStorage.getItem(HIST_MIGRACAO_CHAVE) === '2.96.18'; } catch (e) { return false; } }
function histMarcarMigracao() { try { localStorage.setItem(HIST_MIGRACAO_CHAVE, '2.96.18'); } catch (e) { /* sem armazenamento: confere o marcador no Firebase */ } }
// Garante que a entrada da versão rodando existe no Firestore. É o caminho de gravação das
// próximas versões: nada por versão a fazer — o app grava a própria entrada sozinho na primeira
// abertura da versão nova, se ela ainda não estiver lá. Idempotente (mesmo doc id, mesmo conteúdo).
async function histRegistrarVersaoAtual() {
    try {
        const col = histVersoesRef(); if (!col) return false;
        const atual = HISTORICO_FASES[0]; if (!atual) return false;
        const ref = col.doc(String(atual.numero));
        const snap = await ref.get();
        if (!snap.exists) await ref.set(histDocVersao(atual, 0, 1));
        return true;
    } catch (e) { console.warn('Histórico: não consegui registrar a versão atual:', e && e.code); return false; }
}
// Migração de primeira abertura da 2.96.18: grava as 370 entradas antigas (js/74, só nesta versão)
// mais a atual, em lotes, com o doc id = número da versão — rodar de novo não duplica nada.
// Se o Firebase negar (falta liberar a coleção nas regras), não marca como feita e tenta de novo
// na próxima abertura; a tela de Histórico mostra o aviso com o que falta liberar.
async function histMigracaoVersoes() {
    if (histMigracaoFeita()) return true;
    try {
        const col = histVersoesRef(); if (!col) return false;
        if (typeof HISTORICO_LEGADO === 'undefined') { const ok = await histRegistrarVersaoAtual(); if (ok) histMarcarMigracao(); return ok; }
        let marcador = null;
        try { const m = await firestore.collection('config').doc('historicoVersoesMigracao').get(); marcador = m.exists ? m.data() : null; } catch (e) { /* sem o marcador, migra de novo: o doc id impede duplicar */ }
        if (marcador && marcador.total === HISTORICO_LEGADO.length + 1) { histMarcarMigracao(); return true; }
        const total = HISTORICO_LEGADO.length + 1;
        const todos = HISTORICO_LEGADO.map((f, i) => histDocVersao(f, i, total)).concat([histDocVersao(HISTORICO_FASES[0], 0, total)]);
        const lotes = histLotes(todos, 400);
        for (const lote of lotes) { const b = firestore.batch(); lote.forEach(d => b.set(col.doc(d.numero), d)); await b.commit(); }
        try { await firestore.collection('config').doc('historicoVersoesMigracao').set({ versao: '2.96.18', total: todos.length, em: new Date().toISOString() }, { merge: true }); } catch (e) { /* o marcador é só otimização */ }
        histMarcarMigracao(); return true;
    } catch (e) {
        if (e && e.code === 'permission-denied') { window.histVersoesSemPermissao = true; console.warn('Histórico: o Firebase negou a gravação. Falta liberar a coleção historicoVersoes nas regras do Firestore.'); }
        else console.warn('Histórico: migração falhou, tenta de novo na próxima abertura:', e && e.code);
        return false;
    }
}
// Dispara quando alguém loga (as regras pedem autenticação). Nada trava se falhar: a tela usa
// o que já está no Firestore, e a entrada atual sempre vem do código.
try { if (typeof firebase !== 'undefined' && firebase.auth) firebase.auth().onAuthStateChanged(function (u) { if (u) histMigracaoVersoes(); }); } catch (e) { /* sem Firebase: o histórico local continua valendo */ }

// --- TELA DE HISTÓRICO COM PAGINAÇÃO ---
// A entrada atual sempre vem do código (instantânea, mesmo offline); as antigas vêm do Firestore,
// 20 por vez, do mais novo ao mais antigo. O visual dos cartões é o mesmo de antes.
let histPagina = { itens: [], ultimo: null, fim: false, carregando: false, erro: null };
function histCardFase(fase) {
    const atual = fase.status === 'atual';
    const ehV2 = String(fase.numero).startsWith('2.');
    const listaHTML = (titulo, itens) => itens && itens.length
        ? `<div class="nota-detalhes"><strong>${titulo}:</strong><br>${itens.map(i => '• ' + escRel(i)).join('<br>')}</div>` : '';
    return `<div class="card hmud-item${atual ? ' hmud-atual' : ''}">
            <div class="nota-info">${atual ? '<span class="xml-item-badge pronto">VERSÃO ATUAL</span> ' : ''}${ehV2 ? 'Versão' : 'Fase'} ${escRel(fase.numero)} — ${escRel(fase.nome)}</div>
            ${fase.data ? `<div class="xml-item-meta">Atualizada em ${escRel(fase.data)}</div>` : ''}
            ${listaHTML('O que foi implementado', fase.implementado)}
            ${listaHTML('O que mudou nesta versão', fase.mudou)}
            ${listaHTML('O que testar', fase.testar)}
        </div>`;
}
function histDesenharLista() {
    const container = document.getElementById('historico-mudancas-lista'); if (!container) return;
    const ehV2 = fase => String(fase.numero).startsWith('2.');
    const atual = HISTORICO_FASES[0];
    const v2 = [atual].concat(histPagina.itens.filter(f => ehV2(f) && String(f.numero) !== String(atual.numero)));
    const v1 = histPagina.itens.filter(f => !ehV2(f));
    let html = v2.map(histCardFase).join('');
    if (v1.length) html += `<details class="card hmud-grupo-v1"><summary><strong>Versão 1.0</strong> — ${v1.length} fases (Fase ${escRel(v1[v1.length - 1].numero)} até a ${escRel(v1[0].numero)}) · toque para abrir</summary>${v1.map(histCardFase).join('')}</details>`;
    if (histPagina.erro === 'permissao') html += '<div class="card mt-3"><div class="nota-info">Histórico antigo no Firebase</div><div class="xml-item-meta">O Firebase não deixou ler a coleção historicoVersoes. Falta liberar ela nas regras do Firestore (Console → Firestore → Regras), com a mesma condição das outras coleções do app. A versão atual acima continua aparecendo.</div></div>';
    else if (histPagina.local) html += '<div class="card mt-3"><div class="xml-item-meta">Mostrando o histórico guardado dentro do app (até a versão 2.96.17). As versões depois dessa só aparecem quando o Firebase liberar a coleção historicoVersoes nas regras do Firestore.</div></div>';
    else if (histPagina.erro) html += `<div class="card mt-3"><div class="xml-item-meta">Não consegui carregar o histórico antigo (${escRel(histPagina.erro)}). Verifique a internet e abra a tela de novo.</div></div>`;
    else if (histPagina.carregando && !histPagina.itens.length) html += '<div class="card mt-3"><div class="xml-item-meta">Carregando o histórico…</div></div>';
    container.innerHTML = html;
    histDesenharMais();
}
function histDesenharMais() {
    const tela = document.getElementById('screen-historico-mudancas'); if (!tela) return;
    let b = document.getElementById('hist-carregar-mais');
    if (histPagina.fim || histPagina.erro) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('button'); b.id = 'hist-carregar-mais'; b.type = 'button'; b.className = 'actions-button is-neutral mt-3'; b.textContent = 'Carregar mais'; b.onclick = () => histCarregarPagina(); tela.appendChild(b); }
    b.disabled = !!histPagina.carregando;
    b.textContent = histPagina.carregando ? 'Carregando…' : 'Carregar mais';
}
// 2.96.28: leitura local do histórico antigo (js/74), 20 por vez, quando o Firebase não deixa ler a coleção
function histCarregarLocal() {
    const leg = HISTORICO_LEGADO.filter(f => String(f.numero) !== String(HISTORICO_FASES[0].numero));
    const ini = histPagina.itens.length;
    histPagina.itens = histPagina.itens.concat(leg.slice(ini, ini + HIST_PAGINA));
    if (histPagina.itens.length >= leg.length) histPagina.fim = true;
}
async function histCarregarPagina() {
    if (histPagina.carregando || histPagina.fim) return;
    if (histPagina.local) { histCarregarLocal(); histDesenharLista(); return; }
    histPagina.carregando = true; histDesenharLista();
    try {
        const col = histVersoesRef(); if (!col) throw new Error('sem Firebase');
        let q = col.orderBy('ordem', 'desc').limit(HIST_PAGINA);
        if (histPagina.ultimo) q = q.startAfter(histPagina.ultimo);
        const snap = await q.get();
        const novos = [];
        snap.forEach(d => { const f = d.data() || {}; f.numero = d.id; if (String(f.numero) !== String(HISTORICO_FASES[0].numero)) novos.push(f); });
        histPagina.itens = histPagina.itens.concat(novos);
        histPagina.ultimo = snap.docs.length ? snap.docs[snap.docs.length - 1] : histPagina.ultimo;
        if (snap.docs.length < HIST_PAGINA) histPagina.fim = true;
        histPagina.erro = null;
    } catch (e) {
        histPagina.erro = (e && e.code === 'permission-denied') ? 'permissao' : ((e && e.code) || 'erro');
        if (histPagina.erro === 'permissao') {
            window.histVersoesSemPermissao = true;
            // 2.96.28: sem a regra no Firestore, as versões até a 2.96.17 continuam visíveis, lidas do arquivo js/74 (enquanto ele existir)
            if (typeof HISTORICO_LEGADO !== 'undefined') { histPagina.local = true; histPagina.erro = null; histPagina.itens = []; histCarregarLocal(); }
        }
    }
    histPagina.carregando = false; histDesenharLista();
}
function renderHistoricoMudancas() {
    const container = document.getElementById('historico-mudancas-lista');
    if (!container) return;
    histDesenharLista(); // desenha a atual na hora, antes do Firebase responder
    if (!histPagina.itens.length && !histPagina.carregando && !histPagina.fim) histCarregarPagina();
}

function abrirConfigAnaliseCotacoes() {
    document.getElementById('config-minimo-cc').value = appConfig.minimoCotacoesCC || '';
    document.getElementById('config-minimo-proprio').value = appConfig.minimoCotacoesRecursoProprio || '';
    document.getElementById('config-validade-curta').value = appConfig.validadeCurtaDias || '';
}
async function salvarMinimosCotacoes() {
    const cc = document.getElementById('config-minimo-cc').value;
    const proprio = document.getElementById('config-minimo-proprio').value;
    const vc = document.getElementById('config-validade-curta').value;
    try {
        await settingsDocRef.set({
            minimoCotacoesCC: cc ? parseInt(cc, 10) : null,
            minimoCotacoesRecursoProprio: proprio ? parseInt(proprio, 10) : null,
            validadeCurtaDias: vc ? parseInt(vc, 10) : null
        }, { merge: true });
        toast('✓ Configuração salva.');
    } catch (e) {
        console.error('Erro ao salvar mínimos de cotações:', e);
        toast('✕ Erro ao salvar.');
    }
}

// Nome de exibição de um fornecedor: reaproveita o MESMO cadastro de apelidos
// já usado na importação do relatório de NFs do ERP (apelidosFornecedores /
// encontrarApelidoFornecedor) — não é um cadastro paralelo. Preferência por
// CNPJ fica registrada como limitação: o cadastro de apelidos hoje é indexado
// por nome (não por CNPJ), então o match continua sendo por nome/prefixo.
// Nome de exibição do fornecedor — fonte ÚNICA usada em todo o app (Central
// do Pedido, cotação, auditoria, Entrada de NF). Unifica o que antes eram
// dois caminhos separados: agora, quando há CNPJ disponível, consulta
// primeiro o cadastro oficial fornecedoresSpData (determinístico — CNPJ é
// dado concreto, não precisa de heurística de texto). Sem CNPJ ou CNPJ ainda
// não cadastrado, cai pro nome exato no mesmo cadastro e, por último, pro
// alias antigo por texto (encontrarApelidoFornecedor) — mantido só como
// último recurso, sem apagar nada do que já existia.
// 2.9.4: todos os cadastros ligados a um (matriz/filial/CD associados) — só leitura, inclui o próprio.
// 2.19.2: índice por id e memória dos nomes, refeitos só quando a lista do SP Data é trocada (antes cada chamada varria os ~1.200 cadastros; a Central e as Cotações chamam isso centenas de vezes).
let _spPorId = null, _spPorIdLista = null, _memoNomeForn = new Map(), _memoNomeFornLista = null;
function indiceSpDataPorId() {
    if (_spPorIdLista !== listaFornecedoresSpData) { _spPorIdLista = listaFornecedoresSpData; _spPorId = {}; listaFornecedoresSpData.forEach(f => { _spPorId[f.id] = f; }); }
    return _spPorId;
}
function docsDaMesmaEntidadeSpData(doc) {
    if (!doc) return [];
    const porId = indiceSpDataPorId();
    const visitado = new Set(), pilha = [doc.id], docs = [];
    while (pilha.length) {
        const id = pilha.pop();
        if (visitado.has(id) || !porId[id]) continue;
        visitado.add(id);
        docs.push(porId[id]);
        (porId[id].entidadesRelacionadas || []).forEach(o => { if (!visitado.has(o)) pilha.push(o); });
    }
    return docs;
}
// 2.9.4: o apelido vale para todos os CNPJs associados. Prioridade: apelido editado à mão neste cadastro > apelido editado
// à mão em outro cadastro do grupo > nome de exibição do relatório deste > de outro do grupo. Nada é gravado.
function apelidoFornecedorDoc(doc) {
    if (!doc) return { nome: '', herdado: false };
    const grupo = docsDaMesmaEntidadeSpData(doc).filter(d => d.id !== doc.id);
    if (doc.nomeExibido && doc.apelidoEditadoManualmente) return { nome: doc.nomeExibido, herdado: false };
    const manual = grupo.find(d => d.nomeExibido && d.apelidoEditadoManualmente);
    if (manual) return { nome: manual.nomeExibido, herdado: true };
    if (doc.nomeExibido) return { nome: doc.nomeExibido, herdado: false };
    const outro = grupo.find(d => d.nomeExibido);
    return outro ? { nome: outro.nomeExibido, herdado: true } : { nome: '', herdado: false };
}
function nomeExibicaoFornecedor(razaoSocial, cnpj) {
    if (_memoNomeFornLista !== listaFornecedoresSpData) { _memoNomeFornLista = listaFornecedoresSpData; _memoNomeForn = new Map(); }
    const chave = normalizarCnpj(cnpj) + '|' + (razaoSocial || '');
    if (_memoNomeForn.has(chave)) return _memoNomeForn.get(chave);
    const r = _nomeExibicaoFornecedorCalc(razaoSocial, cnpj);
    _memoNomeForn.set(chave, r);
    return r;
}
function _nomeExibicaoFornecedorCalc(razaoSocial, cnpj) {
    if (cnpj) {
        const doc = docFornecedorSpDataPorCnpj(cnpj);
        const apel = doc ? apelidoFornecedorDoc(doc).nome : '';
        if (apel) return apel;
        // 2.24.1: CNPJ (ex.: filial) sem apelido próprio: usa o apelido de qualquer CNPJ da mesma entidade
        try { for (const c of cnpjsDaMesmaEntidadeFornecedor(cnpj)) { const d = docFornecedorSpDataPorCnpj(c), n = d ? apelidoFornecedorDoc(d).nome : ''; if (n) return n; } } catch (e) { /* segue para o nome */ }
        if (doc) return doc.nomeReal || razaoSocial || '';
    }
    if (!razaoSocial) return '';
    const porNome = listaFornecedoresSpData.find(f => (f.nomeReal || '').toUpperCase() === razaoSocial.toUpperCase());
    if (porNome) return apelidoFornecedorDoc(porNome).nome || porNome.nomeReal;
    return encontrarApelidoFornecedor(razaoSocial) || razaoSocial;
}

// 2.8.0: padrão único de título de NF em todo o app — "APELIDO 1234" (apelido do fornecedor, ou o nome completo
// quando não há apelido, seguido do número da NF).
function tituloFornNf(fornecedor, cnpj, numeroNf) {
    const nome = (nomeExibicaoFornecedor(fornecedor || '', cnpj) || fornecedor || '').trim();
    return [nome, numeroNf ? String(numeroNf).trim() : ''].filter(Boolean).join(' ');
}

// Anotação "resumo vivo" do pedido — criada automaticamente na primeira
// importação da cotação (título "PEDIDO - ORIGEM", cabeçalho com datas e
// fornecedores). A MESMA anotação (casada por número de pedido, sem filtrar
// por tipo) é reaproveitada depois pela Auditoria (salvarAuditoriaComoAnotacao
// já faz upsert por pedido, ver Fase 2) — evita criar uma anotação separada
// pra cada acontecimento do pedido.
function montarCabecalhoAnotacaoCotacao(pedido, origem, dataPedido, dataLimite, fornecedores) {
    const linhas = [];
    if (dataPedido) linhas.push(`DATA DO PEDIDO: ${formatarDataBRSimples(dataPedido)}`);
    if (dataLimite) linhas.push(`LIMITE: ${formatarDataBRSimples(dataLimite)}`);
    linhas.push('FORNECEDORES:');
    (fornecedores || []).forEach(f => linhas.push(nomeExibicaoFornecedor(f.razaoSocial, f.cnpj)));
    return '<p>' + linhas.map(l => l.replace(/</g, '&lt;')).join('<br>') + '</p>';
}

async function criarOuAtualizarAnotacaoDaCotacao(pedido, origem, dataPedido, dataLimite, fornecedores) {
    if (!pedido) return null;
    const titulo = origem ? `${pedido} - ${origem}` : pedido;
    const existente = listaAnotacoes.find(a => a.pedido === pedido);
    try {
        if (!existente) {
            const ref = await anotacoesTextoCollection.add({
                titulo,
                conteudo: montarCabecalhoAnotacaoCotacao(pedido, origem, dataPedido, dataLimite, fornecedores),
                tipo: 'cotacao',
                pedido,
                atualizadoEm: new Date().toISOString(),
                criadoEm: new Date().toISOString()
            });
            return ref.id;
        } else {
            // Só re-escreve o cabeçalho se ainda não houver nenhuma ocorrência de
            // auditoria registrada nessa anotação — depois que a Auditoria começa
            // a anexar conteúdo, mexer no bloco de cabeçalho fica arriscado demais
            // (o conteúdo já não é mais só o header, é um documento vivo com
            // histórico). O título (pedido - origem) sempre pode ser atualizado,
            // já que é só metadado, não mexe no corpo salvo.
            const dadosUpdate = { titulo };
            if (!existente.ocorrencias || existente.ocorrencias.length === 0) {
                dadosUpdate.conteudo = montarCabecalhoAnotacaoCotacao(pedido, origem, dataPedido, dataLimite, fornecedores);
            }
            await anotacoesTextoCollection.doc(existente.id).update(dadosUpdate);
            return existente.id;
        }
    } catch (e) {
        console.error('Erro ao criar/atualizar anotação da cotação:', e);
        return null;
    }
}

function excluirCotacao() {
    if (!cotacaoEmEdicaoPedido) return;
    const pedido = cotacaoEmEdicaoPedido;
    showConfirmModal({
        title: 'Excluir Cotação',
        message: `Deseja excluir a cotação do pedido ${pedido} permanentemente?`,
        confirmText: 'Excluir',
        confirmClass: 'danger',
        onConfirm: async () => {
            try {
                await cotacoesCollection.doc(pedido).delete();
                toast('🗑️ Cotação excluída.');
                switchToScreen('screen-cotacoes', 'Cotações');
            } catch (e) {
                console.error('Erro ao excluir cotação:', e);
                toast('✕ Erro ao excluir.');
            }
        }
    });
}

// ============================================================
// IMPORTAÇÃO DO XML DO SMARTCOMPRAS — Fase 4
// O XML é tratado como uma fotografia da cotação no momento da importação
// (nunca sobrescreve silenciosamente): pedido novo cria a cotação; pedido já
// cadastrado gera uma NOVA VERSÃO com o snapshot anterior preservado numa
// subcoleção, e mostra um diff antes de confirmar.
// ============================================================

let importacaoXmlPendente = null; // { parsed, cotacaoExistente, diff }

function textoTag(el, tag) {
    const node = el.querySelector(tag);
    return node && node.textContent ? node.textContent.trim() : '';
}

function parseXmlSmartCompras(xmlTexto) {
    const doc = new DOMParser().parseFromString(xmlTexto, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('XML inválido ou corrompido.');

    const cabecalho = doc.querySelector('Cabecalho');
    const pedido = cabecalho ? textoTag(cabecalho, 'PDC') : '';
    if (!pedido) throw new Error('Não foi possível identificar o número do pedido (PDC) no XML.');

    const fornecedores = Array.from(doc.querySelectorAll('Fornecedores > Fornecedor')).map(f => ({
        cnpj: textoTag(f, 'CNPJ'),
        razaoSocial: upAud(textoTag(f, 'Razao_Social')),
        faturamentoMinimo: textoTag(f, 'Faturamento_Minimo'),
        prazoEntrega: textoTag(f, 'Prazo_Entrega'),
        validadeProposta: textoTag(f, 'Validade_Proposta'),
        formaPagamento: textoTag(f, 'Id_Forma_Pagamento'),
        frete: textoTag(f, 'Frete'),
        dataConfirmacao: textoTag(f, 'Data_Confirmacao')
    })).filter(f => f.cnpj);

    const itens = Array.from(doc.querySelectorAll('Itens > Item')).map(item => {
        const resposta = item.querySelector('Resposta');
        const progEntrega = item.querySelector('Programacao_Entrega');
        return {
            codProduto: textoTag(item, 'Cod_Produto'),
            quantidade: textoTag(item, 'Quantidade'),
            dataProgramada: progEntrega ? textoTag(progEntrega, 'Data') : '',
            qtdProgramada: progEntrega ? textoTag(progEntrega, 'Quantidade') : '',
            cnpjFornecedor: resposta ? textoTag(resposta, 'CNPJ') : '',
            fabricante: resposta ? textoTag(resposta, 'Fabricante') : '',
            embalagem: resposta ? textoTag(resposta, 'Embalagem') : '',
            precoUnitario: resposta ? textoTag(resposta, 'Preco_Unitario') : '',
            precoTotal: resposta ? textoTag(resposta, 'Preco_Total') : '',
            descricao: upAud(resposta ? textoTag(resposta, 'Comentario') : '')
        };
    }).filter(it => it.codProduto);

    return {
        pedido,
        dataVencimento: cabecalho ? textoTag(cabecalho, 'Data_Vencimento') : '',
        horaVencimento: cabecalho ? textoTag(cabecalho, 'Hora_Vencimento') : '',
        fornecedores,
        itens
    };
}

// Data limite sugerida = a mais tardia entre as datas programadas de entrega
// dos itens (é quando TODO o pedido deveria estar entregue). Só uma sugestão
// — nunca substitui uma data limite que o usuário já tenha definido na mão.
function sugerirDataLimiteXml(itens) {
    const datas = itens.map(it => it.dataProgramada).filter(Boolean).map(d => {
        const [dia, mes, ano] = d.split('/');
        return ano && mes && dia ? `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}` : null;
    }).filter(Boolean);
    if (datas.length === 0) return '';
    return datas.sort().pop();
}

// dd/mm/aaaa (formato do XML SmartCompras) -> aaaa-mm-dd (formato do <input type=date>)
function converterDataBRparaISO(dataBR) {
    if (!dataBR) return '';
    const [dia, mes, ano] = dataBR.split('/');
    return (dia && mes && ano) ? `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}` : '';
}
function somarDiasISO(dataISO, dias) {
    if (!dataISO) return '';
    const d = new Date(dataISO + 'T00:00:00');
    d.setDate(d.getDate() + dias);
    return d.toLocaleDateString('en-CA'); // 2.18.1: data local (toISOString dá a data em UTC)
}

// 2.23.0: prazo de entrega padrão em DIAS ÚTEIS (segunda a sexta; feriados não entram na conta).
function somarDiasUteisISO(dataISO, dias) {
    if (!dataISO) return '';
    const d = new Date(dataISO + 'T00:00:00');
    let falta = Math.max(0, dias | 0);
    while (falta > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) falta--; }
    return d.toLocaleDateString('en-CA');
}

function calcularDiffCotacao(antiga, nova) {
    const diffs = [];
    const fornAntigos = new Map((antiga.fornecedores || []).map(f => [normalizarCnpj(f.cnpj), f]));
    const fornNovos = new Map((nova.fornecedores || []).map(f => [normalizarCnpj(f.cnpj), f]));
    fornNovos.forEach((f, cnpj) => { if (!fornAntigos.has(cnpj)) diffs.push(`+ Fornecedor adicionado: ${f.razaoSocial}`); });
    fornAntigos.forEach((f, cnpj) => { if (!fornNovos.has(cnpj)) diffs.push(`− Fornecedor removido: ${f.razaoSocial}`); });

    const itensAntigos = new Map((antiga.itens || []).map(it => [it.codProduto, it]));
    const itensNovos = new Map((nova.itens || []).map(it => [it.codProduto, it]));
    itensNovos.forEach((novo, cod) => {
        const velho = itensAntigos.get(cod);
        if (!velho) { diffs.push(`+ Item novo: ${novo.descricao || cod}`); return; }
        if (velho.quantidade !== novo.quantidade) diffs.push(`↕ ${novo.descricao || cod}: quantidade alterada de ${velho.quantidade} para ${novo.quantidade}`);
        if (normalizarCnpj(velho.cnpjFornecedor) !== normalizarCnpj(novo.cnpjFornecedor)) {
            const nomeAntigo = (antiga.fornecedores || []).find(f => mesmoCnpj(f.cnpj, velho.cnpjFornecedor))?.razaoSocial || velho.cnpjFornecedor || '?';
            const nomeNovo = (nova.fornecedores || []).find(f => mesmoCnpj(f.cnpj, novo.cnpjFornecedor))?.razaoSocial || novo.cnpjFornecedor || '?';
            diffs.push(`↕ ${novo.descricao || cod}: fornecedor alterado de ${nomeAntigo} para ${nomeNovo}`);
        }
        if (velho.precoUnitario !== novo.precoUnitario) diffs.push(`↕ ${novo.descricao || cod}: preço alterado de ${velho.precoUnitario} para ${novo.precoUnitario}`);
        if (velho.descricao !== novo.descricao) diffs.push(`↕ Produto alterado: "${velho.descricao}" → "${novo.descricao}"`);
        if (velho.dataProgramada !== novo.dataProgramada) diffs.push(`↕ ${novo.descricao || cod}: data de entrega alterada de ${velho.dataProgramada} para ${novo.dataProgramada}`);
    });
    itensAntigos.forEach((velho, cod) => { if (!itensNovos.has(cod)) diffs.push(`− Item removido: ${velho.descricao || cod}`); });

    return diffs;
}

// 2.96.27: o texto do XML pode vir de arquivo ou colado — o parse é o mesmo.
// textoPareceXmlCotacao só barra vazio e texto comum antes de tentar o parse.
function textoPareceXmlCotacao(texto) {
    if (typeof texto !== 'string') return false;
    const t = texto.replace(/^\uFEFF/, '').trim();
    return t.length >= 10 && t[0] === '<' && t.indexOf('>') > 0;
}

function processarTextoXmlSmartCompras(texto) {
    const limpo = String(texto || '').replace(/^\uFEFF/, '').replace(/^[\s\u0000]+/, '');
    const parsed = parseXmlSmartCompras(limpo);
    const existente = listaCotacoes.find(c => c.pedido === parsed.pedido) || null;
    const diff = existente ? calcularDiffCotacao(existente, parsed) : [];
    importacaoXmlPendente = { parsed, existente, diff };
    renderPreviewImportacaoXml();
    return parsed;
}

function handleArquivoXmlSmartCompras(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            processarTextoXmlSmartCompras(String(e.target.result || ''));
        } catch (err) {
            console.error('Erro ao importar XML SmartCompras:', err);
            toast('✕ ' + (err.message || 'Erro ao ler o XML.'));
        }
    };
    reader.readAsText(file, 'UTF-8');
    document.getElementById('cotacao-xml-file-input').value = '';
}

// 2.96.27: importa o XML colado no campo, sem passar pelo seletor de arquivo.
function importarXmlCotacaoColado() {
    const ta = document.getElementById('cotacao-xml-colado');
    const texto = ta ? ta.value : '';
    if (!textoPareceXmlCotacao(texto)) { if (!window.__testeSilencioso) toast('Cole o XML exportado do SmartCompras antes de importar.'); return; }
    try {
        processarTextoXmlSmartCompras(texto);
        if (ta) ta.value = '';
        fecharImportarCotacaoXml();
    } catch (err) {
        console.error('Erro ao importar XML colado:', err);
        toast('✕ ' + (err.message || 'Erro ao ler o XML.'));
    }
}

// 2.96.28: o importar por XML virou uma folha aberta pelo botão "+" das Cotações (antes ficava no fim da lista) — leandromendonssa
function abrirImportarCotacaoXml() { const c = document.getElementById('card-importar-cotacao-xml'); if (!c) return; if (c.parentNode !== document.body) document.body.appendChild(c); c.style.display = 'flex'; const ta = document.getElementById('cotacao-xml-colado'); if (ta) setTimeout(() => ta.focus(), 50); }
function fecharImportarCotacaoXml() { const c = document.getElementById('card-importar-cotacao-xml'); if (c) c.style.display = 'none'; }
function alternarColarXmlCotacao() {
    const campo = document.getElementById('cotacao-xml-colado-campo');
    if (!campo) return;
    const abrir = campo.style.display === 'none';
    campo.style.display = abrir ? 'block' : 'none';
    if (abrir) { const ta = document.getElementById('cotacao-xml-colado'); if (ta) ta.focus(); }
}

function renderPreviewImportacaoXml() {
    const { parsed, existente, diff } = importacaoXmlPendente;
    // O card de prévia mora em screen-cotacoes — se o import foi disparado a
    // partir do editor de uma cotação específica ("Atualizar via XML"),
    // muda pra lá antes de mostrar, senão o usuário não veria a prévia.
    if (!window.__testeSilencioso) switchToScreen('screen-cotacoes', 'Cotações');
    const card = document.getElementById('card-preview-importacao-xml');
    const resumoEl = document.getElementById('resumo-importacao-xml');
    const diffEl = document.getElementById('diff-importacao-xml');

    const proximaVersao = existente ? (existente.versaoAtual || 1) + 1 : 1;
    resumoEl.innerHTML = `
        <div class="xml-resumo-linha"><strong>Pedido:</strong> ${parsed.pedido}</div>
        <div class="xml-resumo-linha"><strong>Vencimento da cotação:</strong> ${parsed.dataVencimento || '—'} ${parsed.horaVencimento || ''}</div>
        <div class="xml-resumo-linha"><strong>Fornecedores:</strong> ${parsed.fornecedores.length}</div>
        <div class="xml-resumo-linha"><strong>Itens:</strong> ${parsed.itens.length}</div>
        <div class="xml-resumo-linha"><strong>${existente ? `Versão ${proximaVersao} (atual: v${existente.versaoAtual || 1})` : 'Nova cotação (versão 1)'}</strong></div>
    `;

    if (existente && diff.length > 0) {
        diffEl.innerHTML = `<div class="xml-diff-titulo">O que mudou desde a última importação:</div><ul class="xml-diff-lista">${diff.map(l => `<li>${l.replace(/</g, '&lt;')}</li>`).join('')}</ul>`;
    } else if (existente) {
        diffEl.innerHTML = `<div class="xml-diff-titulo">Nenhuma mudança detectada em relação à versão atual.</div>`;
    } else {
        diffEl.innerHTML = '';
    }

    card.style.display = 'block';
}

// ===================================================================
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/14-historico-mudancas.js'] = '2.96.29';
