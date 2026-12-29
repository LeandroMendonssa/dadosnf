// 76-importar-novos.js — 2.96.66 (compara com o app; leandromendonssa) / 2.96.65 (avisos e conexão; leandromendonssa) / 2.96.64 (XML pelo envio real do botão; leandromendonssa) / 2.96.63 (favorito "Varrer novos"; leandromendonssa) / 2.96.62 (favorito "Importar completo" + leitura do pacote; leandromendonssa) / 2.96.61: "Importar novos". Uma passada só para os pedidos novos: cotação (XML) + complemento (relatório "Maiores que Aceito") + origem (linha
// "Descrição" do relatório). Nada é adivinhado: o XML e o relatório entram por arquivo ou colados, o pedido vem de dentro deles (<PDC> / "pedido #N"), e a tela
// mostra, por pedido, o que será feito e o que continua faltando. Pedido que já existe não é duplicado: só entra o que falta. O modo manual não muda.
// SmartCompras continua só leitura. — leandromendonssa
let innPedidos = new Map();     // pedido -> { pedido, xml: { parsed, valor } | null, rel: { resultado } | null, origem: '', origemManual: false }
let innEtapa = 'lista';         // 'lista' | 'resumo'
let innResumo = [];
let innTrabalhando = false;

const innEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Origem a partir da Descrição do pedido (só reconhece o que existe no app: Santa Casa ou CTI; o resto fica para escolher).
function innOrigemDaDescricao(desc) {
    const t = String(desc || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/\bcti\b/.test(t)) return 'CTI';
    if (/santa\s*casa/.test(t)) return 'Santa Casa';
    return '';
}
function innEntrada(pedido) {
    const p = String(pedido);
    if (!innPedidos.has(p)) innPedidos.set(p, { pedido: p, xml: null, rel: null, origem: '', origemManual: false });
    return innPedidos.get(p);
}
function innPareceXml(texto) { const t = String(texto || '').replace(/^\uFEFF/, '').trim(); return t[0] === '<' && /<(Respostas|Cabecalho|PDC)\b/i.test(t.slice(0, 4000)); }
// Entrada única: XML ou relatório, vindo de arquivo ou colado — mesmo caminho, mesmos leitores de sempre.
function innAdicionarTexto(texto, rotulo) {
    const t = String(texto || '').replace(/^\uFEFF/, '');
    if (!t.trim()) return { ok: false, msg: 'Vazio.' };
    if (/#DADOSNF-PACOTE#/.test(t) && /^\s*#DADOSNF-PACOTE#/.test(t)) {   // pacote(s) dos favoritos "Importar completo" / "Varrer novos": XML + relatório por pedido, cada parte segue o caminho de sempre
        const blocos = t.split('#DADOSNF-PACOTE#').filter(b => b.trim());
        const msgs = [], falhas = []; let partes = 0;
        blocos.forEach(b => {
            const parte = n => { const m = b.match(new RegExp('#' + n + '#\\r?\\n([\\s\\S]*?)\\r?\\n#(?:XML|RELATORIO|FIM)#')); return m ? m[1] : ''; };
            [[parte('XML'), 'XML do pacote'], [parte('RELATORIO'), 'Relatório do pacote']].forEach(([x, r]) => { if (!x.trim()) return; const o = innAdicionarTexto(x, r); if (o.ok) { partes++; msgs.push(o.msg); } else falhas.push(o.msg); });
        });
        if (!partes) return { ok: false, msg: falhas.join(' · ') || 'Pacote vazio.' };
        return { ok: true, msg: (blocos.length > 1 ? 'Pacote com ' + blocos.length + ' pedidos (' + partes + ' partes)' : msgs.join(' + ')) + (falhas.length ? ' (✕ ' + falhas.join(' · ') + ')' : '') };
    }
    if (innPareceXml(t)) {
        let parsed; try { parsed = parseXmlSmartCompras(t.replace(/^[\s\u0000]+/, '')); } catch (e) { return { ok: false, msg: (rotulo || 'XML') + ': ' + (e.message || 'XML inválido.') }; }
        const valor = parsed.itens.reduce((a, it) => a + (parseFloat(String(it.precoTotal || '').replace(',', '.')) || 0), 0);   // o XML traz ponto decimal (5731.9600)
        innEntrada(parsed.pedido).xml = { parsed, valor };
        return { ok: true, msg: 'XML do pedido ' + parsed.pedido };
    }
    const r = parseRelatorioFornecedoresGanhadores(normalizarTextoRelatorioGanhadores(t));
    if (!r.pedido) return { ok: false, msg: (rotulo || 'Texto') + ': não achei o número do pedido — confira se é o relatório de fornecedores ganhadores (ou o XML).' };
    if (!r.itens.length) return { ok: false, msg: 'Pedido ' + r.pedido + ': nenhum fornecedor/item reconhecido nesse relatório.' };
    const e = innEntrada(r.pedido);
    e.rel = { resultado: r };
    const sug = innOrigemDaDescricao(r.descricao);
    if (!e.origemManual) e.origem = sug || e.origem;
    return { ok: true, msg: 'Relatório do pedido ' + r.pedido };
}
function innLerArquivos(files) {
    const arr = Array.from(files || []); if (!arr.length) return;
    let pendentes = arr.length; const msgs = [];
    arr.forEach(file => {
        const reader = new FileReader();
        reader.onload = e => { try { const r = innAdicionarTexto(decodificarArquivoTexto(e.target.result), file.name); if (!r.ok) msgs.push(r.msg); } catch (err) { msgs.push(file.name + ': não consegui ler.'); } if (--pendentes === 0) innAposLer(msgs); };
        reader.onerror = () => { msgs.push(file.name + ': erro ao ler.'); if (--pendentes === 0) innAposLer(msgs); };
        reader.readAsArrayBuffer(file);
    });
    const inp = document.getElementById('inn-file'); if (inp) inp.value = '';
}
function innAposLer(msgs) { innDesenhar(); if (msgs.length) toast('✕ ' + msgs.join(' · ')); else toast('✓ Lido.'); }
function innUsarColado() {
    const ta = document.getElementById('inn-colar'); const t = ta ? ta.value : '';
    if (!t.trim()) return toast('Cole o XML ou o relatório antes.');
    const r = innAdicionarTexto(t, 'Texto colado');
    if (!r.ok) return toast('✕ ' + r.msg);
    ta.value = ''; innDesenhar(); toast('✓ ' + r.msg + ' lido.');
}
async function innColarDaAreaTransferencia() {
    try {
        const t = await navigator.clipboard.readText();
        const r = innAdicionarTexto(t, 'Área de transferência');
        if (!r.ok) return toast('✕ ' + r.msg);
        innDesenhar(); toast('✓ ' + r.msg + ' lido.');
    } catch (e) { const ta = document.getElementById('inn-colar'); if (ta) ta.focus(); toast('O iPhone não deixou ler direto. Cole no campo e toque em "Usar texto colado".'); }
}
function innRemover(p) { innPedidos.delete(String(p)); innDesenhar(); }
function innOrigemEscolhida(p, v) { const e = innPedidos.get(String(p)); if (!e) return; e.origem = v; e.origemManual = true; innDesenhar(); }

