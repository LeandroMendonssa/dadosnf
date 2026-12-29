// 17-historico-controle-nfs.js — Histórico de NFs (Fase 6) e Controle de NFs (Fase 38)
// Parte do script do app (v2.0.1). Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// --- HISTÓRICO (FASE 6): visão consolidada Ano → Mês → NF ---
// ===================================================================
// Só leitura/junção sobre dados que já existem — nfsProcessadas, entradasErp,
// listaCotacoes, listaAnotacoes, listaFornecedoresSpData — nenhuma coleção
// nova, nenhuma cópia gravada no Firestore. Organiza pela data de
// lançamento/entrada (nunca vencimento). Uma NF nunca aparece duplicada
// porque a junção usa a mesma chave natural (nf_serie) que nfsProcessadas e
// entradasErp já usam como id de documento — não é uma chave nova inventada
// aqui, então continua funcionando com dados antigos gravados antes desta
// tela existir.
//
// Ajuste pedido após a primeira entrega: o usuário não deve ter a sensação
// de que existem dois Históricos. Por isso NÃO existe mais uma aba separada
// "Notas arquivadas" — o antigo arquivo simples (historicoNotas, do fluxo
// manual de Gerenciar Notas) aparece DENTRO da mesma linha do tempo Ano→Mês,
// como um tipo de registro claramente identificado como legado (ver
// montarHistoricoNotasLegado). Ele NÃO é cruzado/deduplicado com
// nfsProcessadas/entradasErp porque seu campo "nf" é texto livre digitado
// manualmente, sem série garantida — não existe uma chave natural confiável
// em comum pra fazer esse casamento com segurança. Continua sendo uma fonte
// de dados tecnicamente separada (coleção "historico" já existente,
// preservada sem alteração), só deixou de ter uma UI própria de destaque.

let historicoFiltroTexto = '';
// Abre automaticamente no Ano/Mês corrente — não fica esperando o usuário
// clicar em Ano e depois Mês pra ver algo. Se não houver registro no mês
// atual, a navegação permanece nele (ver renderHistoricoNfs) e mostra que
// está vazio, em vez de redirecionar pra outro período.
const HOJE_HISTORICO = new Date();
let historicoAnoSelecionado = String(HOJE_HISTORICO.getFullYear());
let historicoMesSelecionado = String(HOJE_HISTORICO.getMonth() + 1).padStart(2, '0');
let historicoNfExpandida = null;

const NOMES_MESES_HISTORICO = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

// ===================================================================
// --- FASE 38: CONTROLE DE NFs ---
// ===================================================================
// Visão única do ciclo da NF, SÓ LEITURA do que já existe (nada de coleção nova):
//   Em aberto  = Recebida (entrou por XML/relatório ERP e ainda não está na relação) + Na relação + Em espera
//   Arquivadas = foi pro financeiro (ERP "arquivada" ou nota arquivada)
//   Diretas    = não vai ao financeiro (fornecedor ignorado no ERP, ou marcada NF a NF)
// Junta XML + ERP pela mesma chave nf_serie (igual ao Histórico). Nota digitada à mão NÃO é cruzada com
// XML/ERP por nome (não existe chave confiável): ela só entra ligada a uma NF quando o vínculo é explícito
// (notaVinculadaId, gravado ao importar do ERP ou ao "Enviar para a relação" daqui).
let abaControle = 'aberto';
let filtroControle = '';
let selecaoControleAtiva = false;
const selecionadasControle = new Set();
let limiteControle = 60;
const mesesControleAbertos = new Set(), mesesControleFechados = new Set(); // 2.9.0: só o mês atual abre sozinho
let envioPendenteControle = null; // { chave, nf, erpId, nfId } — "Enviar para a relação" aguardando o Salvar do Adicionar

function renderControleSeAtivo() {
    agendarRender('controle', () => {
        const tela = document.getElementById('screen-controle-nfs');
        if (tela && tela.classList.contains('active')) renderControleNfs();
    });

    renderAuditoriaRetroSeAtiva(); // 2.11.0
    if (typeof renderCentralAuditoriaSeAtiva === 'function') renderCentralAuditoriaSeAtiva(); // 2.19.0
    if (typeof renderAtencaoSeAtiva === 'function') renderAtencaoSeAtiva(); // 2.11.3
    agendarRender('reavaliarItensErp', () => reavaliarItensErp(false), 4000); // 2.11.0: itens do ERP acompanham as associações novas
    renderEditorNfSeAtivo(); // 2.0.7: o Editor da NF acompanha qualquer mudança de dado
    agendarRender('alinharVinculosErp', alinharVinculosErpComNfs, 3000); // 2.0.8: corrige vínculos do ERP desatualizados
}

function montarControleNfs() {
    const itens = [];
    const notasPorId = {};
    notasPendentes.forEach(n => { notasPorId[n.id] = n; });
    const notasLigadas = new Set();
    // 2.0.5: pareamento pelo número da NF (ver parearNfsEErps) — XML + ERP da mesma NF viram uma linha só.
    const chaveNorm = (n, serie) => { const k = normNfNumero(n); if (!k) return null; const sr = normSerieNf(serie); return sr ? `${k}_${sr}` : k; };
    const porChave = parearNfsEErps(listaNfsProcessadas, listaEntradasErp, (nf, erp) => { const r = nf || erp; return chaveNorm(r.nf, r.serie); });

    Object.keys(porChave).forEach(ch => {
        const { nf, erp } = porChave[ch];
        const numeroNf = (nf && nf.nf) || (erp && erp.nf) || ch;
        const cnpj = (nf && nf.cnpjFornecedor) || (erp && erp.cnpjFornecedor) || null;
        const docForn = cnpj ? docFornecedorSpDataPorCnpj(cnpj) : null;
        const nomeFornecedor = nomeTextoSeguro((erp && erp.fornecedorNomeEditado) || (nf && nf.fornecedorNomeEditado) || (docForn ? (apelidoFornecedorDoc(docForn).nome || docForn.nomeReal) : ((nf && nf.fornecedor) || (erp && erp.fornecedorNomeRelatorio) || '')));
        // 2.96.25: mesma regra da data de entrada do editor (dataEntradaNf).
        let dataISO = dataEntradaNf(nf, erp);

        let situacao = 'recebida', subtipo = null, nota = null;
        const notaId = (erp && erp.notaVinculadaId) || (nf && nf.notaVinculadaId) || null;
        // 2.96.24: NF cancelada é estado final — vence qualquer outro (arquivada, na relação...). O botão só aparece
        // para NF recebida, então na prática ela não tem nota ligada; a checagem primeiro aqui é só garantia.
        if (nf && nf.cancelada) situacao = 'cancelada';
        else if (erp && erp.statusFluxo === 'arquivada') situacao = 'arquivada';
        else if (erp && erp.statusFluxo === 'historico_direto') { situacao = 'direta'; subtipo = erp.bloqueioFornecedor ? 'fornecedor' : (erp.marcadaDireta ? 'marcada' : 'fornecedor'); }
        else if (!erp && nf && nf.semFinanceiro) { situacao = 'direta'; subtipo = 'marcada'; }
        else if (!erp && nf && nf.enviadoFinanceiro) situacao = 'arquivada'; // 2.9.0: "Enviada ao financeiro" marcada direto no Controle
        else if (notaId && notasPorId[notaId]) { nota = notasPorId[notaId]; notasLigadas.add(nota.id); situacao = nota.emEspera ? 'em_espera' : 'na_relacao'; }
        else if (!erp && nf && nf.notaVinculadaId && historicoNotas.some(h => h.nfChave === nf.id)) situacao = 'arquivada'; // nota ligada já foi arquivada
        // (nota ligada que sumiu sem ser arquivada = foi excluída: a NF volta a pedir decisão)
        // Fase 44: cada dado tem fallback — nota ligada > ERP > XML (valor total e 1º vencimento da duplicata).
        const vencXml = nf && Array.isArray(nf.vencimentos) && nf.vencimentos[0] ? String(nf.vencimentos[0]).slice(0, 10).split('-').reverse().join('/') : '';
        const parcelaErp = erp && Array.isArray(erp.parcelas) && erp.parcelas[0] ? erp.parcelas[0] : null;
        const valorTxt = (nota && nota.valor) || (erp && erp.valor && String(erp.valor)) || (nf && nf.valorTotal ? formatarValorMonetarioBR(nf.valorTotal) : '') || (parcelaErp && parcelaErp.valor ? formatarValorMonetarioBR(parcelaErp.valor) : '');
        const venc = (nota && nota.vencimento) || (erp && erp.vencimento) || (parcelaErp && parcelaErp.data) || vencXml || '';
        itens.push({ chave: 'nf:' + ch, tipo: 'nf', ch, numeroNf, serie: (nf && nf.serie) || (erp && erp.serie) || '', nomeFornecedor, cnpj, dataISO, situacao, subtipo, nota, nf, erp, valorTxt, venc,
            pedido: (nf && nf.pedido) || (erp && erp.vinculo && erp.vinculo.status === 'confirmado' && erp.vinculo.pedido) || null });
    });
    // 2.0.5: nota digitada em "Adicionar" (ou já arquivada) com o MESMO nº de uma NF "Recebida" é a mesma NF: junta na linha
    // da NF em vez de aparecer duas vezes. O fornecedor só confirma (mesma regra do pareamento acima).
    const nfsRecebidas = itens.filter(it => it.tipo === 'nf' && it.situacao === 'recebida');
    const acharNfDaNota = (numero, nomeForn, valor, universo = nfsRecebidas) => {
        const num = normNfNumero(numero); if (!num) return null;
        const descNota = descFornecedor(null, nomeForn);
        let melhor = null, forca = 0;
        universo.forEach(it => {
            if (it.nota || it.notaLegado || normNfNumero(it.numeroNf) !== num) return;
            const descNf = descFornecedor(it.cnpj, it.nomeFornecedor, it.nf && it.nf.fornecedor, it.erp && it.erp.fornecedorNomeRelatorio);
            const f = forcaMesmoFornecedor(descNota, descNf, valor, it.valorTxt);
            if (f > forca) { forca = f; melhor = it; }
        });
        return melhor;
    };
    notasPendentes.forEach(n => {
        if (notasLigadas.has(n.id)) return;
        const alvo = acharNfDaNota(n.nf, n.fornecedor, n.valor);
        if (!alvo) return;
        alvo.nota = n; alvo.situacao = n.emEspera ? 'em_espera' : 'na_relacao'; notasLigadas.add(n.id);
        if (!alvo.valorTxt) alvo.valorTxt = n.valor || ''; if (!alvo.venc) alvo.venc = n.vencimento || '';
    });
    // notas digitadas à mão (ou de outro caminho) que não estão ligadas a nenhuma NF
    notasPendentes.forEach(n => {
        if (notasLigadas.has(n.id)) return;
        itens.push({ chave: 'nota:' + n.id, tipo: 'nota', numeroNf: n.nf || '(sem NF)', serie: '', nomeFornecedor: nomeTextoSeguro(n.fornecedor), cnpj: null, dataISO: (n.dataCriacao || '').slice(0, 10) || null,
            situacao: n.emEspera ? 'em_espera' : 'na_relacao', subtipo: null, nota: n, nf: null, erp: null, valorTxt: n.valor || '', venc: n.vencimento || '', pedido: null });
    });
    // notas já arquivadas; as que vieram de uma NF (erpChave/nfChave) já aparecem pela própria NF
    montarHistoricoNotasLegado().forEach(l => {
        const n = l.notaLegado;
        if (n.erpChave || n.nfChave) return;
        // 2.0.5/2.0.7: o registro simples arquivado da MESMA NF (qualquer situação dela) entra na linha da NF, não vira outra linha.
        const alvoLegado = acharNfDaNota(l.numeroNf, l.nomeFornecedor, n.valor, itens.filter(it => it.tipo === 'nf'));
        if (alvoLegado) { alvoLegado.notaLegado = n; if (alvoLegado.situacao === 'recebida') alvoLegado.situacao = 'arquivada'; return; }
        // a mesma nota arquivada duas vezes (mesmo nº, fornecedor e valor): o 2º registro também entra na NF, sem virar outra linha
        const descLeg = descFornecedor(null, l.nomeFornecedor);
        const alvoRepetido = itens.find(it => it.tipo === 'nf' && it.notaLegado && normNfNumero(it.numeroNf) === normNfNumero(l.numeroNf)
            && valoresNfIguais(n.valor, it.notaLegado.valor)
            && forcaMesmoFornecedor(descLeg, descFornecedor(it.cnpj, it.nomeFornecedor, it.nf && it.nf.fornecedor, it.erp && it.erp.fornecedorNomeRelatorio), n.valor, it.valorTxt) >= 2);
        if (alvoRepetido) { (alvoRepetido.notasLegadoExtras = alvoRepetido.notasLegadoExtras || []).push(n); return; }
        itens.push({ chave: l.chave, tipo: 'legado', numeroNf: l.numeroNf, serie: '', nomeFornecedor: l.nomeFornecedor, cnpj: null, dataISO: l.dataISO,
            situacao: 'arquivada', subtipo: null, nota: n, nf: null, erp: null, valorTxt: n.valor || '', venc: n.vencimento || '', pedido: null });
    });
    // Fase 41: NF "Recebida" que parece já existir como nota (mesmo nº + mesmo valor): sinaliza, nunca junta sozinho.
    const legadosLivres = historicoNotas.filter(h => !h.erpChave && !h.nfChave);
    itens.forEach(it => {
        if (it.tipo !== 'nf' || it.situacao !== 'recebida') return;
        const bate = n => normNfNumero(n.nf) === normNfNumero(it.numeroNf) && valoresNfIguais(n.valor, it.valorTxt);
        const pend = notasPendentes.filter(n => !notasLigadas.has(n.id) && bate(n));
        const hist = legadosLivres.filter(bate);
        if (pend.length === 1) it.possivelNota = { tipo: 'pendente', nota: pend[0] };
        else if (!pend.length && hist.length === 1) it.possivelNota = { tipo: 'historico', nota: hist[0] };
    });
    itens.sort((a, b) => (b.dataISO || '').localeCompare(a.dataISO || ''));
    return itens;
}

