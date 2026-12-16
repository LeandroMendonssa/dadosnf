// 47-resumo-pendencias.js — Resumo de pendências de entrega dos fornecedores, por pedido (2.24.3)
// Parte do script do app. Arquivo comum, carregado pelo index.html; compartilha funções e variáveis globais com os demais.
// ===================================================================
// Para um ou vários pedidos, monta o texto no formato usado na auditoria:
//   Quinta-feira, 05 de novembro de 2026.
//   RESUMO DE PENDÊNCIAS DE ENTREGA DOS FORNECEDORES
//   PEDIDO 1748
//   NÃO ENTREGARAM:        (fornecedores que ainda não entregaram nada, um por linha, pelo apelido)
//   PENDÊNCIAS:            (fornecedores que entregaram, mas deixaram produto não faturado ainda não relatado)
//   FORNECEDOR - N.F. 123
//   PRODUTO, quantidade 10, não foi faturado.
// O texto fica num campo EDITÁVEL: PDF, Word e TXT saem do que estiver nele (observações digitadas à mão incluídas).
// Só lê o que o app já calcula. Nada é gravado, exceto a assinatura (Personalização > Assinatura dos relatórios).
// ===================================================================
let resumoPendPedidos = [], resumoPendTexto = '';
const NOTA_RESUMO_PADRAO = 'Desconsiderar pendências já resolvidas ou sinalizadas.';
const RS_AZUL = '#1f3a5f', RS_TEAL = '#1a8a8f';

function pedidosDoTextoResumo(txt) { return [...new Set(String(txt || '').split(/[^0-9]+/).filter(x => x.length >= 3))]; }
const maiusculoResumo = s => String(s || '').toUpperCase();
const itemLinhaResumo = (nome, qtd, resto) => `${maiusculoResumo(nome)}${qtd !== undefined && qtd !== null && qtd !== '' && qtd !== '—' ? ', quantidade ' + qtd : ''}, ${resto}`;
function dataExtensoResumo() { const s = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1) + '.'; }