// O que já existe no app para o pedido (cotação, nomes complementados, origem).
function innSituacao(e) {
    const cot = (typeof listaCotacoes !== 'undefined' ? listaCotacoes : []).find(c => String(c.pedido) === e.pedido) || null;
    const itens = cot ? (cot.itens || []) : [];
    const nomes = itens.filter(i => i.nomeOficial).length;
    return { cot, total: itens.length, nomes, complemento: !!cot && itens.length > 0 && nomes === itens.length, origem: cot ? (cot.origem || '') : '' };
}
// Ações previstas por pedido.
function innPlano(e) {
    const s = innSituacao(e);
    const fazCotacao = !!e.xml && !s.cot;
    const fazComplemento = !!e.rel && !s.complemento;
    // se o relatório já foi guardado antes (pedido sem cotação na época), a Descrição dele ainda serve de sugestão
    const guardado = (typeof listaRelatorioGanhadores !== 'undefined' ? listaRelatorioGanhadores : []).find(r => String(r.pedido) === e.pedido);
    const origemFinal = s.origem || e.origem || (guardado ? innOrigemDaDescricao(guardado.descricao) : '');
    const fazOrigem = !!origemFinal && !s.origem && (!!s.cot || fazCotacao);
    return { s, fazCotacao, fazComplemento, fazOrigem, origemFinal, algo: fazCotacao || fazComplemento || fazOrigem || (!!e.rel && !s.cot && !e.xml) };
}