function abaDoItemControle(it) {
    // 2.9.0: a aba "Diretas" saiu — as diretas ficam em Arquivadas, com a etiqueta "Direta".
    // 2.96.24: a cancelada também vai para Arquivadas, com a etiqueta "Cancelada".
    if (it.situacao === 'arquivada' || it.situacao === 'direta' || it.situacao === 'cancelada') return 'arquivadas';
    return 'aberto';
}

function alternarAbaControle(aba) { abaControle = aba; limiteControle = 60; selecionadasControle.clear(); renderControleNfs(); }
function filtrarControle(texto) { filtroControle = texto || ''; limiteControle = 60; renderControleNfs(); }
function carregarMaisControle() { limiteControle += 60; renderControleNfs(); }
function alternarSelecaoControle() { selecaoControleAtiva = !selecaoControleAtiva; selecionadasControle.clear(); renderControleNfs(); }
function toggleSelecionadaControle(chave) { if (selecionadasControle.has(chave)) selecionadasControle.delete(chave); else selecionadasControle.add(chave); renderControleNfs(); }

// ---- 2.9.0: cartão do Controle (padrão novo) ----
const ICONES_CTRL = {
    fin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>',
    dir: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    rel: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    ed: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    reab: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/></svg>',
    esp: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    arq: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>',
    dvg: '<svg viewBox="0 0 24 24"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17v.01"/></svg>',
    novo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    pend: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
    ger: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>',
    pdf: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 11v6M9.5 14.5 12 17l2.5-2.5"/></svg>',
    xml: '<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/></svg>'
};
// leandromendonssa
function iniciaisControle(nome) {
    return String(nome || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
}
function dataCurtaControle(iso) {
    return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : '—';
}
// 2.96.25: data de entrada da NF — a mesma do "Lançada" do Controle: data real do ERP quando o
// relatório já subiu, senão a emissão, senão o dia que a NF entrou no app (processadoEm).
function dataEntradaNf(nf, erp) {
    if (erp && erp.data) { const iso = (typeof converterDataBRparaISO === 'function') ? converterDataBRparaISO(erp.data) : ''; if (iso) return iso; }
    if (nf && nf.emissao) return String(nf.emissao).slice(0, 10);
    if (nf && nf.processadoEm) return String(nf.processadoEm).slice(0, 10);
    return null;
}
function vencCurtoControle(br) {
    const m = String(br || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[1]}/${m[2]}/${m[3].slice(2)}` : (br || '—');
}
// 2.9.7: cada pendência sabe onde se resolve (tipo): 'erp' e 'xml' abrem o Editor da NF no ponto certo, 'gerenciar' abre a nota
// na relação, 'divergencia' abre o pedido no item com divergência. Sem tipo = só informação (ex.: vencida).
function pendenciasDetalhadasControle(it) {
    const p = [];
    if (abaDoItemControle(it) !== 'aberto') return p;
    if (it.possivelNota) p.push({ txt: `parece já existir como nota ${it.possivelNota.tipo === 'pendente' ? 'na relação' : 'arquivada'}`, tipo: it.possivelNota.tipo === 'pendente' && it.nota ? 'gerenciar' : null });
    if (it.situacao === 'recebida' && it.erp && it.erp.avisoJaExisteNotaManual) p.push({ txt: 'já tem nota manual na relação', tipo: null });
    if (it.tipo === 'nf') {
        if (!it.nf) p.push({ txt: 'sem XML processado', tipo: 'xml', info: true }); // 2.19.1: aviso discreto, não conta como pendência
        if (!it.erp) p.push({ txt: 'ERP ainda não importado', tipo: it.nf ? 'erp' : null, info: true, erpInfo: true }); // 2.24.4: sem relatório ERP subido não é pendência da NF
    }
    if (it.situacao === 'em_espera') p.push({ txt: 'em espera', tipo: it.nota ? 'gerenciar' : null });
    const dias = calcularDiasParaVencimento(it.venc);
    if (dias !== null && dias < 0) p.push({ txt: `vencida há ${Math.abs(dias)} dia${Math.abs(dias) === 1 ? '' : 's'}`, tipo: null });
    return p;
}
function pendenciasDoItemControle(it) { return pendenciasDetalhadasControle(it).filter(x => !x.info).map(x => x.txt); }
// Como reabrir uma NF arquivada/direta: 'controle' (marcada aqui), 'direta' (marcada direta), 'erp' (arquivada pelo fluxo da relação) ou null.
function modoReabrirControle(it) {
    if (it.tipo !== 'nf') return null;
    if (it.situacao === 'direta') return it.subtipo === 'marcada' ? 'direta' : null;
    if (it.situacao !== 'arquivada') return null;
    if ((it.erp && it.erp.arquivadoPeloControle) || (!it.erp && it.nf && it.nf.enviadoFinanceiro)) return 'controle';
    if (it.erp && it.erp.statusFluxo === 'arquivada') return 'erp';
    return null;
}
// 2.66.0 — DEVOLUÇÃO DE ITEM: item da NF marcado "será devolvido" (item.devolucao = { qtd, status: 'aguardando' | 'recolhido', recolhidoEm, nfDevolucao }).
function devolucoesDaNf(nf) { return (nf && Array.isArray(nf.itens) ? nf.itens : []).map((it, idx) => ({ it, idx })).filter(x => x.it && x.it.devolucao); }
function nomeCurtoItemDevolucao(it) { return String(it.xProd || it.cProd || 'item').split(' (')[0].replace(/\s+/g, ' ').trim().slice(0, 60); }
function htmlDevolucaoCardControle(nf) {
    return devolucoesDaNf(nf).map(({ it }) => {
        const dv = it.devolucao, nome = escRel(nomeCurtoItemDevolucao(it));
        return dv.status === 'recolhido'
            ? `<div class="ctl-dev ok">✓ Devolvido${dv.recolhidoEm ? ' em ' + escRel(dataBRdeISO(dv.recolhidoEm)) : ''}${dv.nfDevolucao ? ' · NF dev. ' + escRel(dv.nfDevolucao) : ''} · ${escRel(String(dv.qtd))} ${nome}</div>`
            : `<div class="ctl-dev">↩ Devolução · recolher ${escRel(String(dv.qtd))} ${nome}</div>`;
    }).join('');
}
function devolucaoPendenteDaNf(nf) { return devolucoesDaNf(nf).find(x => x.it.devolucao.status !== 'recolhido') || null; }
function abrirRecolhimentoDevolucao(nfId, idx) {
    const nf = listaNfsProcessadas.find(n => n.id === nfId); const it = nf && nf.itens && nf.itens[idx];
    if (!it || !it.devolucao) return;
    let m = document.getElementById('devolucao-modal');
    if (!m) { m = document.createElement('div'); m.id = 'devolucao-modal'; m.className = 'modal-screen'; document.body.appendChild(m); }
    const h = new Date(), hoje = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
    m.innerHTML = `<div class="modal-content"><h2>Material recolhido?</h2>
        <p>${escRel(String(it.devolucao.qtd))} ${escRel(nomeCurtoItemDevolucao(it))} · ${escRel(nf.fornecedorNomeEditado || nf.fornecedor || '')} · NF ${escRel(nf.nf)}</p>
        <label class="dev-lbl">Data do recolhimento<input type="date" id="dev-data" value="${hoje}"></label>
        <label class="dev-lbl">NF de devolução (opcional)<input type="text" id="dev-nf" inputmode="numeric" placeholder="Número da NF de devolução"></label>
        <div class="confirm-actions" style="margin-top:18px"><button type="button" class="actions-button is-ghost" onclick="closeAllModals()">Cancelar</button>
        <button type="button" class="actions-button" onclick="confirmarRecolhimentoDevolucao('${escRel(nfId)}', ${idx})">Recolhido</button></div></div>`;
    m.classList.add('active');
}
async function confirmarRecolhimentoDevolucao(nfId, idx) {
    const nf = listaNfsProcessadas.find(n => n.id === nfId); const it = nf && nf.itens && nf.itens[idx];
    if (!it || !it.devolucao) return;
    const data = (document.getElementById('dev-data') || {}).value || '', nfDev = ((document.getElementById('dev-nf') || {}).value || '').trim();
    try {
        const novos = nf.itens.map((x, k) => k === idx ? { ...x, devolucao: { ...x.devolucao, status: 'recolhido', recolhidoEm: data, ...(nfDev ? { nfDevolucao: nfDev } : {}) } } : x);
        await nfsProcessadasCollection.doc(nfId).update({ itens: novos });
        closeAllModals();
        toastRico({ titulo: 'Devolução recolhida', detalhe: `NF ${nf.nf} · ${nomeCurtoItemDevolucao(it)}` });
        if (typeof renderControleNfs === 'function') renderControleNfs();
    } catch (e) { console.error('Erro ao confirmar recolhimento:', e); toast('✕ Erro ao salvar. Tente novamente.'); }
}
window.abrirRecolhimentoDevolucao = abrirRecolhimentoDevolucao; window.confirmarRecolhimentoDevolucao = confirmarRecolhimentoDevolucao;
// 2.96.20: o que o toque no cartão faz — 'editar' abre o Editor da NF,
// 'selecionar' marca o cartão (só em modo seleção, NF em aberto),
// null quando não há editor (sem XML nem ERP). Os botões e os links de
// pendência têm stopPropagation próprio e não passam por aqui.
function alvoToqueCardControle(it) {
    if (selecaoControleAtiva && it.tipo === 'nf' && abaDoItemControle(it) === 'aberto') return { acao: 'selecionar' };
    const id = it.nf ? String(it.nf.id) : (it.erp ? String(it.erp.id) : '');
    return id ? { acao: 'editar', id } : null;
}
// 2.96.58: itens marcados "veio fora da cotação" aparecem no cartão da NF, com a justificativa.
function htmlForaCotacaoCardControle(nf) {
    const fora = (Array.isArray(nf.itens) ? nf.itens : []).filter(x => x && x.foraCotacao);
    if (!fora.length) return '';
    return fora.map(x => { const nome = escRel(String(x.xProd || x.cProd || 'item').split(' (')[0].replace(/\s+/g, ' ').trim().slice(0, 60)); const q = x.quantidade != null ? ` (${escRel(String(x.quantidade).replace('.', ','))} un.)` : ''; return `<div class="ctl-inf">⚠ Fora da cotação: <b>${nome}</b>${q} — ${x.justificativaForaCotacao ? escRel(x.justificativaForaCotacao) : 'sem justificativa'}</div>`; }).join('');
}
function renderCardControleNf(it) {
    const chaveJs = it.chave.replace(/'/g, "\\'");
    const aba = abaDoItemControle(it);
    const rotulos = { recebida: ['', 'Recebida'], na_relacao: ['', 'Na relação'], em_espera: ['m', 'Em espera'], arquivada: ['ok', 'Enviada ao financeiro'], direta: ['m', 'Direta'], cancelada: ['m', 'Cancelada'] };
    const [classeSt, rotuloSt] = rotulos[it.situacao];
    const titulo = tituloFornNf(it.nomeFornecedor || '(sem fornecedor)', it.cnpj, it.numeroNf);
    const sub = it.tipo === 'nota' ? 'Nota manual' : it.tipo === 'legado' ? 'Registro simples' : (it.serie ? 'Série ' + escRel(it.serie) : 'Sem série');
    const valor = it.valorTxt ? 'R$ ' + escRel(String(it.valorTxt).replace(/^R\$\s*/, '')) : '—';
    const pendDetTodas = pendenciasDetalhadasControle(it), pendDet = pendDetTodas.filter(x => !x.info), pend = pendDet.map(x => x.txt);
    const semXmlDiscreto = pendDetTodas.some(x => x.info && !x.erpInfo), semErpDiscreto = pendDetTodas.some(x => x.erpInfo); // 2.19.1: NF sem XML = nota discreta, não pendência
    const primeiroAlvo = pendDet.find(x => x.tipo);
    // leandromendonssa
    const btn = (icone, rotulo, fn) => `<button type="button" onclick="event.stopPropagation(); ${fn}">${ICONES_CTRL[icone]}<span>${rotulo}</span></button>`;
    const editor = it.nf ? btn('ed', 'Editar NF', `abrirEditorNf('${it.nf.id}')`)
        : it.erp ? btn('ed', 'Editar NF', `abrirEditorNf('${String(it.erp.id).replace(/'/g, "\\'")}')`) : '';
    let botoes = [];
    if (aba === 'aberto') {
        if (it.tipo === 'nf' || it.tipo === 'nota') botoes.push(btn('fin', 'Ao financeiro', `enviarNfAoFinanceiro('${chaveJs}')`));
        if (it.tipo === 'nf' && it.situacao === 'recebida') {
            botoes.push(btn('dir', 'Sem financeiro', `marcarNfDireta('${chaveJs}')`));
            botoes.push(it.possivelNota ? btn('rel', 'Vincular nota', `vincularNfANota('${chaveJs}')`) : btn('rel', 'À relação', `enviarNfParaRelacao('${chaveJs}')`));
            // 2.96.24: só NF recebida pode ser cancelada — a que já foi para a relação tem nota ligada e não pode sumir da conta.
            botoes.push(btn('del', 'Cancelar NF', `cancelarNfControle('${chaveJs}')`));
        } else if (it.nota && notaRetidaPorPendencia(it.nota)) {   // 2.75.0: retida por pendência — só volta à relação quando o usuário mandar
            if (!pendEntregaDe(it.nf, it.erp, it.nota)) botoes.push(btn('rel', 'À relação', `liberarNotaParaRelacao('${chaveJs}')`));
        } else if (it.situacao === 'na_relacao' || it.situacao === 'em_espera') {
            botoes.push(btn('ger', 'Repasse', `verNoGerenciarNf('${chaveJs}')`));
        }
    } else {
        const modo = modoReabrirControle(it);
        if (modo) botoes.push(btn('reab', 'Reabrir', `voltarNfParaAberto('${chaveJs}')`));
        // 2.96.24: desfazer o cancelamento volta a NF para Em aberto — as associações com a cotação estavam só ignoradas, não apagadas.
        if (it.situacao === 'cancelada') botoes.push(btn('reab', 'Desfazer cancelamento', `desfazerCancelamentoNf('${chaveJs}')`));
    }
    const devPend = (it.nf && it.situacao !== 'cancelada') ? devolucaoPendenteDaNf(it.nf) : null;
    if (devPend) botoes.unshift(btn('reab', 'Recolhido', `abrirRecolhimentoDevolucao('${String(it.nf.id).replace(/'/g, "\\'")}', ${devPend.idx})`));
    if (aba === 'aberto' && it.tipo === 'nf' && (it.nf || it.erp)) { const pe = pendEntregaDe(it.nf, it.erp); botoes.push(btn('pend', 'Pendência', `abrirPendenciaEntrega('${String((it.nf || it.erp).id).replace(/'/g, "\\'")}')`)); }   // 2.73.0
    if (aba === 'aberto' && it.tipo === 'nota' && it.nota) { const pe = pendEntregaDe(null, null, it.nota); botoes.push(btn('pend', 'Pendência', `abrirPendenciaEntrega('nota:${String(it.nota.id).replace(/'/g, "\\'")}')`)); }   // 2.77.0: NF manual também
    // 2.96.56: Baixar PDF / Baixar XML junto dos outros botões (só quando o XML original ficou guardado na NF)
    if (it.nf && it.nf.xmlDados && it.nf.xmlDados.xmlOriginal) {
        const idNf = String(it.nf.id).replace(/'/g, "\\'");
        botoes.push(btn('pdf', 'Baixar PDF', `pedirModeloDanfeDaNf('${idNf}')`));
        botoes.push(btn('xml', 'Baixar XML', `baixarXmlCorrigidoDaNf('${idNf}')`));   // 2.96.59: XML corrigido (quantidades, código e lote/validade salvos) — antes baixava o original
    }
    if (editor) botoes.unshift(editor);   // 2.78.0: Editar sempre em primeiro
    // 2.78.0: mesma caixa "Observação" do Repasse de NF, quando existe uma nota ligada a esta NF (leitura em memória, sem Firebase)
    const nfIdCtl = it.nf ? String(it.nf.id) : (it.erp ? String(it.erp.id) : '');
    const notaVincCtl = it.nota || (nfIdCtl && typeof notasPendentes !== 'undefined' ? notasPendentes.find(n => idEditorNfDaNota(n) === nfIdCtl) : null);
    const obsCtl = notaVincCtl && notaVincCtl.obs && String(notaVincCtl.obs).trim();
    // 2.96.23: sem nota ligada, o cartão mostrava "não definida" mesmo com o
    // recurso já conhecido desde a Entrada de NF — mostra o sugerido, marcado
    // como sugerido, sem gravar nada. A confirmação continua sendo o "À relação".
    const obsSugeridoCtl = !obsCtl ? recursoSugeridoControle(it) : '';
    const obsBoxControle = (aba === 'aberto') ? `<div class="ctl-inf">${it.tipo === 'nota' ? 'Nota manual · ' : ''}Observação: ${escRel(obsCtl || (obsSugeridoCtl ? obsSugeridoCtl + ' (sugerido)' : 'não definida'))}</div>` : '';
    const sel = selecaoControleAtiva && it.tipo === 'nf' && aba === 'aberto';
    // 2.96.20: tocar no cartão abre o editor — em modo seleção, seleciona; sem editor, sem toque.
    const alvoToque = alvoToqueCardControle(it);
    const toqueCard = alvoToque ? (alvoToque.acao === 'selecionar' ? ` onclick="toggleSelecionadaControle('${chaveJs}')"` : ` onclick="abrirEditorNf('${String(alvoToque.id).replace(/'/g, "\\'")}')"`) : '';
    const marcado = sel && selecionadasControle.has(it.chave);
    const notaAdv = htmlPendenciaEntregaCard(it) + ((it.situacao === 'direta' && it.subtipo === 'fornecedor') ? '<div class="ctl-inf">Fornecedor ignorado no ERP — para voltar, libere o fornecedor em Fornecedores.</div>' : '');
    return `<div class="ctl-card controle-item${marcado ? ' sel' : ''}${sel ? ' selecionavel' : ''}${alvoToque && alvoToque.acao === 'editar' ? ' tocavel' : ''}" data-controle-chave="${escRel(it.chave)}"${toqueCard}>
        <div class="ctl-top"><div class="ctl-av">${avatarFornConteudo(it.nomeFornecedor)}</div>
            <div class="ctl-nm"><b>${escRel(titulo)}</b><small>${sub}</small></div>
            <span class="ctl-st ${classeSt}">${rotuloSt}</span></div>
        <div class="ctl-vl"><b>${valor}</b>${aba === 'aberto' ? (pend.length ? `<span class="ctl-pd${primeiroAlvo && !sel ? ' ctl-link' : ''}"${primeiroAlvo && !sel ? ` onclick="event.stopPropagation(); irParaPendenciaControle('${chaveJs}', '${primeiroAlvo.tipo}')"` : ''}><i>!</i>${pend.length} pendência${pend.length > 1 ? 's' : ''}</span>` : '<span class="ctl-pd ok"><i>✓</i>Em dia</span>') : ''}</div>
        <div class="ctl-dd"><div><span>Lançada</span><strong>${dataCurtaControle(it.dataISO)}</strong></div><div><span>Vencimento</span><strong>${escRel(vencCurtoControle(it.venc))}</strong></div><div><span>Pedido</span><strong>${escRel(it.pedido || '—')}</strong></div></div>
        ${obsBoxControle}
        ${pend.length ? `<div class="ctl-inf">${pendDet.map(x => x.tipo && !sel ? `<a class="ctl-pend-link" onclick="event.stopPropagation(); irParaPendenciaControle('${chaveJs}', '${x.tipo}')">${escRel(x.txt)}</a>` : escRel(x.txt)).join(' · ')}</div>` : ''}${notaAdv}
        ${it.nf ? htmlDevolucaoCardControle(it.nf) : ''}
        ${it.nf ? htmlForaCotacaoCardControle(it.nf) : ''}
        ${botoes.length && !sel ? `<div class="ctl-bar" style="grid-template-columns:repeat(${botoes.length > 5 ? Math.ceil(botoes.length / 2) : botoes.length},1fr)">${botoes.join('')}</div>` : ''}
    </div>`;
}

function valorNumericoItemControle(it) { return valorNfNumerico(it.valorTxt) || 0; }
function alternarMesControle(chaveMes, atual) {
    const el = document.querySelector(`.ctl-mes[data-mes="${chaveMes}"]`); if (!el) return;
    const abrir = !el.classList.contains('aberto');
    el.classList.toggle('aberto', abrir);
    if (atual) { abrir ? mesesControleFechados.delete(chaveMes) : mesesControleFechados.add(chaveMes); }
    else { abrir ? mesesControleAbertos.add(chaveMes) : mesesControleAbertos.delete(chaveMes); }
}
// 2.69.0: dentro de cada mês, as NFs ficam separadas por dia (Hoje, Ontem, data), da mais recente para a mais antiga — igual à Atividade recente do Início
function rotuloDiaControle(iso) {
    if (!iso) return 'Sem data';
    const hoje = dataLocalISO(), ontem = new Date(Date.now() - 864e5).toLocaleDateString('en-CA'), br = iso.split('-').reverse().join('/');
    return iso === hoje ? `Hoje <small>· ${br}</small>` : iso === ontem ? `Ontem <small>· ${br}</small>` : br;
}
function htmlDiasControle(itens) {
    const dias = [];
    itens.forEach(it => { const d = it.dataISO || ''; let g = dias.find(x => x.d === d); if (!g) { g = { d, l: [] }; dias.push(g); } g.l.push(it); });
    dias.sort((a, b) => b.d.localeCompare(a.d));
    return dias.map(g => {
        g.l.sort((a, b) => String((b.nf && b.nf.processadoEm) || '').localeCompare(String((a.nf && a.nf.processadoEm) || '')));
        return `<div class="ctl-dia">${rotuloDiaControle(g.d)}</div>` + g.l.map(renderCardControleNf).join('');
    }).join('');
}
function renderControleNfs() {
    _cacheRecursoControle = null; // 2.96.23: o recurso sugerido é recalculado a cada render
    const lista = document.getElementById('controle-lista');
    if (!lista) return;
    if (typeof renderBannerAtencao === 'function') renderBannerAtencao(); // 2.11.3
    const todos = montarControleNfs();
    const contagem = { aberto: 0, arquivadas: 0 };
    todos.forEach(it => { contagem[abaDoItemControle(it)]++; });
    document.querySelectorAll('#controle-abas .xml-filtro-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.aba === abaControle);
        const c = b.querySelector('.controle-cont'); if (c) c.textContent = contagem[b.dataset.aba];
    });
    const termo = normalizarBuscaRel(filtroControle);
    let visiveis = todos.filter(it => abaDoItemControle(it) === abaControle);
    if (termo) visiveis = visiveis.filter(it => normalizarBuscaRel([it.numeroNf, it.nomeFornecedor, it.pedido, it.cnpj, tituloFornNf(it.nomeFornecedor, it.cnpj, it.numeroNf)].filter(Boolean).join(' ')).includes(termo));
    const barra = document.getElementById('controle-barra-selecao');
    if (barra) {
        const podeSelecionar = abaControle === 'aberto' && visiveis.some(it => it.tipo === 'nf');
        document.getElementById('controle-btn-selecionar').style.display = podeSelecionar || selecaoControleAtiva ? '' : 'none';
        document.getElementById('controle-btn-selecionar').classList.toggle('active', !!selecaoControleAtiva); // mesmo padrão do botão Selecionar de Anotações
        barra.style.display = selecaoControleAtiva ? 'flex' : 'none';
        document.getElementById('controle-sel-info').textContent = `${selecionadasControle.size} selecionada(s)`;
        document.getElementById('controle-sel-direta').disabled = selecionadasControle.size === 0;
        const fin = document.getElementById('controle-sel-fin'); if (fin) fin.disabled = selecionadasControle.size === 0;
        if (typeof dockSelecaoAtualizar === 'function') dockSelecaoAtualizar('controle', selecaoControleAtiva, selecionadasControle.size, false);   // dock de seleção (js/38)
    }
    const subtitulos = { aberto: 'Tudo que ainda não foi para o financeiro', arquivadas: 'NFs que já foram para o financeiro, que não vão a ele (diretas) ou que foram canceladas' };
    const vazios = {
        aberto: `Nada em aberto. Processe um XML na Entrada de NF ou importe o relatório do ERP.<div class="actions-row"><button type="button" class="action-chip edit-chip" onclick="switchToScreen('screen-xml-editor', 'Entrada de NF')">Entrada de NF</button></div>`,
        arquivadas: 'Nenhuma NF arquivada ainda. As NFs aparecem aqui depois que vão para o financeiro, são marcadas como diretas ou são canceladas.'
    };
    const pagina = visiveis.slice(0, limiteControle);
    const nProvaveis = todos.filter(it => it.possivelNota).length;
    const avisoProvaveis = (abaControle === 'aberto' && nProvaveis && !termo) ? `<div class="gerenciar-aviso-recursos" style="display:flex;"><span>${nProvaveis} NF(s) parecem já existir como nota (mesmo nº e valor)</span><button type="button" class="action-chip edit-chip" onclick="vincularTodasProvaveis()">Vincular todas</button></div>` : '';
    // agrupa por mês (data de lançamento, nunca vencimento): só o mês atual abre sozinho
    const hoje = new Date(); const mesHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const grupos = {};
    pagina.forEach(it => { const k = it.dataISO ? it.dataISO.slice(0, 7) : 'sem-data'; (grupos[k] = grupos[k] || []).push(it); });
    const chavesMes = Object.keys(grupos).sort().reverse();
    const htmlGrupos = chavesMes.map(k => {
        const itens = grupos[k], atual = k === mesHoje, chaveMes = k + '|' + abaControle;
        const aberto = termo ? true : (atual ? !mesesControleFechados.has(chaveMes) : mesesControleAbertos.has(chaveMes));
        const nome = k === 'sem-data' ? 'Sem data' : `${NOMES_MESES_HISTORICO[parseInt(k.slice(5), 10) - 1]} ${k.slice(0, 4)}`;
        const total = itens.reduce((t, it) => t + valorNumericoItemControle(it), 0);
        return `<div class="ctl-mes${aberto ? ' aberto' : ''}" data-mes="${chaveMes}">
            <button type="button" class="ctl-mes-h" onclick="alternarMesControle('${chaveMes}', ${atual})"><b>${nome}</b><span>${itens.length} NF · R$ ${formatarValorMonetarioBR(total)}<i class="ctl-chev"></i></span></button>
            <div class="central-colapso"><div class="central-colapso-inner">${htmlDiasControle(itens)}</div></div></div>`;
    }).join('');
    const acaoLegado = (abaControle === 'arquivadas' ? historicoBannerHTML() : '') + ((abaControle === 'arquivadas' && !termo && historicoNotas.length && !historicoParcial)
        ? `<div class="acao-legado"><button type="button" class="central-status-toggle is-danger" onclick="limparHistorico()">Limpar registros simples arquivados (legado) — ${historicoNotas.length}</button></div>` : '');
    lista.innerHTML = `<div class="controle-subtitulo">${subtitulos[abaControle]}</div>` + avisoProvaveis +
        (pagina.length ? htmlGrupos : `<div class="empty-state">${termo ? 'Nada encontrado para essa busca.' : vazios[abaControle]}</div>`) +
        (visiveis.length > pagina.length ? `<div class="actions mt-3"><button type="button" class="actions-button is-neutral" onclick="carregarMaisControle()">Carregar mais (${visiveis.length - pagina.length} restante(s))</button></div>` : '') + acaoLegado;
}

