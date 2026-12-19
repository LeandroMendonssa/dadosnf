// 76-importar-novos.js — 2.96.64 (XML pelo envio real do botão; leandromendonssa) / 2.96.63 (favorito "Varrer novos"; leandromendonssa) / 2.96.62 (favorito "Importar completo" + leitura do pacote; leandromendonssa) / 2.96.61: "Importar novos". Uma passada só para os pedidos novos: cotação (XML) + complemento (relatório "Maiores que Aceito") + origem (linha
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
                    }).catch(reject);
            }, 1200);
        });
    }
    function fechar() {
        var tem = [g.xml ? 'XML' : '', g.rel ? 'relatório' : ''].filter(Boolean), falta = [g.xml ? '' : 'XML', g.rel ? '' : 'relatório'].filter(Boolean);
        if (!tem.length) { alert('[Importar completo] Não consegui pegar nada.' + (falhou ? '\n' + falhou : '') + '\nAbra o carrinho (Exportar para ERP) ou o relatório (Visualizar) e toque de novo.'); return; }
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
    pedirXml(alvo).then(function (s) {
        var mx = s.match(/<PDC>\s*(\d+)/i), pn = mx ? mx[1] : (g.pedido || '?');
        if (g.pedido && g.pedido !== pn) g = {};
        g.pedido = pn; g.xml = s; guardar(); fechar();
    }).catch(function (er) { falhou = 'XML: ' + (er && er.message ? er.message : er); fechar(); });
}

