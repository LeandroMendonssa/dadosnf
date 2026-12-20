/* leandromendonssa — 2.90.0: criar a cotação a partir do XML direto na página leve (importar.html), sem carregar o app.
   Espelha o caminho "pedido novo" do app (confirmarImportacaoXmlSmartCompras): versão 1 + documento principal + anotação do pedido.
   Pedido que já existe NÃO é alterado aqui (atualizar via XML continua no app). Se mudar a leitura do XML no app, conferir aqui também. */
let flArquivo = null; // { pedido, parsed }

function flTxt(el, tag) { const n = el.querySelector(tag); return n && n.textContent ? n.textContent.trim() : ''; }
function flParse(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('XML inválido ou corrompido.');
    const cab = doc.querySelector('Cabecalho'), pedido = cab ? flTxt(cab, 'PDC') : '';
    if (!pedido) throw new Error('Não foi possível identificar o número do pedido (PDC) no XML.');
    const fornecedores = Array.from(doc.querySelectorAll('Fornecedores > Fornecedor')).map(f => ({
        cnpj: flTxt(f, 'CNPJ'), razaoSocial: flTxt(f, 'Razao_Social').toUpperCase(), faturamentoMinimo: flTxt(f, 'Faturamento_Minimo'),
        prazoEntrega: flTxt(f, 'Prazo_Entrega'), validadeProposta: flTxt(f, 'Validade_Proposta'), formaPagamento: flTxt(f, 'Id_Forma_Pagamento'),
        frete: flTxt(f, 'Frete'), dataConfirmacao: flTxt(f, 'Data_Confirmacao')
    })).filter(f => f.cnpj);
    const itens = Array.from(doc.querySelectorAll('Itens > Item')).map(item => {
        const r = item.querySelector('Resposta'), pe = item.querySelector('Programacao_Entrega');
        return {
            codProduto: flTxt(item, 'Cod_Produto'), quantidade: flTxt(item, 'Quantidade'),
            dataProgramada: pe ? flTxt(pe, 'Data') : '', qtdProgramada: pe ? flTxt(pe, 'Quantidade') : '',
            cnpjFornecedor: r ? flTxt(r, 'CNPJ') : '', fabricante: r ? flTxt(r, 'Fabricante') : '', embalagem: r ? flTxt(r, 'Embalagem') : '',
            precoUnitario: r ? flTxt(r, 'Preco_Unitario') : '', precoTotal: r ? flTxt(r, 'Preco_Total') : '',
            descricao: (r ? flTxt(r, 'Comentario') : '').toUpperCase()
        };
    }).filter(it => it.codProduto);
    return { pedido, dataVencimento: cab ? flTxt(cab, 'Data_Vencimento') : '', horaVencimento: cab ? flTxt(cab, 'Hora_Vencimento') : '', fornecedores, itens };
}
function flISO(br) { const [d, m, a] = String(br || '').split('/'); return d && m && a ? `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : ''; }
function flMaisUteis(iso, dias) {
    if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); let f = Math.max(0, dias | 0);
    while (f > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) f--; }
    return d.toLocaleDateString('en-CA');
}
function flDataBR(iso) { const p = String(iso || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : iso; }

// Tela: escolher o XML do pedido
function flEscolher(p, aviso) {
    flArquivo = null;
    const root = finRaiz(); root.style.display = 'block'; finAtivo = true;
    document.getElementById('fin-main').innerHTML = `<div class="onb-top"><span class="fin-titulo">Adicionar cotação</span><button type="button" class="asst-x" onclick="finDesenhar(false)" aria-label="Voltar">✕</button></div>
      <div class="onb-stage"><div class="onb-step"><div class="fin-centro">
        <div class="fin-card fin-hero"><div class="fin-num">#${finEsc(p)}</div><div class="fin-cat">Baixe o XML deste pedido no SmartCompras e escolha o arquivo aqui. Esta janela fica aberta, o SmartCompras não é tocado.</div></div>
        ${aviso ? `<p class="fin-lead" style="color:var(--danger)">${finEsc(aviso)}</p>` : ''}
        <input type="file" id="fl-arq" accept=".xml,.txt,text/xml,application/xml,text/plain" style="display:none" onchange="flLer(this.files[0],'${finEsc(p)}');this.value=''">
        <button type="button" class="onb-btn" style="width:100%;margin-top:14px" onclick="document.getElementById('fl-arq').click()">Escolher o XML do pedido #${finEsc(p)}</button>
        <button type="button" class="onb-l fin-sec-btn" style="margin-top:8px" onclick="finDesenhar(false)">Voltar à lista</button>
      </div></div></div>`;
    const alvo = document.getElementById('fin-main');
    alvo.ondragover = e => { e.preventDefault(); };
    alvo.ondrop = e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) flLer(f, p); };
}
function flLer(file, esperado) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = async e => {
        try {
            const parsed = flParse(String(e.target.result || '').replace(/^﻿/, '').replace(/^[\s\u0000]+/, ''));
            if (String(parsed.pedido) !== String(esperado)) return flEscolher(esperado, `Esse XML é do pedido #${parsed.pedido}, mas você está adicionando o #${esperado}. Escolha o arquivo certo.`);
            const ok = await smartHistPreparaSalvar(); if (!ok) return;
            const ja = await firestore.collection('cotacoes').doc(parsed.pedido).get();
            if (ja.exists) {
                const c = finConhecidos(); c.add(String(parsed.pedido)); finGuardarConhecidos(c);
                toast('Esse pedido já tem cotação. Para atualizar, use o app.'); return finDesenhar(false);
            }
            flArquivo = { pedido: esperado, parsed }; flPrevia();
        } catch (err) { console.error(err); flEscolher(esperado, err.message || 'Erro ao ler o XML.'); }
    };
    rd.readAsText(file, 'UTF-8');
}
function flPrevia() {
    const { pedido, parsed } = flArquivo;
    document.getElementById('fin-main').innerHTML = `<div class="onb-top"><span class="fin-titulo">Confirmar cotação</span><button type="button" class="asst-x" onclick="finDesenhar(false)" aria-label="Voltar">✕</button></div>
      <div class="onb-stage"><div class="onb-step"><div class="fin-centro">
        <div class="fin-card fin-hero"><div class="fin-num">#${finEsc(pedido)}</div>
          <div class="fin-meta"><span>Vencimento da cotação: <b>${finEsc(parsed.dataVencimento || '—')} ${finEsc(parsed.horaVencimento || '')}</b></span><span>Fornecedores: <b>${parsed.fornecedores.length}</b></span><span>Itens: <b>${parsed.itens.length}</b></span><span><b>Nova cotação (versão 1)</b></span></div></div>
        <button type="button" class="onb-btn" id="fl-criar" style="width:100%;margin-top:14px" onclick="flCriar()">Criar cotação do pedido #${finEsc(pedido)}</button>
        <button type="button" class="onb-l fin-sec-btn" style="margin-top:8px" onclick="flEscolher('${finEsc(pedido)}')">Escolher outro arquivo</button>
      </div></div></div>`;
}
async function flCriar() {
    if (!flArquivo) return;
    const { parsed } = flArquivo, b = document.getElementById('fl-criar'); if (b) { b.disabled = true; b.textContent = 'Criando…'; }
    const agora = new Date().toISOString(), ref = firestore.collection('cotacoes').doc(parsed.pedido);
    try {
        const ja = await ref.get(); if (ja.exists) { toast('Esse pedido já tem cotação.'); return finDesenhar(false); }
        await ref.collection('versoes').doc('1').set({ importadoEm: agora, fornecedores: parsed.fornecedores, itens: parsed.itens, dataVencimento: parsed.dataVencimento, horaVencimento: parsed.horaVencimento, diffDaAnterior: [] });
        const dataPedido = flISO(parsed.dataVencimento) || new Date().toLocaleDateString('en-CA');
        const dados = {
            fornecedores: parsed.fornecedores, itens: parsed.itens, dataVencimento: parsed.dataVencimento, horaVencimento: parsed.horaVencimento,
            versaoAtual: 1, origemDado: 'xml', atualizadoEm: agora, origem: '', dataPedido,
            dataLimite: flISO(parsed.dataVencimento) ? flMaisUteis(flISO(parsed.dataVencimento), 5) : '', observacao: '', criadoEm: agora
        };
        await ref.set(dados);
        // anotação "resumo vivo" do pedido (só se ainda não houver; 1 leitura). Nomes dos fornecedores pela razão social: os apelidos só existem no app.
        const ex = await firestore.collection('anotacoesTexto').where('pedido', '==', parsed.pedido).limit(1).get();
        if (ex.empty) {
            const L = []; if (dataPedido) L.push('DATA DO PEDIDO: ' + flDataBR(dataPedido)); if (dados.dataLimite) L.push('LIMITE: ' + flDataBR(dados.dataLimite));
            L.push('FORNECEDORES:'); parsed.fornecedores.forEach(f => L.push(f.razaoSocial));
            await firestore.collection('anotacoesTexto').add({ titulo: parsed.pedido, conteudo: '<p>' + L.map(l => l.replace(/</g, '&lt;')).join('<br>') + '</p>', tipo: 'cotacao', pedido: parsed.pedido, atualizadoEm: agora, criadoEm: agora });
        }
        const c = finConhecidos(); c.add(String(parsed.pedido)); finGuardarConhecidos(c);
        flArquivo = null;
        toast('✓ Cotação do pedido #' + parsed.pedido + ' criada. Defina a Origem no app quando puder.');
        finDesenhar(true);
    } catch (e) { console.error('Erro ao criar cotação', e); toast('✕ Erro ao criar a cotação. Tente de novo.'); if (b) { b.disabled = false; b.textContent = 'Criar cotação do pedido #' + parsed.pedido; } }
}
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/79-cotacao-leve.js'] = '2.96.67';
