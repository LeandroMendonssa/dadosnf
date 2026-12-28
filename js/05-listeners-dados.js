// 05-listeners-dados.js — Listeners do Firestore e lista de notas pendentes
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// --- LISTENERS DE DADOS ---
// 2.3.3: ajustes de compatibilidade da ordem do menu (antes ficavam dentro do ouvinte; agora também valem no caminho leve)
// leandromendonssa
function migrarMenuOrderConfig() {
    // --- CORREÇÃO: FORÇA A INCLUSÃO DA NOVA ABA 'RELATÓRIOS' ---
    // Se o usuário já tinha uma ordem salva sem 'screen-reports', insere ela agora.
    if (appConfig.personalizacao.menuOrder && !appConfig.personalizacao.menuOrder.includes('screen-reports')) {
        // Insere 'screen-reports' na posição 2 (logo após Gerenciar)
        appConfig.personalizacao.menuOrder.splice(2, 0, 'screen-reports');
    }
    // ------------------------------------------------------------

    // --- CORREÇÃO: FORÇA A INCLUSÃO DE 'COTAÇÕES' E 'ENTRADA DE NF' ---
    // Essas duas telas deixaram de ser subitens de Ajustes e viraram abas
    // principais; quem já tinha uma ordem salva sem elas precisa recebê-las
    // agora, senão ficam inacessíveis pelo menu principal.
    if (appConfig.personalizacao.menuOrder) {
        if (!appConfig.personalizacao.menuOrder.includes('screen-cotacoes')) {
            appConfig.personalizacao.menuOrder.unshift('screen-cotacoes');
        }
        if (!appConfig.personalizacao.menuOrder.includes('screen-xml-editor')) {
            appConfig.personalizacao.menuOrder.splice(1, 0, 'screen-xml-editor');
        }
    }
    // ------------------------------------------------------------

    // --- REFINO FASE 12: 'Seleção Saída' deixou de ser uma aba
    // própria (unificada dentro de Gerenciar NF) — remove a entrada
    // de quem já tinha recebido essa migração antes, senão fica um
    // item "fantasma" (inofensivo, mas sem tela) na ordem salva.
    if (appConfig.personalizacao.menuOrder) {
        const idx = appConfig.personalizacao.menuOrder.indexOf('screen-selecao-saida');
        if (idx !== -1) appConfig.personalizacao.menuOrder.splice(idx, 1);
    }
    // ------------------------------------------------------------

    // --- 2.39.0: "Adicionar NF" foi unida à Entrada de NF — tira a entrada antiga da ordem e das escondidas ---
    if (appConfig.personalizacao.menuOrder) appConfig.personalizacao.menuOrder = appConfig.personalizacao.menuOrder.filter(id => id !== 'screen-add');
    if (appConfig.personalizacao.menuHidden) appConfig.personalizacao.menuHidden = appConfig.personalizacao.menuHidden.filter(id => id !== 'screen-add');
    if (Array.isArray(appConfig.personalizacao.menuForaDaBarra)) appConfig.personalizacao.menuForaDaBarra = appConfig.personalizacao.menuForaDaBarra.filter(id => id !== 'screen-add');
    // --- 2.9.0: o Histórico de NFs foi unido ao Controle de NFs — tira a entrada antiga da ordem e das escondidas ---
    if (appConfig.personalizacao.menuOrder) appConfig.personalizacao.menuOrder = appConfig.personalizacao.menuOrder.filter(id => id !== 'screen-history');
    if (appConfig.personalizacao.menuHidden) appConfig.personalizacao.menuHidden = appConfig.personalizacao.menuHidden.filter(id => id !== 'screen-history');
}
// 2.4.0: personalização por usuário. As opções de aparência (tema, fonte, menu, dock…) ficam em config/prefs_{uid}, só da conta logada;
// o que está no documento compartilhado (config/appSettings) vira o padrão de quem ainda não personalizou. A logo continua única para todos.
const PERSONALIZACAO_PADRAO_INICIAL = JSON.parse(JSON.stringify(appConfig.personalizacao));
let prefsUsuario = {};
let prefsUsuarioIndisponivel = false; // true se as regras do Firebase não deixarem ler/gravar o documento da pessoa (volta ao modo antigo, compartilhado)
function prefsUsuarioDocRef() { return firestore.collection('config').doc('prefs_' + auth.currentUser.uid); }
function iniciarListenerPrefsUsuario() {
    const u = auth.currentUser;
    if (!u) return () => {};
    return firestore.collection('config').doc('prefs_' + u.uid).onSnapshot(doc => {
        try {
            prefsUsuarioIndisponivel = false;
            prefsAvisos = (doc.exists && doc.data() && doc.data().avisos) || null;
            if (typeof renderAgendaSeAtiva === 'function') renderAgendaSeAtiva();
            prefsUsuario = (doc.exists && doc.data() && doc.data().personalizacao) || {};
            appConfig.personalizacao = { ...appConfig.personalizacao, ...prefsUsuario };
            migrarMenuOrderConfig();
            semearAssinaturaPersonalizacao();
            aplicarPersonalizacoes();
        } catch (e) { console.error('Erro ao aplicar personalização do usuário:', e); }
    }, error => {
        console.warn('Personalização por usuário indisponível (regras do Firebase?):', error);
        prefsUsuarioIndisponivel = true;
    });
}
let ultimaSigConfigResto = null;
function iniciarListenerConfiguracoes() { 
    return settingsDocRef.onSnapshot(doc => { 
      const falhasCfg = [];
      try {
        if (doc.exists) { 
            const data = doc.data(); 
            // 2.3.3: se SÓ a personalização mudou (ex.: o eco da gravação que você acabou de fazer), não refaz as listas de fornecedores,
            // apelidos e observações (era isso que fazia cada toque numa opção da Personalização engasgar): só reaplica a aparência.
            {
                const { personalizacao: persRecebida, ...restoCfg } = data;
                const sigResto = JSON.stringify(restoCfg);
                if (!isInitialLoad && sigResto === ultimaSigConfigResto) {
                    appConfig.personalizacao = { ...appConfig.personalizacao, ...(persRecebida || {}), ...prefsUsuario };
                    migrarMenuOrderConfig();
                    semearAssinaturaPersonalizacao();
                    aplicarPersonalizacoes();
                    return;
                }
                ultimaSigConfigResto = sigResto;
            }
            // Sanitiza: remove entradas que não sejam texto (ex: null/undefined que
            // possam ter ficado na lista por algum motivo), pra nunca travar a tela
            // de carregamento por causa de um item inválido na lista de fornecedores.
            fornecedoresSugeridos = (Array.isArray(data.fornecedores) ? data.fornecedores : []).filter(f => typeof f === 'string' && f.trim() !== '' && nomeTextoSeguro(f));
            // Fase 44: remove do banco (uma vez) o lixo "[object Object]" que um bug antigo gravou como fornecedor/apelido.
            {
                const lixoForn = (Array.isArray(data.fornecedores) ? data.fornecedores : []).filter(f => typeof f === 'string' && /object object/i.test(f));
                const lixoApel = Object.keys(data.apelidosFornecedores || {}).filter(k => /object object/i.test(k) || /object object/i.test(String(data.apelidosFornecedores[k])));
                if ((lixoForn.length || lixoApel.length) && !window.__limpezaObjectObjectFeita) {
                    window.__limpezaObjectObjectFeita = true;
                    const args = [];
                    if (lixoForn.length) args.push('fornecedores', firebase.firestore.FieldValue.arrayRemove(...lixoForn));
                    lixoApel.forEach(k => args.push(new firebase.firestore.FieldPath('apelidosFornecedores', k), firebase.firestore.FieldValue.delete()));
                    settingsDocRef.update(...args).catch(e => console.error('Erro ao limpar fornecedor inválido:', e));
                }
            }
            observacoesSugeridas = data.observacoes || appConfig.observacoes; 
            apelidosFornecedores = Object.fromEntries(Object.entries(data.apelidosFornecedores || {}).filter(([k, v]) => nomeTextoSeguro(k) && nomeTextoSeguro(v))); 
            fornecedoresIgnorados = new Set((Array.isArray(data.fornecedoresIgnorados) ? data.fornecedoresIgnorados : []).filter(f => typeof f === 'string' && f.trim() !== ''));
            fornecedoresIgnoradosCnpj = new Set((Array.isArray(data.fornecedoresIgnoradosCnpj) ? data.fornecedoresIgnoradosCnpj : []).filter(f => typeof f === 'string' && f.trim() !== ''));
            recursosFixosCnpj = (data.recursosFixosCnpj && typeof data.recursosFixosCnpj === 'object' && !Array.isArray(data.recursosFixosCnpj)) ? { ...data.recursosFixosCnpj } : {}; // 2.56.0
            semCotacaoCnpj = (data.semCotacaoCnpj && typeof data.semCotacaoCnpj === 'object' && !Array.isArray(data.semCotacaoCnpj)) ? { ...data.semCotacaoCnpj } : {}; // 2.96.78
            if (document.getElementById('lista-cadastro-fornecedores-spdata') && typeof renderListaFornecedoresUnificada === 'function') renderListaFornecedoresUnificada();
            
            // Lógica de merge das configurações salvas
            appConfig = { 
                ...appConfig, 
                ...data, 
                personalizacao: { ...appConfig.personalizacao, ...(data.personalizacao || {}), ...prefsUsuario }, 
                // BUG CORRIGIDO: auditoriaTextos não tinha merge profundo com os
                // padrões (diferente de personalizacao, que já tinha). Se o Firestore
                // guardava um objeto parcial (ex: só a chave alterada uma vez, antes
                // de "salvarCamposConfigTextos" existir preencher tudo), as chaves
                // ausentes ficavam undefined pra sempre, e só "Restaurar Padrão"
                // (que substitui o objeto inteiro) resolvia — daí o e-mail aparecer
                // vazio até isso ser clicado.
                auditoriaTextos: { ...AUDITORIA_TEXTOS_DEFAULT, ...(data.auditoriaTextos || {}) },
            }; 

            migrarMenuOrderConfig();
            semearAssinaturaPersonalizacao();
        } else { 
            settingsDocRef.set({ observacoes: appConfig.observacoes }, { merge: true }); 
        } 
        
        // 2.96.51: cada passo roda sozinho — se um falhar, os outros ainda acontecem (antes um erro aqui deixava a tela Início em branco)
        // e o aviso passa a dizer qual passo falhou e a mensagem do erro, para identificar a causa. // leandromendonssa
        [['popularDatalist', popularDatalist], ['popularObservacoesList', popularObservacoesList], ['popularListaApelidos', popularListaApelidos], ['aplicarPersonalizacoes', aplicarPersonalizacoes]].forEach(([nome, fn]) => {
            try { fn(); } catch (e2) { falhasCfg.push(nome + ': ' + (e2 && e2.message ? e2.message : e2)); console.error('Configurações — passo ' + nome + ':', e2); }
        });
        if (falhasCfg.length) { window.__ultimoErroConfig = falhasCfg.slice(); toast('Algumas configurações não carregaram corretamente. [' + falhasCfg.join(' | ').slice(0, 140) + ']'); }
        firebaseRetryTentativas = 0; // 2.96.23: o acesso voltou — zera o orçamento de tentativas
      } catch (e) {
        // Nunca deixa a tela de carregamento travada por causa de um erro
        // inesperado aqui — loga o erro pra investigar, mas libera a tela.
        console.error('Erro ao processar configurações:', e);
        window.__ultimoErroConfig = [String(e && e.message || e)];
        toast('Algumas configurações não carregaram corretamente. [' + String(e && e.message || e).slice(0, 140) + ']');
      } finally {
        if (isInitialLoad) { 
            mostrarLoaderApp(false);
            isInitialLoad = false; 
        } 
      }
    }, error => { 
        erroFirebase("Erro ao carregar configurações:", error); 
        mostrarLoaderApp(false);
    }); 
}

