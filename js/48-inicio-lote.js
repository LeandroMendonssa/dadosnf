// 48-inicio-lote.js — Tela inicial (2.25.0) e busca de lote/validade.
// A tela inicial usa SÓ dados que o app já carrega na abertura (notas da relação): não gera leitura nova no Firebase.
// A busca de lote usa as NFs processadas (carregadas só quando você abre essa tela) e procura em itens[].lote / itens[].validade.
const escIni = s => (typeof escRel === 'function' ? escRel(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const MESES_INI = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], DIAS_INI = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
function inicioSaudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
// 2.25.1: o nome e a contagem de fornecedores ficam guardados neste aparelho (por usuário) para a tela já abrir preenchida; depois se atualizam sozinhos.
const INI_CACHE_CHAVE = 'iniCacheV1';
function iniUid() { try { return (auth.currentUser && auth.currentUser.uid) || ''; } catch (e) { return ''; } }
function iniLerCache() { try { const c = JSON.parse(localStorage.getItem(INI_CACHE_CHAVE) || 'null'); return c && c.uid && c.uid === iniUid() ? c : {}; } catch (e) { return {}; } }
function iniGravarCache(parte) { try { const uid = iniUid(); if (!uid) return; localStorage.setItem(INI_CACHE_CHAVE, JSON.stringify(Object.assign({}, iniLerCache(), parte, { uid }))); } catch (e) { } }
function inicioPrimeiroNome() {
    let n = '';
    try { n = (typeof assinaturaRelatorio === 'function' && assinaturaRelatorio().nome) || (auth.currentUser && (auth.currentUser.displayName || '')) || ''; } catch (e) { }
    n = String(n).trim().split(/\s+/)[0] || '';
    if (n) { if (iniLerCache().nome !== n) iniGravarCache({ nome: n }); return n; }
    return iniLerCache().nome || '';
}
// Fornecedores que ainda não chegaram (nada entregue) + os que chegaram parcialmente com MAIS de 2 itens faltando (1 ou 2 itens faltando não conta).
// 2.60.1: sem limite de tempo: pedido antigo que ainda tem fornecedor pendente continua na lista. Usa só dados já carregados: nenhuma leitura nova.
const INI_MIN_ITENS_FALTANDO = 3;
let _iniSigForn = '', _iniCalculando = false;
function inicioContarFornecedores() {
    const r = { nao: 0, achegar: 0, lista: [] };
    const nomeF = f => { let n = f.nome || f.fornecedor || f.razaoSocial || ''; try { n = nomeExibicaoFornecedor(n, f.cnpj || '') || n; } catch (e) { } return String(n); };
    comMemoComparacao(() => (listaCotacoes || []).forEach(cot => {
        let comp; try { comp = compararFontesPedido(cot.pedido); } catch (e) { return; }
        const vistos = new Set();
        (cot.fornecedores || []).forEach(f => {
            const ch = normalizarCnpj(f.cnpj); if (!ch || vistos.has(ch)) return; vistos.add(ch);
            const itens = (cot.itens || []).filter(it => normalizarCnpj(it.cnpjFornecedor) === ch); if (!itens.length) return;
            let e; try { e = calcularEntregaFornecedorPedido(cot.pedido, f, comp.filter(x => normalizarCnpj(x.cnpjFornecedor) === ch)); } catch (er) { return; }
            const st = statusEntregaRelCot(e);
            if (st.chave === 'cancelada' || st.chave === 'concluida') return;
            const nomeItem = it => String(it.nomeOficial || it.descricao || it.codProduto || '');
            // 2.58.7: quantidade que ainda falta (total do pedido menos o que já entrou, quando dá para comparar) e unidade, se o item tiver
            const itemPend = it => {
                const q = numeroFlexivel(it.quantidade);
                const c = (comp || []).find(x => x.codProduto === it.codProduto && normalizarCnpj(x.cnpjFornecedor) === ch);
                const ent = c && c.quantidadeEntregue !== null && c.quantidadeEntregue !== undefined ? Number(c.quantidadeEntregue) || 0 : 0;
                const falta = (q === null || q === undefined) ? null : Math.max(0, Math.round((q - ent) * 100) / 100);
                return { n: nomeItem(it), q: falta, u: String(it.unidade || it.unidadeMedida || '').trim() };
            };
            const lim = String(cot.dataLimite || '');
            if (st.chave === 'pendente') { if (!/ERP/i.test(st.detalhe || '')) { r.nao++; r.lista.push({ p: String(cot.pedido), o: String(cot.origem || ''), f: nomeF(f), c: String(f.cnpj || ''), t: 'nao', n: itens.length, lim, prod: itens.map(itemPend) }); } return; }
            const faltam = itens.filter(it => situacaoItemRelCot(e, it.codProduto).falta).length;
            if (faltam >= INI_MIN_ITENS_FALTANDO) { r.achegar++; r.lista.push({ p: String(cot.pedido), o: String(cot.origem || ''), f: nomeF(f), c: String(f.cnpj || ''), t: 'achegar', n: faltam, lim, prod: itens.filter(it => situacaoItemRelCot(e, it.codProduto).falta).map(itemPend) }); }
        });
    }));
    return r;
}
// recalcula só quando os dados mudaram e fora do caminho de desenho da tela (não trava a abertura)
function inicioAtualizarFornecedores() {
    if (_iniCalculando || !listaCotacoes || !listaCotacoes.length) return;
    // 2.36.0: assinatura de TUDO que muda o resultado (datas de alteração, "chegou", decisões de duplicidade). Só CPU local, nenhuma leitura no Firebase.
    const mx = (l, ...ks) => (l || []).reduce((m, x) => { for (const k of ks) { const v = x && x[k]; if (v && String(v) > m) m = String(v); } return m; }, '');
    const nCheg = listaCotacoes.reduce((n, c) => n + Object.keys(c.chegadasPorFornecedor || {}).length, 0);
    const nDup = (listaNfsProcessadas || []).reduce((n, x) => n + (x.duplicidade && x.duplicidade.decisao ? 1 : 0), 0);
    const sig = [listaCotacoes.length, (listaNfsProcessadas || []).length, (listaEntradasErp || []).length, (listaAnotacoes || []).length, nCheg, nDup,
        mx(listaCotacoes, 'atualizadoEm'), mx(listaNfsProcessadas, 'processadoEm', 'atualizadoEm'), mx(listaEntradasErp, 'atualizadoEm', 'data')].join('|');
    if (sig === _iniSigForn) return;
    _iniCalculando = true;
    setTimeout(() => {
        try { const r = inicioContarFornecedores(); _iniSigForn = sig; iniGravarCache({ forn: r }); renderInicioSeAtivo(); } catch (e) { console.error('Início: fornecedores', e); }
        _iniCalculando = false;
    }, 50);
}
function inicioDados() {
    const abertas = (typeof notasSaida === 'function' ? notasSaida() : (notasPendentes || [])).filter(n => n && !n.enviada && n.vencimento);   // 2.79.1: só o que está de fato na relação do Repasse (fora espera e pendência p/ financeiro)
    const dias = n => calcularDiasParaVencimento(n.vencimento);
    const venc = abertas.filter(n => dias(n) !== null && dias(n) < 0).length, hoje = abertas.filter(n => dias(n) === 0).length, aman = abertas.filter(n => dias(n) === 1).length;
    const proximas = abertas.filter(n => dias(n) !== null).sort((a, b) => dias(a) - dias(b)).slice(0, 4);
    return { venc, hoje, aman, naRelacao: abertas.length, proximas, dias };
}
// 2.51.0: os atalhos do Início são editáveis (quais aparecem e em que ordem). Qualquer tela do app pode virar atalho.
const INI_PADRAO = ['screen-xml-editor', 'add', 'screen-cotacoes', 'screen-controle-nfs', 'screen-manage', 'screen-anotacoes', 'lote', 'resumo', 'screen-agenda'];
const INI_ROTULO = { 'screen-agenda': 'Agenda' };
let iniEditando = false;
function iniCatalogo() {
    const cat = {
        add: { ic: 'fa-solid fa-plus-circle', t: 'Adicionar nota', a: "switchToScreen('screen-add','Adicionar')" },
        lote: { ic: 'fa-solid fa-barcode', t: 'Buscar lote', a: 'abrirBuscaLote()' },
        resumo: { ic: 'fa-solid fa-file-lines', t: 'Resumo de pendências', a: 'abrirResumoPendencias()' }
    };
    Object.keys(menuDetails).forEach(id => { if (id === 'screen-inicio') return; const d = menuDetails[id]; const t = INI_ROTULO[id] || d.title; cat[id] = { ic: d.icon, t, a: `abrirTelaMenu('${id}', '${String(d.title).replace(/'/g, "\\'")}')` }; });
    return cat;
}
function iniAtalhosAtuais() { const l = (appConfig.personalizacao || {}).atalhosInicio; return Array.isArray(l) ? l : INI_PADRAO; }
function iniGravarAtalhos(lista) { appConfig.personalizacao = appConfig.personalizacao || {}; appConfig.personalizacao.atalhosInicio = lista; if (typeof salvarPersonalizacao === 'function') salvarPersonalizacao(); renderInicio(); }
function iniEditarAtalhos(on) { iniEditando = !!on; renderInicio(); }
function iniAlternarAtalho(id) { const l = iniAtalhosAtuais().slice(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id); iniGravarAtalhos(l); }
function iniMoverAtalho(id, dir) { const l = iniAtalhosAtuais().slice(), i = l.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; iniGravarAtalhos(l); }
function iniRestaurarAtalhos() { iniGravarAtalhos(INI_PADRAO.slice()); }
function htmlEdicaoAtalhos() {
    const cat = iniCatalogo(), ativos = iniAtalhosAtuais().filter(id => cat[id]), fora = Object.keys(cat).filter(id => !ativos.includes(id));
    const lin = (id, on, i) => `<div class="ini-ed-lin"><i class="${cat[id].ic}"></i><span>${escIni(cat[id].t)}</span>${on ? `<button type="button" class="ini-ed-b" aria-label="Subir" onclick="iniMoverAtalho('${id}', -1)" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button><button type="button" class="ini-ed-b" aria-label="Descer" onclick="iniMoverAtalho('${id}', 1)" ${i === ativos.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>` : ''}<button type="button" class="ini-ed-b ${on ? 'tira' : 'poe'}" aria-label="${on ? 'Remover' : 'Adicionar'}" onclick="iniAlternarAtalho('${id}')"><i class="fa-solid ${on ? 'fa-minus' : 'fa-plus'}"></i></button></div>`;
    return `<div class="ini-card ini-ed">${ativos.map((id, i) => lin(id, true, i)).join('')}</div>` + (fora.length ? `<div class="ini-tit">Outras telas</div><div class="ini-card ini-ed">${fora.map(id => lin(id, false, 0)).join('')}</div>` : '') + `<button type="button" class="ini-ed-rest" onclick="iniRestaurarAtalhos()">Restaurar atalhos padrão</button>`;
}
// 2.68.0: relógio do Início (hora:minuto) e comentário por horário atualizam sozinhos, sem redesenhar a tela.
let _iniRelogio = 0;
function iniAtualizarHora() {
    const h = document.getElementById('ini-hora'); if (!h) return;
    const a = new Date(); h.textContent = String(a.getHours()).padStart(2, '0') + ':' + String(a.getMinutes()).padStart(2, '0');
    const c = document.getElementById('ini-coment'); if (c) { const t = LING.saudacaoExtra(); c.textContent = t ? ' · ' + t : ''; }
}
// 2.69.0: "Prioridades de hoje" (mesmos grupos da Central de notificações) e "Atividade recente" (NFs na ordem em que entraram, por dia)
let iniAtivExtra = 0;   // 2.73.0: além de hoje e do último dia útil, cada toque em "Carregar mais" traz mais 12
function iniAbrirPrioridade(id) {
    switchToScreen('screen-atencao', 'Central de notificações'); prepararAtencao();
    if (id) { atencaoModo = 'urgencia'; atencaoAbertos = new Set([id]); _atnAbrirAltas = false; renderAtencao(); }   // 2.96.111: o grupo pedido só existe na visão por urgência
}
function iniPrioridadesHtml() {
    let g = []; try { g = itensDeAtencao().filter(x => x.nivel !== 'baixa').slice().sort((a, b) => (a.nivel === 'alta' ? 0 : 1) - (b.nivel === 'alta' ? 0 : 1)); } catch (e) { }
    const nv = novoVisualOn();
    if (!g.length) return nv ? `<div class="nv-vazio">${escIni(LING.t('✓ Nada parado por aqui. Tudo em dia.'))}</div>` : `<div class="ini-card"><div class="ini-lin"><div>${escIni(LING.t('✓ Nada parado por aqui. Tudo em dia.'))}</div></div></div>`;
    if (nv) return g.slice(0, 5).map(x => `<button type="button" class="nv-work" onclick="iniAbrirPrioridade('${x.id}')"><span class="nv-wt"><b>${escIni(x.titulo)}</b><small>${escIni(x.dica || '')}</small></span><span class="nv-rr"><span class="nv-tag ${x.nivel === 'alta' ? 'red' : 'amber'}">${x.nivel === 'alta' ? 'Urgente' : 'Atenção'} · ${x.linhas.length}</span><i>›</i></span></button>`).join('')
        + (g.length > 5 ? `<button type="button" class="nv-more" onclick="iniAbrirPrioridade('')">Ver todas (${g.length}) →</button>` : '');
    return `<div class="ini-prios">${g.slice(0, 4).map(x => `<button type="button" class="ini-prio ${x.nivel === 'alta' ? 'a' : 'm'}" onclick="iniAbrirPrioridade('${x.id}')"><span class="ini-pd"></span><span class="ini-pt"><b>${escIni(x.titulo)}</b><small>${escIni(x.dica || '')}</small></span><span class="ini-chip ${x.nivel === 'alta' ? 'r' : 'y'}">${x.linhas.length}</span></button>`).join('')}
        ${g.length > 4 ? `<button type="button" class="ini-mais" onclick="iniAbrirPrioridade('')">Ver todas (${g.length})</button>` : ''}</div>`;
}
function iniAbrirNotasParadas() { abrirNotasPendentesResumo(); }
function iniAbrirNf(nf) { try { abrirNfNoHistorico('', nf); } catch (e) { switchToScreen('screen-controle-nfs', 'Controle de NFs'); } }
function iniMaisAtividade() { iniAtivExtra += 12; renderInicio(); }
function iniAtividadeHtml() {
    const nv = novoVisualOn();
    const nfs = (listaNfsProcessadas || []).filter(n => n && n.processadoEm && !isNaN(new Date(n.processadoEm)));
    if (!nfs.length) return nv ? '<div class="nv-vazio">Nenhuma NF registrada ainda.</div>' : '<div class="ini-card"><div class="ini-lin"><div>Nenhuma NF registrada ainda.</div></div></div>';
    nfs.sort((a, b) => String(b.processadoEm).localeCompare(String(a.processadoEm)));
    const mapa = new Map(); try { montarControleNfs().forEach(it => { if (it.nf && it.nf.id) mapa.set(it.nf.id, it); }); } catch (e) { }
    const hojeISO = dataLocalISO(), ontemISO = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
    const rot = { recebida: ['', 'Recebida', 'blue'], na_relacao: ['m', 'Na relação', 'gray'], em_espera: ['m', 'Em espera', 'amber'], arquivada: ['ok', 'Enviada ao financeiro', 'green'], direta: ['m', 'Direta', 'gray'] };
    const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
    let ult = '', html = '';
    // 2.73.0: só hoje e o último dia útil (sáb/dom não contam; se esse dia não teve NF, vale o dia útil anterior que teve)
    const diaDe = n => new Date(n.processadoEm).toLocaleDateString('en-CA');
    const ehUtil = iso => { const w = new Date(iso + 'T12:00:00').getDay(); return w !== 0 && w !== 6; };
    const diaUtil = (nfs.map(diaDe).find(d => d < hojeISO && ehUtil(d))) || hojeISO;
    const base = nfs.filter(n => diaDe(n) >= diaUtil).length, limite = base + iniAtivExtra;
    nfs.slice(0, limite).forEach(n => {
        const dt = new Date(n.processadoEm), dia = dt.toLocaleDateString('en-CA'), dBR = dia.split('-').reverse().join('/');
        if (dia !== ult) {
            ult = dia;
            const pref = dia === hojeISO ? 'HOJE' : dia === ontemISO ? 'ONTEM' : '';
            html += nv ? `<div class="nv-day">${pref ? pref + ' · ' : ''}${dt.getDate()} DE ${MESES[dt.getMonth()]}${pref ? '' : ' DE ' + dt.getFullYear()}</div>`
                : `<div class="ini-dia">${dia === hojeISO ? 'Hoje' : dia === ontemISO ? 'Ontem' : dBR}${dia === hojeISO || dia === ontemISO ? `<small> · ${dBR}</small>` : ''}</div>`;
        }
        let nomeF = n.fornecedor || ''; try { nomeF = nomeExibicaoFornecedor(n.fornecedor, n.cnpjFornecedor || '') || nomeF; } catch (e) { }
        const it = mapa.get(n.id); let st = it && rot[it.situacao] ? rot[it.situacao] : ['m', 'Registrada', 'gray'];
        try { if (devolucaoPendenteDaNf(n)) st = ['', 'Devolução pendente', 'amber']; } catch (e) { }
        // de hoje em diante: data e horário; antes de hoje: só a data
        const hoje = dia === hojeISO, hora = hoje ? dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : dBR.slice(0, 5);
        if (nv) {
            const min = Math.max(0, Math.round((Date.now() - dt.getTime()) / 60000));
            const rel = hoje ? (min < 60 ? 'há ' + min + ' min' : 'há ' + Math.floor(min / 60) + ' h') : (dia === ontemISO ? 'ontem' : '');
            html += `<button type="button" class="nv-act" data-nf="${escIni(n.nf || '')}" onclick="iniAbrirNf(this.dataset.nf)"><span class="nv-sym">${avatarFornConteudo(nomeF)}</span><span class="nv-main"><b>${escIni(nomeF || '(sem fornecedor)')} ${escIni(n.nf || '—')} <span class="nv-tag ${st[2]}">${st[1]}</span></b><small>${n.pedido ? 'Pedido ' + escIni(n.pedido) : 'Sem pedido'}</small></span><span class="nv-time"><b>${hora}</b>${rel ? `<small>${rel}</small>` : ''}<i>›</i></span></button>`;
        } else {
            html += `<button type="button" class="ini-ativ" data-nf="${escIni(n.nf || '')}" onclick="iniAbrirNf(this.dataset.nf)"><span class="ini-ai">${avatarFornConteudo(nomeF)}</span><span class="ini-at2"><b>${escIni(nomeF || '(sem fornecedor)')} ${escIni(n.nf || '—')}</b><small>${n.pedido ? 'Pedido ' + escIni(n.pedido) : 'Sem pedido'}</small></span><span class="ini-ar"><span class="ini-ah">${hora}</span><span class="ctl-st ${st[0]}">${st[1]}</span></span></button>`;
        }
    });
    const mais = nfs.length > limite ? `<button type="button" class="${nv ? 'nv-more' : 'ini-mais'}" onclick="iniMaisAtividade()">Carregar mais (${Math.min(12, nfs.length - limite)} de ${nfs.length - limite})</button>` : '';
    return html + mais;
}
// 2.96.44: a tela inicial se redesenha sozinha (dados chegando, relógio, voltar de outra tela) e apagava o texto e os resultados da busca de produto.
// Agora o termo fica guardado e, depois de cada redesenho, o campo e os resultados voltam. // leandromendonssa
let iniBuscaTermo = '';
function renderInicio() {
    try { renderInicioBase(); }
    catch (e) {   // 2.96.51: se o desenho do Início falhar, tenta de novo em instantes e guarda o erro (antes a tela ficava em branco)
        console.error('Início:', e); window.__ultimoErroInicio = String(e && e.message || e);
        clearTimeout(window.__tentaInicio); window.__tentaInicio = setTimeout(() => { try { renderInicioBase(); } catch (e2) { const el = document.getElementById('inicio-conteudo'); if (el && !el.children.length) el.innerHTML = '<div class="central-item-vazio">Não foi possível montar o Início agora (' + escIni(String(e2 && e2.message || e2)).slice(0, 120) + '). Toque em outra aba e volte.</div>'; } }, 1200);
        return;
    }
    if (iniBuscaTermo.length < 2) return;
    const i = document.querySelector('#screen-inicio .ini-busca input[name="q"]'); if (i && !i.value) i.value = iniBuscaTermo;
    if (document.getElementById('ini-busca-res')) inicioBuscarProdutos(iniBuscaTermo, true);
}
function renderInicioBase() {
    if (!_iniRelogio) _iniRelogio = setInterval(iniAtualizarHora, 20000);
    const el = document.getElementById('inicio-conteudo'); if (!el) return;
    ['cotacoes', 'nfsProcessadas', 'entradasErp', 'associacoesSpData', 'associacoesFornecedor'].forEach(n => { try { assinarDados(n); } catch (e) { } });   // já subiriam em segundo plano; aqui sobem logo ao abrir (sem leitura extra)
    inicioAtualizarFornecedores();
    const d = inicioDados(), agora = new Date(), nome = inicioPrimeiroNome(), pf = iniLerCache().forn;
    const kForn = pf
        ? `<button type="button" class="ini-k ${(pf.nao + pf.achegar) > 0 ? 'y' : 'n'}" onclick="abrirFornecedoresAChegar()"><b>${pf.nao + pf.achegar}</b><span>fornecedores a chegar<br>${pf.nao} não chegaram · ${pf.achegar} com mais de 2 itens faltando</span></button>`
        : `<button type="button" class="ini-k n" onclick="abrirFornecedoresAChegar()"><b>…</b><span>fornecedores a chegar<br>calculando</span></button>`;
    // leandromendonssa
    const dataTxt = `${DIAS_INI[agora.getDay()]}, ${String(agora.getDate()).padStart(2, '0')} de ${MESES_INI[agora.getMonth()]}`;
    const k = (cls, n, txt, acao) => `<button type="button" class="ini-k ${cls}" onclick="${acao}"><b>${n}</b><span>${txt}</span></button>`;
    // 2.73.0: cartão "Notas pendentes" (paradas comigo por carta de correção, NF de devolução ou cotação) com o vencimento da mais urgente
    let kPend; try {
        const np = notasParadasComigo(), venc = np.filter(x => x.dias != null && x.dias <= 0).length, prox = np[0];
        const quem = prox ? `${escIni(nomeExibicaoFornecedor(prox.v.nf ? prox.v.nf.fornecedor : prox.v.erp.fornecedor, '') || '')} ${escIni((prox.v.nf || prox.v.erp).nf)} · ${escIni(avisoVencParada(prox.dias))}` : 'nenhuma NF parada';
        const av = pendenciasAvulsasParadas(), nAv = av.total, extraAv = nAv ? ` · ${nAv} avulsa${nAv === 1 ? '' : 's'}` : '';   // 2.79.0: avulsas (NF/cotação pendente) contam junto
        kPend = k((np.length + nAv) ? (venc ? 'r' : 'y') : 'n', np.length + nAv, `notas pendentes<br>${quem}${extraAv}`, 'iniAbrirNotasParadas()');
    } catch (e) { kPend = k('n', 0, 'notas pendentes', 'iniAbrirNotasParadas()'); }
    // 2.80.0: aviso automático das NFs em que o XML e o ERP discordam (só aparece quando há alguma sem conferir; só CPU local)
    const at = (ic, txt, acao, forte) => `<button type="button" class="ini-at${forte ? ' forte' : ''}" onclick="${acao}"><i class="${ic}"></i><span>${txt}</span></button>`;
    const chipDias = n => { const x = d.dias(n); return x < 0 ? `<span class="ini-chip r">${-x} dia(s) atrás</span>` : x === 0 ? '<span class="ini-chip r">Hoje</span>' : x === 1 ? '<span class="ini-chip y">Amanhã</span>' : `<span class="ini-chip">${x} dias</span>`; };
    // 2.73.15: próximos vencimentos com o MESMO cartão da Atividade recente (logo do fornecedor à esquerda, 34 px, e toque abre a NF)
    const proxCartao = (nv) => d.proximas.map(n => {
        let nomeF = n.fornecedor || ''; try { nomeF = nomeExibicaoFornecedor(n.fornecedor, n.cnpj || '') || nomeF; } catch (e) { }
        const sub = escIni(n.vencimento) + (n.valor ? ' · R$ ' + escIni(n.valor) : '');
        return nv
            ? `<button type="button" class="nv-act" data-nf="${escIni(n.nf || '')}" onclick="iniAbrirNf(this.dataset.nf)"><span class="nv-sym">${avatarFornConteudo(nomeF)}</span><span class="nv-main"><b>${escIni(nomeF || '(sem fornecedor)')} ${escIni(n.nf || '—')}</b><small>${sub}</small></span><span class="nv-time">${chipDias(n)}<i>›</i></span></button>`
            : `<button type="button" class="ini-ativ" data-nf="${escIni(n.nf || '')}" onclick="iniAbrirNf(this.dataset.nf)"><span class="ini-ai">${avatarFornConteudo(nomeF)}</span><span class="ini-at2"><b>${escIni(nomeF || '(sem fornecedor)')} ${escIni(n.nf || '—')}</b><small>${sub}</small></span><span class="ini-ar">${chipDias(n)}</span></button>`;
    }).join('');
    const vazioProx = `<div class="vazio-acao"><div class="ic"><i class="fa-solid fa-check"></i></div><b>${LING.fixa('ini-sem-nf', {t:'Nenhuma NF aberta'}).t}</b><p>${LING.fixa('ini-sem-nf', {p:'A relação está vazia.'}).p}</p><button type="button" class="actions-button is-ghost" onclick="switchToScreen('screen-reports','Relatórios')">Ver todas as NFs</button></div>`;
    const linhasProx = proxCartao(false) || vazioProx;
    const linhasProxNv = proxCartao(true) || vazioProx;
    if (novoVisualOn()) {   // 2.71.0: novo layout (cabeçalho de página, indicadores, painéis). Desligado, cai no layout anterior logo abaixo.
        const ph = (t, p, extra) => `<div class="nv-ph"><div><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div>${extra || ''}</div><div class="nv-div"></div>`;
        el.innerHTML = `
        <div class="nv-pagehead"><div><div class="nv-eyebrow">${DIAS_INI[agora.getDay()].toUpperCase()} · ROTINA OPERACIONAL</div><h1 class="ini-h1">${inicioSaudacao()}${nome ? ', ' + escIni(nome) : ''}</h1><div class="ini-sub">${dataTxt}<span id="ini-coment">${LING.saudacaoExtra() ? ' · ' + escIni(LING.saudacaoExtra()) : ''}</span></div></div><div class="ini-relogio"><b class="ini-hora" id="ini-hora">${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}</b></div>
            <button type="button" class="nv-btn pri" onclick="switchToScreen('screen-xml-editor','Entrada de NF')">＋ Nova entrada de NF</button></div>
        <form class="ini-busca" onsubmit="event.preventDefault(); inicioEnviarBusca(this.q.value)"><i class="fa-solid fa-magnifying-glass"></i><input name="q" type="search" placeholder="Buscar NF, fornecedor, pedido ou produto" autocomplete="off" enterkeyhint="search" oninput="inicioBuscarProdutos(this.value)"></form>
        <div id="ini-busca-res"></div>
        <div class="ini-grid">
            ${kPend}
            ${k((d.venc + d.hoje + d.aman) > 0 ? (d.venc + d.hoje > 0 ? 'r' : 'y') : 'n', d.venc + d.hoje + d.aman, `a vencer ou vencidas na relação<br>${d.venc} vencidas · ${d.hoje} hoje · ${d.aman} amanhã`, "switchToScreen('screen-reports','Relatórios')")}
            ${k('n', d.naRelacao, 'NFs abertas na relação', "switchToScreen('screen-manage','Repasse de NF')")}
            ${kForn}
        </div>
        <div class="nv-layout nv-um">
            <div class="nv-col">
                <div class="nv-panel">${ph('Atalhos', '', `<button type="button" class="nv-btn small" onclick="iniEditarAtalhos(${iniEditando ? 'false' : 'true'})">${iniEditando ? 'Concluir' : 'Editar'}</button>`)}<div class="nv-body">${iniEditando ? htmlEdicaoAtalhos() : `<div class="ini-ats">${iniAtalhosAtuais().map((id, i) => { const c = iniCatalogo()[id]; return c ? at(c.ic, c.t, c.a, false) : ''; }).join('')}</div>`}</div></div>
                <div class="nv-panel nv-recent">${ph('Atividade recente', 'NFs de hoje e do último dia útil, da mais recente para a mais antiga.')}<div class="nv-body">${iniAtividadeHtml()}</div></div>
                <div class="nv-panel">${ph('Próximos vencimentos', 'NFs da relação por data de vencimento.')}<div class="nv-body">${linhasProxNv}</div></div>
            </div>
        </div>`;
        return;
    }
    el.innerHTML = `
        <div class="ini-topo"><h1 class="ini-h1">${inicioSaudacao()}${nome ? ', ' + escIni(nome) : ''}</h1><div class="ini-relogio"><b class="ini-hora" id="ini-hora">${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}</b></div></div><div class="ini-sub">${dataTxt}<span id="ini-coment">${LING.saudacaoExtra() ? ' · ' + escIni(LING.saudacaoExtra()) : ''}</span></div>
        <form class="ini-busca" onsubmit="event.preventDefault(); inicioEnviarBusca(this.q.value)"><i class="fa-solid fa-magnifying-glass"></i><input name="q" type="search" placeholder="Buscar NF, fornecedor, pedido ou produto" autocomplete="off" enterkeyhint="search" oninput="inicioBuscarProdutos(this.value)"></form>
        <div id="ini-busca-res"></div>
        <div class="ini-tit">Atenção agora</div>
        <div class="ini-grid">
            ${kPend}
            ${k((d.venc + d.hoje + d.aman) > 0 ? (d.venc + d.hoje > 0 ? 'r' : 'y') : 'n', d.venc + d.hoje + d.aman, `a vencer ou vencidas na relação<br>${d.venc} vencidas · ${d.hoje} hoje · ${d.aman} amanhã`, "switchToScreen('screen-reports','Relatórios')")}
            ${k('n', d.naRelacao, 'NFs abertas na relação', "switchToScreen('screen-manage','Repasse de NF')")}
            ${kForn}
        </div>
        <div class="ini-tit ini-tit-ed">Atalhos<button type="button" class="ini-ed-btn" onclick="iniEditarAtalhos(${iniEditando ? 'false' : 'true'})">${iniEditando ? 'Concluir' : 'Editar'}</button></div>
        ${iniEditando ? htmlEdicaoAtalhos() : `<div class="ini-ats">${iniAtalhosAtuais().map((id, i) => { const c = iniCatalogo()[id]; return c ? at(c.ic, c.t, c.a, i === 0) : ''; }).join('')}</div>`}
        <div class="ini-tit">Atividade recente</div>
        ${iniAtividadeHtml()}
        <div class="ini-tit">Próximos vencimentos</div>
        ${linhasProx}`;
}
// 2.32.0: toque em "fornecedores a chegar" mostra QUEM e de qual PEDIDO (antes abria o gerador de resumo). Usa os mesmos dados do número.
function abrirFornecedoresAChegar() {
    const m = document.getElementById('forn-chegar-modal'); if (!m) return;
    m.classList.add('active');
    const corpo = document.getElementById('forn-chegar-lista');
    let pf = iniLerCache().forn;
    if (!pf || !Array.isArray(pf.lista) || (pf.lista.length && (!Array.isArray(pf.lista[0].prod) || (pf.lista[0].prod.length && typeof pf.lista[0].prod[0] !== 'object')))) {
        corpo.innerHTML = '<div class="ini-vazio">' + LING.fixa('ini-calc', 'Calculando…') + '</div>';
        setTimeout(() => { try { pf = inicioContarFornecedores(); iniGravarCache({ forn: pf }); } catch (e) { pf = null; } renderFornecedoresAChegar(pf); }, 30);
        return;
    }
    renderFornecedoresAChegar(pf);
}
// dias de atraso pela data limite do pedido (YYYY-MM-DD); sem data, não mostra chip
function iniChipAtraso(lim) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(lim || '')); if (!m) return '';
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const dias = Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - hoje) / 86400000);
    if (dias < 0) return `<span class="ini-chip r">${-dias} dia(s) de atraso</span>`;
    if (dias === 0) return '<span class="ini-chip y">vence hoje</span>';
    if (dias <= 2) return `<span class="ini-chip y">vence em ${dias} dia(s)</span>`;
    return `<span class="ini-chip g">no prazo</span>`;
}
// 2.58.9: prazo como texto da linha (sem etiqueta)
function iniTextoAtraso(lim) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(lim || '')); if (!m) return '';
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const dias = Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - hoje) / 86400000);
    if (dias < 0) return `<b class="ini-atr r">${-dias} dia(s) de atraso</b>`;
    if (dias === 0) return '<b class="ini-atr y">vence hoje</b>';
    if (dias <= 2) return `<b class="ini-atr y">vence em ${dias} dia(s)</b>`;
    return '<b class="ini-atr g">no prazo</b>';
}
// leandromendonssa
function iniToggleProdutos(btn) {
    const box = btn.closest('.ini-forn') && btn.closest('.ini-forn').querySelector('.ini-prev'); if (!box) return;
    const abre = box.hidden; box.hidden = !abre; btn.setAttribute('aria-expanded', String(abre));
}
function renderFornecedoresAChegar(pf) {
    const corpo = document.getElementById('forn-chegar-lista'), tit = document.getElementById('forn-chegar-tit'); if (!corpo) return;
    const lista = (pf && pf.lista) || [];
    if (tit) tit.textContent = lista.length ? `${lista.length} fornecedor(es) a chegar` : 'Fornecedores a chegar';
    if (!lista.length) { corpo.innerHTML = '<div class="ini-vazio">' + LING.fixa('ini-sem-forn', 'Nenhum fornecedor pendente nos pedidos.') + '</div>'; return; }
    const por = {}; lista.forEach(x => { (por[x.p] = por[x.p] || { o: x.o, itens: [] }).itens.push(x); });
    const pedidos = Object.keys(por).sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0));
    corpo.innerHTML = pedidos.map(p => {
        const g = por[p]; g.itens.sort((a, b) => (a.t === b.t ? a.f.localeCompare(b.f, 'pt-BR') : a.t === 'nao' ? -1 : 1));
        return `<div class="ini-tit" style="margin-top:12px">Pedido ${escIni(p)}${g.o ? ' · ' + escIni(g.o) : ''}</div><div class="ini-card">` +
            g.itens.map(x => {
                const sit = x.t === 'nao' ? 'Não chegou (' + x.n + ' item(ns))' : 'Faltam ' + x.n + ' item(ns)';
                const st = `<span class="ini-chip ${x.t === 'nao' ? 'r' : 'y'}">${x.t === 'nao' ? 'Não chegou' : 'Parcial'}</span>`;
                const prevLinhas = (x.prod || []).map(it => `<div class="ini-tab-c">${escIni(it.n)}</div><div class="ini-tab-q">${it.q === null ? '—' : String(it.q).replace('.', ',')}${it.u ? `<small>${escIni(it.u)}</small>` : ''}</div>`).join('');
                const prev = prevLinhas ? `<div class="ini-tab"><div class="ini-tab-h">Material</div><div class="ini-tab-h d">Quantidade</div>${prevLinhas}</div>` : '<div class="ini-vazio">Sem produtos pendentes.</div>';
                return `<div class="ini-forn"><div class="ini-forn-linha"><button type="button" class="ini-forn-main" onclick="closeAllModals(); irParaFornecedorPedido('${escIni(p)}','${escIni(x.c || '')}')"><span class="ini-ai">${avatarFornConteudo(nomeExibicaoFornecedor(x.f, x.c || '') || x.f)}</span><div>${escIni(x.f)}<small>${sit}${iniTextoAtraso(x.lim)}</small></div><div class="ini-forn-chips">${st}</div></button><button type="button" class="ini-seta" aria-expanded="false" aria-label="Ver produtos que faltam" onclick="iniToggleProdutos(this)"><i class="fa-solid fa-chevron-down"></i></button></div><div class="ini-prev" hidden>${prev}</div></div>`;
            }).join('') + '</div>';
        }).join('');
}
function renderInicioSeAtivo() {
    const t = document.getElementById('screen-inicio'); if (!t || !t.classList.contains('active')) return;
    const a = document.activeElement; if (a && a.closest && a.closest('.ini-busca')) return;   // 2.36.0: não apaga o que você está digitando
    renderInicio();
}
// 2.36.0: busca da tela inicial também acha PRODUTOS (nas cotações); toque no resultado leva ao fornecedor e ao produto no pedido.
function inicioBuscarProdutos(txt, restaurando) {
    const box = document.getElementById('ini-busca-res'); if (!box) return;
    const termo = String(txt || '').trim().toUpperCase();
    if (!restaurando) iniBuscaTermo = String(txt || '').trim();
    if (termo.length < 2) { box.innerHTML = ''; return; }
    const blocos = []; let total = 0;
    (listaCotacoes || []).forEach(c => itensCorrespondentesCotacao(c, termo).forEach(it => { total++; if (blocos.length < 25) blocos.push(renderCardResultadoItem(c, it)); }));
    const verNfs = `<button type="button" class="central-status-toggle" style="margin:0 0 8px" onclick="inicioBuscar(document.querySelector('.ini-busca input').value)">Buscar “${escIni(String(txt).trim())}” nas NFs, fornecedores e pedidos</button>`;
    box.innerHTML = verNfs + (total ? `<div class="ini-tit">Produtos nas cotações (${total}${total > blocos.length ? ', mostrando ' + blocos.length : ''})</div>${blocos.join('')}` : '<div class="ini-vazio">Nenhum produto encontrado nas cotações.</div>');
}
function inicioEnviarBusca(txt) {
    const termo = String(txt || '').trim().toUpperCase(); if (!termo) return;
    const temProduto = (listaCotacoes || []).some(c => itensCorrespondentesCotacao(c, termo).length);
    if (temProduto) { inicioBuscarProdutos(txt); const i = document.querySelector('.ini-busca input'); if (i) i.blur(); return; }
    inicioBuscar(txt);
}
function inicioBuscar(txt) {
    txt = String(txt || '').trim(); if (!txt) return;
    abaControle = 'aberto'; filtroControle = txt; selecionadasControle.clear(); selecaoControleAtiva = false; limiteControle = 60;
    const b = document.getElementById('controle-busca'); if (b) b.value = txt;
    switchToScreen('screen-controle-nfs', 'Controle de NFs'); renderControleNfs();
}
// ---------- busca de lote ----------
function abrirBuscaLote() { switchToScreen('screen-lote', 'Buscar lote'); lotePreparar(); }
function lotePreparar() { const r = document.getElementById('lote-resultado'); if (r && !r.innerHTML) r.innerHTML = '<div class="ini-vazio">Digite o lote, o produto ou a validade e toque em Buscar.</div>'; }
function loteNorm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ''); }
function loteValidadeBR(v) { try { return typeof dataISOParaBR === 'function' ? (dataISOParaBR(v) || v) : v; } catch (e) { return v; } }
async function loteBuscar() {
    const qLote = document.getElementById('lote-q').value;
    const ql = loteNorm(qLote), qp = loteNorm(document.getElementById('lote-prod').value), qv = String(document.getElementById('lote-val').value || '').trim();
    const out = document.getElementById('lote-resultado');
    if (!ql && !qp && !qv) { out.innerHTML = '<div class="ini-vazio">Preencha pelo menos um campo.</div>'; return; }
    // validade digitada como mm/aaaa, dd/mm/aaaa ou aaaa-mm: compara em texto ISO
    const vIso = (() => { const t = qv.replace(/\s/g, ''); let m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`; m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return t; })();
    const lista = typeof listaNfsProcessadas !== 'undefined' ? listaNfsProcessadas : [], achados = []; let semLote = 0;
    lista.forEach(nf => {
        const itens = nf.itens || []; if (!itens.some(i => i.lote)) semLote++;
        itens.forEach(i => {
            if (!i.lote && !qp) return;
            if (ql && !loteNorm(i.lote).includes(ql)) return;
            if (qp && !loteNorm(i.xProd).includes(qp)) return;
            if (qv && !String(i.validade || '').includes(vIso)) return;
            if (!i.lote && (ql || qv)) return;
            achados.push({ nf, i });
        });
    });
    achados.sort((a, b) => String(b.nf.emissao || '').localeCompare(String(a.nf.emissao || '')));
    // Modelo novo (NFs antigas): só quando se busca pelo lote, sem outros filtros
    let antigos = [], falhaAntigos = false;
    if (ql && !qp && !qv && typeof lotesBuscarLote === 'function' && lotesChave(qLote).length >= 4) {
        try { antigos = await lotesBuscarLote(qLote); } catch (e) { falhaAntigos = true; console.error('Modelo novo (lotes antigos):', e); }
    }
    const tagAtual = '<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:color-mix(in srgb, var(--accent-color, #0a84ff) 14%, transparent);color:var(--accent-color, #0a84ff);">Dados atuais</span>';
    const tagNovo = '<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--warning-bg, #fff6d6);color:var(--warning-text, #8a6d00);">Modelo novo · NF antiga</span>';
    const aviso = `<div class="ini-vazio">${lista.length} NF(s) processadas pesquisadas; ${semLote} sem lote gravado (NFs antigas ou sem lote no XML não aparecem aqui).</div>` + (falhaAntigos ? '<div class="ini-vazio">Não consegui consultar o modelo novo agora. Confira a internet.</div>' : '');
    const total = achados.length + antigos.length;
    if (!total) { out.innerHTML = '<div class="ini-vazio">Nada encontrado com esses dados.</div>' + aviso; return; }
    const htmlAtuais = achados.slice(0, 100).map(({ nf, i }) => {
        let forn = nf.fornecedor || ''; try { forn = nomeExibicaoFornecedor(nf.fornecedor, nf.cnpjFornecedor) || forn; } catch (e) { }
        const sp = i.codigoSpData ? `SP Data ${escIni(i.codigoSpData)}` : '';
        return `<button type="button" class="ini-res" onclick="abrirEditorNf('${escIni(nf.id)}')">${tagAtual}<br><b>${escIni(i.xProd || '')}</b>
            <span>Lote <b>${escIni(i.lote || '—')}</b>${i.validade ? ' · validade ' + escIni(loteValidadeBR(i.validade)) : ''}${i.quantidade ? ' · qtd ' + escIni(i.quantidade) : ''}</span>
            <small>NF ${escIni(nf.nf || '')} · ${escIni(forn)}${nf.pedido ? ' · pedido ' + escIni(nf.pedido) : ''}${sp ? ' · ' + sp : ''}</small></button>`;
    }).join('');
    const htmlNovo = antigos.slice(0, 30).map(a => {
        const tipo = a.dif === 0 ? 'Exata' : `Aproximada (${a.dif} dif.)`;
        return `<div class="lote-ant-linha">${tagNovo}
            <div style="margin-top:4px;"><b>${escIni(a.lote)}</b> <span class="lote-ant-tipo${a.dif === 0 ? '' : ' aprox'}">${tipo}</span></div>
            <div>NF ${escIni(a.nf)} · ${escIni(lotesDataBR(a.data))}</div>
            <div>${escIni(lotesNomeFornecedor(a.cnpj) || lotesCnpjFormatado(a.cnpj))}</div>
            <div class="lote-ant-arq">${escIni(a.caminho)}</div></div>`;
    }).join('');
    out.innerHTML = `<div class="ini-tit">${total} resultado(s)</div>` + htmlAtuais + (antigos.length ? `<div class="lote-ant-lista">${htmlNovo}</div>` + (antigos.length > 30 ? `<div class="ini-vazio">Mostrando 30 de ${antigos.length} do modelo novo.</div>` : '') : '') + aviso;
}
// entrar na tela inicial desenha o painel
(function () { const orig = switchToScreen; switchToScreen = function (id, t) { const r = orig.apply(this, arguments); if (id === 'screen-inicio') renderInicio(); return r; }; })();
window.addEventListener('load', () => { renderInicioSeAtivo(); setTimeout(renderInicioSeAtivo, 600); setTimeout(renderInicioSeAtivo, 2500); setInterval(renderInicioSeAtivo, 20000); setInterval(() => { const t = document.getElementById('screen-inicio'); if (t && t.classList.contains('active')) inicioAtualizarFornecedores(); }, 3000); });

// 2.73.15: relatório rápido de fornecedores a chegar, direto do card da tela inicial (o completo continua em Relatórios > Resumo de pendências).
function textoFornecedoresAChegar(lista, comProdutos) {
    const L = [dataExtensoResumo(), 'RESUMO DE FORNECEDORES A CHEGAR', ''];
    const por = {}; lista.forEach(x => { (por[x.p] = por[x.p] || { o: x.o, itens: [] }).itens.push(x); });
    const pedidos = Object.keys(por).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
    const nome = x => String(nomeExibicaoFornecedor(x.f, x.c || '') || x.f || '').toUpperCase();
    const prods = x => (x.prod || []).map(it => '• ' + it.n + (it.q === null || it.q === undefined ? '' : ' — ' + String(it.q).replace('.', ',') + (it.u ? ' ' + it.u : '')));
    if (!pedidos.length) L.push('Nenhum fornecedor pendente nos pedidos.', '');
    pedidos.forEach(p => {
        const g = por[p], nao = g.itens.filter(x => x.t === 'nao'), par = g.itens.filter(x => x.t !== 'nao');
        L.push('PEDIDO ' + p + (g.o ? ' - ' + String(g.o).toUpperCase() : ''), '');
        if (nao.length) { L.push('NÃO ENTREGARAM:'); nao.forEach(x => { L.push(nome(x)); if (comProdutos) prods(x).forEach(t => L.push(t)); }); L.push(''); }
        if (par.length) {
            L.push('PENDÊNCIAS:', '');
            par.forEach(x => { L.push(nome(x) + ':'); if (comProdutos) prods(x).forEach(t => L.push(t)); else L.push('Faltam ' + x.n + ' item(ns).'); L.push(''); });
        }
        L.push('');
    });
    return L.join('\n').replace(/\n{4,}/g, '\n\n\n').trimEnd() + '\n';
}
function abrirRelatorioFornecedoresAChegar() {
    const pf = iniLerCache().forn, lista = (pf && pf.lista) || [];
    if (!lista.length) return toast('Nenhum fornecedor pendente nos pedidos.');
    abrirRelRapido({ titulo: 'Relatório de fornecedores a chegar', arquivo: 'Fornecedores-a-chegar', dica: 'Os fornecedores da lista, agrupados por pedido. Você pode editar o texto antes de copiar ou gerar o arquivo. O relatório completo continua em Relatórios.',
        opcao: { rotulo: 'Incluir produtos pendentes', sub: 'cada produto que falta, com a quantidade (trocar a opção refaz o texto)' }, texto: inc => textoFornecedoresAChegar(lista, inc) });
}
window.abrirRelatorioFornecedoresAChegar = abrirRelatorioFornecedoresAChegar;
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/48-inicio-lote.js'] = '2.96.111';
