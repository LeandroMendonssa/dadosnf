// 76-importar-novos.js — 2.96.62 (favorito "Importar completo" + leitura do pacote; leandromendonssa) / 2.96.61: "Importar novos". Uma passada só para os pedidos novos: cotação (XML) + complemento (relatório "Maiores que Aceito") + origem (linha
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
    if (/^\s*#DADOSNF-PACOTE#/.test(t)) {   // pacote do favorito "Importar completo": XML + relatório juntos, cada parte segue o caminho de sempre
        const parte = n => { const m = t.match(new RegExp('#' + n + '#\\r?\\n([\\s\\S]*?)\\r?\\n#(?:XML|RELATORIO|FIM)#')); return m ? m[1] : ''; };
        const xml = parte('XML'), rel = parte('RELATORIO'); const msgs = [], falhas = [];
        [[xml, 'XML do pacote'], [rel, 'Relatório do pacote']].forEach(([x, r]) => { if (!x.trim()) return; const o = innAdicionarTexto(x, r); (o.ok ? msgs : falhas).push(o.msg); });
        if (!msgs.length) return { ok: false, msg: falhas.join(' · ') || 'Pacote vazio.' };
        return { ok: true, msg: msgs.join(' + ') + (falhas.length ? ' (✕ ' + falhas.join(' · ') + ')' : '') };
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

// ---------- favorito que lê o relatório já aberto no SmartCompras ----------
// Com o relatório "Maiores que Aceito" na tela, um toque copia o texto da página (relatório + Descrição + número do pedido) — o mesmo que selecionar tudo e copiar.
// Depois, em "Importar novos", é só tocar em "Colar da área de transferência". Só lê a página; não clica em nada nem grava no SmartCompras.
function innFavoritoRelatorio() {
    var txt = document.body.innerText || '';
    if (!/Relat[óo]rio de fornecedores ganhadores/i.test(txt)) { alert('Abra o relatório "Maiores que Aceito" (botão Visualizar) antes de tocar aqui.'); return; }
    var m = txt.match(/pedido #(\d+)/i), n = m ? m[1] : '?';
    function ok() { alert('Relatório do pedido #' + n + ' copiado (' + Math.round(txt.length / 1024) + ' KB). Agora abra o app > Importar novos > Colar da área de transferência.'); }
    function velho() {
        var t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(t); t.focus(); t.select();
        var c = false; try { c = document.execCommand('copy'); } catch (e) { } document.body.removeChild(t);
        if (c) ok(); else alert('Não consegui copiar sozinho. Selecione a página inteira e copie.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, velho); else velho();
}

// Favorito "Importar completo": roda dentro do SmartCompras já logado, sem digitar nada.
//  • Na tela do carrinho (onde existe "Exportar para ERP"): faz o mesmo pedido ao servidor por código e guarda o XML como texto (não baixa arquivo).
//  • Na tela do relatório "Maiores que Aceito" (Visualizar): lê o relatório da página.
//  • Cada toque faz o que a tela atual permite e junta com o que já guardou do MESMO pedido (sessionStorage da aba). Quando tem XML + relatório, copia o pacote.
//  • Se uma etapa falhar, diz qual e só copia o incompleto se você confirmar. Não grava nada no SmartCompras.
// (sem comentários de linha dentro da função: o código vira uma linha só no favorito)
function innFavoritoCompleto() {
    var K = 'dadosnf_pacote', txt = document.body.innerText || '', g = {}, falhou = '';
    try { g = JSON.parse(sessionStorage.getItem(K) || '{}'); } catch (e) { g = {}; }
    var rel = /Relat.{1,2}rio de fornecedores ganhadores/i.test(txt), mp = txt.match(/pedido #(\d+)/i);
    function guardar() { try { sessionStorage.setItem(K, JSON.stringify(g)); } catch (e) { } }
    function copiar(t, depois) {
        function baixar() {
            try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = 'pacote-pedido-' + (g.pedido || 'x') + '.txt'; document.body.appendChild(a); a.click(); document.body.removeChild(a); alert('A área de transferência não aguentou. Baixei o arquivo pacote-pedido-' + (g.pedido || 'x') + '.txt: no app, Importar novos > Escolher arquivos.'); } catch (e) { alert('Não consegui copiar nem baixar o pacote.'); }
        }
        function velho() {
            var c = false;
            try { var x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(x); x.focus(); x.select(); c = document.execCommand('copy'); document.body.removeChild(x); } catch (e) { }
            if (c) depois(); else baixar();
        }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(depois, velho); else velho();
    }
    function fechar() {
        var tem = [g.xml ? 'XML' : '', g.rel ? 'relatório' : ''].filter(Boolean), falta = [g.xml ? '' : 'XML', g.rel ? '' : 'relatório'].filter(Boolean);
        if (!tem.length) { alert('Não consegui pegar nada.' + (falhou ? '\n' + falhou : '') + '\nAbra o carrinho (Exportar para ERP) ou o relatório (Visualizar) e toque de novo.'); return; }
        var pac = '#DADOSNF-PACOTE#\nPEDIDO: ' + g.pedido + '\n' + (g.xml ? '#XML#\n' + g.xml + '\n' : '') + (g.rel ? '#RELATORIO#\n' + g.rel + '\n' : '') + '#FIM#\n';
        var kb = Math.round(pac.length / 1024) + ' KB';
        function pronto() { alert('Pedido #' + g.pedido + ': ' + tem.join(' + ') + ' copiado (' + kb + '). No app: Cotações > Importar novos > Colar da área de transferência.'); try { sessionStorage.removeItem(K); } catch (e) { } }
        if (!falta.length) { copiar(pac, pronto); return; }
        var msg = 'Pedido #' + g.pedido + ': tenho só ' + tem.join(' + ') + '. Falta ' + falta.join(' + ') + (falhou ? ' (' + falhou + ')' : '') + '.\n\n' + (falta[0] === 'XML' ? 'Abra Detalhes > Ver carrinho e toque neste favorito de novo (ele guarda o que já pegou).' : 'Abra Relatórios > Maiores que Aceito > Visualizar e toque neste favorito de novo (ele guarda o que já pegou).') + '\n\nOK = copiar assim mesmo, só com ' + tem.join(' + ') + '. Cancelar = continuar depois.';
        if (confirm(msg)) copiar(pac, pronto);
    }
    if (rel && mp) {
        if (g.pedido && g.pedido !== mp[1]) g = {};
        g.pedido = mp[1]; g.rel = txt; guardar();
    }
    var alvo = null, els = document.querySelectorAll('a,button,input[type=submit],input[type=button],span,div');
    for (var i = 0; i < els.length && !alvo; i++) {
        var e = els[i], t = (e.children.length ? '' : (e.innerText || e.value || e.title || '')).trim();
        if (t && t.length < 40 && /Exportar para ERP/i.test(t)) alvo = e.closest('a,button,input') || e;
    }
    if (!alvo) {
        if (!rel) { falhou = 'não achei o botão "Exportar para ERP" nesta tela'; }
        fechar(); return;
    }
    try {
        var f = alvo.form || alvo.closest('form');
        if (!f) throw new Error('o botão não está dentro de um formulário');
        var d = new URLSearchParams();
        new FormData(f).forEach(function (v, k) { if (typeof v === 'string') d.append(k, v); });
        var oc = alvo.getAttribute('onclick') || '', jc = oc.match(/jsfcljs\([^,]+,\s*\{([^}]*)\}/), x;
        if (jc) {
            var re = /['"]([^'"]+)['"]\s*:\s*['"]([^'"]*)['"]/g;
            while ((x = re.exec(jc[1]))) d.set(x[1], x[2]);
        } else {
            var pf = oc.match(/\bs\s*:\s*["']([^"']+)["']/);
            if (pf) { d.set('javax.faces.source', pf[1]); d.set(pf[1], pf[1]); }
            else if (alvo.name) d.set(alvo.name, alvo.value || alvo.name);
            else if (alvo.id) d.set(alvo.id, alvo.id);
        }
        fetch(f.getAttribute('action') || location.href, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: d.toString() })
            .then(function (r) { if (!r.ok) throw new Error('o servidor respondeu ' + r.status); return r.arrayBuffer(); })
            .then(function (b) {
                var s = new TextDecoder('utf-8').decode(b), i0 = s.search(/<\?xml|<Respostas/i);
                if (i0 < 0 || !/<Respostas/i.test(s)) throw new Error('o servidor devolveu outra coisa, não o XML');
                s = s.slice(i0);
                var mx = s.match(/<PDC>\s*(\d+)/i), pn = mx ? mx[1] : (g.pedido || '?');
                if (g.pedido && g.pedido !== pn) g = {};
                g.pedido = pn; g.xml = s; guardar(); fechar();
            })
            .catch(function (er) { falhou = 'XML: ' + (er && er.message ? er.message : er); fechar(); });
    } catch (er) { falhou = 'XML: ' + (er && er.message ? er.message : er); fechar(); }
}
function innCopiarFavorito(id) {
    const campo = document.getElementById(id || 'inn-favorito-celular'); if (!campo) return;
    campo.focus(); campo.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(() => toast('✓ Código copiado.')).catch(() => toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.'));
    else toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.');
}
(function innPreparaFavorito() {
    const a = document.getElementById('inn-favorito-link'); if (a && typeof smartHistCodigo === 'function') a.setAttribute('href', smartHistCodigo(innFavoritoRelatorio));
    const c = document.getElementById('inn-favorito-celular'); if (c && typeof smartHistCodigo === 'function') c.value = smartHistCodigo(innFavoritoRelatorio);
    const a2 = document.getElementById('inn-completo-link'); if (a2 && typeof smartHistCodigo === 'function') a2.setAttribute('href', smartHistCodigo(innFavoritoCompleto));
    const c2 = document.getElementById('inn-completo-celular'); if (c2 && typeof smartHistCodigo === 'function') c2.value = smartHistCodigo(innFavoritoCompleto);
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/76-importar-novos.js'] = '2.96.62';
