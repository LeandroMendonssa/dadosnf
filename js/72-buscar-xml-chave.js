// 72-buscar-xml-chave.js — Buscar XML pela chave de acesso (2.91.0; 2.91.1: virou um bloco dentro da Entrada de NF)
// Bloco novo: digita ou lê o código de barras do DANFE, valida e decodifica a chave de 44 dígitos,
// abre a busca gratuita no site Meu Danfe e importa o XML baixado na Entrada de NF.
// O celular também serve de leitor: a chave lida vai para o computador em tempo real pelo Firestore,
// como as anotações (sem parear, sem QR). Nada aqui usa certificado digital nem API paga: a busca
// é só no site gratuito, com a verificação "sou humano" dele.
// leandromendonssa

// UF por código da chave (posições 1-2)
const CHAVE_UF = { '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF' };

function validarChaveAcesso(chave) {
    const limpa = String(chave || '').replace(/[\s\-\.]/g, '');
    if (limpa.length !== 44) return { ok: false, erro: 'A chave precisa ter 44 caracteres (agora tem ' + limpa.length + ').' };
    if (!/^[0-9A-Za-z]{44}$/.test(limpa)) return { ok: false, erro: 'A chave só pode ter letras e números.' };
    // CNPJ alfanumérico: as posições 7 a 18 da chave podem ter letras. Nesse caso o dígito
    // verificador não se aplica (a regra do módulo 11 é só para chave toda numérica).
    if (/[A-Za-z]/.test(limpa.slice(6, 18))) return { ok: true, chave: limpa, semDv: true };
    if (!/^\d{44}$/.test(limpa)) return { ok: false, erro: 'A chave precisa ter só números.' };
    let soma = 0, peso = 2;
    for (let i = 42; i >= 0; i--) { soma += parseInt(limpa[i], 10) * peso; peso = peso === 9 ? 2 : peso + 1; }
    const resto = soma % 11, dv = resto < 2 ? 0 : 11 - resto;
    if (dv !== parseInt(limpa[43], 10)) return { ok: false, erro: 'Dígito verificador inválido. Confira os 44 números.' };
    return { ok: true, chave: limpa };
}

function decodificarChave(chave) {
    const c = String(chave || '');
    const cnpj = c.slice(6, 20);
    const numRaw = c.slice(25, 34);
    const nNum = parseInt(numRaw, 10);
    const anoMes = c.slice(2, 6);
    let cnpjFormatado = cnpj;
    try {
        if (/^\d{14}$/.test(cnpj)) cnpjFormatado = typeof formatarCnpjExibicao === 'function' ? formatarCnpjExibicao(cnpj) : cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    } catch (e) { cnpjFormatado = cnpj; }
    return {
        cUF: c.slice(0, 2),
        uf: CHAVE_UF[c.slice(0, 2)] || ('UF ' + c.slice(0, 2)),
        anoMes: anoMes,
        emissao: anoMes.slice(2, 4) + '/20' + anoMes.slice(0, 2),
        cnpjEmit: cnpj,
        cnpjFormatado: cnpjFormatado,
        modelo: c.slice(20, 22),
        serie: c.slice(22, 25),
        numero: isNaN(nNum) ? numRaw : String(nNum),
        numeroRaw: numRaw,
        tpEmis: c.slice(34, 35),
        cNF: c.slice(35, 43),
        dv: c.slice(43, 44)
    };
}

function atualizarDecodificado() {
    const el = document.getElementById('busca-xml-chave');
    const box = document.getElementById('busca-xml-decodificado');
    if (!el || !box) return;
    const v = validarChaveAcesso(el.value);
    if (!v.ok) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const d = decodificarChave(v.chave);
    box.innerHTML = 'NF <b>' + escRel(d.numero) + '</b> · série ' + escRel(d.serie) + ' · ' + escRel(d.uf) + ' · ' + escRel(d.emissao) + ' · CNPJ ' + escRel(d.cnpjFormatado) + (v.semDv ? ' · (chave com CNPJ alfanumérico: dígito não conferido)' : '');
    box.style.display = '';
}

function aoDigitarChaveBusca() { atualizarDecodificado(); }

function preencherChaveBusca(chave) {
    const el = document.getElementById('busca-xml-chave');
    if (!el) return;
    const v = validarChaveAcesso(chave);
    el.value = v.chave || String(chave || '').replace(/[\s\-\.]/g, '');
    atualizarDecodificado();
    if (!v.ok) toast('✕ ' + v.erro);
}

function iniciarLeituraCodigo() {
    try { if (typeof montarOuMostrarEquipamentos === 'function') montarOuMostrarEquipamentos(); } catch (e) { }
    const eqp = window.EQP;
    if (!eqp || typeof eqp.scan !== 'function') { toast('✕ O leitor não está disponível agora. Digite a chave.'); return; }
    eqp.scan(function (valor) {
        if (!valor) return;
        preencherChaveBusca(valor);
        enviarChaveParaComputador(valor);
    });
}

