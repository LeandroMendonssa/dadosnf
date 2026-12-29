/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/59-historico-smartcompras.js'] = '2.96.28';
// 2.57.0: histórico de alterações do SmartCompras.
// Um marcador (bookmarklet) é tocado na página "Histórico de Pedidos" do SmartCompras, já logado.
// Ele manda o texto do diálogo para o app pelo endereço (#smartHist=...). O app lê, organiza e salva por pedido.
// Pelo mesmo caminho, #smartHistVer=<pedido> abre o histórico salvo desse pedido.

const SMART_HIST_MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const SMART_HIST_MES_NOME = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function smartHistEsc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Lê o texto copiado do diálogo "Histórico de Pedidos". Cada bloco tem data, hora e tipo, e pode ter várias alterações.
// Em QUANTIDADE o nome do produto vem ANTES do "De ... para ...". Em PRAZO DE PAGAMENTO o nome do fornecedor vem DEPOIS.
function smartHistParsear(texto) {
    const linhas = String(texto || '').split(/\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const blocos = [];
    let atual = null;
    let pendente = '';
    for (const l of linhas) {
        if (/^(Alçada de aprovações|Alterações$|Deseja |Cancelar$|Salvar alterações|Fornecedores visitantes|Termos e condições)/i.test(l)) break;
        const mData = l.match(/^(\d{1,2}) ([a-zç]{3})\.?$/i);
        if (mData && SMART_HIST_MESES[mData[2].toLowerCase()]) {
            atual = { dia: +mData[1], mes: SMART_HIST_MESES[mData[2].toLowerCase()], hora: '', tipo: '', usuario: '', mudancas: [] };
            blocos.push(atual);
            pendente = '';
            continue;
        }
        if (!atual) continue;
        if (/^\d{1,2}:\d{2}$/.test(l)) { atual.hora = l; continue; }
        const mTipo = l.match(/^(.+?)\s*ALTERA[ÇC][ÃA]O$/i);
        if (mTipo && !atual.tipo) { atual.tipo = mTipo[1].trim(); continue; }
        // 2.57.5: no computador o tipo vem numa linha (QUANTIDADE) e a palavra ALTERAÇÃO em outra.
        if (/^ALTERA[ÇC][ÃA]O$/i.test(l)) continue;
        if (!atual.tipo && /^[A-ZÇÃÉÍÓÚÊÂÔ ]+$/.test(l)) { atual.tipo = l; continue; }
        if (/^por /i.test(l) && !atual.usuario) { atual.usuario = l.replace(/^por /i, ''); continue; }
        const mDe = l.match(/^De (.+?) para (.+)$/i);
        const ehPrazo = /PRAZO/i.test(atual.tipo);
        const ehPreco = /PRE[ÇC]O/i.test(atual.tipo); // 2.96.1: PREÇO traz o produto antes e o fornecedor depois do "De ... para ..."
        if (mDe) {
            atual.mudancas.push({ nome: ehPrazo ? '' : pendente, de: mDe[1], para: mDe[2] });
            pendente = '';
            continue;
        }
        const mRet = /RETIRAD/i.test(atual.tipo) ? l.match(/^Item retirado da empresa:\s*(.+)$/i) : null; // 2.96.2
        if (mRet) { atual.mudancas.push({ nome: pendente, de: '', para: '', retirado: true, fornecedor: mRet[1].trim() }); pendente = ''; continue; }
        if (ehPreco) {
            const ult = atual.mudancas[atual.mudancas.length - 1];
            if (ult && !ult.fornecedor && !pendente) { ult.fornecedor = l; continue; }
        }
        if (ehPrazo) {
            // Nome do fornecedor logo depois do "De ... para ...".
            const ultima = atual.mudancas[atual.mudancas.length - 1];
            if (ultima && !ultima.nome) ultima.nome = l;
            continue;
        }
        pendente = pendente ? pendente + ' ' + l : l;
    }
    const hoje = new Date();
    // 2.57.2: só alteração de QUANTIDADE interessa à cotação (2.96.1: e PREÇO). Prazo de pagamento e outras são descartadas antes de guardar.
    return blocos.filter(b => /QUANTIDADE|PRE[ÇC]O|RETIRAD/i.test(b.tipo) && b.mudancas.length).map(b => {
        let ano = hoje.getFullYear();
        // Sem o ano na tela: se a data cair mais de um mês à frente de hoje, é do ano anterior (virada de dezembro).
        if (new Date(ano, b.mes - 1, b.dia) > new Date(hoje.getTime() + 31 * 86400000)) ano -= 1;
        const iso = ano + '-' + String(b.mes).padStart(2, '0') + '-' + String(b.dia).padStart(2, '0');
        return { dataIso: iso, dataTexto: b.dia + ' ' + SMART_HIST_MES_NOME[b.mes], hora: b.hora, tipo: b.tipo, usuario: b.usuario, mudancas: b.mudancas };
    }).sort((x, y) => (y.dataIso + y.hora).localeCompare(x.dataIso + x.hora));
}

function smartHistModal(html) {
    let el = document.getElementById('smart-hist-modal');
    if (!el) {
        el = document.createElement('div');
        el.id = 'smart-hist-modal';
        el.className = 'hs-overlay';
        document.body.appendChild(el);
    }
    el.innerHTML = `<div class="hs-caixa">${html}<div class="hs-acoes"><button type="button" class="action-chip" onclick="smartHistFechar()">Fechar</button></div></div>`;
    el.style.display = 'flex';
}
function smartHistFechar() {
    const el = document.getElementById('smart-hist-modal');
    if (el) el.style.display = 'none';
}

function smartHistRenderLista(pedido, entradas, rodape) {
    const blocos = (entradas || []).map(e => `
        <div class="hs-linha">
            <div><b>${smartHistEsc(e.dataTexto)} ${smartHistEsc(e.hora)}</b> · ${smartHistEsc(e.tipo)} · por ${smartHistEsc(e.usuario)}</div>
            ${(e.mudancas || []).map(m => m.retirado ? `<div class="hs-mud">${smartHistEsc(m.nome)}: <b>retirado</b> <i>(${smartHistEsc(m.fornecedor)})</i></div>` : `<div class="hs-mud">${m.nome ? smartHistEsc(m.nome) + ': ' : ''}De <b>${smartHistEsc(m.de)}</b> para <b>${smartHistEsc(m.para)}</b>${m.fornecedor ? ' <i>(' + smartHistEsc(m.fornecedor) + ')</i>' : ''}</div>`).join('')}
        </div>`).join('');
    return `<h3>Histórico do pedido ${smartHistEsc(pedido)}</h3>
        <div class="hs-lista">${blocos || '<div>Nenhuma alteração encontrada.</div>'}</div>
        ${rodape || ''}`;
}

// Recebe o conteúdo do marcador e mostra a conferência antes de salvar.
function smartHistMostrarImportacao(dados) {
    const pedido = String(dados.pedido || '').trim();
    const entradas = smartHistParsear(dados.texto);
    if (!entradas.length) return toast('Não achei alterações nesse texto. Abra o Histórico de Pedidos e toque no marcador de novo.');
    const rodape = `<p class="txt-aux">Ao salvar, o histórico anterior desse pedido é substituído pelo que está na tela.</p>
        <div class="hs-acoes"><button type="button" class="action-chip" onclick="smartHistSalvar('${smartHistEsc(pedido)}')">Salvar histórico do pedido ${smartHistEsc(pedido || '?')}</button></div>`;
    window.__smartHistPendenteEntradas = entradas;
    if (!pedido) {
        return smartHistModal(smartHistRenderLista('(sem número)', entradas, '<p>Não achei o número do pedido nessa página, então não dá para salvar.</p>'));
    }
    smartHistModal(smartHistRenderLista(pedido, entradas, rodape));
}

// 2.87.1: depois de salvar o histórico, as mudanças de QUANTIDADE também são aplicadas na cotação do pedido.
// Segurança: o item é achado pelo nome (nome oficial ou descrição) e a mudança só vale se o "De" bater com a quantidade que a cotação tem agora.
// As mudanças de um mesmo item são aplicadas da mais antiga para a mais nova. Uma leitura e (se mudar algo) uma gravação por pedido.
// leandromendonssa
function smartHistNorm(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function smartHistNum(v) { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; }
async function smartHistAplicarNaCotacao(pedido, entradas) {
    const ref = firestore.collection('cotacoes').doc(String(pedido));
    const doc = await ref.get();
    if (!doc.exists) return { ok: false, motivo: 'sem-cotacao' };
    const itens = (doc.data().itens || []).map(x => ({ ...x }));
    const fornCot = doc.data().fornecedores || [];
    const cronologico = [...entradas].sort((a, b) => (a.dataIso + a.hora).localeCompare(b.dataIso + b.hora));
    const porNome = {}, porPreco = {}, retirados = [];
    cronologico.forEach(e => (e.mudancas || []).forEach(m => { const k = smartHistNorm(m.nome); if (!k) return; if (m.retirado) retirados.push(m); else if (/PRE[ÇC]O/i.test(e.tipo || '')) (porPreco[k] = porPreco[k] || []).push(m); else (porNome[k] = porNome[k] || []).push(m); }));
    const alterados = [], naoAchados = [], mudancasQtd = [];
    Object.keys(porNome).forEach(k => {
        const alvo = itens.filter(it => smartHistNorm(it.nomeOficial) === k || smartHistNorm(it.descricao) === k);
        if (!alvo.length) { naoAchados.push(porNome[k][0].nome); return; }
        alvo.forEach(it => {
            const atual = smartHistNum(it.quantidade); if (atual == null) return;
            let val = atual;
            porNome[k].forEach(m => { const de = smartHistNum(m.de), para = smartHistNum(m.para); if (de != null && para != null && Math.abs(val - de) < 1e-6) val = para; });
            if (Math.abs(val - atual) < 1e-6) return;
            // 2.96.90: o total do item acompanha a quantidade nova. Antes só recalculava quando o preço vinha com ponto (parseFloat("1,85") dava 1 e o total ficava sobre a quantidade antiga).
            const pt = smartHistNumPreco(it.precoTotal);
            if (pt != null && pt > 0 && atual > 0) { const novo = pt * val / atual; it.precoTotal = smartHistFormatarComoOriginal(it.precoTotal, novo); }
            else { const pu = smartHistNumPreco(it.precoUnitario); if (pu != null && pt != null) it.precoTotal = smartHistFormatarComoOriginal(it.precoTotal, val * pu); }
            const qtdAntes = atual;
            it.quantidade = typeof it.quantidade === 'string' ? String(val).replace('.', ',') : val;
            alterados.push(it.nomeOficial || it.descricao || it.codProduto);
            mudancasQtd.push({ cod: it.codProduto, nomes: [it.nomeOficial, it.descricao].filter(Boolean), de: qtdAntes, para: val });
        });
    });
    // 2.96.1: mudanças de PREÇO (o SmartCompras escreve com ponto: R$0.5532). Só vale se o "De" bater com o preço que a cotação tem agora e o fornecedor for o mesmo.
    const precos = [], precoNaoAchado = [];
    let itensRetiradosNovos = null;
    const numPreco = v => { const t = String(v == null ? '' : v).replace(/R\$/gi, '').replace(/\s/g, ''); const n = parseFloat(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) ? n : null; };
    const digitos = c => String(c || '').replace(/\D/g, '');
    Object.keys(porPreco).forEach(k => {
        const alvo = itens.filter(it => smartHistNorm(it.nomeOficial) === k || smartHistNorm(it.descricao) === k);
        if (!alvo.length) { precoNaoAchado.push(porPreco[k][0].nome); return; }
        alvo.forEach(it => {
            const f = fornCot.find(x => digitos(x.cnpj) && digitos(x.cnpj) === digitos(it.cnpjFornecedor));
            const razao = smartHistNorm(f && f.razaoSocial);
            let val = numPreco(it.precoUnitario); if (val == null) return;
            const antes = val;
            porPreco[k].forEach(m => {
                const mf = smartHistNorm(m.fornecedor);
                if (mf && razao && mf.indexOf(razao) < 0 && razao.indexOf(mf) < 0) return;
                const de = numPreco(m.de), para = numPreco(m.para);
                if (de != null && para != null && Math.abs(val - de) < 1e-6) val = para;
            });
            if (Math.abs(val - antes) < 1e-9) return;
            const qtd = smartHistNum(it.quantidade), ptAntes = numPreco(it.precoTotal);
            const virgula = typeof it.precoUnitario === 'string' && it.precoUnitario.indexOf(',') >= 0;
            const fmt = (n, d) => { const t = n.toFixed(d).replace(/0+$/, '').replace(/\.$/, ''); return virgula ? t.replace('.', ',') : t; };
            if (qtd != null && ptAntes != null && Math.abs(ptAntes - qtd * antes) < 0.02) { const novoT = qtd * val; it.precoTotal = typeof it.precoTotal === 'string' ? (virgula ? novoT.toFixed(2).replace('.', ',') : novoT.toFixed(2)) : Number(novoT.toFixed(2)); }
            it.precoUnitario = typeof it.precoUnitario === 'string' ? fmt(val, 6) : val;
            precos.push((it.nomeOficial || it.descricao || it.codProduto) + (f ? ' (' + f.razaoSocial + ')' : ''));
        });
    });
    // 2.96.2: item retirado de um fornecedor sai da cotação (só a linha daquele fornecedor), para não gerar falso "não veio". A lista fica em itensRetirados, para desfazer.
    const retiradosOk = [], retiradoNaoAchado = [];
    let itensFinal = itens;
    if (retirados.length) {
        const jaRet = doc.data().itensRetirados || [], novosRet = [];
        retirados.forEach(m => {
            const k = smartHistNorm(m.nome), mf = smartHistNorm(m.fornecedor);
            let achou = false;
            itensFinal = itensFinal.filter(it => {
                if (smartHistNorm(it.nomeOficial) !== k && smartHistNorm(it.descricao) !== k) return true;
                const f = fornCot.find(x => digitos(x.cnpj) && digitos(x.cnpj) === digitos(it.cnpjFornecedor));
                const razao = smartHistNorm(f && f.razaoSocial);
                if (!mf || !razao || (mf.indexOf(razao) < 0 && razao.indexOf(mf) < 0)) return true;
                achou = true; novosRet.push({ ...it, retiradoEm: new Date().toISOString(), retiradoDoFornecedor: m.fornecedor }); return false;
            });
            (achou ? retiradosOk : retiradoNaoAchado).push(m.nome);
        });
        if (novosRet.length) itensRetiradosNovos = jaRet.concat(novosRet);
    }
    if (alterados.length || precos.length || retiradosOk.length) await ref.set({ itens: itensFinal, ...(itensRetiradosNovos ? { itensRetirados: itensRetiradosNovos } : {}), ...(alterados.length ? { quantidadesAtualizadasEm: new Date().toISOString() } : {}), ...(precos.length ? { precosAtualizadosEm: new Date().toISOString() } : {}), atualizadoEm: new Date().toISOString() }, { merge: true });
    let ocorr = null;
    if (mudancasQtd.length) { try { ocorr = await smartHistReconferirOcorrencias(pedido, mudancasQtd); } catch (e) { console.error('Reconferir ocorrências:', e); } }
    return { ok: true, alterados, naoAchados, precos, precoNaoAchado, retiradosOk, retiradoNaoAchado, ocorr };
}

// 2.96.90: preço/total em formato brasileiro ("1.234,56", "1,85") ou com ponto decimal ("0.5532"); devolve número ou null.
function smartHistNumPreco(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const t = String(v == null ? '' : v).replace(/R\$/gi, '').replace(/\s/g, '');
    if (!t) return null;
    const n = parseFloat(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t);
    return Number.isFinite(n) ? n : null;
}
// Grava o número novo no mesmo formato do valor antigo (texto com vírgula, texto com ponto ou número), sempre com 2 casas.
function smartHistFormatarComoOriginal(original, n) {
    const x = Number(n.toFixed(2));
    if (typeof original === 'number') return x;
    const t = x.toFixed(2);
    return String(original).indexOf(',') >= 0 ? t.replace('.', ',') : t;
}
// 2.96.90: depois que a quantidade de itens da cotação muda (favorito do histórico OU reimportação do XML), reconfere as ocorrências do pedido.
// mudancas = [{ cod, nomes:[...], de, para }]. Só mexe em ocorrência de quantidade/não faturado AINDA PENDENTE cujo "cotado" era exatamente o valor antigo.
//  - cotado novo = faturado: a ocorrência vira "Resolvida" (fica no histórico dela), sem apagar nada; se houver observação escrita por você, não resolve: só registra o aviso.
//  - continua faltando (ou sobrando): refaz só o número "cotado" e registra no histórico.
// Resolvida/encerrada por você, ou de outro tipo, não é tocada. Uma consulta às anotações do pedido, só quando alguma quantidade mudou. leandromendonssa
async function smartHistReconferirOcorrencias(pedido, mudancas, db) {
    const res = { resolvidas: 0, atualizadas: 0, avisos: 0 };
    if (!pedido || !mudancas || !mudancas.length) return res;
    const snap = await (db || firestore).collection('anotacoesTexto').where('pedido', '==', String(pedido)).get();
    const hoje = new Date().toLocaleDateString('en-CA');
    const fmt = n => String(n).replace('.', ',');
    for (const docN of snap.docs) {
        const nota = docN.data() || {};
        const ocorrencias = JSON.parse(JSON.stringify(nota.ocorrencias || []));
        let conteudo = nota.conteudo || '', mudou = false;
        ocorrencias.forEach(oc => (oc.divergencias || []).forEach(d => {
            if (d.tipo !== 'quantidade_diferente' && d.tipo !== 'nao_faturado') return;
            if ((d.status || 'pendente') !== 'pendente') return;
            const mats = (Array.isArray(d.materiais) && d.materiais.length) ? d.materiais : [d];
            const resumo = [];
            let alterou = false, faltaAcabou = false, restamAbertos = false;
            mats.forEach(mt => {
                const c = mt.campos || (mt.campos = {});
                if (mt.resolvidoPorNf || mt.resolvidoPorAtualizacao) return;
                const chave = d.tipo === 'nao_faturado' ? 'quantidade' : 'quantidadeCotada';
                const antigo = smartHistNum(c[chave]);
                if (antigo == null) { restamAbertos = true; return; }
                const k = smartHistNorm(c.produto);
                const m = mudancas.find(x => Math.abs(x.de - antigo) < 1e-6 && ((c.ref || c.codProduto) && String(c.ref || c.codProduto) === String(x.cod) || (k && x.nomes.some(n => { const nn = smartHistNorm(n); return nn && (nn === k || nn.indexOf(k) >= 0 || k.indexOf(nn) >= 0); }))));
                if (!m) { restamAbertos = true; return; }
                const fat = d.tipo === 'quantidade_diferente' ? smartHistNum(c.quantidadeFaturada) : null;
                c[chave] = typeof c[chave] === 'number' ? m.para : fmt(m.para);
                alterou = true;
                resumo.push((c.produto || 'item') + ': cotado ' + fmt(m.de) + ' → ' + fmt(m.para));
                if (fat != null && Math.abs(fat - m.para) < 1e-6) { mt.resolvidoPorAtualizacao = true; faltaAcabou = true; } else restamAbertos = true;
                // a frase já gerada no texto da anotação, só quando está exatamente como o app a escreve
                const nome = String(c.produto || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                if (nome && conteudo) { const re = new RegExp('(' + nome + '[^<]{0,6}: cotado )' + String(m.de).replace('.', ',') + '(?!\\d|,\\d)', 'g'); const novo = conteudo.replace(re, '$1' + fmt(m.para)); if (novo !== conteudo) conteudo = novo; }
            });
            if (!alterou) return;
            d.historico = d.historico || [];
            mudou = true;
            if (faltaAcabou && !restamAbertos) {
                if ((d.observacao || '').trim()) { d.historico.push({ tipo: 'atualizacao', data: hoje, observacao: 'Cotação atualizada (' + resumo.join('; ') + ') e a falta deixou de existir. Há observação sua: confira e resolva.' }); res.avisos++; }
                else { d.status = 'resolvida'; d.historico.push({ tipo: 'resolucao', data: hoje, observacao: 'Cotação atualizada (' + resumo.join('; ') + '): passou a bater com o faturado' }); res.resolvidas++; }
            } else { d.historico.push({ tipo: 'atualizacao', data: hoje, observacao: 'Cotação atualizada (' + resumo.join('; ') + ')' }); res.atualizadas++; }
        }));
        if (mudou) await docN.ref.update({ ocorrencias, ...(conteudo !== (nota.conteudo || '') ? { conteudo } : {}), atualizadoEm: new Date().toISOString() });
    }
    return res;
}

async function smartHistSalvar(pedido) {
    const entradas = window.__smartHistPendenteEntradas || [];
    if (!pedido || !entradas.length) return toast('Nada para salvar.');
    // 2.57.6: na página de importação (popup), o Firebase só é carregado aqui, na hora de gravar.
    if (window.SMART_HIST_NEUTRO && !(await smartHistPreparaSalvar())) return;
    try {
        await firestore.collection('historicoSmartCompras').doc(String(pedido)).set({
            pedido: String(pedido),
            entradas: entradas,
            atualizadoEm: new Date().toISOString(),
            atualizadoPor: (firebase.auth().currentUser && firebase.auth().currentUser.email) || ''
        });
        window.__smartHistPendenteEntradas = null;
        let msg = '✓ Histórico do pedido ' + pedido + ' salvo.';
        try {
            const r = await smartHistAplicarNaCotacao(pedido, entradas);
            if (r.ok) msg += r.alterados.length ? ' Quantidade atualizada na cotação em ' + r.alterados.length + ' item(ns).' : ' Cotação já estava com as quantidades certas.';
            if (r.ok && r.ocorr && (r.ocorr.resolvidas || r.ocorr.atualizadas || r.ocorr.avisos)) msg += ' Ocorrências: ' + [r.ocorr.resolvidas ? r.ocorr.resolvidas + ' resolvida(s)' : '', r.ocorr.atualizadas ? r.ocorr.atualizadas + ' atualizada(s)' : '', r.ocorr.avisos ? r.ocorr.avisos + ' com observação sua para conferir' : ''].filter(Boolean).join(', ') + '.';
            if (r.ok && r.precos && r.precos.length) msg += ' Preço atualizado em ' + r.precos.length + ' item(ns).';
            if (r.ok && r.retiradosOk && r.retiradosOk.length) msg += ' Retirado da cotação: ' + r.retiradosOk.slice(0, 2).join('; ') + (r.retiradosOk.length > 2 ? '…' : '') + '.';
            if (r.ok && r.precoNaoAchado && r.precoNaoAchado.length) msg += ' Preço: não achei na cotação ' + r.precoNaoAchado.slice(0, 2).join('; ') + '.';
            if (r.ok && r.naoAchados.length) msg += ' Não achei na cotação: ' + r.naoAchados.slice(0, 3).join('; ') + (r.naoAchados.length > 3 ? '…' : '') + '.';
            if (!r.ok) msg += ' Esse pedido ainda não tem cotação no app.';
        } catch (e2) { console.error('Histórico SmartCompras: erro ao atualizar a cotação', e2); msg += ' Mas não consegui atualizar a cotação.'; }
        toast(msg);
        smartHistFechar();
        // Na janela aberta pelo favorito, fecha sozinha depois de salvar.
        if (window.SMART_HIST_NEUTRO) setTimeout(() => { window.close(); toast('Pode fechar esta janela.'); }, 4000);
    } catch (e) {
        console.error('Erro ao salvar histórico SmartCompras:', e);
        toast('✕ Não consegui salvar. Confira o acesso e as regras do Firestore.');
    }
}

async function smartHistAbrirSalvo(pedido) {
    try {
        const d = await firestore.collection('historicoSmartCompras').doc(String(pedido)).get();
        if (!d.exists) return toast('Ainda não há histórico salvo do pedido ' + pedido + '.');
        const dados = d.data() || {};
        smartHistModal(smartHistRenderLista(pedido, dados.entradas, `<p class="txt-aux">Salvo em ${smartHistEsc((dados.atualizadoEm || '').slice(0, 10))} por ${smartHistEsc(dados.atualizadoPor || '')}.</p>`));
    } catch (e) {
        console.error('Erro ao abrir histórico SmartCompras:', e);
        toast('✕ Não consegui abrir o histórico salvo.');
    }
}

// Guarda o que veio pelo endereço antes do login, porque o login pode recarregar a página.
(function smartHistReceberHash() {
    const h = location.hash || '';
    if (h.indexOf('#smartHist=') === 0) {
        try { sessionStorage.setItem('smartHistPendente', decodeURIComponent(escape(atob(h.slice(11))))); }
        catch (e) { console.error('Histórico SmartCompras: link inválido', e); }
        history.replaceState(null, '', location.pathname + location.search);
    } else if (h.indexOf('#smartHistVer=') === 0) {
        try { sessionStorage.setItem('smartHistVer', h.slice(14)); } catch (e) { }
        history.replaceState(null, '', location.pathname + location.search);
    }
})();

function smartHistProcessarPendentes() {
    let pend = null, ver = null;
    try {
        pend = sessionStorage.getItem('smartHistPendente'); sessionStorage.removeItem('smartHistPendente');
        ver = sessionStorage.getItem('smartHistVer'); sessionStorage.removeItem('smartHistVer');
    } catch (e) { }
    if (pend) { try { smartHistMostrarImportacao(JSON.parse(pend)); } catch (e) { toast('✕ Não consegui ler o histórico recebido.'); } }
    if (ver) smartHistAbrirSalvo(ver);
}

// Só processa depois do login, quando o Firestore já aceita a gravação.
if (!window.SMART_HIST_NEUTRO) {
    firebase.auth().onAuthStateChanged(u => {
        if (u) setTimeout(smartHistProcessarPendentes, 1500);
    });
}

// 2.57.6: favorito que abre a página de importação numa janela só (nome fixo), reaproveitada a cada uso.
// Esta função é transformada em texto e colocada no link da tela Ajustes → SmartCompras, para arrastar para a barra de favoritos.
// 2.57.8: dentro da função não pode haver comentário de linha (//), porque o texto é colapsado numa linha só.
// 2.57.8: a janela abre centralizada sobre a janela do navegador (ver as variáveis x e y abaixo).
// 2.97.0: tamanho adaptado à tela (até 560x720) e travado nas bordas, idêntico ao dos finalizados (js/60); essa parte voltou depois de ter sido perdida na 2.96.0. leandromendonssa
function smartHistBookmarklet() {
    var T = function (d) { return d.innerText || d.textContent || ''; };
    var els = [].slice.call(document.querySelectorAll('div')).filter(function (d) { var x = T(d); return /Histórico de Pedidos/.test(x) && /ALTERA[ÇC][ÃA]O/.test(x); });
    if (!els.length) { alert('Abra o Histórico de Pedidos antes de tocar aqui.'); return; }
    els.sort(function (a, b) { return T(a).length - T(b).length; });
    var t = T(els[0]);
    var m = (document.body.innerText || document.body.textContent || '').match(/N[º°]\s*Pedido\s*(\d+)/i);
    var json = JSON.stringify({ pedido: m ? m[1] : '', texto: t });
    var b = btoa(unescape(encodeURIComponent(json)));
    var url = 'https://leandromendonssa.github.io/dadosnf/importar.html#smartHist=' + b;
    var aw = (window.screen && window.screen.availWidth) || 560, ah = (window.screen && window.screen.availHeight) || 720;
    var W = Math.min(560, Math.max(320, Math.floor(aw * 0.92))), H = Math.min(720, Math.max(420, Math.floor(ah * 0.90)));
    var x = Math.max(0, (window.screenX || 0) + Math.max(0, ((window.outerWidth || W) - W) / 2));
    var y = Math.max(0, (window.screenY || 0) + Math.max(0, ((window.outerHeight || H) - H) / 2));
    if (x + W > aw) x = Math.max(0, aw - W); if (y + H > ah) y = Math.max(0, ah - H);
    var w = window.open(url, 'dadosnfImportar', 'width=' + W + ',height=' + H + ',left=' + Math.round(x) + ',top=' + Math.round(y));
    if (!w) alert('O navegador bloqueou a janela. Permita pop-ups para este site.');
}
// 2.57.7: versão para iPhone (e celular em geral). Não dá para arrastar; o código é copiado e colado no endereço de um favorito.
// Esta versão abre o app inteiro, como o favorito que já funcionava no iPhone.
function smartHistBookmarkletCelular() {
    var T = function (d) { return d.innerText || d.textContent || ''; };
    var els = [].slice.call(document.querySelectorAll('div')).filter(function (d) { var x = T(d); return /Histórico de Pedidos/.test(x) && /ALTERA[ÇC][ÃA]O/.test(x); });
    if (!els.length) { alert('Abra o Histórico de Pedidos antes de tocar aqui.'); return; }
    els.sort(function (a, b) { return T(a).length - T(b).length; });
    var t = T(els[0]);
    var m = (document.body.innerText || document.body.textContent || '').match(/N[º°]\s*Pedido\s*(\d+)/i);
    var json = JSON.stringify({ pedido: m ? m[1] : '', texto: t });
    var b = btoa(unescape(encodeURIComponent(json)));
    location.href = 'https://leandromendonssa.github.io/dadosnf/#smartHist=' + b;
}
function smartHistCodigo(fn) { return 'javascript:(' + fn.toString().replace(/\s*\n\s*/g, ' ') + ')();'; }
function smartHistCopiarFavoritoCelular() {
    var campo = document.getElementById('smart-favorito-celular');
    if (!campo) return;
    campo.focus(); campo.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(function () { toast('✓ Código copiado.'); }).catch(function () { toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.'); });
    } else {
        toast(ok ? '✓ Código copiado.' : 'Toque no campo, selecione tudo e copie.');
    }
}
(function smartHistPreparaFavorito() {
    var a = document.getElementById('smart-favorito-link');
    if (a) a.setAttribute('href', smartHistCodigo(smartHistBookmarklet));
    var c = document.getElementById('smart-favorito-celular');
    if (c) c.value = smartHistCodigo(smartHistBookmarkletCelular);
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/59-historico-smartcompras.js'] = '2.96.90';
