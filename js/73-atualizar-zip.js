/* 73-atualizar-zip.js — Atualizar pelo zip, dentro do app (2.94.0); token do GitHub (2.93.1)
   O token fica no Firestore, na coleção segredosMestre (documento githubAtualizacao), lida só pela conta mestre
   (regra do Firebase abaixo). Nunca vai para o código nem para o repositório. leandromendonssa */
const ATZ_REGRA = "match /segredosMestre/{doc} {\n  allow read, write: if request.auth != null\n    && request.auth.token.email.lower() in [\n      'aseleandro@gmail.com',\n      'leandromendoncadesign@gmail.com'\n    ];\n}";
let atzCfg = null, atzPend = null, atzUltimoCommit = '';
const atzDocRef = () => firestore.collection('segredosMestre').doc('githubAtualizacao');

function atzMestre() { try { return typeof isContaAdmin === 'function' && isContaAdmin(auth.currentUser); } catch (e) { return false; } }
function atzMsg(t) { const e = document.getElementById('atz-msg'); if (e) e.textContent = t || ''; }

function atzRender() {
    const r = document.getElementById('atz-regra'); if (r) r.value = ATZ_REGRA;
    const est = document.getElementById('atz-estado'); if (!est) return;
    atzMsg(''); atzCancelar();
    atzRestaurarDisponivel();   // 2.96.93: o botão de recarregar volta na hora, sem esperar o GitHub responder
    atzCarregarCommits();
    atzRetomarUltimo();
    if (!atzMestre()) { est.textContent = 'Só a conta mestre usa esta função.'; return; }
    est.textContent = 'Conferindo o token guardado…';
    atzDocRef().get().then(d => {
        if (d.exists && d.data().token) {
            const x = d.data(); atzCfg = { token: x.token, repo: x.repo || 'LeandroMendonssa/dadosnf', branch: x.branch || 'main' };
            est.innerHTML = '✓ Token guardado' + (x.atualizadoEm ? ' em ' + new Date(x.atualizadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '. Repositório: <b>' + (x.repo || '') + '</b>. O token em si não é mostrado.';
            const rp = document.getElementById('atz-repo'); if (rp && x.repo) rp.value = x.repo;
            const br = document.getElementById('atz-branch'); if (br && x.branch) br.value = x.branch;
        } else { atzCfg = null; est.textContent = 'Nenhum token guardado ainda. Guarde um abaixo para poder subir zips.'; }
    }).catch(e => {
        console.error('Token do GitHub: erro ao ler', e);
        est.textContent = (e && e.code === 'permission-denied') ? 'O Firebase ainda não liberou esta área. Publique a regra que está mais abaixo nesta tela.' : 'Não consegui conferir o token guardado.';
    });
}

function atzGuardar() {
    if (!atzMestre()) { toast('✕ Só a conta mestre pode guardar o token.'); return; }
    const tk = (document.getElementById('atz-token').value || '').trim();
    const repo = (document.getElementById('atz-repo').value || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
    const branch = (document.getElementById('atz-branch').value || '').trim() || 'main';
    if (!tk) { toast('✕ Cole o token.'); return; }
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { toast('✕ Escreva o repositório como dono/nome.'); return; }
    atzDocRef().set({ token: tk, repo: repo, branch: branch, atualizadoEm: new Date().toISOString(), por: (auth.currentUser && auth.currentUser.email) || '' })
        .then(() => { document.getElementById('atz-token').value = ''; toast('✓ Token guardado no Firebase.'); atzRender(); })
        .catch(e => {
            console.error('Token do GitHub: erro ao guardar', e);
            toast((e && e.code === 'permission-denied') ? '✕ O Firebase negou. Publique a regra abaixo primeiro.' : '✕ Não consegui guardar o token.');
        });
}

function atzApagar() {
    if (!atzMestre()) return;
    showConfirmModal({ title: 'Apagar o token guardado?', message: 'A página atualizar.html deixa de achar o token. Você pode guardar outro quando quiser.', confirmText: 'Apagar', onConfirm: () => {
        atzDocRef().delete().then(() => { atzCfg = null; toast('✓ Token apagado.'); atzRender(); }).catch(e => { console.error(e); toast('✕ Não consegui apagar.'); });
    } });
}


function atzCopiarRegra() {
    const t = ATZ_REGRA;
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('✓ Regra copiada.')).catch(() => {
        const r = document.getElementById('atz-regra'); if (r) { r.select(); try { document.execCommand('copy'); toast('✓ Regra copiada.'); } catch (e) { toast('Selecione o texto e copie.'); } }
    });
}

/* ---------- Zip → GitHub (um commit só). Mesma lógica da atualizar.html, que fica como página de emergência. ---------- */
const ATZ_PERMITIDO = /^(index\.html|importar\.html|lotes\.html|atualizar\.html|favorito-(cotacao|historico)\.html|sw\.js|manifest\.webmanifest|favicon\.png|(?:style|novo-visual)[\w-]*\.css|js\/[\w.-]+\.js|icones\/[\w.-]+\.(?:png|svg|jpg|jpeg|webp|ico))$/;
const ATZ_APAGAR = /^(?:js|icones)\/[\w.-]+$/;
function atzEsc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function atzErro(id, t) { const e = document.getElementById(id); if (!e) return; e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; }
function atzGh(caminho, metodo, corpo) {
    return fetch('https://api.github.com/repos/' + atzCfg.repo + caminho, {
        method: metodo || 'GET',
        headers: { 'Authorization': 'Bearer ' + atzCfg.token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
        body: corpo ? JSON.stringify(corpo) : undefined
    }).then(r => r.text().then(t => {
        let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
        if (!r.ok) { const e = new Error((j && j.message) || ('Erro ' + r.status)); e.status = r.status; throw e; }
        return j;
    }));
}
function atzTraduz(e) {
    const s = e && e.status;
    if (s === 401) return 'O GitHub recusou o token (inválido ou vencido). Guarde outro token.';
    if (s === 403) return 'O token não tem permissão de escrita em Contents, ou o GitHub limitou o acesso.';
    if (s === 404) return 'Repositório ou ramo não encontrado, ou o token não enxerga esse repositório.';
    if (s === 409 || s === 422) return 'O repositório mudou enquanto você conferia. Escolha o zip de novo.';
    if (e instanceof TypeError) return 'Sem conexão com o GitHub. Confira a internet e tente de novo.';
    return (e && e.message) || 'Erro desconhecido.';
}
function atzInflar(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não consegue abrir zip comprimido. Atualize o iOS.');
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(b => new Uint8Array(b));
}
function atzLerZip(buf) {
    const d = new DataView(buf), u8 = new Uint8Array(buf), u16 = o => d.getUint16(o, true), u32 = o => d.getUint32(o, true);
    let fim = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) { if (u32(i) === 0x06054b50) { fim = i; break; } }
    if (fim < 0) throw new Error('Esse arquivo não parece ser um zip.');
    const total = u16(fim + 10), dec = new TextDecoder('utf-8'), lista = []; let p = u32(fim + 16);
    for (let n = 0; n < total; n++) {
        if (u32(p) !== 0x02014b50) throw new Error('Zip com estrutura inesperada.');
        const metodo = u16(p + 10), comp = u32(p + 20), tam = u32(p + 24), ln = u16(p + 28), le = u16(p + 30), lc = u16(p + 32), off = u32(p + 42);
        const nome = dec.decode(u8.subarray(p + 46, p + 46 + ln));
        if (comp === 0xFFFFFFFF || tam === 0xFFFFFFFF) throw new Error('Zip grande demais (zip64 não suportado).');
        lista.push({ nome, metodo, comp, off }); p += 46 + ln + le + lc;
    }
    return lista.filter(a => a.nome.slice(-1) !== '/').map(a => {
        if (u32(a.off) !== 0x04034b50) throw new Error('Zip com estrutura inesperada.');
        const ini = a.off + 30 + u16(a.off + 26) + u16(a.off + 28), bruto = u8.subarray(ini, ini + a.comp);
        return { nome: a.nome, dados: () => a.metodo === 0 ? Promise.resolve(bruto) : a.metodo === 8 ? atzInflar(bruto) : Promise.reject(new Error('Compressão não suportada em ' + a.nome)) };
    });
}
function atzSha(bytes) {
    const cab = new TextEncoder().encode('blob ' + bytes.length + '\0'), t = new Uint8Array(cab.length + bytes.length); t.set(cab, 0); t.set(bytes, cab.length);
    return crypto.subtle.digest('SHA-1', t).then(h => Array.prototype.map.call(new Uint8Array(h), b => ('0' + b.toString(16)).slice(-2)).join(''));
}
function atzEscolheu(inp) { const f = inp.files && inp.files[0]; inp.value = ''; if (f) atzConferir(f); }
function atzCancelar() {
    atzPend = null; atzStatusSubindo('');
    ['atz-conferir', 'atz-ok'].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = 'none'; });
    atzErro('atz-erro', ''); atzErro('atz-erro-subir', '');
}
function atzConferir(file) {
    if (!atzMestre()) { toast('✕ Só a conta mestre usa esta função.'); return; }
    if (!atzCfg) { atzErro('atz-erro', 'Guarde o token do GitHub primeiro (campo mais abaixo nesta tela).'); return; }
    atzCancelar();
    const btn = document.getElementById('atz-btn-arq'); btn.disabled = true;
    let arqs, ign = [], apagarLista = [], itens = [];
    file.arrayBuffer().then(buf => {
        arqs = atzLerZip(buf).filter(a => !/(^|\/)(__MACOSX|\.DS_Store)(\/|$)/.test(a.nome) && !/(^|\/)\._/.test(a.nome));
        if (!arqs.length) throw new Error('O zip está vazio.');
        const topos = {}; arqs.forEach(a => { const p = a.nome.split('/'); topos[p.length > 1 ? p[0] : ''] = 1; });
        const k = Object.keys(topos);
        if (k.length === 1 && k[0] && k[0] !== 'js' && k[0] !== 'icones') arqs.forEach(a => { a.nome = a.nome.slice(k[0].length + 1); });
        return Promise.all(arqs.map(a => {
            if (a.nome === 'apagar.txt') return a.dados().then(b => { apagarLista = new TextDecoder().decode(b).split(/\r?\n/).map(x => x.trim()).filter(Boolean); });
            if (!ATZ_PERMITIDO.test(a.nome)) { ign.push(a.nome); return null; }
            return a.dados().then(b => atzSha(b).then(sha => { itens.push({ path: a.nome, bytes: b, sha }); }));
        }));
    }).then(() => atzGh('/git/ref/heads/' + encodeURIComponent(atzCfg.branch || 'main')).then(ref =>
        atzGh('/git/commits/' + ref.object.sha).then(cm => atzGh('/git/trees/' + cm.tree.sha + '?recursive=1').then(tr => {
            const mapa = {}; (tr.tree || []).forEach(t => { if (t.type === 'blob') mapa[t.path] = t.sha; });
            const pend = { commit: ref.object.sha, tree: cm.tree.sha, truncado: !!tr.truncated, itens: [], apagar: [], ign, nomeZip: file.name, arqs };
            itens.sort((a, b) => a.path < b.path ? -1 : 1).forEach(it => {
                it.estado = mapa[it.path] === undefined && !tr.truncated ? 'novo' : (mapa[it.path] === it.sha ? 'igual' : 'alterado');
                pend.itens.push(it);
            });
            apagarLista.forEach(x => {
                if (!ATZ_PERMITIDO.test(x) && !ATZ_APAGAR.test(x)) { ign.push('apagar (caminho não permitido): ' + x); return; }
                if (mapa[x] === undefined) { ign.push('apagar (não existe no repositório): ' + x); return; }
                pend.apagar.push(x);
            });
            atzPend = pend; atzMostrarLista();
        })))).catch(e => atzErro('atz-erro', atzTraduz(e))).then(() => { btn.disabled = false; });
}
function atzMensagemSugerida(p) {
    const fallback = ('Atualização ' + String(p.nomeZip).replace(/\.zip$/i, '').replace(/^minhas-notas-?/, '')).trim() || 'Atualização pelo zip';
    const m = p.arqs.find(a => /(^|\/)js\/14-historico-mudancas\.js$/.test(a.nome));
    if (!m) return Promise.resolve(fallback);
    return m.dados().then(b => { const r = new TextDecoder().decode(b).match(/numero:\s*'([\d.]+)',\s*nome:\s*'([^']+)'/); return r ? r[1] + ' ' + r[2] : fallback; }).catch(() => fallback);
}
// 2.96.28: "Enviar também os arquivos IGUAIS" — sobe todos os arquivos do zip mesmo sem diferença (cria um commit novo e dispara nova publicação) — leandromendonssa
function atzForcar() { const c = document.getElementById('atz-forcar'); return !!(c && c.checked); }
function atzForcarMudou() {
    const p = atzPend; if (!p) return;
    const mudam = p.itens.filter(i => i.estado !== 'igual').length + p.apagar.length, forcar = atzForcar();
    const b = document.getElementById('atz-btn-subir'); b.disabled = !(mudam || (forcar && p.itens.length));
    b.lastChild.textContent = (mudam || forcar) ? ' Subir para o GitHub' : ' Nada para subir (tudo já está igual)';
}
function atzMostrarLista() {
    const p = atzPend, mudam = p.itens.filter(i => i.estado !== 'igual').length + p.apagar.length;
    const tag = (c, t) => '<span class="atz-tag atz-' + c + '">' + t + '</span>';
    let h = p.itens.map((i, ix) => '<div class="atz-item" data-atz-idx="' + ix + '">' + tag(i.estado, ({ novo: 'NOVO', alterado: 'ALTERADO', igual: 'IGUAL' })[i.estado]) + '<span>' + atzEsc(i.path) + '</span></div>').join('');
    h += p.apagar.map(x => '<div class="atz-item">' + tag('apagar', 'APAGAR') + '<span>' + atzEsc(x) + '</span></div>').join('');
    h += p.ign.map(x => '<div class="atz-item">' + tag('ign', 'IGNORADO') + '<span>' + atzEsc(x) + '</span></div>').join('');
    if (p.truncado) h += '<div class="atz-erro" style="display:block">O repositório é grande: não consegui comparar tudo, por isso os arquivos existentes aparecem como alterados.</div>';
    document.getElementById('atz-lista').innerHTML = h;
    document.getElementById('atz-conferir-titulo').textContent = 'Conferir — ' + mudam + (mudam === 1 ? ' arquivo muda' : ' arquivos mudam');
    const fc = document.getElementById('atz-forcar'); if (fc) fc.checked = false;
    atzForcarMudou();
    atzMensagemSugerida(p).then(m => { document.getElementById('atz-msg-commit').value = m; });
    atzErro('atz-erro-subir', ''); atzStatusSubindo(''); document.getElementById('atz-prog').style.display = 'none';
    document.getElementById('atz-conferir').style.display = 'block';
    document.getElementById('atz-conferir').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
/* 2.96.16: acompanhamento ao vivo do envio — igual ao GitHub: a linha do arquivo muda
   de ALTERADO para ENVIANDO… e depois ENVIADO ✓, e a frase abaixo do botão diz qual
   arquivo está subindo na hora ("Enviando 2 de 5: js/10-entrada-nf-xml.js…"). */
function atzTextoSubindo(i, total, path) { return 'Enviando ' + i + ' de ' + total + ': ' + path + '…'; }
function atzStatusSubindo(t) { const e = document.getElementById('atz-subindo'); if (!e) return; e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; }
function atzMarcarArquivo(idx, estado) {
    const row = document.querySelector('.atz-item[data-atz-idx="' + idx + '"] .atz-tag'); if (!row) return;
    if (estado === 'enviando') { row.className = 'atz-tag atz-enviando'; row.textContent = 'ENVIANDO…'; }
    else { row.className = 'atz-tag atz-enviado'; row.textContent = 'ENVIADO ✓'; }
}
function atzProgresso(x) { document.getElementById('atz-prog').style.display = 'block'; document.getElementById('atz-prog-i').style.width = Math.round(x * 100) + '%'; }
function atzB64(bytes) { let s = ''; const t = 0x8000; for (let i = 0; i < bytes.length; i += t) s += String.fromCharCode.apply(null, bytes.subarray(i, i + t)); return btoa(s); }
function atzLote(fila, n, fn) {
    let i = 0, feitos = 0;
    return new Promise((ok, err) => {
        if (!fila.length) return ok();
        const prox = () => { if (i >= fila.length) return; fn(fila[i++]).then(() => { feitos++; atzProgresso(feitos / fila.length * 0.8); if (feitos === fila.length) ok(); else prox(); }, err); };
        for (let k = 0; k < Math.min(n, fila.length); k++) prox();
    });
}
function atzSubir() {
    const p = atzPend; if (!p || !atzCfg) return;
    const msg = (document.getElementById('atz-msg-commit').value || '').trim(); if (!msg) return atzErro('atz-erro-subir', 'Escreva a mensagem do commit.');
    const forcar = atzForcar(), enviar = p.itens.filter(i => forcar || i.estado !== 'igual'), btn = document.getElementById('atz-btn-subir'), rot = btn.lastChild;
    btn.disabled = true; rot.textContent = ' Enviando…'; atzErro('atz-erro-subir', ''); atzProgresso(0.02);
    const tree = []; let subindo = 0;
    // Um arquivo por vez (antes eram 4 em paralelo): assim a frase abaixo do botão sempre diz
    // qual arquivo está subindo na hora, e a lista marca cada um quando ele termina.
    atzLote(enviar, 1, it => {
        const idx = p.itens.indexOf(it); subindo++;
        atzMarcarArquivo(idx, 'enviando'); atzStatusSubindo(atzTextoSubindo(subindo, enviar.length, it.path));
        return atzGh('/git/blobs', 'POST', { content: atzB64(it.bytes), encoding: 'base64' }).then(b => { tree.push({ path: it.path, mode: '100644', type: 'blob', sha: b.sha }); atzMarcarArquivo(idx, 'enviado'); });
    })
        .then(() => { p.apagar.forEach(x => tree.push({ path: x, mode: '100644', type: 'blob', sha: null })); atzStatusSubindo('Criando o commit no GitHub…'); atzProgresso(0.85); return atzGh('/git/trees', 'POST', { base_tree: p.tree, tree }); })
        .then(t => { atzStatusSubindo('Atualizando o ramo ' + (atzCfg.branch || 'main') + '…'); atzProgresso(0.92); return atzGh('/git/commits', 'POST', { message: msg, tree: t.sha, parents: [p.commit] }); })
        .then(c => { atzProgresso(0.97); return atzGh('/git/refs/heads/' + encodeURIComponent(atzCfg.branch || 'main'), 'PATCH', { sha: c.sha }).then(() => c); })
        .then(c => {
            atzProgresso(1); atzStatusSubindo(''); atzUltimoCommit = 'https://github.com/' + atzCfg.repo + '/commit/' + c.sha; atzGuardarUltimoSha(c.sha);
            document.getElementById('atz-ok-titulo').textContent = '✓ Subiu! ' + (enviar.length + p.apagar.length) + ' arquivo(s) em um commit só.';
            document.getElementById('atz-ok-texto').textContent = 'Acompanhe a publicação logo abaixo. Quando aparecer "No ar ✓", toque em Recarregar o app.';
            document.getElementById('atz-conferir').style.display = 'none'; document.getElementById('atz-ok').style.display = 'block'; atzPend = null; atzAcompanharUltimo(c.sha);
        })
        .catch(e => { atzStatusSubindo(''); atzErro('atz-erro-subir', atzTraduz(e)); btn.disabled = false; rot.textContent = ' Tentar de novo'; document.getElementById('atz-prog').style.display = 'none'; });
}
function atzAbrirCommit() { if (atzUltimoCommit) window.open(atzUltimoCommit, '_blank'); }

/* ---------- Commits no GitHub + recarregamento forçado (2.96.5) ---------- */
// Versão rodando neste aparelho: a do histórico carregado (js/14); se ele falhar, a do meta da página.
function atzVersaoAtual() {
    try { if (typeof HISTORICO_FASES !== 'undefined' && HISTORICO_FASES[0]) return HISTORICO_FASES[0].numero || ''; } catch (e) { }
    const m = document.querySelector('meta[name="app-versao"]'); return m ? (m.getAttribute('content') || '') : '';
}
// A mensagem do commit do atualizador começa com a versão ("2.96.5 Nome da versão"). Commit feito
// pela web (ex.: "Update index.html") não tem versão: não dá para saber o que ele instalou.
function atzVersaoDoCommit(msg) {
    const linha = String(msg || '').split('\n')[0].trim();
    const m = linha.match(/^(\d+\.\d+\.\d+)\s+(.*)$/);
    return m ? { versao: m[1], titulo: (m[2] || '').trim() || linha } : { versao: null, titulo: linha };
}
function atzComparar(a, b) {
    if (typeof arqVerNum === 'function') return arqVerNum(a) - arqVerNum(b);
    const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0), pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); } return 0;
}
// O que aquele commit é para este aparelho: em uso, disponível (mais novo que o aparelho), antigo, ou sem versão.
function atzEstadoCommit(versao, atual) {
    if (!versao) return 'sem-versao';
    const c = atzComparar(versao, atual);
    return c === 0 ? 'uso' : (c > 0 ? 'disponivel' : 'antiga');
}
function atzRepoLista() {
    if (atzCfg && atzCfg.repo) return atzCfg.repo;
    const rp = document.getElementById('atz-repo');
    return (rp && rp.value.trim()) || 'LeandroMendonssa/dadosnf';
}
let atzCommitsCarregando = false;
function atzCarregarCommits() {
    const lista = document.getElementById('atz-commits-lista'); if (!lista) return;
    if (atzCommitsCarregando) return; atzCommitsCarregando = true;
    const estado = document.getElementById('atz-commits-estado');
    const atual = atzVersaoAtual();
    const va = document.getElementById('atz-versao-atual'); if (va) va.textContent = atual || '—';
    if (estado) estado.textContent = 'Buscando os commits…';
    const caminho = '/commits?per_page=10&sha=' + encodeURIComponent((atzCfg && atzCfg.branch) || 'main');
    const buscar = atzCfg ? atzGh(caminho) : fetch('https://api.github.com/repos/' + atzRepoLista() + caminho, { headers: { 'Accept': 'application/vnd.github+json' } }).then(r => { if (!r.ok) { const e = new Error('Erro ' + r.status); e.status = r.status; throw e; } return r.json(); });
    buscar.then(cs => {
        const rotulo = { uso: 'EM USO', disponivel: 'DISPONÍVEL', antiga: 'ANTIGA', 'sem-versao': 'SEM VERSÃO' };
        let h = '', maisNovo = null;
        (cs || []).forEach(c => {
            const info = atzVersaoDoCommit(c.commit && c.commit.message);
            const est = atzEstadoCommit(info.versao, atual);
            if (!maisNovo && info.versao) maisNovo = info.versao;
            const data = c.commit && c.commit.committer && c.commit.committer.date ? new Date(c.commit.committer.date) : null;
            const autor = (c.commit && c.commit.author && c.commit.author.name) || (c.author && c.author.login) || '';
            h += '<div class="atz-commit-bloco" data-atz-bloco="' + c.sha + '">' +
                '<div class="atz-commit" data-atz-sha="' + c.sha + '" onclick="atzAlternarCommit(\'' + c.sha + '\')">' +
                '<span class="atz-tag atz-' + est + '">' + rotulo[est] + '</span>' +
                '<span class="atz-commit-corpo"><b>' + atzEsc(info.versao ? info.versao + ' — ' + info.titulo : info.titulo) + '</b>' +
                '<span class="atz-commit-data">' + (data ? data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + (autor ? ' · ' + atzEsc(autor) : '') + ' · ' + String(c.sha).slice(0, 7) + '</span>' +
                '<span class="atz-pub" data-atz-pub="' + c.sha + '"></span></span>' +
                '<span class="atz-commit-seta" data-atz-seta="' + c.sha + '">▸</span></div></div>';
        });
        lista.innerHTML = h || '<p class="desc-tela">Nenhum commit encontrado.</p>';
        if (estado) estado.textContent = '';
        atzPubAberto = null; atzCarregarRuns(); // 2.96.19: status da publicação por commit
        const aviso = document.getElementById('atz-commits-aviso');
        if (aviso) aviso.style.display = (maisNovo && atzComparar(maisNovo, atual) > 0) ? 'block' : 'none';
        atzGuardarNova(maisNovo, atual); atzPintarDisponivel(maisNovo, atual);   // 2.96.93
        if (aviso && aviso.style.display === 'block') aviso.textContent = 'Tem versão nova no GitHub (' + maisNovo + ') e este aparelho ainda está na ' + (atual || '?') + '. Use o botão abaixo para buscar a nova versão.';
    }).catch(e => {
        if (estado) estado.textContent = 'Não consegui listar os commits: ' + atzTraduz(e);
        lista.innerHTML = '';
    }).then(() => { atzCommitsCarregando = false; });
}

/* ---------- Atualização disponível: o botão de recarregar não some ao sair da tela (2.96.93) ---------- */
// Antes, o botão "Recarregar o app agora" só existia por 30 min depois de ENVIAR um zip neste aparelho, e o outro ficava no fim da lista de commits:
// quem saía e voltava, ou atualizou por outro aparelho, não via botão perto do aviso. Agora, sempre que há versão no GitHub mais nova que a deste aparelho,
// um cartão no topo mostra o botão. A versão nova fica guardada neste aparelho, então ele aparece já na volta à tela, antes de consultar o GitHub. leandromendonssa
const ATZ_NOVA_CHAVE = 'atzVersaoNova';
function atzGuardarNova(nova, atual) {
    try { if (nova && atual && atzComparar(nova, atual) > 0) localStorage.setItem(ATZ_NOVA_CHAVE, JSON.stringify({ v: nova, t: Date.now() })); else localStorage.removeItem(ATZ_NOVA_CHAVE); } catch (e) { }
}
function atzPintarDisponivel(nova, atual) {
    const c = document.getElementById('atz-disponivel'); if (!c) return;
    const tem = !!(nova && atual && atzComparar(nova, atual) > 0);
    c.style.display = tem ? 'block' : 'none';
    if (!tem) return;
    document.getElementById('atz-disponivel-titulo').textContent = '↻ Atualização disponível: ' + nova;
    document.getElementById('atz-disponivel-texto').textContent = 'Este aparelho está na ' + atual + '. Quando a publicação estiver "No ar ✓" (veja nos commits abaixo), toque em Recarregar para abrir a versão nova.';
}
function atzRestaurarDisponivel() {
    try { const o = JSON.parse(localStorage.getItem(ATZ_NOVA_CHAVE) || 'null'); atzPintarDisponivel(o && o.v, atzVersaoAtual()); } catch (e) { }
}

/* ---------- Publicação no GitHub Pages (2.96.19) ---------- */
// O que a tela mostra por commit: o run do workflow pages-build-deployment daquele
// commit (casado por head_sha) e, ao tocar, as etapas do run e os arquivos do commit.
// Tudo pela API pública do GitHub, sem token: o repositório é público e as três
// chamadas (runs, jobs, arquivos do commit) respondem 200 sem autenticação.
// O token guardado NÃO é usado aqui de propósito: ele é Contents read/write e pode
// não ter a permissão Actions, o que daria 403 onde o acesso público dá 200.
// Limite sem login: 60 requisições/hora — por isso runs só na abertura da tela
// (mais 30s só enquanto houver publicação em andamento, no máximo 20 vezes) e
// jobs/arquivos só ao expandir, guardados na sessão. Se a busca de runs falhar,
// a lista de commits continua normal, só sem o status — nada trava.
// Limite honesto: o GitHub não mostra arquivo por arquivo sendo processado durante
// o build; os arquivos exibidos são os do commit, e o que é ao vivo é o status e as etapas.
const ATZ_PUB_INTERVALO = 30000, ATZ_PUB_MAX_TENTATIVAS = 20;
let atzRunsPorSha = {}, atzPubDetalhes = {}, atzPubTimer = null, atzPubTentativas = 0, atzPubAberto = null;
function atzGhPublico(caminho) {
    return fetch('https://api.github.com/repos/' + atzRepoLista() + caminho, { headers: { 'Accept': 'application/vnd.github+json' } }).then(r => { if (!r.ok) { const e = new Error('Erro ' + r.status); e.status = r.status; throw e; } return r.json(); });
}
function atzRunDoCommit(runs, sha) {
    const lista = runs && runs.workflow_runs ? runs.workflow_runs : (Array.isArray(runs) ? runs : []);
    return lista.find(r => r && r.head_sha === sha) || null;
}
function atzRunEmAndamento(run) { return !!run && (run.status === 'queued' || run.status === 'in_progress'); }
function atzDuracaoRunSegs(run) {
    if (!run || !run.created_at || !run.updated_at) return null;
    const s = Math.round((new Date(run.updated_at) - new Date(run.created_at)) / 1000);
    return Number.isFinite(s) && s >= 0 ? s : null;
}
function atzDuracaoTexto(s) {
    if (s === null || s === undefined || !Number.isFinite(s) || s < 0) return '';
    if (s < 60) return s + 's';
    if (s < 3600) return Math.floor(s / 60) + 'min ' + String(s % 60).padStart(2, '0') + 's';
    return Math.floor(s / 3600) + 'h ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + 'min';
}
function atzRotuloPublicacao(run) {
    if (!run) return null;
    if (atzRunEmAndamento(run)) return { texto: 'Publicando…', classe: 'atz-pub-andamento' };
    if (run.status === 'completed' && run.conclusion === 'success') {
        const d = atzDuracaoTexto(atzDuracaoRunSegs(run));
        return { texto: 'No ar ✓' + (d ? ' ' + d : ''), classe: 'atz-pub-ok' };
    }
    if (run.status === 'completed') return { texto: 'Falhou', classe: 'atz-pub-falha' };
    return { texto: 'Publicando…', classe: 'atz-pub-andamento' };
}
function atzRotuloArquivo(status) {
    return { added: 'Adicionado', modified: 'Modificado', removed: 'Removido', renamed: 'Renomeado', copied: 'Copiado', changed: 'Alterado' }[status] || String(status || '—');
}
function atzClasseArquivo(status) {
    return { added: 'atz-mini-ok', modified: 'atz-mini-info', removed: 'atz-mini-falha', renamed: 'atz-mini-andamento', copied: 'atz-mini-info', changed: 'atz-mini-neutro' }[status] || 'atz-mini-neutro';
}
function atzJobRotulo(job) {
    if (!job) return { texto: '—', classe: 'atz-mini-neutro' };
    if (job.status === 'completed') return job.conclusion === 'success' ? { texto: '✓', classe: 'atz-mini-ok' } : { texto: 'Falhou', classe: 'atz-mini-falha' };
    if (job.status === 'in_progress') return { texto: 'Em andamento', classe: 'atz-mini-andamento' };
    if (job.status === 'queued') return { texto: 'Na fila', classe: 'atz-mini-andamento' };
    return { texto: job.status || '—', classe: 'atz-mini-neutro' };
}
function atzJobDuracao(job) {
    if (!job || !job.started_at) return '';
    if (!job.completed_at) return '…';
    const s = Math.round((new Date(job.completed_at) - new Date(job.started_at)) / 1000);
    return Number.isFinite(s) && s >= 0 ? atzDuracaoTexto(s) : '';
}
function atzHtmlJob(job) {
    const r = atzJobRotulo(job), tempo = atzJobDuracao(job);
    return '<div class="atz-job"><span class="atz-job-nome">' + atzEsc(job.name || 'etapa') + '</span><span class="atz-mini-tag ' + r.classe + '">' + atzEsc(r.texto) + '</span>' + (tempo ? '<span class="atz-job-tempo">' + atzEsc(tempo) + '</span>' : '') + '</div>';
}
function atzHtmlJobs(jobs) { return (jobs || []).map(atzHtmlJob).join(''); }
function atzHtmlArquivosCommit(files) {
    if (!files || !files.length) return '<div class="xml-item-meta">Nenhum arquivo neste commit.</div>';
    return files.map(f => '<div class="atz-arquivo"><span class="atz-arquivo-nome">' + atzEsc(f.filename || '') + '</span><span class="atz-mini-tag ' + atzClasseArquivo(f.status) + '">' + atzEsc(atzRotuloArquivo(f.status)) + '</span></div>').join('');
}
function atzHtmlDetalheLink(sha) {
    return '<a class="atz-detalhe-link" href="https://github.com/' + atzRepoLista() + '/commit/' + sha + '" target="_blank" rel="noopener">Abrir no GitHub ↗</a>';
}
function atzHtmlDetalhe(sha, det) {
    let h = '<div class="atz-detalhe-titulo">Publicação no GitHub Pages</div>';
    if (det.jobs === null) h += '<div class="xml-item-meta">Sem publicação registrada para este commit.</div>';
    else if (!det.jobs.length) h += '<div class="xml-item-meta">Publicação sem etapas registradas.</div>';
    else h += '<div class="atz-detalhe-jobs">' + atzHtmlJobs(det.jobs) + '</div>';
    h += '<div class="atz-detalhe-titulo atz-detalhe-titulo--secao">Arquivos deste commit</div>';
    h += atzHtmlArquivosCommit(det.files || []);
    h += atzHtmlDetalheLink(sha);
    return h;
}
function atzPararPollPublicacao() { if (atzPubTimer) { clearTimeout(atzPubTimer); atzPubTimer = null; } }
function atzAtualizarLinhasPublicacao() {
    document.querySelectorAll('.atz-pub').forEach(el => {
        const sha = el.getAttribute('data-atz-pub');
        const r = atzRotuloPublicacao(atzRunsPorSha[sha] || null);
        el.textContent = r ? r.texto : '';
        el.className = 'atz-pub' + (r ? ' ' + r.classe : '');
    });
}
function atzCarregarRuns() {
    atzPararPollPublicacao(); atzPubTentativas = 0;
    const lista = document.getElementById('atz-commits-lista'); if (!lista) return;
    atzGhPublico('/actions/runs?per_page=20&branch=' + encodeURIComponent((atzCfg && atzCfg.branch) || 'main')).then(d => {
        atzRunsPorSha = {};
        const runs = (d && d.workflow_runs) || [];
        runs.forEach(r => { if (r && r.head_sha && !atzRunsPorSha[r.head_sha]) atzRunsPorSha[r.head_sha] = r; });
        atzAtualizarLinhasPublicacao();
        if (runs.some(atzRunEmAndamento)) atzAgendarPollPublicacao();
    }).catch(e => { console.warn('Publicação no GitHub: não consegui listar os runs:', e && e.status); });
}
function atzAgendarPollPublicacao() {
    atzPararPollPublicacao();
    if (atzPubTentativas >= ATZ_PUB_MAX_TENTATIVAS) return;
    atzPubTimer = setTimeout(() => {
        atzPubTentativas++;
        const lista = document.getElementById('atz-commits-lista'); if (!lista || !lista.children.length) { atzPararPollPublicacao(); return; }
        const mapaAntes = atzRunsPorSha;
        const abertoEstavaAndando = atzPubAberto ? atzRunEmAndamento(mapaAntes[atzPubAberto]) : false;
        atzGhPublico('/actions/runs?per_page=20&branch=' + encodeURIComponent((atzCfg && atzCfg.branch) || 'main')).then(d => {
            atzRunsPorSha = {};
            const runs = (d && d.workflow_runs) || [];
            runs.forEach(r => { if (r && r.head_sha && !atzRunsPorSha[r.head_sha]) atzRunsPorSha[r.head_sha] = r; });
            atzAtualizarLinhasPublicacao();
            if (runs.some(atzRunEmAndamento)) atzAgendarPollPublicacao();
            if (atzPubAberto && abertoEstavaAndando) atzAtualizarDetalheJobs(atzPubAberto);
        }).catch(() => { /* sem conexão ou limite: para de tentar, o status fica como estava */ });
    }, ATZ_PUB_INTERVALO);
}
function atzAtualizarDetalheJobs(sha) {
    const bloco = document.querySelector('.atz-commit-bloco[data-atz-bloco="' + sha + '"]');
    if (!bloco) return;
    const det = bloco.querySelector('.atz-commit-detalhe'); if (!det) return;
    const run = atzRunsPorSha[sha]; if (!run) return;
    atzGhPublico('/actions/runs/' + run.id + '/jobs?per_page=10').then(j => {
        const jobs = (j && j.jobs) || [];
        if (atzPubDetalhes[sha]) atzPubDetalhes[sha].jobs = jobs;
        const area = det.querySelector('.atz-detalhe-jobs'); if (area) area.innerHTML = atzHtmlJobs(jobs);
    }).catch(() => { /* mantém as etapas como estavam */ });
}
function atzCarregarDetalhe(sha, el) {
    const emCache = atzPubDetalhes[sha];
    if (emCache && emCache.jobs !== undefined && emCache.files) { el.innerHTML = atzHtmlDetalhe(sha, emCache); return; }
    const run = atzRunsPorSha[sha] || null;
    const pJobs = run ? atzGhPublico('/actions/runs/' + run.id + '/jobs?per_page=10').then(j => (j && j.jobs) || []) : Promise.resolve(null);
    const pFiles = atzGhPublico('/commits/' + sha).then(c => (c && c.files) || []);
    Promise.all([pJobs, pFiles]).then(res => {
        atzPubDetalhes[sha] = { jobs: res[0], files: res[1] };
        if (!document.body.contains(el)) return;
        el.innerHTML = atzHtmlDetalhe(sha, atzPubDetalhes[sha]);
    }).catch(() => {
        if (!document.body.contains(el)) return;
        el.innerHTML = '<div class="atz-detalhe-titulo">Publicação no GitHub Pages</div><div class="xml-item-meta">Não consegui carregar os detalhes agora. Confira a internet e toque de novo.</div>' + atzHtmlDetalheLink(sha);
    });
}
function atzAlternarCommit(sha) {
    const bloco = document.querySelector('.atz-commit-bloco[data-atz-bloco="' + sha + '"]');
    if (!bloco) return;
    const aberto = bloco.querySelector('.atz-commit-detalhe');
    document.querySelectorAll('.atz-commit-detalhe').forEach(d => { if (d.parentElement !== bloco) d.remove(); });
    document.querySelectorAll('.atz-commit-seta').forEach(s => { if (s.getAttribute('data-atz-seta') !== sha) s.textContent = '▸'; });
    if (aberto) { aberto.remove(); atzPubAberto = null; const seta = bloco.querySelector('.atz-commit-seta'); if (seta) seta.textContent = '▸'; return; }
    atzPubAberto = sha;
    const seta = bloco.querySelector('.atz-commit-seta'); if (seta) seta.textContent = '▾';
    const d = document.createElement('div');
    d.className = 'atz-commit-detalhe';
    d.innerHTML = '<div class="atz-detalhe-titulo">Publicação no GitHub Pages</div><div class="xml-item-meta">Carregando…</div>';
    bloco.appendChild(d);
    atzCarregarDetalhe(sha, d);
}

// O que o recarregamento forçado busca de novo, sem usar o cache: a página, o css e os arquivos da versão mais nova.
function atzArquivosRecarregar() {
    const lista = ['index.html', 'style.css'];
    try {
        const arqs = (typeof HISTORICO_FASES !== 'undefined' && HISTORICO_FASES[0] && HISTORICO_FASES[0].arquivos) || [];
        arqs.forEach(a => { if (lista.indexOf(a) < 0) lista.push(a); });
    } catch (e) { }
    return lista;
}
// 2.96.18: o sw.js agora guarda o esqueleto do app em cache (nome do cache com a versão; versão nova
// apaga o cache da antiga). Buscar cada arquivo com cache:'reload' passa pela rede no service worker
// e renova o cache, então o recarregamento já abre a versão nova. Sem conexão, não recarrega (não perde nada).
function atzRecarregarForcado() {
    // 2.96.28: recarregamento mais leve (o anterior buscava ~10 arquivos com cache:'reload' e podia derrubar o login no iPhone).
    // Agora: pede ao service worker a versão nova (o nome do cache muda junto com a versão, então os arquivos novos vêm sozinhos),
    // espera ele assumir por no máximo 4 s e recarrega uma vez. Só o index.html é buscado direto da rede. — leandromendonssa
    const fazer = () => {
        const btns = document.querySelectorAll('[data-atz-recarregar]');
        btns.forEach(b => { b.disabled = true; });
        ['atz-recarregar-estado', 'atz-disponivel-estado'].forEach(id => { const e0 = document.getElementById(id); if (e0) e0.textContent = 'Buscando a versão nova…'; });
        const limite = new Promise(res => setTimeout(res, 4000));
        const passoSW = (navigator.serviceWorker && navigator.serviceWorker.getRegistration) ? navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => null) : Promise.resolve();
        Promise.race([passoSW.then(() => fetch('index.html', { cache: 'reload' })).catch(() => null), limite])
            .then(() => new Promise(res => setTimeout(res, 600)))
            .then(() => { location.reload(); });
    };
    if (atzPend) {
        showConfirmModal({ title: 'Recarregar o app agora?', message: 'Você está conferindo um zip. Recarregar descarta essa conferência (o zip não se perde: é só escolher ele de novo).', confirmText: 'Recarregar', onConfirm: fazer });
        return;
    }
    fazer();
}
// 2.96.28: acompanhamento do último commit enviado pela tela, que sobrevive a sair e voltar da tela.
const ATZ_ULT_CHAVE = 'atzUltimoSha', ATZ_ULT_VALIDADE = 30 * 60 * 1000;
let atzUltTimer = null, atzUltSha = '';
function atzGuardarUltimoSha(sha) { try { localStorage.setItem(ATZ_ULT_CHAVE, JSON.stringify({ sha, t: Date.now(), repo: (atzCfg && atzCfg.repo) || '' })); } catch (e) { } }
function atzLerUltimoSha() { try { const o = JSON.parse(localStorage.getItem(ATZ_ULT_CHAVE) || 'null'); return o && o.sha && (Date.now() - o.t) < ATZ_ULT_VALIDADE ? o : null; } catch (e) { return null; } }
function atzRetomarUltimo() {
    const o = atzLerUltimoSha(); if (!o) return;
    const ok = document.getElementById('atz-ok'); if (!ok) return;
    atzUltimoCommit = 'https://github.com/' + (o.repo || atzRepoLista()) + '/commit/' + o.sha;
    document.getElementById('atz-ok-titulo').textContent = '✓ Último envio: ' + o.sha.slice(0, 7);
    document.getElementById('atz-ok-texto').textContent = 'Acompanhe a publicação logo abaixo. Quando aparecer "No ar ✓", toque em Recarregar o app.';
    ok.style.display = 'block'; atzAcompanharUltimo(o.sha);
}
function atzPintarUltimo(run, esperou) {
    const el = document.getElementById('atz-ok-pub'); if (!el) return;
    const r = atzRotuloPublicacao(run);
    el.textContent = r ? 'Publicação: ' + r.texto : (esperou ? 'Publicação: o GitHub ainda não começou…' : 'Publicação: consultando o GitHub…');
    el.className = 'atz-pub ' + (r ? r.classe : 'atz-pub-andamento');
}
function atzAcompanharUltimo(sha) {
    if (atzUltTimer) { clearTimeout(atzUltTimer); atzUltTimer = null; }
    atzUltSha = sha; let n = 0;
    const volta = () => {
        if (atzUltSha !== sha) return;
        atzGhPublico('/actions/runs?per_page=20&branch=' + encodeURIComponent((atzCfg && atzCfg.branch) || 'main')).then(d => {
            const runs = (d && d.workflow_runs) || [];
            const run = runs.find(r => r && r.head_sha === sha) || null;
            atzPintarUltimo(run, n > 0);
            if (run) { atzRunsPorSha[sha] = run; atzAtualizarLinhasPublicacao(); }
            if (!run || atzRunEmAndamento(run)) { if (++n < 90) atzUltTimer = setTimeout(volta, 8000); }
        }).catch(() => { if (++n < 90) atzUltTimer = setTimeout(volta, 12000); });
    };
    atzPintarUltimo(null, false); volta();
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/73-atualizar-zip.js'] = '2.96.93';