function iniciarLeituraFoto() {
    try { if (typeof montarOuMostrarEquipamentos === 'function') montarOuMostrarEquipamentos(); } catch (e) { }
    const eqp = window.EQP, input = document.getElementById('busca-xml-foto-input');
    if (!eqp || typeof eqp.lerFoto !== 'function' || !input) { toast('✕ Não dá para ler foto agora. Digite a chave.'); return; }
    input.value = '';
    input.click();
}

function aoEscolherFotoChave(input) {
    const f = input && input.files && input.files[0];
    if (!f) return;
    toast('Lendo a foto…');
    window.EQP.lerFoto(f, function (valor) {
        if (!valor) { toast('✕ Não consegui ler o código nessa foto. Tente outra, mais perto e com boa luz.'); return; }
        preencherChaveBusca(valor);
        enviarChaveParaComputador(valor);
    });
}

function pesquisarNoMeuDanfe() {
    const campo = document.getElementById('busca-xml-chave');
    const v = validarChaveAcesso(campo ? campo.value : '');
    if (!v.ok) { toast('✕ ' + v.erro); return; }
    const chave = v.chave;
    const copia = document.getElementById('busca-xml-chave-copia');
    if (copia) copia.value = chave;
    const bloco = document.getElementById('busca-xml-copia');
    if (bloco) bloco.style.display = '';
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(chave).then(function () { toast('✓ Chave copiada. Abrindo o Meu Danfe…'); }, function () { toast('Toque na chave abaixo para copiar.'); });
        }
    } catch (e) { }
    window.open('https://meudanfe.com.br', '_blank');
}

function importarXmlBaixado() {
    const input = document.getElementById('xml-file-input');
    if (!input) { toast('✕ Não achei o campo de importar XML.'); return; }
    input.click();
}

function enviarChaveParaComputador(chave) {
    const campo = document.getElementById('busca-xml-chave');
    const v = validarChaveAcesso(typeof chave === 'string' && chave ? chave : (campo ? campo.value : ''));
    if (!v.ok) { toast('✕ ' + v.erro); return; }
    try {
        // 2.91.1: um único documento (config/leiturasChave); arrayUnion não duplica nem apaga o que outro aparelho enviou
        leiturasChaveDocRef.set({ lista: firebase.firestore.FieldValue.arrayUnion({ chave: v.chave, criadoEm: new Date().toISOString() }) }, { merge: true })
            .then(function () { toast('✓ Chave enviada. Ela aparece no computador em instantes.'); })
            .catch(function (e) { console.error('Erro ao enviar chave:', e); toast('✕ Não consegui enviar a chave.'); });
    } catch (e) { console.error('Erro ao enviar chave:', e); toast('✕ Não consegui enviar a chave.'); }
}

function usarLeituraChave(chave) {
    try {
        const d = (typeof listaLeiturasChave !== 'undefined' ? listaLeiturasChave : []).find(x => x && x.chave === chave);
        if (!d) return;
        preencherChaveBusca(d.chave);
        const resto = listaLeiturasChave.filter(x => x.chave !== chave);
        leiturasChaveDocRef.set({ lista: resto }).catch(function (e) { console.error('Erro ao limpar chave usada:', e); });
    } catch (e) { console.error('Erro ao usar chave recebida:', e); }
}

function renderLeiturasChaveRecebidas() {
    const lista = document.getElementById('busca-xml-recebidas');
    const card = document.getElementById('busca-xml-recebidas-card');
    if (!lista) return;
    const docs = typeof listaLeiturasChave !== 'undefined' ? listaLeiturasChave : [];
    if (!docs.length) { if (card) card.style.display = 'none'; lista.innerHTML = ''; return; }
    if (card) card.style.display = '';
    lista.innerHTML = docs.map(function (d) {
        let quando = '';
        try { quando = new Date(d.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { quando = ''; }
        const dec = decodificarChave(d.chave || '');
        return '<div class="xml-item"><div class="xml-item-meta">NF ' + escRel(dec.numero) + ' · ' + escRel(dec.uf) + ' · ' + escRel(dec.emissao) + (quando ? ' · ' + escRel(quando) : '') + '</div>' +   // 2.91.1: faltava o "+" aqui e o botão nunca aparecia
            '<div class="xml-item-meta" style="word-break:break-all">' + escRel(d.chave || '') + '</div>' +
            '<div class="xml-item-acao"><button type="button" class="central-status-toggle" onclick="usarLeituraChave(\'' + String(d.chave).replace(/[^0-9]/g, '') + '\')">Usar esta chave</button></div></div>';
    }).join('');
}

function prepararBuscaXml() {
    try { if (typeof assinarDados === 'function') assinarDados('leiturasChave'); } catch (e) { }
    renderLeiturasChaveRecebidas();
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/72-buscar-xml-chave.js'] = '2.96.7';