function itemControlePorChave(chave) { return montarControleNfs().find(it => it.chave === chave); }

// Fase 41: "É a mesma nota" — liga a NF (XML/ERP) à nota que já existe. Só por ação sua (ou "Vincular todas", com confirmação).
async function vincularItemControle(it) {
    if (!it || !it.possivelNota) return false;
    const { tipo, nota } = it.possivelNota;
    if (tipo === 'pendente') {
        if (it.erp) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'selecionada_financeiro', notaVinculadaId: nota.id });
        if (it.nf) await nfsProcessadasCollection.doc(it.nf.id).update({ notaVinculadaId: nota.id });
    } else {
        const marca = {}; if (it.erp) marca.erpChave = it.erp.id; if (it.nf) marca.nfChave = it.nf.id;
        await historicoCollection.doc(nota.id).update(marca);
        if (it.erp) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'arquivada' });
        if (it.nf && !it.erp) await nfsProcessadasCollection.doc(it.nf.id).update({ notaVinculadaId: nota.id });
    }
    return true;
}
async function vincularNfANota(chave) {
    try {
        if (await vincularItemControle(itemControlePorChave(chave))) toast('✓ NF vinculada à nota existente.');
    } catch (e) { console.error('Erro ao vincular NF à nota:', e); toast('✕ Erro ao vincular a NF.'); }
}
function vincularTodasProvaveis() {
    const alvos = montarControleNfs().filter(it => it.possivelNota);
    if (!alvos.length) return;
    showConfirmModal({
        title: 'Vincular NFs às notas existentes?',
        message: `${alvos.length} NF(s) têm o mesmo número e o mesmo valor de uma nota que já existe (na relação ou arquivada). Vincular cada uma à sua nota? Nada é apagado.`,
        confirmText: 'Vincular todas', confirmClass: 'success',
        onConfirm: async () => {
            let n = 0;
            for (const it of alvos) { try { if (await vincularItemControle(it)) n++; } catch (e) { console.error('Erro ao vincular', it.chave, e); } }
            toast(`✓ ${n} NF(s) vinculada(s).`);
        }
    });
}