// ---------- tela ----------
function innRaiz() {
    let root = document.getElementById('inn-root');
    if (!root) { root = document.createElement('div'); root.id = 'inn-root'; root.innerHTML = '<div id="inn-main" class="onb-app"></div>'; document.body.appendChild(root); }
    return root;
}
function abrirImportarNovos() {
    innEtapa = 'lista'; innResumo = [];
    // pedidos novos já lidos pelo favorito "Novos finalizados" entram como linhas à espera do XML e do relatório
    try { if (typeof finDados !== 'undefined' && finDados && typeof finSeparar === 'function') finSeparar().novos.forEach(x => innEntrada(x.pedido)); } catch (e) { }
    if (typeof garantirDadosDaTela === 'function') { try { garantirDadosDaTela('screen-cotacoes'); } catch (e) { } }
    innRaiz().style.display = 'block'; document.body.classList.add('onb-aberto'); innDesenhar();
    setTimeout(() => { if (document.getElementById('inn-root').style.display === 'block') innDesenhar(); }, 1200);   // as cotações podem chegar logo depois
}
function fecharImportarNovos() { const r = document.getElementById('inn-root'); if (r) r.style.display = 'none'; if (!(typeof finAtivo !== 'undefined' && finAtivo)) document.body.classList.remove('onb-aberto'); }
function innChip(ok, texto) { return `<div class="inn-chip ${ok === true ? 'ok' : ok === false ? 'falta' : ''}"><span>${ok === true ? '✓' : ok === false ? '⚠' : '•'}</span><span class="inn-t">${texto}</span></div>`; }
function innCard(e) {
    const pl = innPlano(e), s = pl.s;
    const cot = s.cot ? innChip(true, 'Cotação já existe no app') : e.xml ? innChip(true, `Cotação será importada — ${e.xml.parsed.itens.length} item(ns), ${e.xml.parsed.fornecedores.length} fornecedor(es)`) : innChip(false, 'Falta o XML da cotação');
    const comp = s.complemento ? innChip(true, 'Complemento já completo') : e.rel ? innChip(true, `Complemento será feito — ${e.rel.resultado.itens.length} item(ns) do relatório${s.cot && s.nomes ? ` (já há ${s.nomes}/${s.total} nomes)` : ''}`) : innChip(false, 'Falta o relatório (Maiores que Aceito)');
    const origemTxt = s.origem ? innChip(true, 'Origem já preenchida: ' + innEsc(s.origem)) : `<div class="inn-chip ${pl.origemFinal ? 'ok' : 'falta'}"><span>${pl.origemFinal ? '✓' : '⚠'}</span><span class="inn-t">Origem${!e.origemManual && pl.origemFinal ? ' (da Descrição)' : ''}:</span>
        <select class="form-field inn-sel" onchange="innOrigemEscolhida('${innEsc(e.pedido)}', this.value)"><option value="">Escolher…</option><option value="Santa Casa"${pl.origemFinal === 'Santa Casa' ? ' selected' : ''}>Santa Casa</option><option value="CTI"${pl.origemFinal === 'CTI' ? ' selected' : ''}>CTI</option></select></div>`;
    const valor = e.xml ? ' · R$ ' + (typeof formatarValorMonetarioBR === 'function' ? formatarValorMonetarioBR(e.xml.valor) : e.xml.valor.toFixed(2)) : (s.cot ? '' : '');
    const desc = e.rel && e.rel.resultado.descricao ? `<div class="fin-cat">Descrição: ${innEsc(e.rel.resultado.descricao)}</div>` : '';
    return `<div class="fin-card inn-card"><div class="inn-cab"><div class="fin-num">#${innEsc(e.pedido)}<small>${valor}</small></div><button type="button" class="fin-link" onclick="innRemover('${innEsc(e.pedido)}')">Tirar</button></div>${desc}${cot}${comp}${origemTxt}</div>`;
}
function innDesenhar() {
    const root = innRaiz(); root.style.display = 'block'; const main = document.getElementById('inn-main');
    const topo = `<div class="fin-topo"><div class="fin-mark">${typeof FIN_ICONE_ETIQUETA !== 'undefined' ? FIN_ICONE_ETIQUETA : ''}</div><div class="fin-topo-txt"><b>Importar novos</b><span>Cotação + complemento + origem</span></div><button type="button" class="asst-x" onclick="fecharImportarNovos()" aria-label="Fechar">×</button></div>`;
    if (innEtapa === 'resumo') {
        const linhas = innResumo.map(r => `<div class="fin-card inn-card"><div class="fin-num">#${innEsc(r.pedido)}</div>${r.ok.map(t => innChip(true, innEsc(t))).join('')}${r.pend.map(t => innChip(false, innEsc(t))).join('')}${r.erro ? innChip(false, 'Erro: ' + innEsc(r.erro)) : ''}</div>`).join('');
        const comPend = innResumo.filter(r => r.pend.length || r.erro).length;
        main.innerHTML = `${topo}<div class="fin-corpo"><h1 class="fin-h1">${comPend ? comPend + ' pedido(s) com pendência' : 'Tudo importado'}</h1><p class="fin-lead">Resumo do que entrou e do que ainda falta, por pedido.</p>${linhas}</div><div class="fin-barra"><button type="button" class="fin-chip" onclick="innFecharResumo()">Fechar</button></div>`;
        return;
    }
    const lista = [...innPedidos.values()].sort((a, b) => Number(b.pedido) - Number(a.pedido));
    const planos = lista.map(innPlano), fazer = planos.filter(p => p.algo).length;
    const corpo = `<h1 class="fin-h1">${lista.length ? lista.length + ' pedido(s)' : 'Importar novos'}</h1>
        <p class="fin-lead">Adicione os XMLs e os relatórios dos pedidos novos. O número do pedido vem de dentro de cada arquivo.</p>
        <div class="fin-card inn-card"><div class="inn-add">
            <input type="file" id="inn-file" multiple accept=".xml,.txt,.html,.htm,text/xml,application/xml,text/plain,text/html" style="display:none" onchange="innLerArquivos(this.files)">
            <button type="button" class="actions-button is-neutral" onclick="document.getElementById('inn-file').click()"><span class="icon-wrapper"><i class="fa-solid fa-file-arrow-up"></i></span> Escolher arquivos</button>
            <button type="button" class="actions-button is-neutral" onclick="innColarDaAreaTransferencia()"><span class="icon-wrapper"><i class="fa-solid fa-paste"></i></span> Colar da área de transferência</button></div>
            <textarea id="inn-colar" class="form-field import-textarea" placeholder="Ou cole aqui o XML ou o relatório…"></textarea>
            <div class="inn-add"><button type="button" class="actions-button is-primary" onclick="innUsarColado()"><span class="icon-wrapper"><i class="fa-solid fa-check"></i></span> Usar texto colado</button></div></div>
        ${lista.map(innCard).join('')}`;
    const botao = innTrabalhando ? '<button type="button" class="fin-chip" disabled>Importando…</button>' : fazer ? `<button type="button" class="fin-chip" onclick="innImportar()">Importar ${fazer} pedido${fazer > 1 ? 's' : ''}</button>` : '<button type="button" class="fin-chip" disabled>Nada para importar ainda</button>';
    const ta = document.getElementById('inn-colar'), guardado = ta ? ta.value : '';
    main.innerHTML = `${topo}<div class="fin-corpo">${corpo}</div><div class="fin-barra">${botao}</div>`;
    const ta2 = document.getElementById('inn-colar'); if (ta2 && guardado) ta2.value = guardado;
}
function innFecharResumo() { innEtapa = 'lista'; innResumo = []; innPedidos = new Map(); fecharImportarNovos(); }