// Guarda as funções de "desinscrever" de cada listener do Firestore, pra poder
// parar tudo no logout e reinscrever do zero no próximo login (senão os
// listeners continuam tentando ler dados sem permissão, ou ficam "mortos" e
// não voltam a funcionar mesmo depois de logar de novo).
let dataUnsubscribers = [];
let dadosAppInscritos = false;

// 2.96.23: em navegador novo o primeiro carregamento pode negar o acesso mesmo
// com conta autorizada (o token ainda não está pronto quando os listeners
// assinam) — recarregar resolve, mas relê tudo de novo. Agora o app garante o
// token antes de assinar e, se negar no início da sessão, tenta de novo
// sozinho, sem aviso e sem reload. A tentativa negada em si não é cobrada;
// o gasto que some é o do reload, que relia tudo.
let inicioSessaoDadosEm = 0; // quando os listeners subiram pela primeira vez
let firebaseRetryTentativas = 0, firebaseRetryTimer = null;
const FIREBASE_RETRY_MAX = 3, FIREBASE_RETRY_JANELA_MS = 90000;
const FIREBASE_RETRY_ESPERAS = [2000, 6000, 15000];

async function iniciarDadosAppSeNecessario() {
    if (dadosAppInscritos) return;
    dadosAppInscritos = true;
    if (!inicioSessaoDadosEm) inicioSessaoDadosEm = Date.now();
    try {
        const u = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
        if (u) await u.getIdToken(); // garante o token antes de assinar os listeners
    } catch (e) { /* sem token, os listeners vão mostrar o erro como antes */ }
    carregarEstado();
}

function reiniciarAssinaturasDados() {
    firebaseRetryTimer = null;
    dataUnsubscribers.forEach(unsub => { try { unsub(); } catch (e) {} });
    dataUnsubscribers = [];
    assinaturasFeitas = {};
    try { clearTimeout(timerSegundoPlano); } catch (e) {}
    dadosAppInscritos = false;
    isInitialLoad = true;
    iniciarDadosAppSeNecessario();
}

function agendarRetryFirebase() {
    if (firebaseRetryTimer) return;
    const espera = FIREBASE_RETRY_ESPERAS[Math.min(firebaseRetryTentativas, FIREBASE_RETRY_ESPERAS.length - 1)];
    firebaseRetryTentativas++;
    firebaseRetryTimer = setTimeout(() => { firebaseRetryTimer = null; reiniciarAssinaturasDados(); }, espera);
}