// ---------- dados ----------
// 2.37.0: os pedidos entram SOZINHOS (mesmo critério e janela da tela inicial: fornecedor que ainda não entregou ou que entregou e deixou pendência).
// Cada linha leva o seu tipo: 'nf' (produto não faturado), 'div' (outra divergência de auditoria) e 'obs' (observação da ocorrência).
// Só entram ocorrências de auditoria ainda "geradas, não relatadas" (resolvida/relatada = já sinalizada). Anotações de texto livre NÃO são usadas.
// { pedido, nao:[nomes], forn:[{ nome, linhas:[{k,t,nf}] }] } ou null
// 2.76.0: 'rel' = incluir também as divergências já relatadas (e ainda não resolvidas); 'av' = pendências avulsas (NF pendente / cotação pendente), sem pedido
// 2.96.42: pendência relatada e não resolvida (rel) e a observação da ocorrência (obs) saem por padrão; 'prod' = incluir os produtos pendentes dos fornecedores que não entregaram (igual ao relatório de Fornecedores a chegar)
const RP_TIPOS = ['nao', 'nf', 'div', 'obs', 'av', 'rel', 'prod'], RP_PADRAO = { nao: true, nf: true, div: false, obs: true, av: true, rel: true, prod: false };
// Observação da ocorrência: a que foi escrita na divergência e a última observação de status (ex.: "Vai ser faturado na próxima nota")
function obsDaDivergencia(d) {
    const o = [], a = String((d && d.observacao) || '').trim(); if (a) o.push(a);
    const h = ((d && d.historico) || []).slice().reverse().find(x => x.tipo !== 'identificacao' && x.tipo !== 'relato' && String(x.observacao || '').trim());
    if (h && !o.includes(String(h.observacao).trim())) o.push(String(h.observacao).trim());
    return o;
}
function dadosResumoPendenciasPedido(pedido) {
    const d = dadosRelatorioCotacao(pedido); if (!d) return null;
    const cot = listaCotacoes.find(c => String(c.pedido) === String(pedido)) || {};
    const comp = compararFontesPedido(cot.pedido);
    const nota = (typeof listaAnotacoes !== 'undefined' ? listaAnotacoes : []).find(a => String(a.pedido) === String(cot.pedido) && Array.isArray(a.ocorrencias));
    const r = { pedido: String(pedido), origem: (cot.origem || '').trim(), nao: [], forn: [] };
    d.fornecedores.forEach(f => {
        const nome = maiusculoResumo((() => { try { return nomeExibicaoFornecedor(f.nome, f.cnpj) || f.nome; } catch (e) { return f.nome; } })()), ch = normalizarCnpj(f.cnpj);
        if (f.status.chave === 'cancelada') return;
        const linhas = [], visto = new Set();
        const add = (k, t, nf, rel) => { const c = maiusculoResumo(t).replace(/\s+/g, ' ').trim(); if (c && !visto.has(c)) { visto.add(c); linhas.push({ k, t, nf: nf ? String(nf) : '', rel: !!rel }); } };
        // (a) detectado pelo app e ainda sem auditoria
        comp.filter(x => normalizarCnpj(x.cnpjFornecedor) === ch && x.estado === 'detectada' && x.soNaoChegou).forEach(x => {
            const dv = (x.divergencias || []).find(v => v.tipo === 'nao_faturado') || {};
            const it = (cot.itens || []).find(i => i.codProduto === x.codProduto) || {};
            const qtd = dv.quantidadeCotada !== undefined && dv.quantidadeCotada !== '' ? dv.quantidadeCotada : it.quantidade;
            add('nf', itemLinhaResumo(x.nome || it.nomeOficial || it.descricao || x.codProduto, qtd, 'não foi faturado.'));
        });
        // (b) ocorrências de auditoria geradas e ainda não relatadas (é aqui que está o rastro correto: NF, divergência e observação)
        ((nota && nota.ocorrencias) || []).filter(oc => normalizarCnpj(oc.fornecedorCnpj) === ch || (!oc.fornecedorCnpj && oc.fornecedor && maiusculoResumo(oc.fornecedor) === nome)).forEach(oc => {
            let teve = false;
            (oc.divergencias || []).forEach(dv => {
                if ((dv.status || 'pendente') !== 'pendente' || divAvulsa(dv)) return;   // resolvida/encerrada nunca sai; pendência avulsa tem bloco próprio
                const rel = dv.relatado !== false;   // 2.76.0: "relatada" continua pendente: entra com a marca rel e só sai no texto se a caixinha estiver ligada
                let ls = []; try { ls = linhasDeMateriais(dv); } catch (e) { /* tipo antigo */ }
                ls.forEach(t => add(dv.tipo === 'nao_faturado' ? 'nf' : 'div', t, oc.notaFiscal, rel)); if (ls.length) teve = true;
                if (ls.length) obsDaDivergencia(dv).forEach(t => add('obs', 'Obs.: ' + t, oc.notaFiscal, rel));   // 2.96.42: a observação sai junto do item dela
            });
            if (teve && String(oc.observacaoGeral || '').trim()) add('obs', String(oc.observacaoGeral).trim(), oc.notaFiscal);
        });
        if (linhas.length) r.forn.push({ nome, linhas });
        if (!linhas.some(l => !l.rel) && f.status.chave === 'pendente' && !/ERP/i.test(f.status.detalhe || '')) r.nao.push(nome);
    });
    r.nao.sort((a, b) => a.localeCompare(b)); r.forn.sort((a, b) => a.nome.localeCompare(b.nome));
    return r;
}
// todos os pedidos recentes (e os extras digitados) já calculados; as caixinhas só filtram isto depois
function dadosResumoTodos(extras) {
    const out = [], ja = new Set();
    const tenta = (p, forcar) => {
        if (ja.has(String(p))) return; ja.add(String(p));
        let r; try { r = dadosResumoPendenciasPedido(p); } catch (e) { console.error('Resumo de pendências', p, e); r = null; }
        out.push({ pedido: String(p), forcado: !!forcar, achou: !!r, r: r || { pedido: String(p), nao: [], forn: [] } });
    };
    comMemoComparacao(() => {
        (listaCotacoes || []).forEach(c => { tenta(c.pedido, false); });
        (extras || []).forEach(p => tenta(p, true));
    });
    return out.sort((a, b) => (Number(a.pedido) || 0) - (Number(b.pedido) || 0));
}
function filtrarResumoPedido(r, op) {
    // 2.96.42: relatada e não resolvida passa só pela caixa "Já relatadas" (antes dependia de duas caixas); a observação depende só da caixa de observação
    const passa = l => l.k === 'obs' ? (op.obs && (!l.rel || op.rel)) : (l.rel ? op.rel : op[l.k]);
    const forn = r.forn.map(f => ({ nome: f.nome, linhas: f.linhas.filter(passa) })).filter(f => f.linhas.length);
    const comLinhas = new Set(forn.map(f => f.nome));
    const nao = op.nao ? r.nao.filter(n => !comLinhas.has(n)) : [];   // quem já aparece em PENDÊNCIAS não repete em NÃO ENTREGARAM
    return { pedido: r.pedido, origem: r.origem || '', nao, forn };
}
function contagemResumo(todos) {
    const c = { nao: 0, nf: 0, div: 0, obs: 0, av: 0, rel: 0, prod: 0 };
    todos.forEach(x => { c.nao += x.r.nao.length; x.r.forn.forEach(f => f.linhas.forEach(l => { if (l.k === 'obs') c.obs++; else if (l.rel) c.rel++; else c[l.k]++; })); });
    c.av = pendenciasAvulsasResumo().total;
    return c;
}