// Origem num pedido que já existe (mesmo caminho da aba Dados: grava na cotação e acerta o título da anotação).
async function innDefinirOrigem(pedido, origem) {
    await cotacoesCollection.doc(pedido).set({ origem, atualizadoEm: new Date().toISOString() }, { merge: true });
    const nota = (typeof listaAnotacoes !== 'undefined' ? listaAnotacoes : []).find(a => a.pedido === pedido);
    if (nota) { const t = `${pedido} - ${origem}`; if (t !== nota.titulo) await anotacoesTextoCollection.doc(nota.id).update({ titulo: t }); }
}
async function innImportarUm(e) {
    const r = { pedido: e.pedido, ok: [], pend: [], erro: null };
    const pl = innPlano(e), s = pl.s;
    try {
        let relItens = null, nomesFeitos = 0;
        if (e.rel && pl.fazComplemento) {
            // 1) relatório primeiro: grava o registro (somando ao que já existe) e, se a cotação já existe, já complementa
            const res = await salvarRelatorioGanhadoresEComplementarCotacao(e.rel.resultado);
            nomesFeitos = res.nomesComplementados || 0;
            if (pl.fazCotacao) { try { const d = await relatorioGanhadoresCollection.doc(e.pedido).get(); relItens = d.exists ? (d.data().itens || []) : e.rel.resultado.itens; } catch (x) { relItens = e.rel.resultado.itens; } }
        }
        // 2) cotação nova (já com a origem e o complemento, sem esperar a lista local atualizar)
        let cotCriada = false;
        if (pl.fazCotacao) {
            const g = await gravarCotacaoXmlSmartCompras(e.xml.parsed, null, [], { silencioso: true, origem: pl.origemFinal, relatorioItens: relItens });
            cotCriada = !!g;
            if (g) { r.ok.push('Cotação importada (' + e.xml.parsed.itens.length + ' itens)'); if (relItens) { nomesFeitos = g.itens.filter(i => i.nomeOficial).length; } }
        } else if (s.cot) r.ok.push('Cotação já existia (não mexi)');
        // 3) origem em pedido que já existia
        if (pl.fazOrigem && !pl.fazCotacao) { await innDefinirOrigem(e.pedido, pl.origemFinal); }
        // resumo
        if (cotCriada || s.cot) {
            if (e.rel && pl.fazComplemento) r.ok.push(`Complemento feito — ${nomesFeitos} nome(s) de produto`);
            else if (s.complemento) r.ok.push('Complemento já estava completo');
            else r.pend.push('Sem complemento (falta o relatório Maiores que Aceito)');
        } else if (e.rel) r.ok.push('Relatório guardado — complementa assim que a cotação entrar');
        if (!cotCriada && !s.cot) r.pend.push(e.xml ? 'Cotação não foi importada' : 'Sem cotação (falta o XML)');
        if (!cotCriada && !s.cot) { if (pl.origemFinal) r.pend.push('Origem ' + pl.origemFinal + ' fica sugerida pela Descrição; entra junto com a cotação'); }
        else if (pl.origemFinal) r.ok.push('Origem: ' + pl.origemFinal + (s.origem ? ' (já estava)' : ''));
        else r.pend.push('Sem origem (escolha Santa Casa ou CTI na aba Dados do pedido)');
    } catch (err) { console.error('Importar novos: erro no pedido ' + e.pedido, err); r.erro = (typeof motivoErroFirestore === 'function' ? motivoErroFirestore(err) : (err && err.message)) || 'falha ao gravar'; }
    return r;
}
async function innImportar() {
    if (innTrabalhando) return;
    const alvo = [...innPedidos.values()].filter(e => innPlano(e).algo || true).sort((a, b) => Number(a.pedido) - Number(b.pedido));
    if (!alvo.length) return toast('Nada para importar.');
    innTrabalhando = true; innDesenhar();
    const res = [];
    for (const e of alvo) res.push(await innImportarUm(e));
    innTrabalhando = false; innResumo = res.sort((a, b) => Number(b.pedido) - Number(a.pedido)); innEtapa = 'resumo'; innDesenhar();
    try { if (typeof finAposCotacoes === 'function') finAposCotacoes(); } catch (e) { }
}