async function marcarNfDireta(chave) {
    const it = itemControlePorChave(chave); if (!it || it.tipo !== 'nf') return;
    try {
        if (it.erp) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'historico_direto', marcadaDireta: true, bloqueioFornecedor: false });
        else if (it.nf) await nfsProcessadasCollection.doc(it.nf.id).update({ semFinanceiro: true });
        toast('✓ NF marcada como "Não vai ao financeiro" — está em Arquivadas, com a etiqueta Direta.');
    } catch (e) { console.error('Erro ao marcar NF direta:', e); toast('✕ Erro ao marcar a NF.'); }
}
// 2.96.24: cancelar NF — a NF sai de Em aberto e vai para Arquivadas como "Cancelada".
// Desassociação lógica das cotações: nada é apagado da NF (itens, códigos da cotação e tratamentos ficam
// gravados como estavam); a NF só passa a ser ignorada onde ela contaria como recebida de um pedido —
// Central do Pedido (js/11), conferência/itens fora do pedido (js/23) e vínculo ERP→pedido (js/19).
// Por isso dá para desfazer: limpar a flag devolve a NF para Em aberto com tudo como estava.
async function cancelarNfControle(chave) {
    const it = itemControlePorChave(chave); if (!it || it.tipo !== 'nf' || !it.nf) return;
    const nf = it.nf;
    showConfirmModal({
        title: 'Cancelar esta NF?',
        message: `NF ${nf.nf} — ${it.nomeFornecedor || ''}\nEla sai de Em aberto e vai para Arquivadas como Cancelada. Deixa de contar nas cotações — Central do Pedido e conferência passam a ignorá-la — e os dados ficam gravados na NF. Dá para desfazer em Arquivadas.`,
        confirmText: 'Cancelar NF', confirmClass: 'danger',
        onConfirm: async () => {
            try {
                await nfsProcessadasCollection.doc(nf.id).update({ cancelada: true, canceladaEm: dataLocalISO() });
                nf.cancelada = true;   // 2.96.25: vale na hora, sem esperar o listener — os avisos de duplicidade somem já
                if (typeof dupInvalidar === 'function') dupInvalidar();
                toast('✓ NF cancelada. Ela não conta mais nas cotações.');
            } catch (e) { console.error('Erro ao cancelar NF:', e); toast('✕ Erro ao cancelar a NF.'); }
        }
    });
}
async function desfazerCancelamentoNf(chave) {
    const it = itemControlePorChave(chave); if (!it || it.tipo !== 'nf' || !it.nf) return;
    try {
        await nfsProcessadasCollection.doc(it.nf.id).update({ cancelada: false });
        it.nf.cancelada = false;
        if (typeof dupInvalidar === 'function') dupInvalidar();
        toast('✓ Cancelamento desfeito. A NF voltou para Em aberto.');
    } catch (e) { console.error('Erro ao desfazer cancelamento:', e); toast('✕ Erro ao desfazer o cancelamento.'); }
}
async function voltarNfParaAberto(chave) {
    const it = itemControlePorChave(chave); if (!it || it.tipo !== 'nf') return;
    const modo = modoReabrirControle(it);
    try {
        if (modo === 'erp') { abrirEntradaErpComConfirmacao(it.erp.id, () => {}); return; }
        if (modo === 'controle') {
            if (it.erp) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'pre_selecao', arquivadoPeloControle: false });
            else await nfsProcessadasCollection.doc(it.nf.id).update({ enviadoFinanceiro: false });
        } else if (it.erp && it.erp.marcadaDireta) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'pre_selecao', marcadaDireta: false });
        else if (!it.erp && it.nf) await nfsProcessadasCollection.doc(it.nf.id).update({ semFinanceiro: false });
        toast('✓ NF de volta para "Em aberto".');
    } catch (e) { console.error('Erro ao voltar NF:', e); toast('✕ Erro ao atualizar a NF.'); }
}
// 2.9.0: "Enviada ao financeiro" direto do Controle, NF por NF. Se a NF tem nota na relação, SÓ essa nota vai pro histórico
// (mesmo caminho de "Arquivar" do Gerenciar, para uma nota só); as outras notas da relação não são tocadas.
async function arquivarItemControle(it) {
    if (it.nota) {
        const { id, ...notaData } = it.nota;
        notaData.dataHistorico = (new Date).toLocaleString('pt-BR'); notaData.arquivadoEmIso = new Date().toISOString();
        registrarOrigemNaNotaArquivada(notaData, id);
        const batch = firestore.batch();
        batch.set(historicoCollection.doc(), notaData);
        batch.delete(notasCollection.doc(id));
        const entradaVinculada = listaEntradasErp.find(e => e.notaVinculadaId === id);
        if (entradaVinculada) batch.update(entradasErpCollection.doc(entradaVinculada.id), { statusFluxo: 'arquivada' });
        await batch.commit();
    } else if (it.erp) {
        await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'arquivada', arquivadoPeloControle: true });
    } else if (it.nf) {
        await nfsProcessadasCollection.doc(it.nf.id).update({ enviadoFinanceiro: true });
    }
}
function enviarNfAoFinanceiro(chave) {
    const it = itemControlePorChave(chave); if (!it) return;
    const titulo = tituloFornNf(it.nomeFornecedor, it.cnpj, it.numeroNf);
    showConfirmModal({
        title: 'Enviada ao financeiro?',
        message: `${(it.tipo === 'nf' && !it.erp) ? '⚠ Esta NF não consta no relatório do ERP importado — confira se já foi lançada no ERP.\n\n' : ''}${titulo} vai para Arquivadas.${it.nota ? ' Só esta nota sai da relação; as outras continuam como estão.' : ' As notas da relação não são afetadas.'}`,
        confirmText: 'Marcar como enviada', confirmClass: 'success',
        onConfirm: async () => {
            try { await arquivarItemControle(it); toast('✓ NF enviada ao financeiro — está em Arquivadas.'); }
            catch (e) { console.error('Erro ao marcar NF como enviada ao financeiro:', e); toast('✕ Erro ao arquivar a NF.'); }
        }
    });
}
function marcarSelecionadasEnviadas() {
    const itens = [...selecionadasControle].map(itemControlePorChave).filter(Boolean);
    if (!itens.length) return;
    showConfirmModal({
        title: 'Enviada ao financeiro', message: `${(() => { const sem = itens.filter(i => i.tipo === 'nf' && !i.erp); return sem.length ? '⚠ ' + sem.length + ' NF(s) não constam no relatório do ERP importado: ' + sem.map(i => i.numeroNf).join(', ') + '. Confira se foram lançadas no ERP.\n\n' : ''; })()}Marcar ${itens.length} NF(s) como enviadas ao financeiro? Elas vão para Arquivadas (dá para voltar depois). Só as NFs selecionadas saem da relação.`,
        confirmText: 'Marcar como enviadas', confirmClass: 'success',
        onConfirm: async () => {
            let n = 0;
            for (const it of itens) { try { await arquivarItemControle(it); n++; } catch (e) { console.error('Erro ao arquivar', it.chave, e); } }
            selecionadasControle.clear(); selecaoControleAtiva = false; renderControleNfs();
            toast(`✓ ${n} NF(s) enviada(s) ao financeiro.`);
        }
    });
}
function marcarSelecionadasDiretas() {
    const chaves = [...selecionadasControle].filter(ch => { const it = itemControlePorChave(ch); return it && it.situacao === 'recebida'; });
    if (!chaves.length) { toast('Só NFs "Recebidas" podem ir como "Não vai ao financeiro".'); return; }
    showConfirmModal({
        title: 'Não vai ao financeiro', message: `Marcar ${chaves.length} NF(s) como diretas? Elas saem de "Em aberto" e ficam em Arquivadas, com a etiqueta Direta (dá para voltar depois).`,
        confirmText: 'Marcar como diretas', confirmClass: 'warning',
        onConfirm: async () => { for (const ch of chaves) await marcarNfDireta(ch); selecionadasControle.clear(); selecaoControleAtiva = false; renderControleNfs(); }
    });
}
// "Enviar para a relação" (Fase 44): a NF já tem fornecedor, valor, vencimento e recurso — a nota é criada
// direto em notasPendentes (com a checagem de duplicidade) e a NF/ERP já fica ligada a ela. Só abre o formulário
// quando falta um dado que o app não tem como saber (aí explica qual).
let envioControleEmAndamento = false;
// 2.96.23: o recurso sugerido para um item do Controle — o mesmo que o
// "À relação" já usava ao criar a nota (sugestão da Entrada de NF pelas
// cotações, ou o recurso manual do ERP). Cache zerado a cada render do
// Controle: sugerirRecursoImportacaoErp varre as NFs processadas, e o cartão
// é renderizado dezenas de vezes por tela.
let _cacheRecursoControle = null;
function recursoSugeridoControle(it) {
    if (!it || it.tipo === 'nota') return '';
    if (!_cacheRecursoControle) _cacheRecursoControle = new Map();
    const chave = `${it.numeroNf || ''}|${it.serie || ''}|${it.cnpj || (it.erp && it.erp.cnpjFornecedor) || ''}`;
    if (_cacheRecursoControle.has(chave)) return _cacheRecursoControle.get(chave);
    let r = '';
    try { r = sugerirRecursoImportacaoErp({ nf: it.numeroNf, serie: it.serie, cnpj: it.cnpj || (it.erp && it.erp.cnpjFornecedor) || '' }) || (it.erp && it.erp.recursoManual) || ''; } catch (e) { r = ''; }
    if (_cacheRecursoControle.size > 500) _cacheRecursoControle.clear();
    _cacheRecursoControle.set(chave, r);
    return r;
}
function dadosEnvioNfParaRelacao(it) {
    let fornecedor = nomeTextoSeguro(it.nomeFornecedor).toUpperCase();
    if (fornecedor && !(it.cnpj && docFornecedorSpDataPorCnpj(it.cnpj))) {
        const ap = encontrarApelidoFornecedor(fornecedor);
        if (typeof ap === 'string' && ap) fornecedor = ap.toUpperCase();
    }
    const hoje = new Date();
    return {
        fornecedor,
        nf: String(it.numeroNf || '').trim(),
        valor: it.valorTxt ? String(it.valorTxt).replace(/^R\$\s*/, '').trim() : '',
        vencimento: String(it.venc || '').trim(),
        obs: recursoSugeridoControle(it),
        data: `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`
    };
}
async function criarNotaDoControle(it, d) {
    const checklistInicial = Object.keys(checklistDefinition).reduce((acc, key) => ({ ...acc, [key]: false }), {});
    checklistInicial.tirarFoto = false;
    const ref = await notasCollection.add({
        data: d.data, nf: d.nf, vencimento: d.vencimento, valor: d.valor, fornecedor: d.fornecedor, obs: d.obs,
        enviada: false, dataCriacao: (new Date).toISOString(), checklist: checklistInicial
    });
    await adicionarFornecedor(d.fornecedor, true);
    try {
        if (it.erp) await entradasErpCollection.doc(it.erp.id).update({ statusFluxo: 'selecionada_financeiro', notaVinculadaId: ref.id });
        if (it.nf) await nfsProcessadasCollection.doc(it.nf.id).update({ notaVinculadaId: ref.id });
    } catch (e) { console.error('Erro ao ligar a NF à nota criada:', e); }
    return ref.id;
}
// 2.96.71: aviso "esta NF ainda não consta no ERP" ao colocar a NF na relação (e ao marcar como enviada ao financeiro).
// Cruza com o relatório do ERP já importado (mesmo pareamento do Controle: número da NF + fornecedor/CNPJ/valor).
// Se a lista do ERP ainda não chegou, espera um pouco (a mesma assinatura que o app já faz em segundo plano);
// se não der para conferir, NÃO bloqueia. // leandromendonssa
async function conferirNfNoErp(d) {
    const num = normNfNumero(d && d.nf);
    if (!num) return { estado: 'incerto' };
    if (!window.__erpChegou) {
        try { if (typeof assinarDados === 'function') assinarDados('entradasErp'); } catch (e) { }
        for (let t = 0; t < 40 && !window.__erpChegou; t++) await new Promise(r => setTimeout(r, 150));
        if (!window.__erpChegou) return { estado: 'incerto' };
    }
    const ultima = listaEntradasErp.reduce((m, e) => (e.atualizadoEm && e.atualizadoEm > m ? e.atualizadoEm : m), '') || null;
    const dias = ultima ? Math.floor((Date.now() - Date.parse(ultima)) / 864e5) : null;
    if (!listaEntradasErp.length) return { estado: 'ausente', ultima: null, dias: null, semRelatorio: true };
    const nova = { id: '__novo', nf: d.nf, fornecedor: d.fornecedor || '', cnpjFornecedor: d.cnpj || null, valorTotal: d.valor };
    const pares = parearNfsEErps([nova], listaEntradasErp, (n, e) => String(((n || e).nf)) + '_' + ((n || e).id || ''));
    const consta = Object.values(pares).some(p => p.nf && p.nf.id === '__novo' && p.erp);
    return { estado: consta ? 'consta' : 'ausente', ultima, dias };
}
function textoAvisoNfForaDoErp(d, r) {
    const quando = r.ultima ? new Date(r.ultima).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
    const rel = r.semRelatorio ? 'Ainda não há relatório do ERP importado neste app.'
        : `O último relatório do ERP foi importado em ${quando}${r.dias ? ` (há ${r.dias} dia(s))` : ''}.${r.dias >= 2 ? ' Ele pode estar desatualizado: importe o relatório de hoje para conferir.' : ''}`;
    return `A NF ${d.nf}${d.fornecedor ? ' (' + d.fornecedor + ')' : ''} não aparece no relatório do ERP. ${rel}\n\nConfirme se ela já foi lançada no ERP antes de enviar ao financeiro.`;
}
async function avisarSeNfForaDoErp(d, prosseguir) {
    let r = { estado: 'incerto' };
    try { r = await conferirNfNoErp(d); } catch (e) { console.warn('conferirNfNoErp:', e); }
    if (r.estado !== 'ausente') { prosseguir(); return; }
    showConfirmModal({
        title: 'Esta NF não consta no ERP',
        message: textoAvisoNfForaDoErp(d, r),
        confirmText: 'Continuar assim mesmo', confirmClass: 'warning',
        onConfirm: prosseguir
    });
}
async function enviarNfParaRelacao(chave) {
    if (envioControleEmAndamento) return;
    const it = itemControlePorChave(chave); if (!it || it.tipo !== 'nf') return;
    const d = dadosEnvioNfParaRelacao(it);
    const faltando = [!d.fornecedor && 'fornecedor', !d.valor && 'valor', !d.vencimento && 'vencimento'].filter(Boolean);
    if (faltando.length) {
        // Falta dado que o app não tem (ex.: NF antiga processada antes de guardar o vencimento, sem ERP): completa à mão.
        envioPendenteControle = { chave, nf: it.numeroNf, erpId: it.erp ? it.erp.id : null, nfId: it.nf ? it.nf.id : null };
        limparFormularioPrincipal(false);
        DOM.nf.value = d.nf; DOM.forn.value = d.fornecedor; DOM.venc.value = d.vencimento; DOM.valor.value = d.valor;
        if (d.obs && [...DOM.obs.options].some(o => o.value === d.obs)) DOM.obs.value = d.obs;
        switchToScreen('screen-add', 'Adicionar');
        toast(`Esta NF não tem ${faltando.join(' / ')} registrado — complete e toque em Salvar.`);
        return;
    }
    await historicoPrepararNfs([d.nf]);
    const duplicata = verificarDuplicidade(d.fornecedor, d.nf, d.valor);
    const executar = async () => {
        envioControleEmAndamento = true;
        try {
            await criarNotaDoControle(it, d);
            toastRico({ titulo: `NF ${d.nf} enviada para a relação`, detalhe: [d.fornecedor, d.valor ? 'R$ ' + String(d.valor).replace(/^R\$\s*/, '') : ''].filter(Boolean).join(' · '), acao: 'Ver', onAcao: () => switchToScreen('screen-manage', 'Repasse de NF') });
        } catch (e) { console.error('Erro ao enviar NF para a relação:', e); toastRico({ tipo: 'erro', titulo: 'Não enviou a NF para a relação', detalhe: 'Deu erro ao enviar. Tente de novo.' }); }
        finally { envioControleEmAndamento = false; }
    };
    const executarComErp = () => it.erp ? executar() : avisarSeNfForaDoErp({ nf: d.nf, fornecedor: d.fornecedor, cnpj: it.cnpj, valor: d.valor }, executar);   // 2.96.71
    if (duplicata) {
        showConfirmModal({
            title: 'Nota Duplicada',
            message: `Já existe uma nota ${duplicata.origem === 'historico' ? 'ARQUIVADA (histórico)' : 'PENDENTE'} para "${d.fornecedor}" com a NF "${d.nf}". Enviar mesmo assim?`,
            confirmText: 'Enviar mesmo assim', confirmClass: 'warning', onConfirm: () => setTimeout(executarComErp, 60)
        });
        return;
    }
    await executarComErp();
}
async function vincularNotaCriadaAoControle(notaId, nfDigitada) {
    const p = envioPendenteControle;
    if (!p) return;
    envioPendenteControle = null;
    const norm = v => String(v || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (norm(p.nf) !== norm(nfDigitada)) return; // o usuário digitou outra NF — não liga nada por adivinhação
    try {
        if (p.erpId) await entradasErpCollection.doc(p.erpId).update({ statusFluxo: 'selecionada_financeiro', notaVinculadaId: notaId });
        if (p.nfId) await nfsProcessadasCollection.doc(p.nfId).update({ notaVinculadaId: notaId });
    } catch (e) { console.error('Erro ao ligar a NF à nota criada:', e); }
}
function registrarOrigemNaNotaArquivada(notaData, notaId) {
    const e = listaEntradasErp.find(x => x.notaVinculadaId === notaId); if (e) notaData.erpChave = e.id;
    const n = listaNfsProcessadas.find(x => x.notaVinculadaId === notaId); if (n) notaData.nfChave = n.id;
}
// leandromendonssa
function verNoGerenciarNf(chave) {
    const it = itemControlePorChave(chave); if (!it || !it.nota) return;
    abaGerenciar = it.nota.emEspera ? 'espera' : 'saida';
    switchToScreen('screen-manage', 'Repasse de NF');
    const campo = document.getElementById('gerenciar-search');
    if (campo) campo.value = it.numeroNf || '';
    filtroGerenciarTexto = it.numeroNf || '';
    rebuildNotasPendentesList();
    aplicarFiltroGerenciar();
    destacarAlvo(() => document.querySelector('#lista-notas-pendentes .nota-item')); // 2.9.7
}
function abrirControleNfs() {
    destinoViaMais = 'screen-controle-nfs';
    destinoRetorno = { para: 'screen-manage', titulo: 'Repasse de NF' };
    switchToScreen('screen-controle-nfs', 'Controle de NFs');
}

// Junta nfsProcessadas + entradasErp pela mesma chave (nf_serie). Cobre os 3
// casos possíveis: NF processada por XML e já vinculada ao ERP; NF só
// processada por XML (ERP ainda não chegou); e NF que entrou só pelo
// relatório do ERP sem nunca ter passado pelo Editor XML (ex.: fornecedor
// bloqueado ou qualquer outro caso em que não há XML disponível — esse fluxo
// de identificação/pré-seleção/bloqueio é da Fase 5, do agente 1; aqui só
// exibimos o resultado, não alteramos como ele chega) — os três ficam
// marcados com uma origem diferente, sem se confundir.
// ===================================================================
// --- 2.0.5: O NÚMERO DA NF MANDA; O FORNECEDOR SÓ CONFIRMA ---
// ===================================================================
// A mesma NF chega por até 3 caminhos (XML do app, relatório do ERP, nota digitada em "Adicionar") e antes cada tela
// casava de um jeito. Agora há uma regra só: mesmo número (sem zeros à esquerda, série ignorada) = mesma NF, a não ser que o
// fornecedor CONTRADIGA (CNPJ de outra empresa e nome diferente e valor diferente) — aí são NFs de fornecedores distintos
// que por acaso têm o mesmo número, e ficam separadas.
const PALAVRAS_GENERICAS_FORNECEDOR = new Set(['LTDA', 'EPP', 'ME', 'EIRELI', 'SA', 'CIA', 'DE', 'DO', 'DA', 'DOS', 'DAS', 'E', 'COM', 'COMERCIO', 'IND', 'INDUSTRIA', 'PRODUTOS', 'HOSPITALAR', 'HOSPITALARES', 'DISTRIBUIDORA', 'DIST', 'MEDICAMENTOS', 'MEDICOS']);
function tokensFornecedor(nome) {
    const t = String(nome == null ? '' : nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ');
    return t.split(/\s+/).filter(w => w.length >= 2 && !PALAVRAS_GENERICAS_FORNECEDOR.has(w));
}
// true = parecem o mesmo fornecedor · false = parecem diferentes · null = sem como comparar
function nomesFornecedorCompativeis(a, b) {
    const ta = tokensFornecedor(a), tb = tokensFornecedor(b);
    if (!ta.length || !tb.length) return null;
    const ja = ta.join(' '), jb = tb.join(' ');
    if (ja === jb) return true;
    if (ja.length >= 6 && jb.length >= 6 && (ja.startsWith(jb) || jb.startsWith(ja))) return true; // nome cortado pelo ERP
    const menor = Math.min(ta.length, tb.length);
    const comuns = ta.filter(w => tb.includes(w)).length;
    return comuns >= Math.min(2, menor) && comuns / menor >= 0.5;
}
function descFornecedor(cnpj, ...nomes) {
    const doc = cnpj ? docFornecedorSpDataPorCnpj(cnpj) : null;
    const todos = nomes.concat(doc ? [doc.nomeExibido, doc.nomeReal] : []).map(nomeTextoSeguro).filter(Boolean);
    return { cnpj: cnpj || null, nomes: todos };
}
// Força da evidência de que dois registros são do mesmo fornecedor: 3 = CNPJ (mesma entidade) · 2 = nome compatível ·
// 1 = nada contradiz (falta informação ou o valor é igual) · 0 = contradição.
function forcaMesmoFornecedor(a, b, valorA, valorB) {
    if (a.cnpj && b.cnpj && cnpjEmLista(cnpjsDaMesmaEntidadeFornecedor(a.cnpj), b.cnpj)) return 3;
    let nomeConflito = false;
    for (const x of a.nomes) for (const y of b.nomes) {
        const r = nomesFornecedorCompativeis(x, y);
        if (r === true) return 2;
        if (r === false) nomeConflito = true;
    }
    if (valoresNfIguais(valorA, valorB)) return 1;
    if (!nomeConflito && !(a.cnpj && b.cnpj)) return 1;
    return 0;
}
// Junta NFs do app e entradas do ERP pelo número. Devolve { chave: { nf, erp, nfExtras, erpExtras } }; quando há mais de um
// registro da mesma NF (ex.: ERP importado duas vezes com séries diferentes) um é o principal e os demais ficam em *Extras.
function parearNfsEErps(nfs, erps, chaveFn) {
    const clusters = [], porNumero = {};
    const adicionar = (tipo, reg, desc, valor) => {
        const num = normNfNumero(reg.nf); if (!num) return;
        const lista = porNumero[num] = porNumero[num] || [];
        let melhor = null, forca = 0;
        lista.forEach(c => {
            const f = Math.max(...c.membros.map(m => forcaMesmoFornecedor(m.desc, desc, m.valor, valor)));
            if (f > forca) { forca = f; melhor = c; }
        });
        if (!melhor) { melhor = { membros: [], nfs: [], erps: [] }; lista.push(melhor); clusters.push(melhor); }
        melhor.membros.push({ desc, valor });
        (tipo === 'nf' ? melhor.nfs : melhor.erps).push(reg);
    };
    nfs.forEach(nf => adicionar('nf', nf, descFornecedor(nf.cnpjFornecedor, nf.fornecedor), nf.valorTotal));
    erps.forEach(e => adicionar('erp', e, descFornecedor(e.cnpjFornecedor, e.fornecedorNomeRelatorio), e.valor));
    const resultado = {};
    clusters.forEach(c => {
        const nfsOrd = [...c.nfs].sort((a, b) => String(b.processadoEm || '').localeCompare(String(a.processadoEm || '')));
        const pontos = e => (e.vinculo && e.vinculo.status === 'confirmado' ? 2 : 0) + (e.statusFluxo && e.statusFluxo !== 'pre_selecao' ? 1 : 0);
        const erpsOrd = [...c.erps].sort((a, b) => pontos(b) - pontos(a));
        const nf = nfsOrd[0] || null, erp = erpsOrd[0] || null;
        let chave = chaveFn(nf, erp), n = 2;
        while (resultado[chave]) chave = `${chaveFn(nf, erp)}#${n++}`;
        resultado[chave] = { nf, erp, nfExtras: nfsOrd.slice(1), erpExtras: erpsOrd.slice(1) };
    });
    return resultado;
}

function montarHistoricoNfs() {
    // Entrada do ERP ainda em pré-seleção (Fase 5) é decisão pendente — não aparece na linha do tempo até ser decidida.
    // 2.0.5: pareamento pelo número da NF (ver parearNfsEErps).
    const porChave = parearNfsEErps(listaNfsProcessadas, listaEntradasErp.filter(e => e.statusFluxo !== 'pre_selecao'),
        (nf, erp) => { const r = nf || erp; return r.serie ? `${r.nf}_${r.serie}` : String(r.nf); });

    return Object.keys(porChave).map(chave => {
        const { nf, erp } = porChave[chave];
        const numeroNf = (nf && nf.nf) || (erp && erp.nf) || chave;
        const serie = (nf && nf.serie) || (erp && erp.serie) || '';
        const cnpjFornecedor = (nf && nf.cnpjFornecedor) || (erp && erp.cnpjFornecedor) || null;
        const nomeFornecedorBruto = (nf && nf.fornecedor) || (erp && erp.fornecedorNomeRelatorio) || '';
        const docFornecedor = cnpjFornecedor ? docFornecedorSpDataPorCnpj(cnpjFornecedor) : null;
        const nomeFornecedor = docFornecedor ? (apelidoFornecedorDoc(docFornecedor).nome || docFornecedor.nomeReal) : nomeFornecedorBruto;
        const pedido = (nf && nf.pedido) || (erp && erp.vinculo && erp.vinculo.status === 'confirmado' && erp.vinculo.pedido) || null;
        const cotacao = pedido ? listaCotacoes.find(c => c.pedido === pedido) : null;
        const anotacao = pedido ? listaAnotacoes.find(a => a.pedido === pedido) : null;

        // Data de organização: prioriza a data de lançamento no ERP (mais
        // fiel a "entrada"), depois a emissão real da NF-e, e só em último
        // caso a data em que foi processada dentro do app. Nunca vencimento.
        // 2.96.25: mesma regra da data de entrada do editor (dataEntradaNf).
        let dataISO = dataEntradaNf(nf, erp);
        const [ano, mes] = dataISO ? dataISO.split('-') : [null, null];

        // Ocorrências/divergências do pedido que mencionam esta NF
        // especificamente (mesmo critério já usado em Relatórios); quando a
        // ocorrência não amarra a uma NF, aparece em todas as NFs do pedido.
        const divergenciasDaNf = [];
        if (anotacao) {
            (anotacao.ocorrencias || []).forEach(oc => {
                if (oc.notaFiscal && oc.notaFiscal !== numeroNf) return;
                (oc.divergencias || []).forEach(d => divergenciasDaNf.push(d));
            });
        }

        const origem = nf && erp ? 'completo' : nf ? 'xml_sem_erp' : 'somente_erp';

        return { chave: 'nf:' + chave, tipo: 'nf', numeroNf, serie, ano, mes, dataISO, cnpjFornecedor, nomeFornecedor, pedido, cotacao, anotacao, divergenciasDaNf, nf, erp, origem };
    });
}

// Registro legado (historicoNotas / "Gerenciar Notas → Arquivar") — fluxo
// manual de controle de pagamento anterior à Fase 6. Entra na MESMA linha do
// tempo, marcado com tipo 'nota_legado', sem tentar casar com uma NF real
// (ver nota no topo do arquivo sobre por que isso não é feito).
function montarHistoricoNotasLegado() {
    return historicoNotas.map(nota => {
        // dataHistorico é gravada como new Date().toLocaleString('pt-BR'),
        // formato "DD/MM/AAAA, HH:MM:SS".
        const m = (nota.dataHistorico || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        const ano = m ? m[3] : null;
        const mes = m ? m[2] : null;
        const dataISO = m ? `${m[3]}-${m[2]}-${m[1]}` : null;
        return {
            chave: 'legado:' + nota.id, tipo: 'nota_legado', numeroNf: nota.nf || '(sem NF)',
            serie: '', ano, mes, dataISO, cnpjFornecedor: null, nomeFornecedor: nota.fornecedor,
            pedido: null, cotacao: null, anotacao: null, divergenciasDaNf: [],
            nf: null, erp: null, origem: 'nota_legado', notaLegado: nota
        };
    });
}

// Linha do tempo única do Histórico — o que a tela realmente usa. NFs "reais"
// (Fase 6) e notas simples arquivadas (legado) convivem juntas, ordenadas
// só por data, cada uma com sua própria identificação visual.
function montarLinhaDoTempoHistorico() {
    // 2.0.7: o registro simples arquivado (nota digitada/arquivada) da MESMA NF não vira uma segunda linha: entra no card da NF.
    // Casa pela ligação gravada (nfChave/erpChave) ou, sem ela, pelo número da NF com o fornecedor confirmando.
    const nfsItens = montarHistoricoNfs();
    const soltos = [];
    montarHistoricoNotasLegado().forEach(l => {
        const n = l.notaLegado;
        let alvo = nfsItens.find(it => !it.notaLegado && ((n.nfChave && it.nf && it.nf.id === n.nfChave) || (n.erpChave && it.erp && it.erp.id === n.erpChave)));
        if (!alvo && !n.nfChave && !n.erpChave) {
            const num = normNfNumero(l.numeroNf);
            if (num) {
                const descNota = descFornecedor(null, l.nomeFornecedor);
                let forca = 0;
                nfsItens.forEach(it => {
                    if (it.notaLegado || normNfNumero(it.numeroNf) !== num) return;
                    const f = forcaMesmoFornecedor(descNota, descFornecedor(it.cnpjFornecedor, it.nomeFornecedor, it.nf && it.nf.fornecedor, it.erp && it.erp.fornecedorNomeRelatorio), n.valor, (it.nf && it.nf.valorTotal) || (it.erp && it.erp.valor));
                    if (f > forca) { forca = f; alvo = it; }
                });
            }
        }
        if (!alvo && normNfNumero(l.numeroNf)) { // a mesma nota arquivada duas vezes entra na mesma NF
            const descLeg = descFornecedor(null, l.nomeFornecedor);
            alvo = nfsItens.find(it => it.notaLegado && normNfNumero(it.numeroNf) === normNfNumero(l.numeroNf) && valoresNfIguais(n.valor, it.notaLegado.valor)
                && forcaMesmoFornecedor(descLeg, descFornecedor(it.cnpjFornecedor, it.nomeFornecedor, it.nf && it.nf.fornecedor, it.erp && it.erp.fornecedorNomeRelatorio), n.valor, (it.nf && it.nf.valorTotal) || (it.erp && it.erp.valor)) >= 2);
            if (alvo) { (alvo.notasLegadoExtras = alvo.notasLegadoExtras || []).push(n); return; }
        }
        if (alvo) alvo.notaLegado = n; else soltos.push(l);
    });
    return [...nfsItens, ...soltos];
}

function textoBuscavelHistoricoNf(item) {
    if (item.tipo === 'nota_legado') {
        return normalizarBuscaRel([item.numeroNf, item.nomeFornecedor, item.notaLegado.obs].filter(Boolean).join(' '));
    }
    const partes = [
        item.numeroNf, item.serie, item.nomeFornecedor, item.cnpjFornecedor, item.pedido, (item.notaLegado && item.notaLegado.obs) || '',
        item.cotacao ? item.cotacao.origem : '',
        ...(item.nf ? item.nf.itens.map(i => `${i.cProd} ${i.xProd} ${i.codigoSmartCompras || ''} ${i.codigoSpData || ''}`) : []),
        ...(item.erp ? (item.erp.itens || []).map(i => `${i.codigoSpData || ''} ${i.nome || ''}`) : [])
    ];
    return normalizarBuscaRel(partes.filter(Boolean).join(' '));
}

// Paginação do Histórico: mesmo padrão do resto do app (lote + botão "Carregar
// mais (N restante(s))"). A lista de dentro do mês/da busca aparece em lotes,
// e o limite recomeça do primeiro lote a cada nova busca ou troca de ano/mês.
// Expandir/recolher um card NÃO reinicia o limite.
const LOTE_HISTORICO = 40;
let limiteExibicaoHistorico = LOTE_HISTORICO;
function carregarMaisHistorico() {
    limiteExibicaoHistorico += LOTE_HISTORICO;
    renderHistoricoNfs();
}
function htmlListaHistoricoPaginada(itens) {
    const visiveis = itens.slice(0, limiteExibicaoHistorico);
    let html = visiveis.map(item => renderCardHistoricoNf(item)).join('');
    if (itens.length > visiveis.length) {
        html += `<div class="actions mt-3"><button type="button" class="actions-button is-neutral" onclick="carregarMaisHistorico()">Carregar mais (${itens.length - visiveis.length} restante(s))</button></div>`;
    }
    return html;
}

function filtrarHistoricoNfs(texto) {
    historicoFiltroTexto = texto || '';
    limiteExibicaoHistorico = LOTE_HISTORICO;
    renderHistoricoNfs();
}

function selecionarAnoHistorico(ano) {
    historicoAnoSelecionado = ano;
    historicoMesSelecionado = null;
    historicoNfExpandida = null;
    limiteExibicaoHistorico = LOTE_HISTORICO;
    renderHistoricoNfs();
}
function selecionarMesHistorico(mes) {
    historicoMesSelecionado = mes;
    historicoNfExpandida = null;
    limiteExibicaoHistorico = LOTE_HISTORICO;
    renderHistoricoNfs();
}
function voltarNavegacaoHistorico() {
    if (historicoMesSelecionado) historicoMesSelecionado = null;
    else if (historicoAnoSelecionado) historicoAnoSelecionado = null;
    historicoNfExpandida = null;
    limiteExibicaoHistorico = LOTE_HISTORICO;
    renderHistoricoNfs();
}
function toggleDetalheHistoricoNf(chave) {
    historicoNfExpandida = historicoNfExpandida === chave ? null : chave;
    renderHistoricoNfs();
}

// ===================================================================
// --- 2.0.4: DA COTAÇÃO ATÉ A NF, E CORREÇÃO DA CONVERSÃO EM UM TOQUE ---
// ===================================================================
// "Abrir NF" nas divergências da cotação leva direto ao card da NF no Histórico (já aberto, com os itens).
function abrirNfNoHistorico(chave, numeroNf) {
    // 2.9.0: o Histórico foi unido ao Controle de NFs — abre o Controle já buscando essa NF.
    const alvo = normNfNumero(numeroNf);
    const it = montarControleNfs().find(x => normNfNumero(x.numeroNf) === alvo);
    abaControle = it ? abaDoItemControle(it) : 'aberto';
    filtroControle = String(numeroNf || ''); selecionadasControle.clear(); selecaoControleAtiva = false; limiteControle = 60;
    const busca = document.getElementById('controle-busca'); if (busca) busca.value = filtroControle;
    switchToScreen('screen-controle-nfs', 'Controle de NFs');
    renderControleNfs();
}
function abrirNfDaDivergencia(pedido, numeroNf) {
    const alvo = normNfNumero(numeroNf);
    const nf = listaNfsProcessadas.find(n => normNfNumero(n.nf) === alvo && (n.pedido === pedido || (n.pedidos || []).includes(pedido)))
        || listaNfsProcessadas.find(n => normNfNumero(n.nf) === alvo);
    if (!nf) return toast('NF não encontrada no histórico.');
    abrirEditorNf(nf.id); // 2.0.7: abre o Editor da NF
}
// leandromendonssa
function numeroLimpo(v) { return parseFloat(Number(v).toFixed(4)); }
// Propostas de correção para um item da NF salva — calculadas pelo app, o usuário só toca:
//  - voltar à quantidade que está no XML (fator 1), quando algum fator foi aplicado;
//  - igualar à quantidade da cotação, quando existe um fator "redondo" que faz as duas baterem.
function propostasCorrecaoConversao(item, i) {
    const fator = Number(i.fatorAplicado) || 1;
    const qXml = Number(i.quantidade) / fator;
    if (!(qXml > 0)) return [];
    const propostas = [];
    if (fator !== 1) propostas.push({ fator: 1, qtd: numeroLimpo(qXml), rotulo: `Voltar à quantidade do XML (${numeroLimpo(qXml)})` });
    const cot = item.cotacao || (item.pedido ? listaCotacoes.find(c => c.pedido === item.pedido) : null);
    const itemCot = cot && i.codigoSmartCompras ? (cot.itens || []).find(c => c.codProduto === i.codigoSmartCompras) : null;
    const cotado = itemCot ? parseFloat(itemCot.quantidade) : NaN;
    if (cotado > 0 && Math.abs(cotado - Number(i.quantidade)) > 0.0001) {
        const f = cotado / qXml;
        const redondo = Number.isFinite(f) && f > 0 && Math.abs(f * 1e6 - Math.round(f * 1e6)) < 1e-3;
        if (redondo && !propostas.some(p => Math.abs(p.fator - f) < 1e-9)) propostas.push({ fator: parseFloat(f.toFixed(6)), qtd: numeroLimpo(cotado), rotulo: `Igualar à cotação (${numeroLimpo(cotado)}, fator ${parseFloat(f.toFixed(6))})` });
    }
    return propostas;
}
function aplicarFatorManualNfItem(nfId, idx, idCampo) {
    const campo = document.getElementById(idCampo); if (!campo) return;
    const f = parseFloat(String(campo.value).replace(',', '.'));
    if (!Number.isFinite(f) || f <= 0) return toast('Informe um fator maior que zero (ex.: 1, 10, 0,5).');
    corrigirConversaoNfItem(nfId, idx, parseFloat(f.toFixed(6)));
}
function corrigirConversaoNfItem(nfId, idx, novoFator) {
    const nf = listaNfsProcessadas.find(n => n.id === nfId);
    const it = nf && nf.itens && nf.itens[idx];
    if (!it) return toast('Item não encontrado.');
    const fatorAnt = Number(it.fatorAplicado) || 1;
    const qXml = Number(it.quantidade) / fatorAnt, vXml = Number(it.valorUnitario) * fatorAnt;
    const novaQtd = numeroLimpo(qXml * novoFator), novoValor = numeroLimpo(vXml / novoFator);
    // O fator também pode estar memorizado para este produto/fornecedor (vale para as próximas NFs): se for o mesmo errado, corrige junto.
    const chaveExc = `${nf.cnpjFornecedor}::${it.cProd}`.replace(/\//g, '_');
    const jaMemorizado = bancoExcecoesXml[chaveExc] !== undefined;
    if (novoFator === fatorAnt) return toast('Esse já é o fator aplicado.');
    showConfirmModal({
        title: 'Corrigir conversão',
        message: `NF ${nf.nf} — ${it.xProd}\nQuantidade: ${it.quantidade} → ${novaQtd}\nValor unitário: ${it.valorUnitario} → ${novoValor}\nFator: ${fatorAnt} → ${novoFator}\nO fator ${novoFator} será lembrado para as próximas NFs deste produto deste fornecedor.\n\nCorrige só o registro da NF salva (o XML original não é alterado).`,
        confirmText: 'Corrigir conversão', confirmClass: 'warning',
        onConfirm: async () => {
            try {
                const novos = nf.itens.map((x, k) => k !== idx ? x : { ...x, quantidade: novaQtd, valorUnitario: novoValor, fatorAplicado: novoFator });
                await nfsProcessadasCollection.doc(nfId).update({ itens: novos });
                await xmlExcecoesCollection.doc(chaveExc).set({ fator: novoFator, atualizadoEm: new Date().toISOString() }, { merge: true });
                toast(`✓ Conversão corrigida: ${novaQtd}.`);
            } catch (e) { console.error('Erro ao corrigir conversão:', e); toast('✕ Erro ao corrigir a conversão.'); }
        }
    });
}

function renderCardHistoricoNf(item) {
    if (item.tipo === 'nota_legado') {
        const n = item.notaLegado;
        return `<div class="nota-item" style="flex-direction:column;align-items:stretch;gap:4px;">
            <div class="nota-info">${escRel(item.nomeFornecedor)} ${escRel(item.numeroNf)} <span class="txt-aux">(registro simples arquivado)</span></div>
            <div class="nota-detalhes">Arquivado em ${escRel(n.dataHistorico)} · Venc: ${escRel(n.vencimento) || 'N/A'} · Valor: ${escRel(n.valor) || 'N/A'}</div>
            ${n.obs ? `<div class="nota-detalhes">Obs: ${escRel(n.obs)}</div>` : ''}
        </div>`;
    }

    const expandido = historicoNfExpandida === item.chave;
    const origemLabel = item.origem === 'somente_erp' ? 'Só ERP (sem XML processado)' : item.origem === 'xml_sem_erp' ? 'Só XML (ERP ainda não vinculado)' : 'XML + ERP';
    const dataExibicao = item.dataISO ? formatarDataBRSimples(item.dataISO) : 'Data não identificada';

    let detalheHTML = '';
    if (expandido) {
        const itensHTML = (item.nf && item.nf.itens && item.nf.itens.length)
            ? item.nf.itens.map((i, idxItem) => `<div class="central-item-linha">${escRel(i.xProd)} — cód. fornecedor ${escRel(i.cProd)}${i.codigoSmartCompras ? ' · SmartCompras ' + escRel(i.codigoSmartCompras) : ''}${i.codigoSpData ? ' · SP Data ' + escRel(i.codigoSpData) : ''} · qtd ${i.quantidade}</div>`).join('')
            : '<div class="nota-detalhes"><em>Sem itens de XML processados pra esta NF.</em></div>';

        const vinculoLabels = { confirmado: 'confirmado', sugerido: 'sugerido — precisa de confirmação', sem_associacao: 'sem associação' };
        const vinculo = item.erp && item.erp.vinculo;
        const evidenciasHTML = vinculo && vinculo.evidencias && vinculo.evidencias.length
            ? `<div class="nota-detalhes">Evidências: ${vinculo.evidencias.map(escRel).join(' · ')}</div>`
            : (vinculo && vinculo.motivo ? `<div class="nota-detalhes"><em>${escRel(vinculo.motivo)}</em></div>` : '');
        // Fase 8: sugestão de vínculo ERP→pedido só se torna real com
        // confirmação do usuário — nunca automática. Quando há mais de um
        // pedido candidato (mesmo fornecedor, mesmo valor compatível), lista
        // todos e deixa o usuário escolher; nunca decide sozinho.
        const confirmarVinculoHTML = vinculo && vinculo.status === 'sugerido'
            ? `<div class="xml-item-acao" onclick="event.stopPropagation()" style="display:flex;flex-direction:column;gap:4px;margin-top:4px;">
                ${(vinculo.candidatos && vinculo.candidatos.length ? vinculo.candidatos : [{ pedido: vinculo.pedido }]).map(c => c.pedido ? `<button type="button" class="central-status-toggle" onclick="confirmarVinculoErpComPedido('${item.erp.id}', '${escRel(c.pedido)}')">Confirmar vínculo com o Pedido ${escRel(c.pedido)}</button>` : '').join('')}
              </div>`
            : '';
        const erpHTML = item.erp
            ? `<div class="nota-detalhes">ERP: lançada em ${escRel(item.erp.data || '-')}${item.erp.usuarioConsolidacao ? ' por ' + escRel(nomeUsuarioExibido(item.erp.usuarioConsolidacao)) : ''}${item.erp.vencimento ? ', vencimento ' + escRel(item.erp.vencimento) : ''}${vinculo && vinculo.status ? ' · vínculo: ' + escRel(vinculoLabels[vinculo.status] || vinculo.status) : ''}</div>
                ${evidenciasHTML}
                ${confirmarVinculoHTML}`
            : '<div class="nota-detalhes"><em>Ainda não vinculada a uma entrada de ERP.</em></div>';
        // Fase 5: uma NF de origem ERP já arquivada (ou que foi direto pro
        // histórico por bloqueio de fornecedor) pode ser desarquivada
        // temporariamente pra ser trabalhada de novo — sempre com
        // confirmação, sobre o mesmo registro (nunca duplica).
        const podeReabrirErp = item.erp && (item.erp.statusFluxo === 'arquivada' || item.erp.statusFluxo === 'historico_direto');
        const reabrirErpHTML = podeReabrirErp
            ? `<div class="xml-item-acao" onclick="event.stopPropagation()"><button type="button" class="central-status-toggle" onclick="abrirEntradaErpComConfirmacao('${item.erp.id}', () => renderHistoricoNfs())">Desarquivar temporariamente</button></div>`
            : '';

        const divergHTML = item.divergenciasDaNf.length
            ? item.divergenciasDaNf.map(d => {
                const def = TIPOS_DIVERGENCIA_AUDITORIA[d.tipo];
                const linhas = linhasDeMateriais(d);
                return `<div class="central-item-linha"><strong>${def ? escRel(def.label) : escRel(d.tipo)}</strong> (${escRel(d.status || 'pendente')})${linhas.length ? '<br>' + linhas.map(escRel).join('<br>') : ''}</div>`;
            }).join('')
            : '<div class="nota-detalhes"><em>Nenhuma divergência registrada pra este pedido.</em></div>';

        detalheHTML = `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);" onclick="event.stopPropagation()">
            <div class="nota-detalhes"><strong>Itens</strong></div>
            ${item.nf ? `<div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="abrirEditorNf('${item.nf.id}')">Abrir editor da NF</button></div>` : ''}
            ${itensHTML}
            ${erpHTML}
            ${item.notaLegado ? `<div class="nota-detalhes">Nota de pagamento arquivada em ${escRel(item.notaLegado.dataHistorico || '-')} · Venc: ${escRel(item.notaLegado.vencimento) || 'N/A'} · Valor: ${escRel(item.notaLegado.valor) || 'N/A'}${item.notaLegado.obs ? ' · Obs: ' + escRel(item.notaLegado.obs) : ''}</div>` : ''}
            ${reabrirErpHTML}
            <div class="nota-detalhes" style="margin-top:6px;"><strong>Auditoria/Divergências</strong></div>
            ${divergHTML}
            ${item.pedido ? `<div class="xml-item-acao" style="margin-top:8px;"><button type="button" class="central-status-toggle" onclick="abrirCentralPedido('${escRel(item.pedido)}')">Ver Pedido completo (comunicação, comparação, histórico)</button></div>` : ''}
        </div>`;
    }

    return `<div class="nota-item" style="flex-direction:column;align-items:stretch;gap:4px;cursor:pointer;" onclick="toggleDetalheHistoricoNf('${item.chave}')">
        <div class="nota-info">${escRel(tituloFornNf(item.nomeFornecedor, item.cnpj, item.numeroNf))}${item.serie ? '<span class="txt-aux"> /' + escRel(item.serie) + '</span>' : ''}</div>
        <div class="nota-detalhes">${dataExibicao} · ${origemLabel}${item.pedido ? ' · Pedido ' + escRel(item.pedido) : (item.erp && item.erp.semPedido ? ' · Sem pedido' : '')}${item.erp && item.erp.recursoManual ? ' · ' + escRel(item.erp.recursoManual) : ''}${item.divergenciasDaNf.length ? ' · ' + item.divergenciasDaNf.length + ' divergência(s)' : ''}${(() => { const an = item.nf ? analisarPedidoDaNf(item.nf, item.erp) : null; return an ? ' · <strong>⚠ parece ser do pedido ' + an.candidatos.map(c => escRel(c.pedido)).join(' ou ') + '</strong>' : ''; })()}${item.nf && nfSemPedidoPendente(item.nf) ? ' · <strong>⚠ sem pedido</strong>' : ''}</div>
        ${detalheHTML}
    </div>`;
}

function renderHistoricoNfs() { agendarRender('historicoNfs', renderHistoricoNfsAgora); }
function renderHistoricoNfsAgora() {
    const nav = document.getElementById('historico-nfs-navegacao');
    const lista = document.getElementById('historico-nfs-lista');
    if (!nav || !lista) return;

    const todos = montarLinhaDoTempoHistorico();
    const termo = normalizarBuscaRel(historicoFiltroTexto.trim());

    const acaoLegadoHTML = historicoBannerHTML() + (historicoNotas.length && !historicoParcial
        ? `<div class="acao-legado"><button type="button" class="central-status-toggle is-danger" onclick="limparHistorico()">Limpar registros simples arquivados (legado) — ${historicoNotas.length}</button></div>`
        : '');

    // Busca sobrepõe a navegação: mostra resultado achatado de qualquer Ano/Mês.
    if (termo) {
        nav.innerHTML = '';
        const encontrados = todos.filter(item => textoBuscavelHistoricoNf(item).includes(termo))
            .sort((a, b) => (b.dataISO || '').localeCompare(a.dataISO || ''));
        lista.innerHTML = (encontrados.length
            ? htmlListaHistoricoPaginada(encontrados)
            : '<div class="empty-state">Nenhum registro encontrado.</div>') + acaoLegadoHTML;
        return;
    }

    if (historicoAnoSelecionado && historicoMesSelecionado) {
        const doMes = todos.filter(item => item.ano === historicoAnoSelecionado && item.mes === historicoMesSelecionado)
            .sort((a, b) => (b.dataISO || '').localeCompare(a.dataISO || ''));
        nav.innerHTML = `<button type="button" class="central-status-toggle" onclick="voltarNavegacaoHistorico()">← ${NOMES_MESES_HISTORICO[parseInt(historicoMesSelecionado, 10) - 1]}/${historicoAnoSelecionado}</button>`;
        lista.innerHTML = (doMes.length ? htmlListaHistoricoPaginada(doMes) : '<div class="empty-state">Nenhum registro neste mês.</div>') + acaoLegadoHTML;
        return;
    }

    if (historicoAnoSelecionado) {
        const doAno = todos.filter(item => item.ano === historicoAnoSelecionado);
        const meses = [...new Set(doAno.map(item => item.mes))].sort((a, b) => b.localeCompare(a));
        nav.innerHTML = `<button type="button" class="central-status-toggle" onclick="voltarNavegacaoHistorico()">← ${historicoAnoSelecionado}</button>`;
        lista.innerHTML = meses.length
            ? meses.map(mes => `<div class="nota-item" style="cursor:pointer;" onclick="selecionarMesHistorico('${mes}')">
                <div class="nota-info">${NOMES_MESES_HISTORICO[parseInt(mes, 10) - 1]}</div>
                <div class="nota-detalhes">${doAno.filter(item => item.mes === mes).length} registro(s)</div>
            </div>`).join('')
            : '<div class="empty-state">Nenhum registro neste ano.</div>';
        return;
    }

    const anos = [...new Set(todos.map(item => item.ano).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    nav.innerHTML = '';
    lista.innerHTML = anos.length
        ? anos.map(ano => `<div class="nota-item" style="cursor:pointer;" onclick="selecionarAnoHistorico('${ano}')">
            <div class="nota-info">${ano}</div>
            <div class="nota-detalhes">${todos.filter(item => item.ano === ano).length} registro(s)</div>
        </div>`).join('')
        : '<div class="empty-state">Nenhum registro no histórico ainda. Processe uma NF pelo Editor XML ou importe o relatório do ERP.</div>';
}

// Preenche a lista legada (historicoNotas) — mantida por compatibilidade e
// pelo botão "Limpar registros simples arquivados" acima, mas não tem mais
// uma tela própria: os mesmos dados já aparecem dentro da linha do tempo
// unificada. Blindada com verificação de existência porque os elementos
// dedicados (lista-historico/historico-actions) não fazem mais parte da UI
// principal do Histórico.
function popularListaHistorico(){
    if (!DOM.listaHistorico || !DOM.historicoActions) return;
    DOM.listaHistorico.innerHTML='';if(historicoNotas.length===0){DOM.listaHistorico.innerHTML=`<div class="empty-state">O histórico está vazio.</div>`;DOM.historicoActions.style.display='none'}else{DOM.historicoActions.style.display='grid';historicoNotas.forEach(nota=>{const div=document.createElement('div');div.classList.add('nota-item');div.innerHTML=`<div class="nota-info">${nota.fornecedor} ${nota.nf||''}</div><div class="nota-detalhes">Venc: ${nota.vencimento||'N/A'} | Valor: ${nota.valor||'N/A'} | Obs: ${nota.obs||'N/A'}</div><div class="nota-data">Arquivado em: ${nota.dataHistorico}</div>`;DOM.listaHistorico.appendChild(div)})}
}
async function reconstruirPainelFotosEdit(notaId){const nota=notasPendentes.find(n=>n.id===notaId);if(!nota)return;const painelEdicao=document.querySelector(`div[data-note-id="${notaId}"] .edit-panel`);painelEdicao.innerHTML=`<div class="panel-content"><div class="campo"><label>Fornecedor</label><input type="text" class="fornEdit" value="${nota.fornecedor||''}"></div><div class="campo"><label>NF</label><input type="text" class="nfEdit" value="${nota.nf||''}"></div><div class="campo"><label>Vencimento</label><input type="text" class="vencEdit" value="${nota.vencimento||''}" oninput="formatarDataInput(this)"></div><div class="campo"><label>Valor</label><input type="text" class="valorEdit" value="${nota.valor||''}" onblur="formatarValorBlur(event)"></div><div class="campo"><label>Observações</label><select class="obsEdit">${DOM.obs.innerHTML}</select></div><div class="actions"><button class="actions-button is-success" onclick="salvarEdicao('${nota.id}')"><span class="icon-wrapper"><i class="fa-solid fa-save"></i><span class="material-icons">save</span></span> Salvar</button></div></div>`;const selObs=painelEdicao.querySelector('.obsEdit');const recAtual=nota.obs||'';if(recAtual&&![...selObs.options].some(o=>o.value===recAtual)){selObs.insertAdjacentHTML('beforeend',`<option value="${recAtual.replace(/"/g,'&quot;')}">${recAtual}</option>`);}selObs.value=recAtual||recursoSugeridoDaNota(nota)||'';}
async function compartilharLista(){const texto=DOM.saida.value;if(!texto.trim())return toast("Nada para compartilhar.");if(usarCompartilharDoSistema()){await navigator.share({title:'Relação de Notas Fiscais',text:texto})}else{await copiarTextoParaArea(texto,"✓ Texto copiado.")}}
async function exportar(){if(DOM.saida.value==="")return toast("Nada para copiar.");await navigator.clipboard.writeText(DOM.saida.value);toast("✓ Lista copiada!")}

// ===================================================================
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/17-historico-controle-nfs.js'] = '2.96.91';

// 2.29.0: a nota do Gerenciar é uma cópia (valor/vencimento) feita no envio. Se a NF/ERP ligada mudar depois
// (ERP reimportado, XML corrigido), a cópia ficava velha sem aviso. Aqui só se DETECTA e se oferece "Usar da NF":
// nunca sobrescreve sozinho (dado financeiro). Edição manual da nota silencia o aviso até a fonte mudar de novo.
function fonteDaNota(nota) {
    if (!nota || !nota.id) return null;
    // 2.96.91: o vínculo só vale se a fonte é da MESMA NF (o mesmo número). Antes bastava o id gravado: um vínculo trocado fazia o valor/vencimento de outra NF aparecer na nota (caso Rioclarense 965249 × MEDICAL HOSP 13651). leandromendonssa
    const mesmaNf = x => !!x && (!nota.nf || !x.nf || normNfNumero(x.nf) === normNfNumero(nota.nf));
    const erpV = (typeof listaEntradasErp !== 'undefined' ? listaEntradasErp : []).find(e => e.notaVinculadaId === nota.id) || null;
    const nfV = (typeof listaNfsProcessadas !== 'undefined' ? listaNfsProcessadas : []).find(n => n.notaVinculadaId === nota.id) || null;
    const erp = mesmaNf(erpV) ? erpV : null, nf = mesmaNf(nfV) ? nfV : null;
    if (!erp && !nf) return null;
    const parcela = erp && Array.isArray(erp.parcelas) && erp.parcelas[0] ? erp.parcelas[0] : null;
    const vencXml = nf && Array.isArray(nf.vencimentos) && nf.vencimentos[0] ? String(nf.vencimentos[0]).slice(0, 10).split('-').reverse().join('/') : '';
    const valorNum = valorNfNumerico(erp && erp.valor) || valorNfNumerico(nf && nf.valorTotal) || valorNfNumerico(parcela && parcela.valor);
    const venc = (erp && erp.vencimento) || (parcela && parcela.data) || vencXml || '';
    return { valorNum: valorNum || null, venc: String(venc || '').trim(), origem: erp ? 'ERP' : 'XML' };
}
function normDataCurta(d) { // dd/mm/aa ou dd/mm/aaaa → dd/mm/aaaa
    const m = String(d || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/);
    return m ? `${m[1]}/${m[2]}/${m[3].length === 2 ? '20' + m[3] : m[3]}` : String(d || '').trim();
}
function divergenciaNotaComFonte(nota) {
    const f = fonteDaNota(nota);
    if (!f) return null;
    const assinatura = `${f.valorNum === null ? '' : f.valorNum.toFixed(2)}|${normDataCurta(f.venc)}`;
    if (nota.divergenciaIgnorada && nota.divergenciaIgnorada === assinatura) return null;
    const difs = [];
    if (f.valorNum !== null && !valoresNfIguais(nota.valor, f.valorNum)) difs.push(`valor ${nota.valor ? 'R$ ' + String(nota.valor).replace(/^R\$\s*/, '') : '—'} → ${formatarValorMonetarioBR(f.valorNum)}`);
    if (f.venc && normDataCurta(nota.vencimento) !== normDataCurta(f.venc)) difs.push(`vencimento ${nota.vencimento || '—'} → ${f.venc}`);
    return difs.length ? { difs, fonte: f, assinatura } : null;
}
async function usarDadosDaNf(notaId) {
    const nota = notasPendentes.find(n => n.id === notaId);
    const dv = nota && divergenciaNotaComFonte(nota);
    if (!dv) return;
    const upd = {};
    if (dv.fonte.valorNum !== null && !valoresNfIguais(nota.valor, dv.fonte.valorNum)) upd.valor = formatarValorMonetarioBR(dv.fonte.valorNum).replace(/^R\$\s*/, '');
    if (dv.fonte.venc && normDataCurta(nota.vencimento) !== normDataCurta(dv.fonte.venc)) upd.vencimento = dv.fonte.venc;
    try {
        await notasCollection.doc(notaId).update(upd);
        Object.assign(nota, upd);
        DOM.saida.value = buildSaidaText(notasSaida());
        atualizarContadorExportacao();
        rebuildNotasPendentesList();
        toast('✓ Nota atualizada com os dados da ' + dv.fonte.origem);
    } catch (e) { toast('Não consegui atualizar a nota. Tente de novo.'); }
}
