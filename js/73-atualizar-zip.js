/* 73-atualizar-zip.js — Token do GitHub para a página atualizar.html (2.93.1)
   O token fica no Firestore, na coleção segredosMestre (documento githubAtualizacao), lida só pela conta mestre
   (regra do Firebase abaixo). Nunca vai para o código nem para o repositório. leandromendonssa */
const ATZ_REGRA = "match /segredosMestre/{doc} {\n  allow read, write: if request.auth != null\n    && request.auth.token.email.lower() in [\n      'aseleandro@gmail.com',\n      'leandromendoncadesign@gmail.com'\n    ];\n}";
const atzDocRef = () => firestore.collection('segredosMestre').doc('githubAtualizacao');

function atzMestre() { try { return typeof isContaAdmin === 'function' && isContaAdmin(auth.currentUser); } catch (e) { return false; } }
function atzMsg(t) { const e = document.getElementById('atz-msg'); if (e) e.textContent = t || ''; }

function atzRender() {
    const r = document.getElementById('atz-regra'); if (r) r.value = ATZ_REGRA;
    const est = document.getElementById('atz-estado'); if (!est) return;
    atzMsg('');
    if (!atzMestre()) { est.textContent = 'Só a conta mestre usa esta função.'; return; }
    est.textContent = 'Conferindo o token guardado…';
    atzDocRef().get().then(d => {
        if (d.exists && d.data().token) {
            const x = d.data();
            est.innerHTML = '✓ Token guardado' + (x.atualizadoEm ? ' em ' + new Date(x.atualizadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '. Repositório: <b>' + (x.repo || '') + '</b>. O token em si não é mostrado.';
            const rp = document.getElementById('atz-repo'); if (rp && x.repo) rp.value = x.repo;
            const br = document.getElementById('atz-branch'); if (br && x.branch) br.value = x.branch;
        } else est.textContent = 'Nenhum token guardado ainda.';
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
        atzDocRef().delete().then(() => { toast('✓ Token apagado.'); atzRender(); }).catch(e => { console.error(e); toast('✕ Não consegui apagar.'); });
    } });
}

function atzAbrirPagina() { window.open('atualizar.html', '_blank'); }

function atzCopiarRegra() {
    const t = ATZ_REGRA;
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('✓ Regra copiada.')).catch(() => {
        const r = document.getElementById('atz-regra'); if (r) { r.select(); try { document.execCommand('copy'); toast('✓ Regra copiada.'); } catch (e) { toast('Selecione o texto e copie.'); } }
    });
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/73-atualizar-zip.js'] = '2.93.1';