// ---------- favoritos ----------
// Só restam dois: "Novos pedidos finalizados" (varredura simples, js/60: só informa) e "Varrer novos" (varredura + implantação, abaixo).
// Favorito "Varrer novos": numa só passada, a partir da lista Pedidos > Finalizados, faz por pedido o que você faria com o dedo:
// Detalhes (lupa) > Ver carrinho > Exportar para ERP (XML como texto) > Voltar > Relatórios > Maiores que Aceito / Todos Fornecedores / Fornecedor por página: Sim > Visualizar > lê > Voltar > lista.
// Acha os botões pelo TEXTO visível (não depende de id). O progresso fica salvo na aba: se a página recarregar no meio, tocar de novo continua de onde parou.
// Só lê. Não grava nada no SmartCompras. Teto de 5 pedidos por vez. Pedido que falhar não trava os outros; o aviso final diz qual pedido e em qual etapa.
// (sem comentários de linha dentro da função: o código vira uma linha só no favorito)
async function innFavoritoVarredura() {
    var K = 'dadosnf_varredura', KV = 'dadosnf_varridos', TETO = 5, parar = false, passos = 0, S = null, caixa = null, linha = null, sem = false;
    function dormir(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function vis(e) { var b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; }
    function texto() { return document.body.innerText || ''; }
    function salvar() { try { sessionStorage.setItem(K, JSON.stringify(S)); } catch (e) { } }
    function lerS(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
    function varridos() { try { return JSON.parse(localStorage.getItem(KV) || '[]'); } catch (e) { return []; } }
    function mostrar(m) {
        if (!caixa) {
            caixa = document.createElement('div');
            caixa.id = 'dadosnf-varredura'; caixa.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#0f3d2e;color:#fff;font:14px/1.35 -apple-system,sans-serif;padding:10px 12px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.4);display:flex;gap:10px;align-items:center';
            linha = document.createElement('div'); linha.style.cssText = 'flex:1;min-width:0';
            var b = document.createElement('button'); b.textContent = 'Parar'; b.style.cssText = 'background:#fff;color:#0f3d2e;border:0;border-radius:8px;padding:6px 12px;font-weight:600';
            b.onclick = function () { parar = true; linha.textContent = 'Parando... (toque no favorito de novo para continuar)'; };
            caixa.appendChild(linha); caixa.appendChild(b); document.body.appendChild(caixa);
        }
        linha.textContent = m;
    }
    function fecharCaixa() { if (caixa) { caixa.remove(); caixa = null; } }
    function avisoFinal(m, erro) {
        fecharCaixa();
        var f0 = document.getElementById('dadosnf-varredura-final'); if (f0) f0.remove();
        var f = document.createElement('div'); f.id = 'dadosnf-varredura-final';
        f.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;color:#fff;font:14px/1.4 -apple-system,sans-serif;padding:12px 14px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.4);display:flex;gap:12px;align-items:flex-start;white-space:pre-line;background:' + (erro ? '#7a1f1f' : '#0f3d2e');
        var t = document.createElement('div'); t.style.cssText = 'flex:1;min-width:0'; t.textContent = m;
        var b = document.createElement('button'); b.textContent = 'Fechar'; b.style.cssText = 'background:#fff;color:#222;border:0;border-radius:8px;padding:6px 12px;font-weight:600';
        b.onclick = function () { f.remove(); };
        f.appendChild(t); f.appendChild(b); document.body.appendChild(f);
    }
    function perguntar(texto, valor) {
        return new Promise(function (resolve) {
            fecharCaixa();
            var f0 = document.getElementById('dadosnf-varredura-final'); if (f0) f0.remove();
            var f = document.createElement('div'); f.id = 'dadosnf-varredura-final';
            f.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;color:#fff;font:14px/1.4 -apple-system,sans-serif;padding:12px 14px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.4);background:#0f3d2e;white-space:pre-line';
            var t = document.createElement('div'); t.textContent = texto;
            var i = document.createElement('input'); i.type = 'text'; i.value = valor; i.style.cssText = 'width:100%;box-sizing:border-box;margin:8px 0;padding:8px;border:0;border-radius:8px;font:14px sans-serif;color:#111';
            var l = document.createElement('div'); l.style.cssText = 'display:flex;gap:8px';
            var ok = document.createElement('button'); ok.textContent = 'Varrer'; ok.style.cssText = 'background:#fff;color:#0f3d2e;border:0;border-radius:8px;padding:6px 14px;font-weight:600';
            var no = document.createElement('button'); no.textContent = 'Cancelar'; no.style.cssText = 'background:transparent;color:#fff;border:1px solid #fff;border-radius:8px;padding:6px 14px;font-weight:600';
            ok.onclick = function () { var v = i.value; f.remove(); resolve(v); };
            no.onclick = function () { f.remove(); resolve(null); };
            l.appendChild(ok); l.appendChild(no); f.appendChild(t); f.appendChild(i); f.appendChild(l); document.body.appendChild(f);
        });
    }
    function dentroMenu(e) { return !!e.closest('nav,aside,[class*=menu],[class*=Menu],[class*=sidebar],[class*=Sidebar],[id*=menu],[id*=Menu]'); }
    function achar(re, menu, ultimo) {
        var l = [].slice.call(document.querySelectorAll('a,button,input[type=button],input[type=submit]')).filter(function (e) {
            return vis(e) && re.test((e.innerText || e.value || '').trim().replace(/\s+/g, ' '));
        });
        if (!l.length) return null;
        if (menu !== undefined) {
            var a = l.filter(function (e) { return dentroMenu(e) === menu; });
            if (a.length) l = a;
            else l.sort(function (x, y) { return menu ? x.getBoundingClientRect().left - y.getBoundingClientRect().left : y.getBoundingClientRect().left - x.getBoundingClientRect().left; });
        }
        return ultimo ? l[l.length - 1] : l[0];
    }
    function clicar(e) { var c = e.closest ? (e.closest('a,button,input') || e) : e; c.click(); }
    function fecharAvisos() {
        var ms = [].slice.call(document.querySelectorAll('.modal,.ui-dialog,[role=dialog],.swal2-popup,.bootbox')).filter(function (m) { return vis(m) && !m.closest('#dadosnf-varredura'); });
        ms.forEach(function (m) {
            var tx = (m.innerText || '').trim().replace(/\s+/g, ' ');
            var bt = [].slice.call(m.querySelectorAll('button,a,input[type=button]')).filter(function (e) { return vis(e) && /^(Fechar|OK|Ok|Entendi|Continuar)$/i.test((e.innerText || e.value || '').trim()); })[0];
            if (!bt) return;
            if (S && S.atual && S.feitos[S.atual]) { var R = S.feitos[S.atual]; R.avisos = R.avisos || []; var c = tx.slice(0, 220); if (R.avisos.indexOf(c) < 0) R.avisos.push(c); }
            clicar(bt);
        });
        return ms.length;
    }
    async function esperar(fn, ms) {
        var fim = Date.now() + (ms || 15000);
        while (Date.now() < fim) { if (parar) return false; if (navigator.onLine === false) { sem = true; parar = true; return false; } try { fecharAvisos(); } catch (e) { } var v = false; try { v = fn(); } catch (e) { } if (v) return v; await dormir(250); }
        return false;
    }
    function tela() {
        var t = texto();
        if (/Relat.{1,2}rio de fornecedores ganhadores/i.test(t)) return 'relvisto';
        if (/Relat.{1,2}rio do Pedido #\d+/i.test(t)) return 'relatorio';
        if (achar(/^Exportar para ERP$/i)) return 'carrinho';
        if (achar(/^Ver carrinho$/i) && /Detalhes do Pedido/i.test(t)) return 'detalhes';
        var rs = document.querySelectorAll('tr.pedidoListagemComprador');
        if (rs.length && vis(rs[0])) return 'lista';
        return '?';
    }
    function pedidoDaTela() {
        var t = texto(), m = t.match(/N[º°o]\s*Pedido\s*:?\s*#?(\d+)/i) || t.match(/Pedido #(\d+)/i);
        return m ? m[1] : '';
    }
    async function irLista() {
        if (tela() === 'lista') return true;
        var f = achar(/^Finalizados$/i, true);
        if (!f) { var p = achar(/^Pedidos$/i, true); if (p) { clicar(p); await esperar(function () { return achar(/^Finalizados$/i, true); }, 4000); f = achar(/^Finalizados$/i, true); } }
        if (!f) return false;
        clicar(f);
        return !!(await esperar(function () { return tela() === 'lista'; }, 20000));
    }
    async function voltar() {
        var antes = tela(), b = achar(/^Voltar$/i, undefined, true);
        if (!b) return false;
        clicar(b);
        return !!(await esperar(function () { return tela() !== antes; }, 15000));
    }
    async function abrir(re, destino, rotulo) {
        var b = achar(re, false);
        if (!b) return 'não achei o botão ' + rotulo;
        clicar(b);
        return (await esperar(function () { return tela() === destino; }, 20000)) ? '' : 'a tela "' + destino + '" não abriu';
    }
    async function lupa(P) {
        var linhas = [].slice.call(document.querySelectorAll('tr.pedidoListagemComprador')), lin = linhas.filter(function (r) { var n = r.querySelector('.numeroPedido'); return n && n.textContent.replace(/\D/g, '') === P; })[0];
        if (!lin) return 'o pedido não está na lista atual';
        var el = lin.querySelector('[title*="etalhes"],[aria-label*="etalhes"]');
        if (!el) { var l = lin.querySelectorAll('a,button'); el = l[l.length - 1]; }
        if (!el) return 'não achei a lupa (ver detalhes)';
        clicar(el);
        return (await esperar(function () { return tela() === 'detalhes'; }, 20000)) ? '' : 'os Detalhes não abriram';
    }
    function pedirXml(alvo) {
        return new Promise(function (resolve, reject) {
            var cap = null, orig = HTMLFormElement.prototype.submit;
            function ser(f) {
                var d = new URLSearchParams();
                new FormData(f).forEach(function (v, k) { if (typeof v === 'string') d.append(k, v); });
                return { url: f.getAttribute('action') || location.href, metodo: (f.getAttribute('method') || 'post').toUpperCase(), corpo: d.toString() };
            }
            function ev(e) { if (!cap) cap = ser(e.target); e.preventDefault(); e.stopImmediatePropagation(); }
            function fim() { HTMLFormElement.prototype.submit = orig; document.removeEventListener('submit', ev, true); }
            HTMLFormElement.prototype.submit = function () { if (!cap) cap = ser(this); };
            document.addEventListener('submit', ev, true);
            try { alvo.click(); } catch (e) { fim(); reject(e); return; }
            setTimeout(function () {
                fim();
                if (!cap) { reject(new Error('o clique em Exportar para ERP não enviou formulário (a página usa outro tipo de requisição)')); return; }
                var u = cap.url, init = { method: cap.metodo, credentials: 'include' };
                if (cap.metodo === 'GET') u += (u.indexOf('?') < 0 ? '?' : '&') + cap.corpo; else { init.headers = { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }; init.body = cap.corpo; }
                fetch(u, init).then(function (r) { var ct = r.headers.get('content-type') || '?'; if (!r.ok) throw new Error('o servidor respondeu ' + r.status); return r.arrayBuffer().then(function (b) { return { b: b, ct: ct }; }); })
                    .then(function (o) {
                        var s = new TextDecoder('utf-8').decode(o.b), i0 = s.search(/<\?xml|<Respostas/i);
                        if (i0 < 0 || !/<Respostas/i.test(s)) throw new Error('o servidor devolveu outra coisa, não o XML (' + o.ct + ', ' + s.length + ' bytes, começa com: ' + s.slice(0, 120).replace(/\s+/g, ' ') + ')');
                        resolve(s.slice(i0));
                    }).catch(function (er) { reject(new Error(navigator.onLine === false || /Failed to fetch|NetworkError|Load failed/i.test(String(er && er.message)) ? 'sem conexão com o servidor do SmartCompras' : er)); });
            }, 1200);
        });
    }
    function pegarXml() {
        var alvo = achar(/^Exportar para ERP$/i);
        if (!alvo) return Promise.reject(new Error('não achei o botão Exportar para ERP'));
        return pedirXml(alvo);
    }
    function selecionar(texto) {
        return [].slice.call(document.querySelectorAll('select')).filter(function (s) {
            return [].some.call(s.options, function (o) { return o.text.trim().toLowerCase() === texto.toLowerCase(); });
        })[0];
    }
    function definir(sel, texto) {
        var o = [].filter.call(sel.options, function (o) { return o.text.trim().toLowerCase() === texto.toLowerCase(); })[0];
        if (!o) return false;
        sel.value = o.value;
        sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
        return sel.value === o.value;
    }
    async function gerarRelatorio(P) {
        var s1 = selecionar('Maiores que Aceito');
        if (!s1) throw new Error('não achei o campo Tipo de relatório');
        if (!definir(s1, 'Maiores que Aceito')) throw new Error('não consegui escolher "Maiores que Aceito"');
        var ok = await esperar(function () { return selecionar('Todos Fornecedores'); }, 8000);
        if (!ok) throw new Error('depois de escolher o Tipo, os outros campos não apareceram');
        await dormir(400);
        definir(selecionar('Todos Fornecedores'), 'Todos Fornecedores');
        await dormir(300);
        var sp = [].slice.call(document.querySelectorAll('select')).filter(function (s) {
            var t = [].map.call(s.options, function (o) { return o.text.trim().toLowerCase(); });
            return t.indexOf('sim') >= 0 && t.indexOf('não') >= 0 && t.length <= 3;
        })[0];
        if (!sp) throw new Error('não achei o campo "Fornecedor por página"');
        if (!definir(sp, 'Sim')) throw new Error('não consegui marcar "Fornecedor por página: Sim"');
        await dormir(400);
        var v = achar(/^Visualizar$/i);
        if (!v) throw new Error('não achei o botão Visualizar');
        clicar(v);
        if (!(await esperar(function () { return tela() === 'relvisto'; }, 30000))) throw new Error('o relatório não apareceu');
        await dormir(900);
        var t = texto();
        if (t.indexOf('#' + P) < 0) throw new Error('o relatório lido não é do pedido ' + P);
        return t;
    }
    function consultarApp(lista, aviso) {
        return new Promise(function (resolve) {
            var outras = [], feito = false, tm = null, vig = null, w = null, t0 = Date.now(), ESPERA = 30, ORI = 'https://leandromendonssa.github.io';
            function fim(v) { if (feito) return; feito = true; if (v && v.falha) v.outras = outras.join(', '); window.removeEventListener('message', h); clearTimeout(tm); clearInterval(vig); resolve(v); }
            function h(e) { if (e.origin !== ORI) { if (outras.indexOf(e.origin) < 0) outras.push(e.origin); return; } var d = e.data; if (d && d.tipo === 'dadosnf-faltam') fim(d); }
            window.addEventListener('message', h);
            var b64 = btoa(unescape(encodeURIComponent(JSON.stringify({ lista: lista, o: location.origin }))));
            aviso('[Varrer novos] Etapa 2/3: abrindo a janelinha do app...');
            try { w = window.open(ORI + '/dadosnf/importar.html#verificar=' + b64, 'dadosnfVerificar', 'width=420,height=320'); } catch (e) { w = null; }
            if (!w) { fim({ falha: 'bloqueada' }); return; }
            vig = setInterval(function () {
                var seg = Math.round((Date.now() - t0) / 1000);
                if (w.closed) { fim({ falha: 'fechada', seg: seg }); return; }
                aviso('[Varrer novos] Etapa 2/3: conferindo as cotações com o app... ' + seg + ' s (espero até ' + ESPERA + ' s). Se o app pedir login, entre nele.');
            }, 1000);
            tm = setTimeout(function () { fim({ falha: 'semresposta' }); }, ESPERA * 1000);
        });
    }
    function copiar(t, nome, depois) {
        function baixar() {
            try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = nome; document.body.appendChild(a); a.click(); document.body.removeChild(a); avisoFinal('A área de transferência não aguentou. Baixei o arquivo ' + nome + ': no app, Importar novos > Escolher arquivos.'); } catch (e) { avisoFinal('Não consegui copiar nem baixar o pacote.', true); }
        }
        function velho() {
            var c = false;
            try { var x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(x); x.focus(); x.select(); c = document.execCommand('copy'); document.body.removeChild(x); } catch (e) { }
            if (c) depois(); else baixar();
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(depois, velho); else velho();
    }
    function finalizar(motivo) {
        if (caixa) { caixa.remove(); caixa = null; }
        var ped = Object.keys(S.feitos), pac = '', comDados = [], completos = [], probs = [];
        ped.forEach(function (p) {
            var R = S.feitos[p];
            if (R.xml || R.rel) { comDados.push(p); pac += '#DADOSNF-PACOTE#\nPEDIDO: ' + p + '\n' + (R.xml ? '#XML#\n' + R.xml + '\n' : '') + (R.rel ? '#RELATORIO#\n' + R.rel + '\n' : '') + '#FIM#\n'; }
            if (R.xml && R.rel) completos.push(p);
            if (R.xmlErro || R.relErro || (!R.xml && R.fim) || (!R.rel && R.fim)) probs.push('#' + p + ': ' + [R.xmlErro, R.relErro].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' / '));
        });
        var avs = []; ped.forEach(function (p) { (S.feitos[p].avisos || []).forEach(function (t) { avs.push('#' + p + ': ' + t); }); });
        var resto = S.fila.length;
        var resumo = (motivo ? motivo + '\n' : '') + 'Pedidos lidos por completo: ' + (completos.length ? completos.map(function (p) { return '#' + p; }).join(', ') : 'nenhum') + '.' + (probs.length ? '\n\nCom problema:\n' + probs.join('\n') : '') + (avs.length ? '\n\nAvisos que o SmartCompras mostrou (fechei sozinho):\n' + avs.join('\n') : '') + (resto ? '\n\nFicaram ' + resto + ' pedido(s) sem varrer; toque no favorito de novo.' : '');
        if (!comDados.length) { try { sessionStorage.removeItem(K); } catch (e) { } avisoFinal('[Varrer novos] Nada foi copiado.\n\n' + resumo, true); return; }
        var kb = Math.round(pac.length / 1024);
        copiar(pac, 'varredura-' + comDados.length + '-pedidos.txt', function () {
            var v = varridos(); completos.forEach(function (p) { if (v.indexOf(p) < 0) v.push(p); });
            try { localStorage.setItem(KV, JSON.stringify(v.slice(-300))); sessionStorage.removeItem(K); } catch (e) { }
            avisoFinal('[Varrer novos] Copiado: ' + comDados.length + ' pedido(s), ' + kb + ' KB.\n\n' + resumo + '\n\nNo app: Cotações > Importar novos > Colar da área de transferência.');
        });
    }
    async function rodar() {
        var max = (S.total + 2) * 16;
        while (!parar && passos++ < max) {
            if (navigator.onLine === false) { sem = true; parar = true; break; }
            try { fecharAvisos(); } catch (e) { }
            if (!S.atual) { S.atual = S.fila.shift(); if (!S.atual) break; S.feitos[S.atual] = S.feitos[S.atual] || {}; salvar(); }
            var P = S.atual, R = S.feitos[P], t = tela(), e = '';
            R.n = (R.n || 0) + 1;
            if (R.n > 16) { R.xmlErro = R.xmlErro || 'travou (muitas tentativas)'; R.relErro = R.relErro || 'travou (muitas tentativas)'; }
            var prox = (!R.xml && !R.xmlErro) ? 'xml' : ((!R.rel && !R.relErro) ? 'rel' : 'fim');
            var feitos = S.total - S.fila.length - 1;
            mostrar('Varrendo pedido #' + P + ' (' + (feitos + 1) + ' de ' + S.total + '): ' + (prox === 'xml' ? 'XML' : prox === 'rel' ? 'relatório' : 'voltando à lista') + '...');
            if (t === '?') { if (!(await esperar(function () { return tela() !== '?'; }, 8000))) { if (!(await irLista())) { R.xmlErro = R.xmlErro || 'tela não reconhecida'; R.relErro = R.relErro || 'tela não reconhecida'; R.fim = true; S.fila = []; S.atual = null; salvar(); break; } } continue; }
            if (t !== 'lista' && t !== 'carrinho') { var tp = pedidoDaTela(); if (tp && tp !== P) { await irLista(); continue; } }
            if (t === 'lista') {
                if (prox === 'fim') { R.fim = true; S.atual = null; salvar(); continue; }
                e = await lupa(P);
                if (e) { R.xmlErro = R.xmlErro || e; R.relErro = R.relErro || e; }
            } else if (t === 'detalhes') {
                if (prox === 'xml') { e = await abrir(/^Ver carrinho$/i, 'carrinho', 'Ver carrinho'); if (e) R.xmlErro = 'carrinho: ' + e; }
                else if (prox === 'rel') { e = await abrir(/^Relat.{1,2}rios$/i, 'relatorio', 'Relatórios'); if (e) R.relErro = 'relatório: ' + e; }
                else if (!(await irLista())) { R.fim = true; S.fila = []; S.atual = null; salvar(); break; }
            } else if (t === 'carrinho') {
                if (prox === 'xml') { try { R.xml = await pegarXml(); } catch (er) { R.xmlErro = 'XML: ' + (er && er.message ? er.message : er); } salvar(); }
                if (!(await voltar())) await irLista();
            } else if (t === 'relatorio') {
                if (prox === 'rel') { try { R.rel = await gerarRelatorio(P); } catch (er) { R.relErro = 'relatório: ' + (er && er.message ? er.message : er); } salvar(); }
                if (tela() === 'relatorio' || tela() === 'relvisto') { if (!(await voltar())) await irLista(); }
            } else if (t === 'relvisto') {
                if (prox === 'rel') { try { R.rel = await gerarRelatorio(P); } catch (er) { R.relErro = 'relatório: ' + (er && er.message ? er.message : er); } salvar(); }
                if (!(await voltar())) await irLista();
            }
            salvar();
        }
        if (!S.atual && !S.fila.length) finalizar('');
        else if (parar) { avisoFinal(sem ? '[Varrer novos] Sem conexão com a internet. Pausei e guardei o progresso (' + Object.keys(S.feitos).length + ' pedido(s) iniciados). Quando a conexão voltar, toque no favorito de novo para continuar de onde parou.' : '[Varrer novos] Varredura pausada. Toque no favorito de novo para continuar de onde parou.', true); }
        else finalizar('A varredura parou por excesso de passos.');
    }
    var et = '1/3 (lendo a tela do SmartCompras)';
    try {
    S = lerS(K);
    if (S && S.fila && Date.now() - (S.ts || 0) < 1800000 && (S.atual || S.fila.length)) {
        if (confirm('Há uma varredura em andamento (' + Object.keys(S.feitos).length + ' pedido(s) iniciados, ' + S.fila.length + ' na fila). OK = continuar de onde parou. Cancelar = começar outra.')) { S.ts = Date.now(); salvar(); await rodar(); return; }
        try { sessionStorage.removeItem(K); } catch (e) { }
    }
    mostrar('[Varrer novos] Etapa 1/3: lendo a lista de pedidos...');
    if (tela() !== 'lista') { avisoFinal('[Varrer novos] Etapa 1/3: não reconheci a lista. Abra Pedidos > Finalizados no SmartCompras (a lista) antes de tocar aqui.', true); return; }
    var todos = [].slice.call(document.querySelectorAll('tr.pedidoListagemComprador')).map(function (r) { var n = r.querySelector('.numeroPedido'); return n ? n.textContent.replace(/\D/g, '') : ''; }).filter(Boolean);
    if (!todos.length) { avisoFinal('[Varrer novos] Etapa 1/3: não achei nenhum pedido na lista desta tela. Confira se a lista de Pedidos > Finalizados terminou de carregar e toque de novo.', true); return; }
    et = '2/3 (conferindo as cotações com o app)';
    var resp = await consultarApp(todos, mostrar), novos, falha = resp && resp.falha, comparou = !!(resp && resp.ok), nota;
    if (comparou) {
        novos = todos.filter(function (p) { return resp.faltam.indexOf(p) >= 0; });
        if (!novos.length) { avisoFinal('[Varrer novos] Etapa 2/3 concluída: nada novo.\n\nConferi os ' + todos.length + ' pedidos desta lista com o app: ' + resp.tem.length + ' já têm cotação' + (resp.ignorados && resp.ignorados.length ? ' e ' + resp.ignorados.length + ' foram ignorados por você' : '') + '. Não há pedido novo para importar.'); return; }
        fecharCaixa();
        nota = 'Comparei com o app: ' + resp.tem.length + ' já têm cotação, ' + novos.length + ' ainda não têm.';
    } else {
        fecharCaixa();
        var ja = varridos(); novos = todos.filter(function (p) { return ja.indexOf(p) < 0; });
        var motivo = falha === 'bloqueada' ? 'o navegador bloqueou a janelinha do app (permita pop-ups para o SmartCompras: ícone na barra de endereço) e toque de novo para comparar' : falha === 'fechada' ? 'a janelinha do app fechou (aos ' + (resp.seg || 0) + ' s) sem a resposta chegar aqui' + (resp.outras ? ' [recebi mensagens só de: ' + resp.outras + ']' : ' [nenhuma mensagem chegou]') : falha === 'semresposta' ? 'o app não respondeu em 30 s (confira se está logado no app e com internet)' + (resp.outras ? ' [recebi mensagens só de: ' + resp.outras + ']' : '') : resp && resp.erro ? 'o app deu erro ao conferir: ' + resp.erro : 'o app abriu mas não conseguiu conferir (entre no app e tente de novo)';
        nota = 'Etapa 2/3 não concluída: ' + motivo + '. Sugeri só pelos que este favorito ainda não varreu.';
    }
    et = '3/3 (montando a pergunta)';
    var sugeridos = novos.slice(0, TETO);
    var r = await perguntar('Varrer quais pedidos? (confirme ou edite a lista)\n\n' + nota + '\nSugeridos (máx. ' + TETO + ' por vez)' + (novos.length > TETO ? '; ficam ' + (novos.length - TETO) + ' para a próxima' : '') + ':', sugeridos.join(', '));
    if (r === null) return;
    var fila = (r.match(/\d+/g) || []).filter(function (p, i, a) { return a.indexOf(p) === i; }).slice(0, 12);
    if (!fila.length) { avisoFinal('[Varrer novos] Nenhum pedido informado.'); return; }
    S = { fila: fila.slice(), feitos: {}, atual: null, total: fila.length, ts: Date.now() };
    salvar();
    await rodar();
    } catch (e) { avisoFinal('[Varrer novos] Parou na etapa ' + et + ': ' + (e && e.message ? e.message : e) + '.\n\nToque no favorito de novo. Se repetir, me mande esta mensagem.', true); }
}
function innCopiarFavorito(id) {
    const campo = document.getElementById(id || 'inn-varredura-celular'); if (!campo) return;
    campo.focus(); campo.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(() => toast('✓ Código copiado.')).catch(() => toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.'));
    else toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.');
}
(function innPreparaFavorito() {
    const a3 = document.getElementById('inn-varredura-link'); if (a3 && typeof smartHistCodigo === 'function') a3.setAttribute('href', smartHistCodigo(innFavoritoVarredura));
    const c3 = document.getElementById('inn-varredura-celular'); if (c3 && typeof smartHistCodigo === 'function') c3.value = smartHistCodigo(innFavoritoVarredura);
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/76-importar-novos.js'] = '2.96.96';