// Decisão pura (testável): 'transitorio' = negação logo no início da sessão,
// com usuário logado — vale tentar de novo sozinho; 'confirmado' = mostra o aviso.
function classificarErroFirebase(cod, temUsuario, msDesdeInicio, tentativas) {
    if (cod !== 'permission-denied') return 'confirmado';
    if (!temUsuario) return 'confirmado';
    if (tentativas >= FIREBASE_RETRY_MAX) return 'confirmado';
    return msDesdeInicio <= FIREBASE_RETRY_JANELA_MS ? 'transitorio' : 'confirmado';
}

function tentarNovamenteFirebase() {
    const b = document.getElementById('aviso-firebase'); if (b) b.remove();
    _avisoFirebaseCod = ''; _avisoFirebaseEm = 0; // deixa o aviso aparecer de novo se negar outra vez
    firebaseRetryTentativas = 0;
    reiniciarAssinaturasDados();
}

function pararDadosApp() {
    dadosAppInscritos = false;
    // 2.4.0: ao sair, a próxima conta não herda a aparência desta
    prefsUsuario = {}; prefsUsuarioIndisponivel = false;
    appConfig.personalizacao = JSON.parse(JSON.stringify(PERSONALIZACAO_PADRAO_INICIAL));
    Object.keys(personalizacaoSalvaJson).forEach(k => { delete personalizacaoSalvaJson[k]; });
    dataUnsubscribers.forEach(unsub => { try { unsub(); } catch (e) {} });
    dataUnsubscribers = [];
    assinaturasFeitas = {};
    clearTimeout(timerSegundoPlano);
    isInitialLoad = true;
}

// Fase 44.1: na abertura chegam ~13 listeners do Firestore em sequência e cada um redesenhava telas pesadas
// (Relatórios, Histórico de NFs, Controle). Aqui vários pedidos de redesenho seguidos viram um só.
const renderAgendado = {};
function agendarRender(nome, fn, atrasoMs = 150) {
    if (renderAgendado[nome]) clearTimeout(renderAgendado[nome]);
    renderAgendado[nome] = setTimeout(() => {
        renderAgendado[nome] = null;
        try { fn(); } catch (e) { console.error('Erro ao redesenhar (' + nome + '):', e); }
    }, atrasoMs);
}