// 2.76.0: pendências avulsas (NF pendente / cotação pendente) vêm das ocorrências da auditoria SEM depender de pedido/NF.
// Só entram as que ainda estão abertas (relatada ou não): resolvida/encerrada nunca sai. { nf:[{forn,linhas}], cot:[{forn,linhas}], total }
function diasEmAbertoPend(d, oc) {
    const h = (d.historico || []).find(x => x.tipo === 'identificacao'), ini = (h && h.data) || oc.data || oc.criadoEm || '';
    const t = Date.parse(String(ini).length === 10 ? ini + 'T00:00:00' : ini); if (!t) return '';
    const n = Math.max(0, Math.floor((Date.now() - t) / 86400000));
    return n === 0 ? 'aberta hoje' : `aberta há ${n} ${n === 1 ? 'dia' : 'dias'}`;
}
function pendenciasAvulsasResumo() {
    const g = { nf: new Map(), cot: new Map(), dev: new Map() }; let total = 0;
    (typeof listaAnotacoes !== 'undefined' ? listaAnotacoes : []).forEach(a => (a.ocorrencias || []).forEach(oc => (oc.divergencias || []).forEach(d => {
        if (!divAvulsa(d) || (d.status || 'pendente') !== 'pendente') return;
        const forn = maiusculoResumo((() => { try { return nomeExibicaoFornecedor(oc.fornecedor, oc.fornecedorCnpj) || oc.fornecedor; } catch (e) { return oc.fornecedor; } })() || 'FORNECEDOR NÃO IDENTIFICADO');
        const dias = '', mats = materiaisDaDivergencia(d), alvo = d.tipo === 'nf_pendente' ? g.nf : d.tipo === 'devolucao_pendente' ? g.dev : g.cot, obsD = obsDaDivergencia(d);
        const itens = mats.length ? mats : [{}];
        itens.forEach(m => {
            const partes = (d.tipo === 'nf_pendente' || d.tipo === 'devolucao_pendente')
                ? [maiusculoResumo(m.produto || ''), m.quantidade ? 'quantidade ' + m.quantidade : '', d.tipo === 'devolucao_pendente' && String(m.nfRef || '').trim() ? 'N.F. ' + String(m.nfRef).trim() : '']
                : ['N.F. ' + (String(m.nfRef || '').trim() || 'não informada'), maiusculoResumo(m.produto || '')];   // leandromendonssa: sempre mostra qual NF está sem cotação
            const txt = (partes.filter(Boolean).join(d.tipo === 'cotacao_pendente' ? ' — ' : ', ') || (d.tipo === 'nf_pendente' ? 'NF pendente' : d.tipo === 'devolucao_pendente' ? 'devolução pendente' : 'cotação pendente')) + (dias ? ' — ' + dias : '') + obsD.map(t => '\n   Obs.: ' + t).join('');
            if (!alvo.has(forn)) alvo.set(forn, []); alvo.get(forn).push(txt); total++;
        });
    })));
    const lista = m => [...m.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([forn, linhas]) => ({ forn, linhas }));
    return { nf: lista(g.nf), cot: lista(g.cot), dev: lista(g.dev), total };
}
// 2.96.42: produtos que faltam de cada fornecedor que não entregou, com a quantidade — usa o mesmo levantamento do relatório de Fornecedores a chegar (js/48)
function produtosPendentesFornecedorResumo(pedido, nome) {
    let lista = []; try { lista = (iniLerCache().forn || {}).lista || []; } catch (e) { lista = []; }
    const alvo = String(nome || '').toUpperCase();
    const x = lista.find(i => String(i.p) === String(pedido) && String((() => { try { return nomeExibicaoFornecedor(i.f, i.c || '') || i.f; } catch (e) { return i.f; } })() || '').toUpperCase() === alvo);
    return ((x && x.prod) || []).map(it => '• ' + it.n + (it.q === null || it.q === undefined ? '' : ' — ' + String(it.q).replace('.', ',') + (it.u ? ' ' + it.u : '')));
}
function textoResumoPendencias(todos, op) {
    const L = [dataExtensoResumo(), 'RESUMO DE PENDÊNCIAS DE ENTREGA DOS FORNECEDORES', ''], naoAchados = [];
    let algum = false;
    todos.forEach(x => {
        if (x.forcado && !x.achou) { naoAchados.push(x.pedido); return; }
        const r = filtrarResumoPedido(x.r, op);
        if (!r.nao.length && !r.forn.length && !x.forcado) return;
        algum = true;
        L.push(`PEDIDO ${r.pedido}${r.origem ? ' - ' + r.origem.toUpperCase() : ''}`, '');
        if (r.nao.length) { L.push('NÃO ENTREGARAM:'); r.nao.forEach(n => { L.push(n); if (op.prod) produtosPendentesFornecedorResumo(r.pedido, n).forEach(t => L.push(t)); }); L.push(''); }
        if (r.forn.length) {
            L.push('PENDÊNCIAS:', '');
            r.forn.forEach(f => {
                const nfs = [...new Set(f.linhas.map(l => l.nf).filter(Boolean))];
                L.push(f.nome + (nfs.length ? ' - N.F. ' + nfs.join(', ') : ':')); f.linhas.forEach(l => L.push(l.t)); L.push('');
            });
        }
        if (!r.nao.length && !r.forn.length) L.push('Sem pendências de entrega.', '');
        L.push('');
    });
    if (op.av) {
        const av = pendenciasAvulsasResumo();
        [['COTAÇÃO PENDENTE:', av.cot], ['N.F PENDENTE:', av.nf], ['DEVOLUÇÃO PENDENTE:', av.dev]].forEach(([rot, grupos]) => {
            if (!grupos.length) return; algum = true;
            L.push(rot, ''); grupos.forEach(g => { L.push(g.forn + ':'); g.linhas.forEach(t => L.push('• ' + t)); L.push(''); }); L.push('');
        });
    }
    if (!algum) L.push('Nenhum pedido com pendência de entrega no momento.', '');
    if (naoAchados.length) L.push(`Pedido(s) não encontrado(s) em Cotações: ${naoAchados.join(', ')}.`, '');
    L.push(NOTA_RESUMO_PADRAO);
    return L.join('\n').replace(/\n{4,}/g, '\n\n\n').trimEnd() + '\n';
}