// Favorito "Varrer novos": numa só passada, a partir da lista Pedidos > Finalizados, faz por pedido o que você faria com o dedo:
// Detalhes (lupa) > Ver carrinho > Exportar para ERP (XML como texto) > Voltar > Relatórios > Maiores que Aceito / Todos Fornecedores / Fornecedor por página: Sim > Visualizar > lê > Voltar > lista.
// Acha os botões pelo TEXTO visível (não depende de id). O progresso fica salvo na aba: se a página recarregar no meio, tocar de novo continua de onde parou.
// Só lê. Não grava nada no SmartCompras. Teto de 5 pedidos por vez. Pedido que falhar não trava os outros; o aviso final diz qual pedido e em qual etapa.
// (sem comentários de linha dentro da função: o código vira uma linha só no favorito)
async function innFavoritoVarredura() {
    var K = 'dadosnf_varredura', KV = 'dadosnf_varridos', TETO = 5, parar = false, passos = 0, S = null, caixa = null, linha = null;
    function dormir(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function vis(e) { var b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; }
    function texto() { return document.body.innerText || ''; }
    function salvar() { try { sessionStorage.setItem(K, JSON.stringify(S)); } catch (e) { } }
    function lerS(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
    function varridos() { try { return JSON.parse(localStorage.getItem(KV) || '[]'); } catch (e) { return []; } }
    function mostrar(m) {
        if (!caixa) {
            caixa = document.createElement('div');
            caixa.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#0f3d2e;color:#fff;font:14px/1.35 -apple-system,sans-serif;padding:10px 12px;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.4);display:flex;gap:10px;align-items:center';
            linha = document.createElement('div'); linha.style.cssText = 'flex:1;min-width:0';
            var b = document.createElement('button'); b.textContent = 'Parar'; b.style.cssText = 'background:#fff;color:#0f3d2e;border:0;border-radius:8px;padding:6px 12px;font-weight:600';
            b.onclick = function () { parar = true; linha.textContent = 'Parando... (toque no favorito de novo para continuar)'; };
            caixa.appendChild(linha); caixa.appendChild(b); document.body.appendChild(caixa);
        }
        linha.textContent = m;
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
    async function esperar(fn, ms) {
        var fim = Date.now() + (ms || 15000);
        while (Date.now() < fim) { if (parar) return false; var v = false; try { v = fn(); } catch (e) { } if (v) return v; await dormir(250); }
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
                    }).catch(reject);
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
    function copiar(t, nome, depois) {
        function baixar() {
            try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = nome; document.body.appendChild(a); a.click(); document.body.removeChild(a); alert('A área de transferência não aguentou. Baixei o arquivo ' + nome + ': no app, Importar novos > Escolher arquivos.'); } catch (e) { alert('Não consegui copiar nem baixar o pacote.'); }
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
        var resto = S.fila.length;
        var resumo = (motivo ? motivo + '\n' : '') + 'Pedidos lidos por completo: ' + (completos.length ? completos.map(function (p) { return '#' + p; }).join(', ') : 'nenhum') + '.' + (probs.length ? '\n\nCom problema:\n' + probs.join('\n') : '') + (resto ? '\n\nFicaram ' + resto + ' pedido(s) sem varrer; toque no favorito de novo.' : '');
        if (!comDados.length) { try { sessionStorage.removeItem(K); } catch (e) { } alert('[Varrer novos] Nada foi copiado.\n\n' + resumo); return; }
        var kb = Math.round(pac.length / 1024);
        copiar(pac, 'varredura-' + comDados.length + '-pedidos.txt', function () {
            var v = varridos(); completos.forEach(function (p) { if (v.indexOf(p) < 0) v.push(p); });
            try { localStorage.setItem(KV, JSON.stringify(v.slice(-300))); sessionStorage.removeItem(K); } catch (e) { }
            alert('[Varrer novos] Copiado: ' + comDados.length + ' pedido(s), ' + kb + ' KB.\n\n' + resumo + '\n\nNo app: Cotações > Importar novos > Colar da área de transferência.');
        });
    }
    async function rodar() {
        var max = (S.total + 2) * 16;
        while (!parar && passos++ < max) {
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
        else if (parar) { if (caixa) { caixa.remove(); caixa = null; } alert('Varredura pausada. Toque no favorito de novo para continuar de onde parou.'); }
        else finalizar('A varredura parou por excesso de passos.');
    }
    S = lerS(K);
    if (S && S.fila && Date.now() - (S.ts || 0) < 1800000 && (S.atual || S.fila.length)) {
        if (confirm('Há uma varredura em andamento (' + Object.keys(S.feitos).length + ' pedido(s) iniciados, ' + S.fila.length + ' na fila). OK = continuar de onde parou. Cancelar = começar outra.')) { S.ts = Date.now(); salvar(); await rodar(); return; }
        try { sessionStorage.removeItem(K); } catch (e) { }
    }
    if (tela() !== 'lista') { alert('Abra Pedidos > Finalizados no SmartCompras (a lista) antes de tocar aqui.'); return; }
    var todos = [].slice.call(document.querySelectorAll('tr.pedidoListagemComprador')).map(function (r) { var n = r.querySelector('.numeroPedido'); return n ? n.textContent.replace(/\D/g, '') : ''; }).filter(Boolean);
    var ja = varridos(), novos = todos.filter(function (p) { return ja.indexOf(p) < 0; });
    var sugeridos = novos.slice(0, TETO);
    var r = prompt('Varrer quais pedidos? (numeros separados por virgula; pode editar)\n\nNa lista: ' + todos.length + '. Ainda não varridos por este favorito: ' + novos.length + '. Sugeridos (máx. ' + TETO + ' por vez)' + (novos.length > TETO ? '; ficam ' + (novos.length - TETO) + ' para a próxima' : '') + ':', sugeridos.join(', '));
    if (r === null) return;
    var fila = (r.match(/\d+/g) || []).filter(function (p, i, a) { return a.indexOf(p) === i; }).slice(0, 12);
    if (!fila.length) { alert('Nenhum pedido informado.'); return; }
    S = { fila: fila.slice(), feitos: {}, atual: null, total: fila.length, ts: Date.now() };
    salvar();
    await rodar();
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
    const a3 = document.getElementById('inn-varredura-link'); if (a3 && typeof smartHistCodigo === 'function') a3.setAttribute('href', smartHistCodigo(innFavoritoVarredura));
    const c3 = document.getElementById('inn-varredura-celular'); if (c3 && typeof smartHistCodigo === 'function') c3.value = smartHistCodigo(innFavoritoVarredura);
    const c2 = document.getElementById('inn-completo-celular'); if (c2 && typeof smartHistCodigo === 'function') c2.value = smartHistCodigo(innFavoritoCompleto);
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/76-importar-novos.js'] = '2.96.64';