// 2.19.5: avisa na tela quando o Firebase nega ou limita o acesso (antes só ia para o console do navegador e o app ficava "vazio" sem explicação).
// permission-denied = regras do Firestore (conta não aprovada ou regra a ajustar); resource-exhausted = limite diário do plano gratuito; unavailable = sem rede.
let _avisoFirebaseCod = '', _avisoFirebaseEm = 0;
const TEXTOS_ERRO_FIREBASE = {
    'permission-denied': ['O Firebase negou o acesso aos dados.', 'Sua conta pode não estar aprovada (peça ao administrador para aprovar em Aprovações de Acesso) ou as regras do Firestore precisam de ajuste.'],
    'resource-exhausted': ['Limite diário do Firebase atingido.', 'O plano gratuito chegou ao limite de leituras ou gravações de hoje. Volta a funcionar amanhã; dá para olhar o consumo em Firestore → Uso, no Console.'],
    'unauthenticated': ['Sua sessão expirou.', 'Entre de novo no app para continuar.']
};
function erroFirebase(msg, error) {
    console.error(msg, error);
    const cod = String((error && error.code) || '').replace(/^firestore\//, '');
    const t = TEXTOS_ERRO_FIREBASE[cod];
    if (!t) return;
    // 2.96.23: negação de LEITURA no início da sessão, com usuário logado, é
    // transitória (token ainda não pronto) — tenta de novo sozinho, sem aviso
    // e sem reload. Gravação recusada não entra aqui: o usuário precisa saber.
    const ehGravacao = /^grava/i.test(String(msg || ''));
    if (!ehGravacao && cod === 'permission-denied') {
        const temUsuario = !!(typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser);
        if (classificarErroFirebase(cod, temUsuario, Date.now() - (inicioSessaoDadosEm || Date.now()), firebaseRetryTentativas) === 'transitorio') {
            agendarRetryFirebase();
            return;
        }
    }
    if (cod === _avisoFirebaseCod && Date.now() - _avisoFirebaseEm < 60000) return; // um aviso por minuto por tipo
    _avisoFirebaseCod = cod; _avisoFirebaseEm = Date.now();
    let b = document.getElementById('aviso-firebase');
    if (!b) { b = document.createElement('div'); b.id = 'aviso-firebase'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
    b.innerHTML = `<div><b>${t[0]}</b><span>${t[1]}</span></div><button type="button" onclick="tentarNovamenteFirebase()">Tentar de novo</button><button type="button" aria-label="Fechar" onclick="this.parentNode.remove()">Fechar</button>`;
}
// gravações sem tratamento próprio que o Firebase recusar também geram o aviso
window.addEventListener('unhandledrejection', e => { const r = e && e.reason; if (r && typeof r.code === 'string' && /permission-denied|resource-exhausted/.test(r.code)) erroFirebase('Gravação recusada:', r); });

// Fase 2.0.2: assinatura sob demanda. Cada coleção tem a sua função de assinar; só as essenciais
// (configurações, notas, histórico, fornecedores) sobem na abertura. As demais sobem quando a tela que
// as usa abre (DADOS_POR_TELA) ou, no máximo, em segundo plano logo depois da abertura, uma por vez.
const ASSINATURAS_DADOS = {
    notas: () => {
        return notasCollection.orderBy('dataCriacao','desc').onSnapshot(snapshot => {
            if(snapshot.metadata.hasPendingWrites && (isChecklistUpdate || snapshot.docChanges().some(c => c.type === 'modified'))){
                isChecklistUpdate = false;
                notasPendentes = snapshot.docs.map(doc => ({id:doc.id, ...doc.data()}));
                return;
            }
            handleSnapshotChanges(snapshot);
        }, error => erroFirebase("Erro ao carregar dados:", error));
    },
    historico: () => {
        historicoIniciar();
        return historicoDesligar;
    },
    xmlExcecoes: () => {
        return catalogoOnSnapshot('xmlExcecoes', xmlExcecoesCollection, snapshot => {
            bancoExcecoesXml = {};
            snapshot.docs.forEach(doc => { bancoExcecoesXml[doc.id] = doc.data().fator; });
        }, error => erroFirebase("Erro ao carregar exceções de XML:", error));
    },
    cotacoes: () => {
        return cotacoesCollection.orderBy('atualizadoEm', 'desc').onSnapshot(snapshot => {
            listaCotacoes = snapshot.docs.map(doc => ({ pedido: doc.id, ...doc.data() }));
            atualizarGerenciarComDados();
            if (document.getElementById('lista-cotacoes-container')) renderListaCotacoes();
            if (document.getElementById('central-fornecedores-container') && centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
            if (document.getElementById('historico-nfs-navegacao')) renderHistoricoNfs(); renderControleSeAtivo();
            if (typeof finAposCotacoes === 'function') finAposCotacoes(); // 2.89.0: volta para os pedidos finalizados quando a cotação esperada chega
            // 2.87.1: entrada de NF aberta (inclusive em outra aba) reconfere na hora quando a cotação muda.
            if (document.getElementById('xml-card-associacao') && typeof nfeInfoAtual !== 'undefined' && nfeInfoAtual) agendarRender('xml-cot', renderAssociacaoCotacaoXml, 300);
        }, error => erroFirebase("Erro ao carregar cotações:", error));
    },
    produtosSpData: () => {
        return catalogoOnSnapshot('produtosSpData', produtosSpDataCollection, snapshot => {
            listaProdutosSpData = snapshot.docs.map(doc => ({ codigo: doc.id, ...doc.data() }));
            if (document.getElementById('spdata-lista-produtos')) renderListaProdutosSpData();
            // 2.19.3: os produtos do SP Data (~2.700 documentos) só sobem quando uma tela os usa; quem já está aberta se redesenha ao chegar.
            if (document.getElementById('central-fornecedores-container') && centralPedidoAtual) agendarRender('central-sp', () => renderCentralPedidoCompleto(centralPedidoAtual), 200);
            if (document.getElementById('xml-card-associacao') && nfeInfoAtual) renderAssociacaoCotacaoXml();
        }, error => erroFirebase("Erro ao carregar produtos SP Data:", error));
    },
    associacoesSpData: () => {
        return catalogoOnSnapshot('associacoesSpData', associacoesSpDataCollection, snapshot => {
            listaAssociacoesSpData = snapshot.docs.map(doc => ({ codigoSmartCompras: doc.id, ...doc.data() }));
            if (document.getElementById('central-fornecedores-container') && centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
            if (document.getElementById('xml-card-associacao') && nfeInfoAtual) renderAssociacaoCotacaoXml();
            agendarRender('reavaliarItensErp', () => reavaliarItensErp(false), 4000); // 2.11.0
        }, error => erroFirebase("Erro ao carregar associações SP Data:", error));
    },
    associacoesFornecedor: () => {
        return catalogoOnSnapshot('associacoesFornecedor', associacoesFornecedorCollection, snapshot => {
            bancoAssociacoesFornecedor = {};
            snapshot.docs.forEach(doc => { bancoAssociacoesFornecedor[doc.id] = doc.data(); });
            if (document.getElementById('xml-card-associacao') && nfeInfoAtual) renderAssociacaoCotacaoXml();
        }, error => erroFirebase("Erro ao carregar associações de fornecedor:", error));
    },
    // Histórico entradasErp: consumido pela tela de Histórico (Fase 6) via
    // montarHistoricoNfs(), sem coleção própria — só junta com nfsProcessadas
    // pela mesma chave natural (nf_serie) que as duas já usam.
    entradasErp: () => {
        return entradasErpCollection.onSnapshot(snapshot => {
            listaEntradasErp = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            window.__erpChegou = Date.now();   // 2.96.71: o aviso "NF não consta no ERP" só confere depois que a lista chegou
            atualizarGerenciarComDados();
            if (document.getElementById('historico-nfs-navegacao')) renderHistoricoNfs(); renderControleSeAtivo();
        }, error => erroFirebase("Erro ao carregar histórico de entradas do ERP:", error));
    },
    fornecedoresSpData: () => {
        return catalogoOnSnapshot('fornecedoresSpData', fornecedoresSpDataCollection, snapshot => {
            listaFornecedoresSpData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            salvarCacheFornecedores(listaFornecedoresSpData);
            if (document.getElementById('lista-cadastro-fornecedores-spdata') && typeof renderListaFornecedoresUnificada === 'function') renderListaFornecedoresUnificada();
            if (DOM.fornDatalist) popularDatalist();
        }, error => erroFirebase("Erro ao carregar cadastro de fornecedores SP Data:", error));
    },
    nfsProcessadas: () => {
        return nfsProcessadasCollection.onSnapshot(snapshot => {
            listaNfsProcessadas = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            atualizarGerenciarComDados();
            if (document.getElementById('central-fornecedores-container') && centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
            if (document.getElementById('historico-nfs-navegacao')) renderHistoricoNfs(); renderControleSeAtivo();
        }, error => erroFirebase("Erro ao carregar NFs processadas:", error));
    },
    relatorioGanhadores: () => {
        return relatorioGanhadoresCollection.onSnapshot(snapshot => {
            listaRelatorioGanhadores = snapshot.docs.map(doc => doc.data());
            if (document.getElementById('central-fornecedores-container') && centralPedidoAtual) renderCentralPedidoCompleto(centralPedidoAtual);
        }, error => erroFirebase("Erro ao carregar relatório de fornecedores ganhadores:", error));
    },
    anotacoes: () => {
        // 2.21.3: sem orderBy no Firestore. Anotações sem o campo atualizadoEm sumiam da consulta; agora vêm todas e a ordem é feita aqui.
        return anotacoesTextoCollection.onSnapshot(async snapshot => {
            listaAnotacoes = snapshot.docs.map(doc => ({id:doc.id, ...doc.data()}))
                .sort((x, y) => String(y.atualizadoEm || y.criadoEm || '').localeCompare(String(x.atualizadoEm || x.criadoEm || '')));

            // Migração única: se não existe nenhuma anotação nova ainda, mas havia
            // texto no campo antigo (uma anotação só), traz ele pra cá como a
            // primeira anotação, pra não perder o que já estava escrito.
            if (!migracaoAnotacoesAntigasFeita) {
                migracaoAnotacoesAntigasFeita = true;
                if (listaAnotacoes.length === 0 && appConfig.anotacoes && appConfig.anotacoes.trim()) {
                    const conteudoMigrado = appConfig.anotacoes.trim().split('\n').map(l => `<div>${l || '<br>'}</div>`).join('');
                    try {
                        await anotacoesTextoCollection.add({
                            titulo: 'Anotação',
                            conteudo: conteudoMigrado,
                            criadoEm: new Date().toISOString(),
                            atualizadoEm: new Date().toISOString()
                        });
                    } catch (e) { console.error('Erro ao migrar anotação antiga:', e); }
                    return; // o próprio snapshot vai disparar de novo com a nota migrada
                }
            }

            renderListaAnotacoes();
            if (document.getElementById('historico-nfs-navegacao')) renderHistoricoNfs(); renderControleSeAtivo();
        }, error => erroFirebase("Erro ao carregar anotações:", error));
    },
    leiturasChave: () => {
        // 2.91.1: documento único config/leiturasChave { lista:[{chave, criadoEm}] }; só é assinado quando o bloco "Buscar XML pela chave" é aberto
        return leiturasChaveDocRef.onSnapshot(doc => {
            const l = (doc.exists && Array.isArray(doc.data().lista)) ? doc.data().lista : [];
            listaLeiturasChave = l.filter(d => d && d.chave).sort((x, y) => String(y.criadoEm || '').localeCompare(String(x.criadoEm || '')));
            if (document.getElementById('busca-xml-recebidas')) renderLeiturasChaveRecebidas();
        }, error => erroFirebase("Erro ao carregar chaves recebidas:", error));
    }
};

// 2.19.2: o cartão do Gerenciar NF usa NFs processadas, ERP e cotações (pedido, aptidão). Ele era desenhado antes de esses dados chegarem e nunca
// era redesenhado: por isso "Pedido" ficava em branco e todas as NFs diziam que não passaram pela Entrada Segura.
// 2.75.0: notas cuja NF está com pendência para o financeiro (n.pendFin) saem do Repasse de NF e ficam só no Controle de NF
// retida = marcada (pendFin) OU a NF ligada à nota está com pendência ativa agora (cobre pendências marcadas antes da 2.75.0)
function notaRetidaPorPendencia(n) {
    if (n.pendFin) return true;
    try { const id = idEditorNfDaNota(n); if (!id) return false; const v = visaoNfPorId(id); return !!(v && pendEntregaDe(v.nf, v.erp)); } catch (e) { return false; }
}
function notasSaida() { return notasPendentes.filter(n => !n.emEspera && !notaRetidaPorPendencia(n)); }
function notasEmEspera() { return notasPendentes.filter(n => n.emEspera && !notaRetidaPorPendencia(n)); }
function atualizarGerenciarComDados() { if (DOM && DOM.listaNotas && notasPendentes.length) agendarRender('gerenciar', rebuildNotasPendentesList, 200); }
// 2.19.4: o cadastro de fornecedores (~1.200 documentos, quase não muda) fica guardado neste aparelho por até 12 h e só é lido de novo no Firebase
// quando o cache vence ou quando você abre uma tela que altera o cadastro (Fornecedores, Importar, Entrada/Editor de NF). Nessas telas ele volta a ser "ao vivo".
const FORN_CACHE_CHAVE = 'fornSpCacheV1', FORN_CACHE_MS = 12 * 3600 * 1000;
function uidAtualCache() { try { return (auth.currentUser && auth.currentUser.uid) || ''; } catch (e) { return ''; } }
function lerCacheFornecedores() {
    try {
        const c = JSON.parse(localStorage.getItem(FORN_CACHE_CHAVE) || 'null');
        return (c && c.uid && c.uid === uidAtualCache() && Array.isArray(c.lista) && c.lista.length && (Date.now() - c.em) < FORN_CACHE_MS) ? c : null;
    } catch (e) { return null; }
}
function salvarCacheFornecedores(lista) { try { localStorage.setItem(FORN_CACHE_CHAVE, JSON.stringify({ uid: uidAtualCache(), em: Date.now(), lista })); } catch (e) { } }
const DADOS_ESSENCIAIS = ['notas', 'historico'];
// leandromendonssa
const DADOS_SEGUNDO_PLANO = ['cotacoes', 'nfsProcessadas', 'entradasErp', 'associacoesSpData', 'associacoesFornecedor', 'relatorioGanhadores', 'anotacoes', 'xmlExcecoes']; // 2.19.3: produtosSpData saiu daqui (carrega por tela)
const DADOS_TODOS_TELAS = ['cotacoes', 'nfsProcessadas', 'entradasErp', 'associacoesSpData', 'associacoesFornecedor', 'produtosSpData', 'relatorioGanhadores', 'anotacoes', 'xmlExcecoes', 'fornecedoresSpData'];
// Quais coleções cada tela precisa. Telas que não aparecem aqui usam só o que já sobe na abertura.
const DADOS_POR_TELA = {
    'screen-fornecedores': ['fornecedoresSpData'],
    'screen-lote': ['nfsProcessadas'],
    'screen-manage': ['nfsProcessadas', 'entradasErp', 'cotacoes', 'anotacoes'],
    'screen-reports': ['cotacoes', 'anotacoes'],
    'screen-nf-editor': ['fornecedoresSpData', 'nfsProcessadas', 'entradasErp', 'cotacoes', 'associacoesSpData', 'associacoesFornecedor', 'produtosSpData', 'relatorioGanhadores', 'xmlExcecoes'],
    'screen-controle-nfs': ['nfsProcessadas', 'entradasErp', 'cotacoes'],
    'screen-equipamentos': ['nfsProcessadas', 'entradasErp'],
    'screen-xml-editor': ['fornecedoresSpData', 'nfsProcessadas', 'xmlExcecoes', 'associacoesFornecedor', 'associacoesSpData', 'cotacoes', 'produtosSpData', 'entradasErp'],
    'screen-spdata': ['produtosSpData', 'associacoesSpData'],
    'screen-historico-produto': ['produtosSpData', 'associacoesSpData', 'nfsProcessadas', 'cotacoes', 'relatorioGanhadores', 'fornecedoresSpData'],
    'screen-cotacoes': ['cotacoes', 'associacoesSpData', 'produtosSpData', 'nfsProcessadas', 'relatorioGanhadores', 'entradasErp', 'associacoesFornecedor'],
    'screen-cotacao-editor': ['cotacoes', 'associacoesSpData', 'produtosSpData', 'nfsProcessadas', 'relatorioGanhadores', 'entradasErp', 'associacoesFornecedor'],
    'screen-div-editar': ['cotacoes', 'associacoesSpData', 'produtosSpData', 'nfsProcessadas', 'entradasErp'],
    'screen-central-pedido': ['cotacoes', 'associacoesSpData', 'produtosSpData', 'nfsProcessadas', 'relatorioGanhadores', 'entradasErp', 'associacoesFornecedor'],
    'screen-auditoria-nova': ['cotacoes', 'associacoesSpData', 'produtosSpData', 'nfsProcessadas', 'relatorioGanhadores', 'entradasErp', 'associacoesFornecedor'],
    'screen-auditoria-central': ['cotacoes', 'nfsProcessadas', 'entradasErp', 'associacoesSpData', 'produtosSpData', 'associacoesFornecedor', 'relatorioGanhadores', 'anotacoes'],
    'screen-anotacoes': ['anotacoes'],
    'screen-anotacoes-editor': ['anotacoes'],
    'screen-import': ['fornecedoresSpData', 'entradasErp', 'nfsProcessadas', 'cotacoes', 'associacoesSpData', 'associacoesFornecedor', 'produtosSpData'],
    'screen-unir-forn': ['fornecedoresSpData'],   // 2.73.30: as telas novas do Modo Desenvolvedor também carregam o que usam (antes podiam mostrar dados antigos)
    'screen-saude-cad': ['fornecedoresSpData', 'nfsProcessadas', 'entradasErp', 'associacoesFornecedor'],
    'screen-testes-auto': ['fornecedoresSpData', 'nfsProcessadas', 'entradasErp', 'cotacoes'],
    'screen-backup': DADOS_TODOS_TELAS
};
// leandromendonssa
let assinaturasFeitas = {};
let timerSegundoPlano = null;

// 2.96.36: modo de carga dos dados, guardado só neste aparelho. 'economia' = como sempre foi (abertura enxuta, coleções
// por tela e em segundo plano); 'completo' = tudo sobe já na abertura (telas abrem prontas, gasta mais leituras).
const MODO_CARGA_CHAVE = 'dadosnf.modoCarga';
function modoCargaDados() { try { return localStorage.getItem(MODO_CARGA_CHAVE) === 'completo' ? 'completo' : 'economia'; } catch (e) { return 'economia'; } }
function definirModoCargaDados(modo) {
    try { localStorage.setItem(MODO_CARGA_CHAVE, modo === 'completo' ? 'completo' : 'economia'); } catch (e) { toast('Não foi possível guardar a escolha neste aparelho.'); return; }
    toast(modo === 'completo' ? 'Modo completo: recarregando…' : 'Modo economia: recarregando…');
    setTimeout(() => location.reload(), 600);
}
window.modoCargaDados = modoCargaDados; window.definirModoCargaDados = definirModoCargaDados;
window.cargaMs = window.cargaMs || {}; const _cargaT0 = {};   // tempo até a 1ª chegada de cada coleção (mostrado em Uso do Firebase)
window.cargaNotarChegada = function (col) { if (col && _cargaT0[col] != null && window.cargaMs[col] == null) window.cargaMs[col] = Math.round(performance.now() - _cargaT0[col]); };
function assinarDados(nome) {
    if (assinaturasFeitas[nome] || !ASSINATURAS_DADOS[nome]) return;
    assinaturasFeitas[nome] = true; _cargaT0[nome] = performance.now();
    try { dataUnsubscribers.push(ASSINATURAS_DADOS[nome]()); }
    catch (e) { assinaturasFeitas[nome] = false; console.error('Erro ao assinar ' + nome + ':', e); }
}
function garantirDadosDaTela(screenId) {
    if (!dadosAppInscritos) return;
    (DADOS_POR_TELA[screenId] || []).forEach(assinarDados);
}
// Sobe o que faltar, uma coleção por vez (a cada 350 ms), pra nunca travar a tela de uma vez só.
function agendarAssinaturasSegundoPlano() {
    clearTimeout(timerSegundoPlano);
    const fila = DADOS_SEGUNDO_PLANO.filter(n => !assinaturasFeitas[n]);
    const proximo = () => {
        if (!dadosAppInscritos) return;
        const nome = fila.shift();
        if (!nome) return;
        assinarDados(nome);
        timerSegundoPlano = setTimeout(proximo, 350);
    };
    timerSegundoPlano = setTimeout(proximo, 1500);
}

async function carregarEstado(){
    dataUnsubscribers.push(iniciarListenerConfiguracoes());
    dataUnsubscribers.push(iniciarListenerPrefsUsuario());
    DADOS_ESSENCIAIS.forEach(assinarDados);
    if (modoCargaDados() === 'completo') { DADOS_TODOS_TELAS.forEach(assinarDados); return; }   // 2.96.36: tudo na abertura
    const cacheForn = lerCacheFornecedores();
    if (cacheForn) { listaFornecedoresSpData = cacheForn.lista; if (DOM && DOM.fornDatalist) popularDatalist(); } else assinarDados('fornecedoresSpData');
    agendarAssinaturasSegundoPlano();
}

function handleSnapshotChanges(snapshot){
    const newNotas = snapshot.docs.map(doc => ({id:doc.id, ...doc.data()}));
    notasPendentes = newNotas;
    rebuildNotasPendentesList();
    
    // Atualiza funcionalidades dependentes. Notas marcadas como "pendente" (em
    // espera) ficam de fora do texto de exportação.
    DOM.saida.value = buildSaidaText(notasSaida());
    atualizarContadorExportacao();
    atualizarAreaRelatorios();
}

// --- OUTRAS FUNÇÕES AUXILIARES ---
// leandromendonssa
function rebuildNotasPendentesList(){
    renderControleSeAtivo(); // Fase 38
    if(!DOM.listaNotas) return;

    DOM.listaNotas.classList.toggle('selection-mode', selectionModeNotas);
    atualizarContadorGerenciar();
    atualizarAvisoRecursosGerenciar(); // Fase 40

    const createNotaHTML = nota => {
        const holdBadgeHTML = nota.emEspera ? `<span class="badge-pendente"><i class="fa-solid fa-clock"></i> Pendente</span>` : '';
        const holdChipHTML = nota.emEspera
            ? `<button class="action-chip hold-chip active" onclick="toggleEmEspera('${nota.id}')"><i class="fa-solid fa-rotate-left"></i> Retomar</button>`
            : `<button class="action-chip hold-chip" onclick="toggleEmEspera('${nota.id}')"><i class="fa-solid fa-clock"></i> Pendente</button>`;
        const arquivarChipHTML = `<button class="action-chip" onclick="event.stopPropagation(); arquivarNotaIndividual('${nota.id}')"><i class="fa-solid fa-box-archive"></i> Arquivar</button>`;
        const recursoHTML = nota.obs ? ` | Recurso: ${nota.obs}` : '';
        // Fase 11/12: aptidão pra saída + dados complementares (pedido,
        // CNPJ, destino, recurso confirmado) — sempre visível aqui, mesmo
        // fora do modo de seleção, só informativo, nunca bloqueia nada.
        const aptidao = calcularAptidaoSaidaNota(nota);
        const idNfEd = idEditorNfDaNota(nota); // 2.19.1: link para o Editor da NF (trocar pedido, itens...) direto do Gerenciar
        const recSugerido = (!nota.obs && aptidao.recursos && aptidao.recursos.length === 1) ? aptidao.recursos[0] : '';
        const aplicarRecursoHTML = (recSugerido && (Date.now() - _autoRecFalhouEm < 60000)) ? `<button class="action-chip" onclick="event.stopPropagation(); aplicarRecursoSugeridoNota('${nota.id}')">Aplicar recurso: ${recSugerido}</button>` : '';
        // 2.9.6: no cartão o selo é curto (o texto completo fica no title); antes ocupava até 3 linhas em letras minúsculas.
        const aptidaoCurta = { apta: '✓ Conferida', sem_cotacao: '✓ Compra direta', sem_pedido: 'Sem pedido vinculado', auditoria_pendente: 'Pendência relatada', pendencia_relatada: 'Pendência relatada', divergencia_com_auditoria_resolvida: 'Divergência resolvida', divergencia_sem_auditoria: '⚠ Divergência' }[aptidao.status] || aptidao.label;
        const aptidaoHTML = `<span class="xml-item-badge ${aptidao.badge} ctl-link" title="${aptidao.label.replace(/"/g, '&quot;')}" onclick="event.stopPropagation(); irParaAptidaoNota('${nota.id}')">${aptidaoCurta}</span>`;
        // Checkbox da seleção em lote (edição)
        const checkboxHTML = `<label class="nota-select-checkbox" onclick="event.stopPropagation()"><input type="checkbox" ${notasSelecionadas.has(nota.id) ? 'checked' : ''} onchange="toggleNotaSelecionada('${nota.id}')"></label>`;

        // 2.9.0: cartão no padrão do app (iniciais, título "APELIDO 1234", status, datas, valor, aptidão e ações com nome completo).
        const diasVenc = calcularDiasParaVencimento(nota.vencimento);
        const prazoTxt = diasVenc === null ? '—' : diasVenc < 0 ? `há ${Math.abs(diasVenc)} dia${Math.abs(diasVenc) === 1 ? '' : 's'}` : diasVenc === 0 ? 'hoje' : `em ${diasVenc} dia${diasVenc === 1 ? '' : 's'}`;
        const prazoCls = diasVenc !== null && diasVenc <= 0 ? ' atr' : (diasVenc !== null && diasVenc <= 3 ? ' pro' : '');
        const IC = (typeof ICONES_CTRL !== 'undefined') ? ICONES_CTRL : {};
        const bt = (icone, rotulo, fn) => `<button type="button" onclick="${fn}">${IC[icone] || ''}<span>${rotulo}</span></button>`;
        const titulo = tituloFornNf(nota.fornecedor, aptidao.cnpjFornecedor, nota.nf);
        const venc = String(nota.vencimento || '').replace(/^(\d{2}\/\d{2}\/)\d{2}(\d{2})$/, '$1$2') || '—';
        const valorTxt = nota.valor ? 'R$ ' + String(nota.valor).replace(/^R\$\s*/, '') : '—';
        // 2.78.0: caixa cinza = "Observação: <o que sai no texto>" (nota.obs). Sem CNPJ, sem destino e sem "Recurso:" (redundantes). NF manual ganha o prefixo "Nota manual".
        const obsTxt = (nota.obs && String(nota.obs).trim()) || ((aptidao.recursos && aptidao.recursos.length) ? aptidao.recursos.join(', ') : 'não definida');
        const infPartes = idNfEd ? [`Observação: ${obsTxt}`] : ['Nota manual', `Observação: ${obsTxt}`];
        const pendIdJs = (idNfEd ? String(idNfEd) : 'nota:' + nota.id).replace(/'/g, "\\'");
        const dvNota = (typeof divergenciaNotaComFonte === 'function') ? divergenciaNotaComFonte(nota) : null;
        const divergHTML = dvNota ? `<div class="ctl-inf" style="margin-top:6px"><div style="margin-bottom:6px">⚠ A ${dvNota.fonte.origem} mudou: ${dvNota.difs.join(' · ')}</div><button class="action-chip" onclick="event.stopPropagation(); usarDadosDaNf('${nota.id}')">Usar da ${dvNota.fonte.origem}</button></div>` : '';
        const infHTML = (infPartes.length || aplicarRecursoHTML) ? `<div class="ctl-inf">${infPartes.join(' · ')}${aplicarRecursoHTML ? `<div style="margin-top:8px">${aplicarRecursoHTML}</div>` : ''}</div>` : '';
        return `${checkboxHTML}<div class="ctl-top"><div class="ctl-av">${avatarFornConteudo(nota.fornecedor)}</div>
            <div class="ctl-nm"><b>${titulo}</b><small>Criada em ${(new Date(nota.dataCriacao)).toLocaleDateString('pt-BR')}</small></div>
            ${nota.emEspera ? '<span class="ctl-st m">Em espera</span>' : ''}</div>
        <div class="ctl-vl"><b>${valorTxt}</b>${aptidao.status === 'nao_conferida' ? '' : aptidaoHTML}</div>
        <div class="ctl-dd"><div><span>Vencimento</span><strong>${venc}</strong></div><div><span>Prazo</span><strong class="${prazoCls.trim()}">${prazoTxt}</strong></div><div${aptidao.pedido ? ` class="ctl-link" onclick="event.stopPropagation(); irParaPedidoFornecedor('${aptidao.pedido}', '${aptidao.cnpjFornecedor || ''}')"` : ''}><span>Pedido</span><strong>${aptidao.pedido || '—'}</strong></div></div>
        ${infHTML}
        ${divergHTML}
        <div class="ctl-bar" style="grid-template-columns:repeat(5,1fr)">${idNfEd ? bt('ger', 'Editar NF', `abrirEditorNf('${String(idNfEd).replace(/'/g, "\\'")}')`) : bt('ed', 'Editar', `toggleEditPanel(this, '${nota.id}')`)}${bt('pend', 'Pendência', `abrirPendenciaEntrega('${pendIdJs}')`)}${nota.emEspera ? bt('reab', 'Retomar', `toggleEmEspera('${nota.id}')`) : bt('esp', 'Espera', `toggleEmEspera('${nota.id}')`)}${bt('arq', 'Arquivar', `event.stopPropagation(); arquivarNotaIndividual('${nota.id}')`)}${bt('del', 'Excluir', `deletarNota('${nota.id}')`)}</div><div class="edit-panel"></div>`;
    };

    // Fase 38: Gerenciar NF = só o que foi escolhido pra Saída de Texto; as retidas (Pendente) ficam na aba "Em espera".
    /* leandromendonssa */
    const notasParaExibir = notasPendentes.filter(n => !notaRetidaPorPendencia(n) && (abaGerenciar === 'espera' ? !!n.emEspera : !n.emEspera));
    if (typeof ordenarNotasGerenciar === 'function') ordenarNotasGerenciar(notasParaExibir);   // 2.41.0: Ordenar (js/54)
    if(notasParaExibir.length===0){
        DOM.listaNotas.innerHTML = abaGerenciar === 'espera'
            ? `<div class="empty-state">Nenhuma nota em espera. As notas que você colocar em espera aparecem aqui.</div>`
            : `<div class="vazio-acao"><div class="ic"><i class="fa-solid fa-check"></i></div><b>${LING.fixa('vazio-saida', {t:'Nada para saída agora'}).t || 'Nada para saída agora'}</b><p>${LING.fixa('vazio-saida', {p:'Todas as notas já foram para a relação.'}).p || 'Todas as notas já foram para a relação.'}</p><button type="button" class="actions-button is-ghost" onclick="switchToScreen('screen-reports','Relatórios')">Ver todas as NFs</button></div>`;
        return;
    }
    
    // Fase 38: tirar a mensagem de "vazio" de antes (ao trocar de aba ela ficava embaixo dos cartões)
    DOM.listaNotas.querySelectorAll(':scope > .empty-state, :scope > .vazio-acao').forEach(el => el.remove());   // 2.96.89: o aviso "Nada para saída agora" (vazio-acao) também sai quando chegam notas
    // Diffing simples
    const domNoteIds = new Set(Array.from(DOM.listaNotas.children).map(li=>li.dataset.noteId));
    const newNoteIds = new Set(notasParaExibir.map(n=>n.id));
    for(const id of domNoteIds){ if(!newNoteIds.has(id)){ const el=DOM.listaNotas.querySelector(`div[data-note-id="${id}"]`); if(el)el.remove(); } }
    const getNotaClassName = (nota) => `nota-item ${nota.enviada?'nota-enviada':''} ${nota.emEspera?'nota-pendente':''}`.trim();
    notasParaExibir.forEach((nota,index)=>{
        const existingEl = DOM.listaNotas.querySelector(`div[data-note-id="${nota.id}"]`);
        const newHTML = createNotaHTML(nota);
        if(existingEl){
            if(existingEl.innerHTML!==newHTML){
                existingEl.innerHTML=newHTML;
                existingEl.className=getNotaClassName(nota);
                if(!document.hidden) existingEl.classList.add('highlight-update');
            }
        } else {
            const div=document.createElement('div');
            div.className=getNotaClassName(nota);
            div.dataset.noteId=nota.id;
            div.innerHTML=newHTML;
            const referenceNode=DOM.listaNotas.children[index];
            DOM.listaNotas.insertBefore(div,referenceNode||null);
            if(!document.hidden) div.classList.add('highlight-update');
        }
    });
    // 2.41.0: coloca os cartões já existentes na ordem escolhida (o diff acima só insere os novos)
    notasParaExibir.forEach(n => { const el = DOM.listaNotas.querySelector(`div[data-note-id="${n.id}"]`); if (el) DOM.listaNotas.appendChild(el); });
    aplicarFiltroGerenciar();
}

// --- SELEÇÃO EM LOTE DE NOTAS (Gerenciar) ---

let filtroGerenciarTexto = '';

// Busca por NF ou fornecedor na tela Gerenciar. Só esconde/mostra os cards já
// renderizados (não re-renderiza), pra não perder painéis abertos/edições em
// andamento. Reaplicada automaticamente a cada atualização da lista.
function filtrarNotasGerenciar(texto) {
    filtroGerenciarTexto = texto;
    aplicarFiltroGerenciar();
}

function aplicarFiltroGerenciar() {
    const termo = filtroGerenciarTexto.trim().toUpperCase();
    document.querySelectorAll('#lista-notas-pendentes .nota-item').forEach(el => {
        if (!termo) { el.style.display = ''; return; }
        const nota = notasPendentes.find(n => n.id === el.dataset.noteId);
        if (!nota) { el.style.display = ''; return; }
        const aptidao = calcularAptidaoSaidaNota(nota);
        const alvo = [nota.nf, nota.fornecedor, aptidao.pedido].filter(Boolean).join(' ').toUpperCase();
        el.style.display = alvo.includes(termo) ? '' : 'none';
    });
}

let abaGerenciar = 'saida';
function alternarAbaGerenciar(aba) {
    abaGerenciar = aba;
    const sc = document.getElementById('screen-manage'); if (sc) sc.classList.toggle('modo-exportar', aba === 'exportar');
    if (aba === 'exportar') { try { DOM.saida.value = buildSaidaText(notasSaida()); atualizarContadorExportacao(); } catch (e) { console.error('Exportar texto:', e); } }
    if (notasSelecionadas.size) { notasSelecionadas.clear(); atualizarBulkBarNotas(); } // Fase 40: a seleção não atravessa abas
    rebuildNotasPendentesList();
}
function atualizarContadorGerenciar() {
    const contSaida = document.getElementById('gerenciar-cont-saida'), contEspera = document.getElementById('gerenciar-cont-espera');
    if (contSaida) contSaida.textContent = notasSaida().length;
    if (contEspera) contEspera.textContent = notasEmEspera().length;
    document.querySelectorAll('#gerenciar-abas .xml-filtro-btn').forEach(b => b.classList.toggle('active', b.dataset.aba === abaGerenciar));
    const counterEl = document.getElementById('manage-counter');
    if (!counterEl) return;
    const total = notasPendentes.filter(n => !notaRetidaPorPendencia(n)).length;
    const pendentesCount = notasEmEspera().length;
    // Fase 33: texto curto pra não espremer o título "Gerenciar NF"; o completo fica no title.
    counterEl.textContent = `${total}${pendentesCount > 0 ? ` · ${pendentesCount} pend.` : ''}`;
    counterEl.title = `${total} nota${total === 1 ? '' : 's'}${pendentesCount > 0 ? ` · ${pendentesCount} pendente${pendentesCount === 1 ? '' : 's'}` : ''}`;
}


// ---- 2.21.0: histórico de NFs arquivadas. Só as dos últimos 2 meses entram na abertura; as mais antigas
// ficam no servidor e vêm sob demanda (relatórios, controle, conferência de NF repetida).
const HISTORICO_JANELA_MESES = 2;
let historicoParcial = false, historicoEscuta = null, historicoCarregando = false;
// Só uma escuta de histórico por vez. Cada escuta é desligada UMA vez (ao ser trocada ou no reset),
// senão o Firestore 8.10 entra em "Unexpected state" e para de gravar.
function historicoDesligar() {
    const e = historicoEscuta; historicoEscuta = null; historicoCarregando = false;
    if (e) { try { e.parar(); } catch (err) { console.warn('Histórico: desligar', err); } }
}
function historicoLimiteIso() { const d = new Date(); d.setMonth(d.getMonth() - HISTORICO_JANELA_MESES); return d.toISOString(); }
// 'dd/mm/aaaa, hh:mm:ss' (texto antigo do arquivamento) → ISO. Texto irreconhecível vira data antiga (vai para o grupo "antigo").
function historicoDataDoTexto(t) {
    const m = String(t || '').match(/(\d{2})\/(\d{2})\/(\d{4})(?:,?\s+(\d{2}):(\d{2}))?/);
    if (!m) return '1900-01-01T00:00:00.000Z';
    return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).toISOString();
}
// Uma vez só: grava arquivadoEmIso nas NFs antigas (feito na sessão de carga completa). Depois disso a flag config/historicoMigracao.feito = true libera a carga parcial.
async function historicoBackfill(docs) {
    const faltam = docs.filter(d => !d.data().arquivadoEmIso);
    if (!faltam.length) return;
    for (let i = 0; i < faltam.length; i += 400) {
        const b = firestore.batch();
        faltam.slice(i, i + 400).forEach(d => b.update(d.ref, { arquivadoEmIso: historicoDataDoTexto(d.data().dataHistorico) }));
        await b.commit();
    }
    await firestore.collection('config').doc('historicoMigracao').set({ feito: true, quando: new Date().toISOString(), docs: faltam.length }, { merge: true });
}
function historicoAssinar(completo) {
    historicoDesligar();
    historicoParcial = !completo;
    historicoCarregando = true;
    const q = completo
        ? historicoCollection.orderBy('dataHistorico', 'desc')
        : historicoCollection.where('arquivadoEmIso', '>=', historicoLimiteIso()).orderBy('arquivadoEmIso', 'desc');
    const minha = { parar: null };
    historicoEscuta = minha;
    minha.parar = q.onSnapshot(snapshot => {
        if (historicoEscuta !== minha) return;   // escuta antiga: ignora
        historicoNotas = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        historicoCarregando = false;
        popularListaHistorico();
        if (typeof renderControleSeAtivo === 'function') renderControleSeAtivo();
        if (completo) historicoBackfill(snapshot.docs).catch(e => console.warn('Histórico (migração):', e && e.code));
    }, error => { historicoCarregando = false; erroFirebase("Erro ao carregar histórico:", error); });
}
async function historicoIniciar() {
    let pronto = false;
    try { const c = await firestore.collection('config').doc('historicoMigracao').get(); pronto = !!(c.exists && c.data().feito === true); } catch (e) { pronto = false; }
    historicoAssinar(!pronto);
}
// Carrega todas as arquivadas (botão "Carregar todas" e filtro "arquivada"/"todas" nos relatórios).
function historicoCarregarTudo() {
    if (!historicoParcial) return;
    historicoAssinar(true);
    if (typeof renderControleSeAtivo === 'function') renderControleSeAtivo();
    if (typeof popularListaHistorico === 'function') popularListaHistorico();
}
// Antes de conferir se uma NF já foi arquivada, busca no servidor as que possam bater (modo parcial).
async function historicoPrepararNfs(nfs) {
    if (!historicoParcial) return;
    const vals = new Set();
    (nfs || []).forEach(n => { const t = String(n || '').trim(); if (t) { vals.add(t); const d = t.replace(/\D/g, ''); if (d) vals.add(d); } });
    const lista = [...vals];
    for (let i = 0; i < lista.length; i += 10) {
        try {
            const s = await historicoCollection.where('nf', 'in', lista.slice(i, i + 10)).get();
            s.docs.forEach(d => { if (!historicoNotas.some(h => h.id === d.id)) historicoNotas.push({ id: d.id, ...d.data() }); });
        } catch (e) { console.warn('Histórico sob demanda:', e && e.code); }
    }
}
function historicoBannerHTML() {
    if (!historicoParcial && !historicoCarregando) return '';
    if (historicoCarregando) return `<div class="acao-legado"><div class="ctl-card" style="margin:0"><div class="uso-barra" style="margin:4px 0 8px"><i style="width:40%;opacity:.5"></i></div><div class="xml-item-meta">Carregando as notas arquivadas…</div></div></div>`;
    return `<div class="acao-legado"><div class="ctl-card" style="margin:0"><div class="xml-item-meta">Mostrando as notas arquivadas dos últimos ${HISTORICO_JANELA_MESES} meses. As mais antigas ficam no servidor e são buscadas quando precisar.</div><div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="historicoCarregarTudo()">Carregar todas as arquivadas</button></div></div></div>`;
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/05-listeners-dados.js'] = '2.96.89';