// ---------- o texto (editável) vira blocos para o PDF e o Word ----------
// { data, titulo, previa:[texto], pedidos:[{ num, toks:[{k:'rotulo'|'nome'|'forn'|'item'|'texto', t}] }], nota }
function blocosResumoPendencias(texto) {
    const b = { data: '', titulo: '', previa: [], pedidos: [], nota: '' };
    let atual = null, modo = '';
    String(texto || '').split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
        if (!b.data && !atual && !b.titulo && /^(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)/i.test(l)) { b.data = l; return; }
        if (!b.titulo && !atual && /^RESUMO DE /i.test(l)) { b.titulo = l; return; }
        if (/^Desconsiderar/i.test(l)) { b.nota = l; return; }
        const mg = l.match(/^GRUPO\s+(.+)$/i);   // 2.73.13: bloco por motivo (relatório de notas pendentes)
        if (mg) { atual = { num: mg[1], grupo: true, toks: [] }; b.pedidos.push(atual); modo = 'pend'; return; }
        const mav = l.match(/^(COTA[ÇC][ÃA]O PENDENTE|N\.?\s?F\.? PENDENTE|DEVOLU[ÇC][ÃA]O PENDENTE):?$/i);   // 2.76.0: blocos de pendências avulsas (sem pedido)
        if (mav) { atual = { num: mav[1].toUpperCase() + ':', grupo: true, toks: [] }; b.pedidos.push(atual); modo = 'pend'; return; }
        const mp = l.match(/^PEDIDO\s+(\S+)(?:\s+[-·]\s+(.+))?$/i);
        if (mp) { atual = { num: mp[1], origem: (mp[2] || '').trim(), toks: [] }; b.pedidos.push(atual); modo = ''; return; }
        if (/^N[ÃA]O ENTREGARAM:?$/i.test(l)) { if (atual) atual.toks.push({ k: 'rotulo', t: 'Não entregaram:' }); modo = 'nomes'; return; }
        if (/^PEND[ÊE]NCIAS:?$/i.test(l)) { if (atual) atual.toks.push({ k: 'rotulo', t: 'Pendências:' }); modo = 'pend'; return; }
        if (!atual) { b.previa.push(l); return; }
        if (/^•\s/.test(l)) atual.toks.push({ k: 'item', t: l });   // 2.73.15: produto listado sob o fornecedor
        else if (modo === 'nomes') atual.toks.push({ k: (l === l.toUpperCase() && l.length < 40) ? 'nome' : 'texto', t: l });
        else if (modo === 'pend') atual.toks.push({ k: ((/:$/.test(l) || /\sN\.?\s?F\./i.test(l)) && l === l.toUpperCase() && l.length < 90) ? 'forn' : 'item', t: l });
        else atual.toks.push({ k: 'texto', t: l });
    });
    return b;
}

// ---------- assinatura (nome do usuário logado + dados de Personalização > Assinatura dos relatórios) ----------
function assinaturaRelatorio() {
    const a = (appConfig.personalizacao && appConfig.personalizacao.assinatura) || {};
    let nome = (a.nome || '').trim();
    if (!nome) { try { const u = auth.currentUser; nome = (u && (u.displayName || (u.email || '').split('@')[0])) || ''; } catch (e) { /* sem usuário */ } }
    return { nome, cargo: (a.cargo || '').trim(), email: (a.email || '').trim(), telefone: (a.telefone || '').trim(), site: (a.site || '').trim(), endereco: (a.endereco || '').trim() };
}
const ASSINATURA_CAMPOS = ['nome', 'cargo', 'email', 'telefone', 'site', 'endereco'];
function assinaturaPreencherCampos() {
    const a = (appConfig.personalizacao && appConfig.personalizacao.assinatura) || {}, pad = assinaturaRelatorio();
    ASSINATURA_CAMPOS.forEach(c => { const el = document.getElementById('assin-' + c); if (el) { el.value = a[c] || ''; if (c === 'nome') el.placeholder = pad.nome || 'Nome do usuário logado'; } });
}
let assinaturaTimer = null;
function assinaturaSalvarCampos() {
    clearTimeout(assinaturaTimer);
    assinaturaTimer = setTimeout(() => {
        const v = {}; ASSINATURA_CAMPOS.forEach(c => { const el = document.getElementById('assin-' + c); v[c] = el ? el.value.trim() : ''; });
        appConfig.personalizacao = { ...(appConfig.personalizacao || {}), assinatura: v };
        try { salvarPersonalizacao(); } catch (e) { console.error('Assinatura:', e); }
    }, 400);
}
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-screen="screen-pz-assinatura"]'); if (a) setTimeout(assinaturaPreencherCampos, 50); });

// ---------- Word (.doc em HTML) ----------
function htmlResumoPendencias(texto) {
    const b = blocosResumoPendencias(texto), e = escRel, logo = (typeof logoParaImpressao === 'function') ? logoParaImpressao() : null, s = assinaturaRelatorio();
    const linhasAss = [['✉', s.email], ['☎', s.telefone], ['◎', s.site], ['⌖', s.endereco]].filter(x => x[1]);
    const notaHtml = b.nota ? `<p style="margin:14pt 0 16pt;font-size:9pt;font-style:italic;color:#444444">${e(b.nota)}</p>` : '';
    const assHtml = `<table align="center" style="border-collapse:collapse"><tr>${logo ? `<td style="padding-right:14pt"><img src="${logo}" width="82" height="62"></td><td width="1" style="border-left:1pt solid #bbbbbb"></td>` : ''}<td style="padding-left:${logo ? 14 : 0}pt;font-family:Arial,sans-serif">
${s.nome ? `<p style="margin:0;font-size:11pt;font-weight:bold;color:${RS_AZUL}">${e(s.nome)}</p>` : ''}${s.cargo ? `<p style="margin:0 0 4pt;font-size:8.5pt;color:${RS_TEAL}">${e(s.cargo)}</p>` : ''}
${linhasAss.map(([i, t]) => `<p style="margin:1.5pt 0;font-size:7.6pt;color:#333333"><span style="color:${RS_TEAL}">${i}</span>&nbsp; ${e(t)}</p>`).join('')}</td></tr></table>`;
    let h = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><meta name="author" content="Leandro Mendonça"><title>${e(b.titulo || 'Resumo de pendências')}</title>
<style>@page WordSection1{size:21cm 29.7cm;margin:2cm 2cm 2cm 2cm}div.WordSection1{page:WordSection1}
body{font-family:Arial,sans-serif;font-size:10.5pt;color:#111111}p{margin:0}</style></head><body><div class="WordSection1">
<p style="text-align:right;font-size:9.5pt;font-style:italic">${e(b.data)}</p>
<p style="font-size:14pt;font-weight:bold;text-align:center;margin:14pt 30pt 18pt;line-height:1.25">${e(b.titulo || 'RESUMO DE PENDÊNCIAS DE ENTREGA DOS FORNECEDORES')}</p>
${b.previa.map(t => `<p style="margin-bottom:8pt">${e(t)}</p>`).join('')}`;
    b.pedidos.forEach(p => {
        h += `<p style="font-weight:bold;margin:12pt 0 6pt">${p.grupo ? '' : 'PEDIDO '}${e(p.num)}${p.origem ? ' - ' + e(p.origem) : ''}</p>`;
        p.toks.forEach((t, i) => {
            if (t.k === 'rotulo') { if (!/^N[ãa]o entregaram/i.test(t.t)) h += `<p style="font-weight:bold;margin:10pt 0 6pt">${e(t.t.toUpperCase())}</p>`; }
            else if (t.k === 'nome') h += `<p style="margin:0 0 ${(p.toks[i + 1] && p.toks[i + 1].k === 'nome') ? 0 : 8}pt">${e(t.t)}</p>`;
            else if (t.k === 'forn') h += `<p style="font-weight:bold;margin-top:6pt">${e(t.t)}</p>`;
            else if (t.k === 'item') h += `<p style="font-style:italic;line-height:1.3;margin:0 0 ${(p.toks[i + 1] && p.toks[i + 1].k === 'item') ? 0 : 8}pt">${e(t.t)}</p>`;
            else h += `<p style="margin-bottom:6pt">${e(t.t)}</p>`;
        });
        h += '<p style="border-bottom:1pt solid #000000;margin:6pt 0 0;font-size:2pt">&nbsp;</p>';
    });
    h += `${notaHtml}<div style="margin-top:6pt">${assHtml}</div></div></body></html>`;
    return h;
}

// ---------- PDF (jsPDF) ----------
/* leandromendonssa */
function gerarPdfResumoPendencias(texto) {
    const b = blocosResumoPendencias(texto), { jsPDF } = jspdf, doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), ML = 57, MR = 57, MT = 57, MB = 57, LARG = W - ML - MR, SIDE = 92, GAP = 18, XC = ML + SIDE + GAP, WC = LARG - SIDE - GAP, LIM = H - MB;
    const s = assinaturaRelatorio(), logo = (typeof logoParaImpressao === 'function') ? logoParaImpressao() : null;
    const fill = h => { const c = rgbRelCot(h); doc.setFillColor(c[0], c[1], c[2]); }, draw = h => { const c = rgbRelCot(h); doc.setDrawColor(c[0], c[1], c[2]); }, ink = h => { const c = rgbRelCot(h); doc.setTextColor(c[0], c[1], c[2]); };
    const fonte = (tam, est) => { doc.setFont('helvetica', est || 'normal'); doc.setFontSize(tam); };
    const quebra = (t, larg, tam, est) => { fonte(tam, est); return doc.splitTextToSize(String(t), Math.max(30, larg)); };
    let y = MT - 8;
    // ---- topo (layout do relatório antigo: sem tabela, sem cores)
    if (b.data) { fonte(9.5, 'italic'); ink('#111111'); doc.text(b.data, W - MR, y + 8, { align: 'right' }); }
    y += 30;
    const tit = quebra(b.titulo || 'RESUMO DE PENDÊNCIAS DE ENTREGA DOS FORNECEDORES', LARG * 0.85, 14, 'bold');
    fonte(14, 'bold'); ink('#000000');
    tit.forEach((l, i) => { doc.text(l, W / 2, y + 14 + i * 18, { align: 'center' }); });
    y += tit.length * 18 + 22;
    b.previa.forEach(t => { const ls = quebra(t, LARG, 10.5); fonte(10.5); ink('#111111'); ls.forEach((l, i) => doc.text(l, ML, y + 10 + i * 14.5)); y += ls.length * 14.5 + 8; });
    // ---- pedidos
    const garantir = alt => { if (y + alt > LIM) { doc.addPage(); y = MT; } };
    b.pedidos.forEach(p => {
        garantir(60);
        fonte(10.5, 'bold'); ink('#000000'); doc.text((p.grupo ? '' : 'PEDIDO ') + p.num + (p.origem ? ' - ' + p.origem : ''), ML, y + 10); y += 22;
        const toks = p.toks; let i = 0, primeiro = true;
        while (i < toks.length) {
            const t = toks[i];
            if (t.k === 'rotulo') {
                if (/^N[ãa]o entregaram/i.test(t.t)) { i++; continue; }   // a lista simples de quem não entregou fica sem rótulo, como no relatório antigo
                garantir(34); fonte(10.5, 'bold'); ink('#000000'); doc.text(t.t.toUpperCase(), ML, y + 10); y += 22; i++;
            } else if (t.k === 'nome') {
                garantir(16); fonte(10.5); ink('#111111'); doc.text(t.t, ML, y + 10); y += 14.5; i++;
                if (!(toks[i] && toks[i].k === 'nome')) y += 10;
            } else if (t.k === 'forn') {
                const ls = quebra(t.t, LARG, 10.5, 'bold'); garantir(ls.length * 14.5 + 18); fonte(10.5, 'bold'); ink('#000000'); ls.forEach((l, k) => doc.text(l, ML, y + 10 + k * 14.5)); y += ls.length * 14.5; i++;
            } else if (t.k === 'item') {
                const ls = quebra(t.t, LARG, 10.5, 'italic'); garantir(ls.length * 14.5 + 4); fonte(10.5, 'italic'); ink('#111111'); ls.forEach((l, k) => doc.text(l, ML, y + 10 + k * 14.5));
                y += ls.length * 14.5 + ((toks[i + 1] && toks[i + 1].k === 'item') ? 0 : 10); i++;
            } else {
                const ls = quebra(t.t, LARG, 10.5); garantir(ls.length * 14.5 + 6); fonte(10.5); ink('#111111'); ls.forEach((l, k) => doc.text(l, ML, y + 10 + k * 14.5)); y += ls.length * 14.5 + 6; i++;
            }
            primeiro = false;
        }
        y += 2; draw('#000000'); doc.setLineWidth(0.8); doc.line(ML, y, W - MR, y); y += 16;
    });
    // ---- assinatura + aviso: UMA vez, no fim do documento (última página); se não couber, vai para uma página nova
    
    const linhasAss = [['email', s.email], ['fone', s.telefone], ['site', s.site], ['pin', s.endereco]].filter(x => x[1]);
    const ico = (tipo, x, yy) => {
        draw(RS_TEAL); doc.setLineWidth(0.8);
        if (tipo === 'email') { doc.rect(x, yy + 1.5, 8, 5.5); doc.line(x, yy + 1.5, x + 4, yy + 4.7); doc.line(x + 4, yy + 4.7, x + 8, yy + 1.5); }
        else if (tipo === 'fone') { doc.roundedRect(x + 2, yy, 4.2, 8, 0.8, 0.8, 'S'); doc.line(x + 3.2, yy + 6.7, x + 5, yy + 6.7); }
        else if (tipo === 'site') { doc.circle(x + 4, yy + 4, 4, 'S'); doc.ellipse(x + 4, yy + 4, 1.7, 4, 'S'); doc.line(x, yy + 4, x + 8, yy + 4); }
        else { doc.circle(x + 4, yy + 3.2, 3.2, 'S'); doc.line(x + 1, yy + 5.2, x + 4, yy + 8.8); doc.line(x + 7, yy + 5.2, x + 4, yy + 8.8); doc.circle(x + 4, yy + 3.2, 1, 'S'); }
    };
    fonte(7.6); let largTxt = 0; linhasAss.forEach(([, t]) => { largTxt = Math.max(largTxt, doc.getTextWidth(t) + 14); });
    fonte(11, 'bold'); largTxt = Math.max(largTxt, doc.getTextWidth(s.nome || '')); fonte(8.5); largTxt = Math.max(largTxt, doc.getTextWidth(s.cargo || ''));
    const altTxt = (s.nome ? 14 : 0) + (s.cargo ? 15 : 0) + linhasAss.length * 11.5, altBloco = Math.max(logo ? 62 : 0, altTxt);
    const largTot = (logo ? 82 + 32 : 0) + largTxt;
    if (b.pedidos.length && y + (b.nota ? 34 : 0) + altBloco + 14 > H - MB) { doc.addPage(); y = MT; }
    const n = doc.getNumberOfPages();
    for (let pg = n; pg <= n; pg++) {
        doc.setPage(pg);
        const yb = H - MB, yt = yb - altBloco; let x = ML + (LARG - largTot) / 2;
        if (logo) { try { doc.addImage(logo, 'PNG', x, yt + (altBloco - 62) / 2, 82, 62); } catch (err) { /* logo inválida: segue sem */ } x += 82 + 16; draw('#bbbbbb'); doc.setLineWidth(0.8); doc.line(x, yt + 1, x, yb - 1); x += 16; }
        let yy = yt + (altBloco - altTxt) / 2;
        if (s.nome) { fonte(11, 'bold'); ink(RS_AZUL); doc.text(s.nome, x, yy + 10); yy += 14; }
        if (s.cargo) { fonte(8.5); ink(RS_TEAL); doc.text(s.cargo, x, yy + 7); yy += 15; }
        linhasAss.forEach(([tp, t]) => { ico(tp, x, yy); fonte(7.6); ink('#333333'); doc.text(t, x + 14, yy + 6.8); yy += 11.5; });
        if (b.nota) { fonte(9, 'italic'); ink('#444444'); doc.text(b.nota, ML, Math.min(y + 8, yt - 16)); }
    }
    if (typeof marcaAutoriaPdf === 'function') marcaAutoriaPdf(doc);
    return doc;
}

// ---------- tela (janela) de uso ----------
const RP_CHAVE = 'resumoPendOpcoesV2';   // 2.96.42: V2 para os novos padrões valerem (as escolhas antigas ficavam gravadas)
let resumoPendTodos = [];
function rpOpcoes() { const o = {}; RP_TIPOS.forEach(k => { const el = document.getElementById('rp-' + k); o[k] = el ? el.checked : RP_PADRAO[k]; }); return o; }
function rpRestaurarOpcoes() {
    let sv = {}; try { sv = JSON.parse(localStorage.getItem(RP_CHAVE) || '{}') || {}; } catch (e) { sv = {}; }
    RP_TIPOS.forEach(k => { const el = document.getElementById('rp-' + k); if (el) el.checked = (k in sv) ? !!sv[k] : RP_PADRAO[k]; });
}
function rpGuardarOpcoes() { try { localStorage.setItem(RP_CHAVE, JSON.stringify(rpOpcoes())); } catch (e) { /* sem armazenamento */ } }
function abrirResumoPendencias(pedidosIniciais) {
    try { if (typeof assinarDados === 'function') assinarDados('fornecedoresSpData'); } catch (e) { }   // apelidos dos fornecedores
    const lista = Array.isArray(pedidosIniciais) ? pedidosIniciais : (pedidosIniciais ? [pedidosIniciais] : []);
    const campo = document.getElementById('resumo-pend-pedidos'); if (campo) campo.value = lista.join(', ');
    rpRestaurarOpcoes();
    const ed = document.getElementById('resumo-pend-texto'); if (ed) { ed.style.display = 'none'; ed.dataset.editado = ''; }
    // 2.41.0: o Resumo virou uma tela própria (antes era janela); o "voltar" leva de volta a quem abriu
    const origemId = typeof telaAtivaId === 'function' ? telaAtivaId() : null;
    if (origemId && origemId !== 'screen-resumo-pend') { closeBtnBackScreen['screen-resumo-pend'] = origemId; screenParentMap['screen-resumo-pend'] = origemId; }
    switchToScreen('screen-resumo-pend', 'Resumo de pendências');
    gerarResumoPendencias(true);
    setTimeout(() => { const m2 = document.getElementById('screen-resumo-pend'), a = document.getElementById('resumo-pend-texto'); if (m2 && m2.classList.contains('active') && a && a.dataset.editado !== '1') gerarResumoPendencias(true); }, 1500);
}
function abrirResumoPendenciasSelecionadas() {
    const sel = typeof cotacoesSelecionadas !== 'undefined' ? [...cotacoesSelecionadas] : [];
    if (!sel.length) return toast('Selecione ao menos uma cotação.');
    abrirResumoPendencias(sel);
}
// recalcula os dados (recalcular=true) ou só reaplica as caixinhas; descarta edições feitas à mão
function gerarResumoPendencias(recalcular) {
    const campo = document.getElementById('resumo-pend-pedidos'), area = document.getElementById('resumo-pend-texto'); if (!area) return;
    resumoPendPedidos = pedidosDoTextoResumo(campo ? campo.value : '');
    if (recalcular === true || !resumoPendTodos.length || recalcular === 'extras') resumoPendTodos = dadosResumoTodos(resumoPendPedidos);
    const op = rpOpcoes(), c = contagemResumo(resumoPendTodos);
    RP_TIPOS.forEach(k => { const el = document.getElementById('rp-n-' + k); if (el) el.textContent = k === 'prod' ? '' : c[k] + (k === 'nao' ? ' fornec.' : ' item(ns)'); });
    area.dataset.editado = '';
    area.value = textoResumoPendencias(resumoPendTodos, op);
    resumoPendPedidos = resumoPendTodos.filter(x => x.r.nao.length || x.r.forn.length || x.forcado).map(x => x.pedido);
    rpAtualizarPrevia();
}
function resumoPendOpcaoMudou() { rpGuardarOpcoes(); gerarResumoPendencias(); }
function rpAtualizarPrevia() {
    const el = document.getElementById('rp-previa'), area = document.getElementById('resumo-pend-texto'); if (!el || !area) return;
    const b = blocosResumoPendencias(area.value), e = escRel, s = assinaturaRelatorio();
    let h = `<div class="rp-dt">${e(b.data)}</div><div class="rp-tt">${e(b.titulo)}</div>${b.previa.map(t => `<div>${e(t)}</div>`).join('')}`;
    b.pedidos.forEach(p => {
        h += `<div class="rp-pd">${p.grupo ? '' : 'PEDIDO '}${e(p.num)}${p.origem ? ' - ' + e(p.origem) : ''}</div>`;
        p.toks.forEach(t => {
            if (t.k === 'rotulo') { if (!/^N[ãa]o entregaram/i.test(t.t)) h += `<div class="rp-rot">${e(t.t.toUpperCase())}</div>`; }
            else if (t.k === 'forn') h += `<div class="rp-fn">${e(t.t)}</div>`;
            else if (t.k === 'item') h += `<div class="rp-it">${e(t.t)}</div>`;
            else h += `<div>${e(t.t)}</div>`;
        });
        h += '<hr>';
    });
    h += `<div class="rp-nt">${e(b.nota || '')}</div><div class="rp-ass"><b>${e(s.nome || '')}</b>${s.cargo ? ' · ' + e(s.cargo) : ''}</div>`;
    el.innerHTML = h;
}
function resumoPendAlternarEdicao() {
    const a = document.getElementById('resumo-pend-texto'); if (!a) return;
    a.style.display = a.style.display === 'none' ? 'block' : 'none';
}
function resumoPendTextoEditado() { const a = document.getElementById('resumo-pend-texto'); if (a) a.dataset.editado = '1'; rpAtualizarPrevia(); }
function textoAtualResumo() { const a = document.getElementById('resumo-pend-texto'); return a ? a.value : ''; }
async function copiarResumoPendencias() {
    const t = textoAtualResumo(); if (!t.trim()) return toast('Não há pendências para exportar.');
    try { await navigator.clipboard.writeText(t); toast('✓ Resumo copiado.'); }
    catch (e) { const a = document.getElementById('resumo-pend-texto'); if (a) { a.focus(); a.select(); } toast('Selecione e copie o texto.'); }
}
async function baixarResumoPendencias(formato) {
    const texto = textoAtualResumo(); if (!texto.trim()) return toast('Não há pendências para exportar.');
    const base = 'Resumo-pendencias-' + (resumoPendPedidos.slice(0, 4).join('-') || 'pedidos');
    try {
        let ok = false;
        if (formato === 'doc') ok = await entregarArquivoRelCot(base + '.doc', new Blob(['﻿', htmlResumoPendencias(texto)], { type: 'application/msword' }));
        else if (formato === 'pdf') {
            if (typeof jspdf === 'undefined') return toast('✕ A biblioteca de PDF ainda não carregou — aguarde um instante e tente de novo.');
            ok = await entregarArquivoRelCot(base + '.pdf', gerarPdfResumoPendencias(texto).output('blob'));
        } else ok = await entregarArquivoRelCot(base + '.txt', new Blob([texto], { type: 'text/plain;charset=utf-8' }));
        if (ok) toast('✓ Arquivo gerado.');
    } catch (err) { console.error('Resumo de pendências:', err); toast('✕ Erro ao gerar o arquivo.'); }
}

// ---------- 2.73.15: relatório rápido (modal com texto editável; copiar, PDF, Word e TXT) ----------
// cfg: { titulo, dica, opcao:{rotulo, sub}, texto(incluir)->string, arquivo }
let _relRapido = null;
function abrirRelRapido(cfg) {
    _relRapido = cfg; closeAllModals();
    let m = document.getElementById('rel-rapido-modal');
    if (!m) { m = document.createElement('div'); m.id = 'rel-rapido-modal'; m.className = 'modal-screen'; document.body.appendChild(m); }
    m.innerHTML = `<div class="modal-content"><h2>${escRel(cfg.titulo)}</h2>
        <p style="font-size:12px;color:var(--text-light);margin:0 0 8px">${escRel(cfg.dica || '')}</p>
        ${cfg.opcao ? `<label class="rp-op" style="margin-bottom:8px"><input type="checkbox" id="rel-rapido-op" onchange="relRapidoAtualizar()"><span><b>${escRel(cfg.opcao.rotulo)}</b><small>${escRel(cfg.opcao.sub || '')}</small></span></label>` : ''}
        <textarea id="rel-rapido-texto" class="form-field" style="width:100%;min-height:40vh;font-size:13px;line-height:1.4" spellcheck="false"></textarea>
        <div class="confirm-actions pend-acoes">
            <button type="button" class="actions-button is-primary" onclick="copiarRelRapido()"><span class="icon-wrapper"><i class="fa-solid fa-copy"></i></span> Copiar</button>
            <button type="button" class="actions-button is-neutral" onclick="baixarRelRapido('pdf')"><span class="icon-wrapper"><i class="fa-solid fa-file-pdf"></i></span> PDF</button>
            <button type="button" class="actions-button is-neutral" onclick="baixarRelRapido('doc')"><span class="icon-wrapper"><i class="fa-solid fa-file-word"></i></span> Word</button>
            <button type="button" class="actions-button is-neutral" onclick="baixarRelRapido('txt')"><span class="icon-wrapper"><i class="fa-solid fa-file-lines"></i></span> TXT</button>
            <button type="button" class="actions-button" style="grid-column:1/-1" onclick="closeAllModals()">Fechar</button></div></div>`;
    relRapidoAtualizar(); m.classList.add('active');
}
function relRapidoAtualizar() {
    const c = _relRapido, a = document.getElementById('rel-rapido-texto'); if (!c || !a) return;
    const op = document.getElementById('rel-rapido-op'); a.value = c.texto(!!(op && op.checked));
}
async function copiarRelRapido() {
    const a = document.getElementById('rel-rapido-texto'); if (!a || !a.value.trim()) return toast('Nada para copiar.');
    try { await navigator.clipboard.writeText(a.value); toast('✓ Relatório copiado.'); } catch (e) { a.focus(); a.select(); toast('Selecione e copie o texto.'); }
}
async function baixarRelRapido(formato) {
    const a = document.getElementById('rel-rapido-texto'), texto = a ? a.value : ''; if (!texto.trim() || !_relRapido) return toast('Nada para exportar.');
    const base = (_relRapido.arquivo || 'Relatorio') + '-' + dataLocalISO();
    try {
        let ok = false;
        if (formato === 'doc') ok = await entregarArquivoRelCot(base + '.doc', new Blob(['﻿', htmlResumoPendencias(texto)], { type: 'application/msword' }));
        else if (formato === 'pdf') {
            if (typeof jspdf === 'undefined') return toast('✕ A biblioteca de PDF ainda não carregou — aguarde um instante e tente de novo.');
            ok = await entregarArquivoRelCot(base + '.pdf', gerarPdfResumoPendencias(texto).output('blob'));
        } else ok = await entregarArquivoRelCot(base + '.txt', new Blob([texto], { type: 'text/plain;charset=utf-8' }));
        if (ok) toast('✓ Arquivo gerado.');
    } catch (err) { console.error('Relatório rápido:', err); toast('✕ Erro ao gerar o arquivo.'); }
}
window.abrirRelRapido = abrirRelRapido; window.relRapidoAtualizar = relRapidoAtualizar; window.copiarRelRapido = copiarRelRapido; window.baixarRelRapido = baixarRelRapido;
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/47-resumo-pendencias.js'] = '2.96.42';
