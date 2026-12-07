// 62-linguagem.js — Linguagem do aplicativo (2.68.0)
// Camada única de linguagem da INTERFACE: toasts, saudação, textos de tela vazia e orientações.
// REGRA: este arquivo só é chamado por js/07 (toast), js/05 e js/48 (telas). Relatórios, PDFs, Word, textos de saída,
// auditorias e qualquer conteúdo oficial NÃO usam LING e nunca recebem a linguagem "Sem paciência".
// Em caso de dúvida sobre um texto, ele fica na linguagem Normal.
const LING = (function () {
    const CHAVE = 'linguagemApp';
    const OPCOES = {
        n: { nome: 'Modo Normal', exemplo: 'Exemplo: "Não foi possível salvar. Tente novamente."' },
        s: { nome: 'Modo Leandro', exemplo: 'Exemplo: "Não salvou. O sistema resolveu fazer greve sozinho. Tenta de novo."' }
    };
    // Mensagens de toast por situação. "re" casa com o texto neutro (sem o ícone). Só situações genéricas: textos com
    // detalhes próprios (nomes, números) continuam neutros para não perder informação.
    const REGRAS = [
        { id: 'erro-salvar', re: /^(Erro ao salvar|Não consegui salvar|Não foi possível salvar)\.?( Tente (novamente|de novo)\.)?$/, s: [
            'Não salvou. O sistema resolveu fazer greve sozinho. Tenta de novo.',
            'Deu erro ao salvar. Na hora H ele sempre arruma uma desculpa. Tenta outra vez.',
            'Salvar era o único trabalho dele e ele deu um jeito de falhar. Tenta de novo.',
            'Não salvou. O sistema decidiu que hoje não era dia. Tenta de novo.',
            'Não salvou. E o pior é que ninguém ficou surpreso.'] },
        { id: 'erro-excluir', re: /^(Erro ao excluir|Falha ao excluir|Não foi possível excluir|Não foi possível remover)\.?$/, s: [
            'Não apagou. Até sumir com as coisas aqui dá trabalho.',
            'Excluir deu erro. Nem pra apagar o sistema ajuda.',
            'Não consegui apagar. Aqui nada sai sem resistência.'] },
        { id: 'erro-ler', re: /^(Erro ao ler o arquivo|Não foi possível ler o arquivo)\.?$/, s: [
            'Esse arquivo não abriu. Pode ser o formato do arquivo. Tenta outro.',
            'Não consegui ler o arquivo. Dependendo de onde veio, nem estranho.',
            'Arquivo ilegível. Confere se é o certo e tenta de novo.'] },
        { id: 'erro-importar', re: /^Erro ao importar\.?( Tente (novamente|de novo)\.)?$/, s: [
            'A importação deu erro. Claro que ia ser logo agora.',
            'Não importou. Tenta de novo, que desistir não é opção.',
            'Importação falhou. Mais uma pro caderninho.'] },
        { id: 'erro-gerar', re: /^Erro ao gerar o arquivo\.?$/, s: [
            'O arquivo não saiu. Tenta de novo que uma hora vai.',
            'Não consegui gerar o arquivo. O dia não tá fácil pra ninguém.'] },
        { id: 'pdf-lib', re: /biblioteca de PDF ainda não carregou/, s: [
            'A parte de PDF ainda tá acordando. Dá um minutinho e tenta de novo.',
            'O PDF ainda não levantou da cama. Espera um instante e tenta de novo.'] },
        { id: 'excluida', re: /^(🗑️\s*)?(Anotação|Nota|Cotação|Auditoria) excluída!?\.?$/, pre: '🗑️ ', s: [
            'Já era.', 'Apagada. Menos uma pra se preocupar.', 'Sumiu. Ninguém sentirá falta.', 'Excluída, sem choro nem vela.'] },
        { id: 'copiado', re: /^((Copiado|Resposta copiada)|((Relatório|Texto|Lista|Código|Conferência|Resumo|Resultado|Divergências) copiad[oa]s?))\b/, s: [
            'Copiou. Agora é só colar e torcer.', 'Copiado. Pode colar onde quiser.', 'Tá na área de transferência. Pelo menos isso.'] },
        { id: 'colado', re: /^Texto colado!?$/, s: [
            'Colou. Vamos ver o que vem por aí.', 'Texto colado. Agora vem a parte divertida.', 'Colado. Vamos ver no que isso dá.'] },
        { id: 'gerado', re: /^(Arquivo gerado|PDF gerado|PDF pronto)\.? ?✓?$/, s: [
            'Arquivo pronto. Nem demorou tanto.', 'Gerou. Hoje o sistema tá colaborando.', 'Pronto, saiu. Pode conferir.'] },
        { id: 'nada-para', re: /^Nada (?:para|pra) (salvar|copiar|compartilhar|gerar|exportar|arquivar|ordenar)\.?$/, s: [
            'Não tem nada pra $1. Dá pra fazer muita coisa, mas milagre não.',
            'Nada pra $1. Quer que eu invente?'] },
        { id: 'nf-nao-encontrada', re: /^NF não encontrada\.?$/, s: [
            'Essa NF não apareceu. Ou não existe, ou tá se escondendo.',
            'NF não encontrada. Já olhei até debaixo do tapete.'] },
        { id: 'tudo-certo', re: /^Tudo certo[.!]?$/, semNome: true, s: [
            'Pronto, resolvido. Foi quase indolor.', 'Tudo certo. Anota a data, que isso não é todo dia.', 'Feito. Até o sistema colaborou, vai entender.'] },
        { id: 'sel-cotacao', re: /^Selecione ao menos uma cotação\.?$/, s: [
            'Sem cotação marcada não tem o que fazer. Marca uma aí.', 'Falta marcar uma cotação. Eu não adivinho.'] },
        { id: 'cole-texto', re: /^Cole o texto do relatório antes de processar\.?$/, s: [
            'Tá vazio aqui. Cola o texto do relatório que aí a gente conversa.', 'Sem texto, sem relatório. Cola o conteúdo primeiro.'] },
        { id: 'digite-forn', re: /^Digite o nome do fornecedor\.?$/, s: [
            'Faltou o nome do fornecedor. Sem ele eu não adivinho.', 'Preciso do nome do fornecedor. Sem isso fica difícil.'] },
        { id: 'sem-pendencias', re: /^Não há pendências para exportar\.?$/, s: [
            'Nenhuma pendência pra exportar. Será verdade? Aproveita.', 'Zero pendências. Anota a data que é raro.'] },
        { id: 'nf-no-pedido', re: /^A NF já está nesse pedido\.?$/, s: [
            'Essa NF já tá nesse pedido. Duas vezes não adianta.', 'Já tá aqui dentro. Não precisa insistir.'] },
        // 2.92.0 — Batch A: avisos de push, busca de XML e agenda (regras específicas, antes das genéricas).
        { id: 'push-ativadas', re: /^Notificações ativadas neste aparelho\.?$/, s: [
            'Avisos ligados. Se o iPhone deixar, chega tudo aí.',
            'Notificação ativada. Agora é só esperar o apito.',
            'Ligado. O iPhone que se vire pra avisar.'] },
        { id: 'push-desligadas', re: /^Notificações desligadas neste aparelho\.?$/, s: [
            'Avisos desligados. Silêncio total a partir de agora.',
            'Desligado. Ninguém mais te acorda com aviso.',
            'Notificação desligada. Paz e silêncio.'] },
        { id: 'push-teste', re: /^Teste enviado\. A notificação deve chegar em instantes\.?$/, s: [
            'Teste a caminho. Fica de olho no iPhone.',
            'Mandei o teste. Se apitar, funcionou.',
            'O teste já foi. Se não chegar, o problema não é aqui.'] },
        { id: 'push-nao-ativar', re: /^Não consegui ativar as notificações\.?$/, s: [
            'Não consegui ligar os avisos. Confere a permissão do iPhone.',
            'Ativar não foi. Confere a permissão lá nos Ajustes.',
            'Falhou na hora de ligar. Tenta de novo depois.'] },
        { id: 'push-nao-desligar', re: /^Não consegui desligar\.?$/, s: [
            'Não consegui desligar. Tenta de novo daqui a pouco.',
            'Desligar não foi. Tenta de novo.',
            'Desligar falhou. Confere a conexão e tenta de novo.'] },
        { id: 'push-permissao', re: /^Permissão negada\. Libere em Ajustes do iPhone → Notificações\.?$/, s: [
            'Permissão negada. Libera lá nos Ajustes do iPhone, em Notificações.',
            'O iPhone não deixou. Ajustes → Notificações, e libera aí.',
            'Sem permissão, sem aviso. Libera nos Ajustes do iPhone.'] },
        { id: 'push-sem-servico', re: /^Não consegui falar com o serviço de avisos \(o Worker já foi instalado\?\)\.?$/, s: [
            'Não consegui falar com o serviço de avisos. Confere se o Worker tá no ar.',
            'O serviço de avisos não respondeu. Pode ser o Worker desligado.',
            'Sem contato com o serviço de avisos. Vê se o Worker foi instalado.'] },
        { id: 'xml-chave-copiada', re: /^Chave copiada\. Abrindo o Meu Danfe…$/, s: [
            'Chave na área de transferência. Abrindo o Meu Danfe pra você.',
            'Copiei a chave. O Meu Danfe tá abrindo.',
            'Tá copiada a chave. Abrindo o Meu Danfe.'] },
        { id: 'xml-chave-enviada', re: /^Chave enviada\. Ela aparece no computador em instantes\.?$/, s: [
            'Mandei a chave. Ela chega no computador em instantes.',
            'Chave a caminho do computador. Só esperar um pouco.',
            'A chave já foi. Aparece no computador em instantes.'] },
        { id: 'xml-sem-enviar', re: /^Não consegui enviar a chave\.?$/, s: [
            'Não consegui mandar a chave. Tenta de novo.',
            'A chave não foi. Confere a conexão e tenta outra vez.',
            'Enviar a chave falhou. Tenta de novo.'] },
        { id: 'xml-sem-leitor', re: /^O leitor não está disponível agora\. Digite a chave\.?$/, s: [
            'O leitor não tá disponível agora. Digita a chave na mão.',
            'Leitor fora do ar. Vai ter que digitar a chave.',
            'Sem leitor por enquanto. Digita a chave.'] },
        { id: 'xml-toque-copiar', re: /^Toque na chave abaixo para copiar\.?$/, s: [
            'Toca na chave aí embaixo pra copiar.',
            'Toca na chave pra copiar. Simples assim.',
            'A chave tá aí embaixo. Toca nela pra copiar.'] },
        { id: 'xml-sem-campo', re: /^Não achei o campo de importar XML\.?$/, s: [
            'Não achei o campo de importar o XML. Confere se você está na Entrada de NF.',
            'Campo de importar XML sumiu. Confere a tela.',
            'Não encontrei onde importar o XML.'] },
        { id: 'agenda-lembrete-salvo', re: /^Lembrete salvo\.?$/, s: [
            'Lembrete guardado. Não some mais.',
            'Salvei o lembrete. Agora é só não esquecer.',
            'Tá anotado. O lembrete não some mais.'] },
        { id: 'agenda-lembrete-excluido', re: /^Lembrete excluído\.?$/, s: [
            'Lembrete apagado. Menos um.',
            'Excluí o lembrete. Já era.',
            'Lembrete fora. Ninguém sentirá falta.'] },
        { id: 'agenda-escolha-salva', re: /^Escolha salva\.?$/, s: [
            'Escolha guardada. Tá valendo.',
            'Salvei a escolha. Pode seguir.',
            'Tá guardado o que você escolheu. Segue o jogo.'] },
        { id: 'agenda-registrado', re: /^Registrado\.?$/, s: [
            'Anotado. Tá no caderno.',
            'Registrei. Tá guardado.',
            'Tá registrado. Pode seguir.'] },
        { id: 'agenda-voltou-pendente', re: /^Voltou para pendente\.?$/, s: [
            'Voltou pra pendente. De novo na fila.',
            'De volta pra pendente. A fila agradece.',
            'Voltou pra lista de pendente. Não escapou.'] },
        { id: 'agenda-data-final', re: /^A data final não pode ser antes da inicial\.?$/, s: [
            'Data final antes da inicial não dá. Confere as datas.',
            'Final antes do começo? Nem o relógio aceita.',
            'A inicial vem primeiro. Confere as datas aí.'] },
        { id: 'agenda-sem-data', re: /^Escolha a data\.?$/, s: [
            'Falta escolher a data. Sem ela não anda.',
            'Escolhe a data aí. Eu não adivinho.',
            'Sem data não tem lembrete. Escolhe uma.'] },
        { id: 'agenda-sem-hora', re: /^Informe a hora da reunião\.?$/, s: [
            'Falta a hora da reunião. Que horas é?',
            'Informa a hora da reunião. Sem hora não marca.',
            'Que horas é a reunião? Preciso saber.'] },
        { id: 'agenda-sem-calendario', re: /^Não consegui carregar o calendário\.?$/, s: [
            'O calendário não carregou. Tenta de novo.',
            'Não consegui abrir o calendário. Deve tá de folga.',
            'Calendário fora do ar. Tenta outra vez.'] },
        { id: 'agenda-calendario-ok', re: /^O calendário já está carregado\.?$/, s: [
            'O calendário já tá carregado. Pode usar.',
            'Calendário pronto. Já carregou.',
            'Já carregou o calendário. Vai em frente.'] },
        // 2.92.0 — Batch B: específicas que precisam vir antes das genéricas (têm detalhe próprio).
        { id: 'erro-salvar-art', re: /^Erro ao salvar (a NF|a nota|o destino|o histórico do ERP|o recurso fixo|o recurso)\.?( Tente (novamente|de novo)\.)?$/, s: [
            'Não salvou $1. O sistema resolveu fazer greve sozinho. Tenta de novo.',
            'Deu erro ao salvar $1. Na hora H ele sempre arruma uma desculpa. Tenta outra vez.',
            'Salvar $1 era o único trabalho dele e ele deu um jeito de falhar. Tenta de novo.'] },
        { id: 'erro-salvar-anotacao', re: /^Erro ao salvar anotação\.?$/, s: [
            'Não salvou a anotação. O sistema resolveu fazer greve sozinho. Tenta de novo.',
            'A anotação não salvou. Tenta de novo, que desistir não é opção.',
            'Salvar a anotação deu erro. Claro que ia ser logo agora.'] },
        { id: 'erro-processar-relatorio', re: /^Erro ao processar o relatório\. Veja o console para detalhes\.?$/, s: [
            'Não consegui processar o relatório. Os detalhes estão no console, se tiver paciência.',
            'Processar o relatório deu erro. Vê o console pra saber o que foi.',
            'O relatório não processou. O console sabe o motivo.'] },
        { id: 'nao-consegui-salvar-firebase', re: /^Não consegui salvar\. Confira o acesso e as regras do Firestore\.?$/, s: [
            'Não salvou. Confere o acesso e as regras do Firestore, que o problema tá por lá.',
            'Salvar falhou. Dá uma olhada no acesso e nas regras do Firestore.',
            'Não foi salvar. O Firestore que barrou — confere o acesso e as regras.'] },
        { id: 'nao-interpretar', re: /^Não consegui interpretar esse texto\. Confira se é o relatório de fornecedores ganhadores\.?$/, s: [
            'Não consegui entender esse texto. Confere se é o relatório de fornecedores ganhadores.',
            'Esse texto não fez sentido pra mim. Vê se é o relatório de fornecedores ganhadores.',
            'Não interpretei o texto. Confere se colou o relatório certo.'] },
        { id: 'nao-foi-colar', re: /^Não foi possível colar\. Verifique a permissão de área de transferência\.?$/, s: [
            'Não consegui colar. Confere a permissão da área de transferência.',
            'Colar não foi. Vê se a permissão da área de transferência tá liberada.',
            'Não deu pra colar. A permissão da área de transferência que barrou.'] },
        { id: 'nao-foi-salvar-firebase', re: /^Não foi possível salvar \(permissão do Firebase\?\)\.?$/, s: [
            'Não salvou. Pode ser permissão do Firebase — confere lá.',
            'Salvar não foi. Checa a permissão do Firebase.',
            'Não deu pra salvar. O Firebase que barrou, provavelmente.'] },
        // 2.92.0 — Batch B: genéricas com captura do verbo.
        { id: 'nao-consegui', re: /^Não consegui ([a-zà-úç]+?)(?:\s|$|\.|!)/, s: [
            'Tentei $1 e não foi. O sistema resolveu não colaborar.',
            'Não deu pra $1. Tenta de novo, que desistir não é opção.',
            'Falhou na hora de $1. Mais uma pro caderninho.'] },
        { id: 'nao-consegui-so', re: /^Não consegui\.?( Tente (novamente|de novo)\.)?$/, s: [
            'Não deu. Tenta de novo.',
            'Falhou. E ninguém ficou surpreso.',
            'Não foi. Tenta outra vez.'] },
        { id: 'erro-ao', re: /^Erro ao ([a-zà-úç]+?)(?:\s|$|\.|!)/, s: [
            'Deu erro ao $1. Na hora H ele sempre arruma uma desculpa. Tenta de novo.',
            'Não deu pra $1. O sistema resolveu não colaborar.',
            'Falhou na hora de $1. Mais uma pro caderninho.'] },
        { id: 'nao-foi-possivel', re: /^Não foi possível ([a-zà-úç]+?)(?:\s|$|\.|!)/, s: [
            'Não deu pra $1. O sistema resolveu não colaborar.',
            'Impossível $1 agora. Tenta de novo depois.',
            'Não rolou $1. Tenta outra vez.'] },
        // 2.92.0 — Batch B: nada / não há / nenhum.
        { id: 'nada-arquivar', re: /^Nada para arquivar — só restam notas pendentes\.?$/, s: [
            'Nada pra arquivar. Só sobraram as pendentes, e essas não arquivam.',
            'Arquivar o quê? Só tem pendente por aqui.',
            'Só tem pendente. Não tem nada pra arquivar.'] },
        { id: 'nada-gerar-saida', re: /^Nada para gerar — a saída de texto está vazia\.?$/, s: [
            'Gerar o quê? A saída de texto tá vazia.',
            'Nada pra gerar — a saída tá vazia.',
            'A saída de texto tá vazia. Nada pra gerar.'] },
        { id: 'nada-exportar-filtro', re: /^Nada para exportar com esse filtro\.?$/, s: [
            'Com esse filtro não tem nada pra exportar. Tenta outro.',
            'Nada pra exportar. O filtro tá caprichado demais.',
            'Esse filtro não deixou nada pra exportar. Afrouxa ele.'] },
        { id: 'nada-salvar-relatorio', re: /^Nada pra salvar — processe um relatório primeiro\.?$/, s: [
            'Salvar o quê? Processa um relatório antes.',
            'Nada pra salvar por enquanto. Processa um relatório primeiro.',
            'Sem relatório processado não tem o que salvar.'] },
        { id: 'nada-alterar', re: /^Nada a alterar neste pedido\.?$/, s: [
            'Nada pra alterar nesse pedido. Tá tudo no lugar.',
            'Nesse pedido não tem nada pra alterar.',
            'Nada a alterar. O pedido tá como tá.'] },
        { id: 'nada-alterado', re: /^Nada foi alterado\.?$/, s: [
            'Nada mudou. Tá tudo igual.',
            'Nada alterado. Ficou como estava.',
            'Não mudou nada. Tá tudo igual.'] },
        { id: 'nada-aprender', re: /^Nada novo para aprender: o que bate já está associado\.?$/, s: [
            'Já sei tudo que tinha pra aprender. O resto já tá associado.',
            'Nada novo. O que bate já tá associado.',
            'Não aprendi nada novo. O que bate já tá associado.'] },
        { id: 'sem-duplicidade', re: /^Não há (mais )?duplicidade detectada nesta NF\.?$/, s: [
            'Sem duplicidade nessa NF. Pode seguir.',
            'Nenhuma duplicidade detectada. Tá limpo.',
            'Nada duplicado por aqui. Segue o jogo.'] },
        { id: 'nenhum-defasado', re: /^Nenhum item defasado: tudo já está atualizado\.?$/, s: [
            'Tudo atualizado. Nenhum item defasado por aqui.',
            'Zero item defasado. Tudo em dia.',
            'Nenhum defasado. Tá tudo em dia, pode acreditar.'] },
        { id: 'nenhuma-nota-importar', re: /^Nenhuma nota marcada para importar\.( Se é só pra salvar os dados do ERP, use "Alimentar Histórico do ERP" acima\.)?$/, s: [
            'Nada marcado pra importar. Pra salvar só os dados do ERP, usa o "Alimentar Histórico do ERP".',
            'Nenhuma nota marcada. Se for só salvar os dados do ERP, o botão é o "Alimentar Histórico do ERP".',
            'Sem nota marcada pra importar. O "Alimentar Histórico do ERP" resolve se for só salvar os dados.'] },
        { id: 'nenhuma-sugestao', re: /^Nenhuma sugestão bate em tudo \(valor, datas e itens\): confira as demais uma a uma\.?$/, s: [
            'Nenhuma sugestão fechou em tudo. Vai ter que conferir uma por uma.',
            'Nenhuma bateu em tudo. Confere as demais na mão, uma a uma.',
            'Nenhuma sugestão serviu pra tudo. Confere uma a uma.'] },
        { id: 'nenhum-reconhecido', re: /^Nenhum (fornecedor\/item|produto) reconhecido nesse texto\.?$/, s: [
            'Não reconheci nenhum $1 nesse texto. Confere o formato.',
            'Nada de $1 reconhecido nesse texto. Vê se é o arquivo certo.',
            'Nenhum $1 nesse texto. O formato pode estar errado.'] },
        { id: 'nenhum', re: /^Nenhum(a)? ([a-zà-úç ]+?)(?:\.|!|$)/, s: [
            'Nada por aqui. Procurei e não achei.',
            'Zero. Nem sinal disso.',
            'Não achei nada. Ou não existe, ou tá se escondendo.'] },
        // 2.92.0 — Batch B: instruções (Selecione / Escolha / Informe / Preencha).
        { id: 'selecione-copie', re: /^Selecione e copie (manualmente|o texto)\.?$/, s: [
            'Seleciona e copia na mão. O automático não quis.',
            'Copia manual: seleciona o texto e copia.',
            'Seleciona aí e copia. Vai ter que ser na mão.'] },
        { id: 'selecione-arquivo', re: /^Selecione um arquivo \.txt do relatório\.?$/, s: [
            'Falta escolher o arquivo .txt do relatório.',
            'Seleciona o arquivo .txt do relatório aí.',
            'Preciso do arquivo .txt do relatório. Seleciona ele.'] },
        { id: 'selecionei-texto', re: /^Selecionei o texto: toque em Copiar no menu do iPhone\.?$/, s: [
            'Texto selecionado. Toca em Copiar no menu do iPhone.',
            'Texto selecionado. Copia aí no menu do iPhone.',
            'Tá selecionado. Toca em Copiar no menu do iPhone.'] },
        { id: 'selecione', re: /^Selecione ([a-zà-úç ]+?)(?:\.|!|$)/, s: [
            'Falta selecionar $1. Eu não adivinho.',
            'Seleciona $1 aí. Sem isso não anda.',
            'Preciso que você selecione $1.'] },
        { id: 'escolha', re: /^Escolha ([a-zà-úç ]+?)(?:\.|!|$)/, s: [
            'Falta escolher $1. Eu não adivinho.',
            'Escolhe $1 aí. Sem isso não anda.',
            'Preciso que você escolha $1.'] },
        { id: 'informe-fator', re: /^Informe um fator maior que zero(?: \(ex\.: 1, 10, 0,5\))?\.?$/, s: [
            'Falta o fator. Tem que ser maior que zero.',
            'Informa um fator maior que zero aí.',
            'O fator tem que ser maior que zero. Pode ser 1, 10 ou 0,5.'] },
        { id: 'informe', re: /^Informe ([a-zà-úç ]+?)(?:\.|!|$)/, s: [
            'Falta informar $1. Sem isso não anda.',
            'Informa $1 aí. Eu não adivinho.',
            'Preciso de $1. Informa aí.'] },
        { id: 'preencha-lote', re: /^Preencha Lote e Validade em todos os materiais avariados\.?$/, s: [
            'Falta Lote e Validade nos materiais avariados. Preenche aí.',
            'Lote e Validade faltando nos avariados. Preenche pra registrar.',
            'Os avariados precisam de Lote e Validade. Preenche aí.'] },
        { id: 'preencha-fornecedor', re: /^Preencha ao menos o Fornecedor, ou registre uma observação livre\.?$/, s: [
            'Falta o Fornecedor. Ou registra uma observação livre.',
            'Sem Fornecedor não registra. Ou então uma observação livre.',
            'Ou o Fornecedor, ou uma observação livre. Escolhe um.'] },
        { id: 'preencha-fornecedor-div', re: /^Preencha o Fornecedor pra registrar uma divergência\.?$/, s: [
            'Falta o Fornecedor pra registrar a divergência.',
            'Preenche o Fornecedor. Sem ele não registra divergência.',
            'Pra registrar a divergência, falta o Fornecedor.'] },
        { id: 'preencha', re: /^Preencha ([a-zà-úç ]+?)(?:\.|!|$)/, s: [
            'Falta preencher $1. Sem isso não anda.',
            'Preenche $1 aí. Eu não adivinho.',
            'Preciso de $1 preenchido.'] },
        // 2.92.0 — Batch C: sucesso com segunda frase ou detalhe (antes das genéricas de verbo).
        { id: 'ok-logo-salva', re: /^Logo salva\. Ajuste o enquadramento logo abaixo, se precisar\.?$/, s: [
            'Salvei a logo. Ajusta o enquadramento aí embaixo, se precisar.',
            'Logo guardada. Dá uma olhada no enquadramento aí embaixo.',
            'A logo tá salva. Ajusta o enquadramento logo abaixo.'] },
        { id: 'ok-ocorrencia-excluida', re: /^Ocorrência excluída\. Dá pra restaurar em "Excluídas"\.?$/, s: [
            'Excluí a ocorrência. Tá em "Excluídas", dá pra voltar.',
            'Ocorrência fora. Se precisar, tá em "Excluídas".',
            'Apaguei a ocorrência. Restaura em "Excluídas" se mudar de ideia.'] },
        { id: 'ok-vinculado-nada', re: /^Vinculado\. Nada foi apagado\.?$/, s: [
            'Liguei os dois. Nada sumiu no processo.',
            'Tá vinculado. Tudo intacto.',
            'Vinculei. Pode conferir que nada sumiu.'] },
        { id: 'ok-vinculados-mesmo', re: /^Vinculados como o mesmo fornecedor\. Nenhum CNPJ foi apagado ou movido\.?$/, s: [
            'Juntei como o mesmo fornecedor. CNPJ nenhum foi apagado nem movido.',
            'Vinculados. Os CNPJs continuam todos no lugar.',
            'Tá tudo vinculado como o mesmo fornecedor. Nada sumiu.'] },
        { id: 'ok-unidos', re: /^Unidos\. Nenhum cadastro foi apagado\.?$/, s: [
            'Juntei os dois. Cadastro nenhum sumiu.',
            'Unidos. Tudo intacto.',
            'Tá unido. Pode conferir que nada sumiu.'] },
        { id: 'ok-desvinculado', re: /^Fornecedor desvinculado\. Nenhum CNPJ foi apagado\.?$/, s: [
            'Desvinculei o fornecedor. Os CNPJs continuam todos lá.',
            'Fornecedor solto. Nenhum CNPJ sumiu.',
            'Desvinculado. CNPJ nenhum foi apagado.'] },
        { id: 'ok-decisao', re: /^Decisão registrada\. Ela é gravada junto com a NF ao salvar\.?$/, s: [
            'Registrei a decisão. Ela vai junto com a NF quando salvar.',
            'Decisão anotada. Salva junto com a NF.',
            'Tá registrada a decisão. Ela grava junto com a NF.'] },
        { id: 'ok-foto', re: /^Foto de segurança gerada\. Guarde o arquivo\.?$/, s: [
            'Gerei a foto de segurança. Guarda o arquivo.',
            'Foto gerada. Guarda o arquivo num lugar seguro.',
            'A foto de segurança tá pronta. Guarda o arquivo.'] },
        { id: 'ok-tratamento', re: /^Tratamento desfeito: o item voltou a ficar sem associação\.?$/, s: [
            'Desfiz o tratamento. O item tá sem associação de novo.',
            'O item tá solto de novo. Sem associação.',
            'Tratamento desfeito. Volta tudo como era.'] },
        { id: 'ok-nf-financeiro', re: /^NF enviada ao financeiro — está em Arquivadas\.?$/, s: [
            'NF enviada pro financeiro. Já tá em Arquivadas.',
            'Mandei a NF pro financeiro. Tá em Arquivadas.',
            'NF no financeiro. Arquivada.'] },
        { id: 'ok-nf-nao-vai', re: /^NF marcada como "Não vai ao financeiro" — está em Arquivadas, com a etiqueta Direta\.?$/, s: [
            'Marquei a NF como "Não vai ao financeiro". Arquivada, com a etiqueta Direta.',
            'NF arquivada como Direta. Não vai pro financeiro.',
            'Tá marcada como "Não vai ao financeiro". Arquivada com a etiqueta Direta.'] },
        { id: 'ok-nf-direta', re: /^NF marcada como compra direta\.?$/, s: [
            'Marquei como compra direta. Pode seguir.',
            'Compra direta marcada na NF.',
            'Tá como compra direta. Resolvido.'] },
        { id: 'ok-nf-volta', re: /^NF de volta para "Em aberto"\.?$/, s: [
            'A NF voltou pra "Em aberto". De volta ao jogo.',
            'NF de volta. Tá em aberto outra vez.',
            'Voltou pra "Em aberto". Tá na fila de novo.'] },
        { id: 'ok-nf-desarquivada', re: /^NF desarquivada — importe o relatório de novo e marque a NF pra levá-la de volta ao Repasse de NF\.?$/, s: [
            'Desarquivei a NF. Agora importa o relatório de novo e marca ela pro Repasse de NF.',
            'NF fora do arquivo. Importa o relatório de novo e leva ela de volta pro Repasse.',
            'Tá desarquivada. Importa o relatório de novo e marca a NF pro Repasse de NF.'] },
        { id: 'ok-nota-arquivada', re: /^Nota arquivada\.?$/, s: [
            'Arquivei a nota. Tá guardada.',
            'Nota no arquivo. Uma a menos.',
            'Arquivada. Pode seguir.'] },
        { id: 'ok-nota-editada', re: /^Nota editada!?$/, s: [
            'Editei a nota. Pode seguir.',
            'A nota tá editada. Segue o jogo.',
            'Edição feita. Tá valendo.'] },
        { id: 'ok-pronto-logo', re: /^Pronto\. Só ficou a logo escolhida\.?$/, s: [
            'Feito. Só a logo escolhida ficou.',
            'Pronto. Só sobrou a logo escolhida.',
            'Só a logo escolhida ficou. O resto foi embora.'] },
        { id: 'ok-dados-padrao', re: /^Dados padrão aplicados\.?$/, s: [
            'Apliquei os dados padrão. Pode seguir.',
            'Dados padrão no lugar. Pronto.',
            'Tá aplicado o padrão. Segue o jogo.'] },
        { id: 'ok-aparelho', re: /^Aparelho removido da lista\.?$/, s: [
            'Tirei o aparelho da lista. Já era.',
            'Aparelho fora da lista. Menos um.',
            'Removi o aparelho da lista. Pronto.'] },
        { id: 'ok-cotacao-removida', re: /^Cotação removida da NF\.?$/, s: [
            'Tirei a cotação da NF. Pronto.',
            'Cotação fora da NF. Resolvido.',
            'Removi a cotação da NF. Pode seguir.'] },
        { id: 'ok-conta-excluida', re: /^Conta excluída da lista\.?$/, s: [
            'Tirei a conta da lista. Já era.',
            'Conta fora da lista. Menos uma.',
            'Removi a conta da lista. Pronto.'] },
        { id: 'ok-auditoria-anotacao', re: /^Auditoria salva como anotação!?$/, s: [
            'Salvei a auditoria como anotação. Pode seguir.',
            'Auditoria virou anotação. Tá salva.',
            'Virou anotação. Tá guardada.'] },
        { id: 'ok-campos', re: /^Campos preenchidos com a nota do histórico\. Confira antes de salvar\.?$/, s: [
            'Preenchi os campos com a nota do histórico. Confere antes de salvar.',
            'Campos prontos, com os dados do histórico. Confere antes de salvar.',
            'Os campos já vieram com a nota do histórico. Confere antes de salvar.'] },
        { id: 'ok-lista-reordenada', re: /^Lista reordenada por Recurso!?$/, s: [
            'Reordenei por Recurso. Pode conferir.',
            'Lista na ordem de Recurso. Pronto.',
            'Tá reordenada por Recurso. Dá uma olhada.'] },
        { id: 'ok-cadastrado-proximo', re: /^Cadastrado ✓ · próximo\.?$/, s: [
            'Cadastrado. Próximo!',
            'Cadastrado. Bora pro próximo.',
            'Cadastrado. Já pode ir pro próximo.'] },
        // 2.92.0 — Batch C: sucesso por verbo (sem dígitos nem "#" no meio: texto com dado próprio fica neutro).
        { id: 'ok-salvo-so', re: /^(Salvo|Salva)( ✓)?\.?$/, s: [
            'Tá salvo. Uma a menos.',
            'Guardado. Pode seguir.',
            'Salvei. Tá no lugar.'] },
        { id: 'ok-salvo', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (salvo|salva|salvos|salvas)[.!]? ?✓?$/, s: [
            'Guardado. Tá no lugar.',
            'Salvei. Pode seguir.',
            'Tá salvo. Uma a menos.'] },
        { id: 'ok-atualizado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (atualizado|atualizada|atualizados|atualizadas)[.!]? ?✓?$/, s: [
            'Atualizei. Tá em dia.',
            'Atualizado. Pode conferir.',
            'Tá atualizado. Uma a menos.'] },
        { id: 'ok-excluido', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (excluído|excluída|excluídos|excluídas|removido|removida|removidos|removidas)[.!]? ?✓?$/, s: [
            'Já era. Menos uma pra se preocupar.',
            'Apagado. Sumiu.',
            'Removido. Ninguém sentirá falta.'] },
        { id: 'ok-criado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (criado|criada|criados|criadas|cadastrado|cadastrada|cadastrados|cadastradas|adicionado|adicionada|adicionados|adicionadas)[.!]? ?✓?$/, s: [
            'Criado. Tá no sistema.',
            'Cadastrei. Pode seguir.',
            'Tá criado. Uma a menos.'] },
        { id: 'ok-vinculado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (vinculado|vinculada|vinculados|vinculadas|desvinculado|desvinculada|desvinculados|desvinculadas)[.!]? ?✓?$/, s: [
            'Vinculado. Tá ligado.',
            'Liguei. Pode seguir.',
            'Tá vinculado. Uma a menos.'] },
        { id: 'ok-confirmado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (confirmado|confirmada|confirmados|confirmadas|registrado|registrada|registrados|registradas)[.!]? ?✓?$/, s: [
            'Confirmado. Tá valendo.',
            'Registrei. Pode seguir.',
            'Tá confirmado. Uma a menos.'] },
        { id: 'ok-baixado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (baixado|baixada|baixados|baixadas)[.!]? ?✓?$/, s: [
            'Baixado. Tá no aparelho.',
            'Baixei. Pode conferir.',
            'Tá baixado. Procura aí nos arquivos.'] },
        { id: 'ok-enviado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (enviado|enviada|enviados|enviadas)[.!]? ?✓?$/, s: [
            'Enviado. Já foi.',
            'Mandei. Pode conferir.',
            'Tá enviado. Segue o jogo.'] },
        { id: 'ok-restaurado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (restaurado|restaurada|restaurados|restauradas)[.!]? ?✓?$/, s: [
            'Restaurado. Voltou como era.',
            'Restaurei. Tá de volta.',
            'De volta ao normal. Pode seguir.'] },
        { id: 'ok-alterado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (alterado|alterada|alterados|alteradas)[.!]? ?✓?$/, s: [
            'Alterado. Tá valendo.',
            'Mudei. Pode conferir.',
            'Tá alterado. Segue o jogo.'] },
        { id: 'ok-limpo', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (limpo|limpa|limpos|limpas)[.!]? ?✓?$/, s: [
            'Limpo. Tá zerado.',
            'Limpei. Pode seguir.',
            'Tá limpo. Uma a menos.'] },
        { id: 'ok-gerado', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (gerado|gerada|gerados|geradas)[.!]? ?✓?$/, s: [
            'Gerado. Pode conferir.',
            'Gerei. Tá pronto.',
            'Tá gerado. Segue o jogo.'] },
        { id: 'ok-desfeito', re: /^[A-ZÀ-Ú][^.#\d]{2,40} (desfeito|desfeita|desfeitos|desfeitas)[.!]? ?✓?$/, s: [
            'Desfeito. Voltou como era.',
            'Desfiz. Tá como antes.',
            'Desfeito. Ninguém sentirá falta.'] },
        // 2.92.0 — Batch D: afirmações e estados específicos.
        { id: 'nf-precisa-pedido', re: /^A NF precisa ficar com ao menos um pedido \(use "Mover esta NF"\)\.?$/, s: [
            'Não dá pra deixar a NF sem pedido. Usa o "Mover esta NF".',
            'A NF tem que ficar com um pedido. Move ela com o "Mover esta NF".',
            'Sem pedido a NF não fica. Usa o "Mover esta NF".'] },
        { id: 'adicione-divergencia', re: /^Adicione ao menos uma divergência ou observação antes de salvar\.?$/, s: [
            'Falta uma divergência ou observação antes de salvar. Adiciona aí.',
            'Adiciona ao menos uma divergência ou observação. Sem isso não salva.',
            'Antes de salvar, adiciona uma divergência ou observação.'] },
        { id: 'pendencia-financeiro', re: /^Ainda há pendência para o financeiro nesta NF\.?$/, s: [
            'Ainda tem pendência pro financeiro nessa NF. Resolve antes.',
            'Essa NF ainda tem pendência pro financeiro.',
            'Pendência pro financeiro nessa NF. Não esquece.'] },
        { id: 'config-nao-carregou', re: /^Algumas configurações não carregaram corretamente\.?$/, s: [
            'Algumas configurações não carregaram. Tenta recarregar.',
            'Configuração não carregou direito. Tenta de novo.',
            'Algumas configurações falharam ao carregar.'] },
        { id: 'anotado-sugestao', re: /^Anotado\. Não volta a ser sugerido\.?$/, s: [
            'Anotei. Não sugiro isso de novo.',
            'Anotado. Não aparece mais como sugestão.',
            'Tá anotado. Não volto a sugerir.'] },
        { id: 'anotado-empresa', re: /^Anotado: não é a mesma empresa\. Não volta a ser sugerido\.?$/, s: [
            'Anotei que não é a mesma empresa. Não sugiro de novo.',
            'Anotado: empresas diferentes. Não aparece mais como sugestão.',
            'Tá anotado que não é a mesma empresa. Não volto a sugerir.'] },
        { id: 'arquivo-carregado', re: /^Arquivo carregado[!.\s]+(?:Toque em|Use o botão) "([^"]+)"\.?$/, s: [
            'Arquivo carregado. Toca em "$1" pra continuar.',
            'Arquivo na mão. Usa o botão "$1".',
            'Carreguei o arquivo. Agora toca em "$1".'] },
        { id: 'associe-spdata', re: /^Associe este item ao SP Data primeiro — o aviso é sinalizado por produto SP Data\.?$/, s: [
            'Primeiro associa o item ao SP Data. O aviso segue o produto.',
            'Sem associar ao SP Data, o aviso não sai. Associa primeiro.',
            'Associa esse item ao SP Data antes. O aviso é por produto.'] },
        { id: 'associe-spdata-item', re: /^Associe o SP Data deste item primeiro\.?$/, s: [
            'Primeiro o SP Data desse item. Depois o resto.',
            'Falta associar o SP Data desse item.',
            'Associa o SP Data aí antes de seguir.'] },
        { id: 'atencao-firebase', re: /^Atenção: o Firebase não liberou a personalização individual; esta opção foi salva para todos\.?$/, s: [
            'O Firebase não liberou personalizar só pra você. Valeu pra todos.',
            'Atenção: sem personalização individual por enquanto. Salvei pra todo mundo.',
            'O Firebase barrou a personalização individual. Salvei pra todos.'] },
        { id: 'auditoria-duplicada', re: /^Auditoria de NF duplicada preparada — confira e salve\.?$/, s: [
            'Auditoria de NF duplicada pronta. Confere e salva.',
            'Preparei a auditoria da NF duplicada. Confere e salva.',
            'Auditoria pronta. Confere e salva que tá esperando.'] },
        { id: 'cadastre-cnpj', re: /^Cadastre pelo menos um CNPJ pra este fornecedor antes de bloquear\.?$/, s: [
            'Sem CNPJ cadastrado não dá pra bloquear. Cadastra um primeiro.',
            'Falta um CNPJ desse fornecedor. Cadastra antes de bloquear.',
            'Bloquear sem CNPJ não vai. Cadastra um aí.'] },
        { id: 'carregue-xml-nf', re: /^Carregue o XML da NF primeiro\.?$/, s: [
            'Falta o XML da NF. Carrega ele antes.',
            'Primeiro o XML da NF. Depois o resto.',
            'Sem o XML da NF não anda. Carrega ele.'] },
        { id: 'carregue-nf', re: /^Carregue uma NF primeiro\.?$/, s: [
            'Falta uma NF. Carrega uma antes.',
            'Primeiro uma NF. Depois o resto.',
            'Sem uma NF não anda. Carrega uma aí.'] },
        { id: 'cole-antes', re: /^Cole ou envie (o arquivo do cadastro|o relatório) antes de processar\.?$/, s: [
            'Cola ou envia $1 antes de processar.',
            'Falta $1. Cola ou envia antes de processar.',
            'Sem $1 não processa. Cola ou envia aí.'] },
        { id: 'cotacao-nao-encontrada', re: /^Cotação não encontrada\.?$/, s: [
            'Não achei a cotação. Confere o número.',
            'Cotação sumida. Vê se é essa mesmo.',
            'Procurei a cotação e não achei. Confere o número.'] },
        { id: 'codigo-original', re: /^Código original mantido pra este item\.?$/, s: [
            'Mantive o código original desse item.',
            'O código original ficou. Não alterei nada.',
            'Não mexi no código original desse item.'] },
        { id: 'digite-nf', re: /^Digite o número da NF\.?$/, s: [
            'Falta o número da NF. Digita aí.',
            'Qual é o número da NF? Digita aí.',
            'Preciso do número da NF. Digita aí.'] },
        { id: 'divergencia-preparada', re: /^Divergência XML × ERP preparada: confira e salve\.?$/, s: [
            'Divergência XML × ERP pronta. Confere e salva.',
            'Preparei a divergência XML × ERP. Confere e salva.',
            'Divergência pronta. Confere e salva que tá esperando.'] },
        { id: 'erro-interno', re: /^Erro interno: campo de texto não encontrado\. Atualize a página \(Ctrl\+Shift\+R\) e tente de novo\.?$/, s: [
            'Deu erro interno. Atualiza a página com Ctrl+Shift+R e tenta outra vez.',
            'Erro interno. Campo de texto sumiu — atualiza a página (Ctrl+Shift+R).',
            'O sistema travou por dentro. Atualiza a página (Ctrl+Shift+R) e tenta de novo.'] },
        { id: 'sem-codigo-spdata', re: /^Essa possibilidade ainda não tem código SP Data — não há como buscar códigos de fornecedor para ela\.?$/, s: [
            'Sem código SP Data, não tem como buscar código de fornecedor pra ela.',
            'Falta código SP Data nessa possibilidade. Sem ele não busca nada.',
            'Essa possibilidade tá sem código SP Data. Não dá pra buscar fornecedor.'] },
        { id: 'cnpj-ja-cadastrado', re: /^Esse CNPJ já está cadastrado pra este fornecedor\.?$/, s: [
            'CNPJ já cadastrado. Tá repetido.',
            'Esse CNPJ já existe nesse fornecedor.',
            'Já tem esse CNPJ nesse fornecedor. Não precisa de novo.'] },
        { id: 'dado-indisponivel', re: /^Esse dado não está disponível para este item\.?$/, s: [
            'Dado indisponível pra esse item. Segue sem ele.',
            'Esse dado não existe pra esse item.',
            'Não tem esse dado pra esse item. Segue o jogo.'] },
        { id: 'ja-e', re: /^Esse já é (o fator aplicado|o item associado|o produto SP Data)\.?$/, s: [
            'Já tá como $1. Pode seguir.',
            'Isso aí já é $1. Nada pra fazer.',
            'Tá feito: já é $1. Segue em frente.'] },
        { id: 'pedido-ja-cotacao', re: /^Esse pedido já tem cotação\.( Para atualizar, use o app\.)?$/, s: [
            'Já tem cotação nesse pedido. Atualizar é pelo app.',
            'Cotação já existe nesse pedido. Pra mexer, usa o app.',
            'Tá com cotação, esse pedido. Pra atualizar, usa o app.'] },
        { id: 'nf-mais-pedido', re: /^Esta NF está em mais de um pedido; ajuste na Entrada de NF\.?$/, s: [
            'Essa NF tá em mais de um pedido. Ajusta na Entrada de NF.',
            'NF em mais de um pedido. Resolve na Entrada de NF.',
            'Essa NF aparece em vários pedidos. Ajusta lá na Entrada de NF.'] },
        { id: 'nf-ja-usa', re: /^Esta NF já usa essa cotação\.?$/, s: [
            'Já tá usando essa cotação. Pode seguir.',
            'Essa cotação já tá nessa NF.',
            'Já usa essa cotação. Pode seguir.'] },
        { id: 'sem-pedido', re: /^Esta (NF|nota)( ainda)? não tem pedido vinculado\.?$/, s: [
            'Essa $1 tá sem pedido vinculado. Vincula uma aí.',
            'Sem pedido vinculado nessa $1. Resolve isso.',
            'Essa $1 não tem pedido. Vincula antes de seguir.'] },
        { id: 'cotacao-sem-itens', re: /^Esta cotação ainda não tem itens com fornecedor ganhador\.?$/, s: [
            'Cotação sem item ganhador por enquanto.',
            'Nenhum item com ganhador nessa cotação ainda.',
            'Essa cotação tá sem ganhador por enquanto.'] },
        { id: 'divergencia-sumiu', re: /^Esta divergência não existe mais: foi alterada em outro aparelho\.?$/, s: [
            'Divergência sumida. Alteraram em outro aparelho.',
            'Essa divergência já era. Mexeram nela em outro aparelho.',
            'Não achei a divergência. Mudaram em outro aparelho.'] },
        { id: 'divergencia-mudou', re: /^Esta divergência não existe mais ou mudou de lugar: foi alterada em outro aparelho\. Volte e abra de novo\.?$/, s: [
            'Divergência sumida ou mudada. Mexeram em outro aparelho. Volta e abre de novo.',
            'Não achei a divergência. Mudou em outro aparelho — abre de novo.',
            'A divergência sumiu ou trocou de lugar. Volta e abre de novo.'] },
        { id: 'nota-sumiu', re: /^Esta nota não existe mais: foi arquivada ou excluída em outro aparelho\.?$/, s: [
            'Nota sumida. Mexeram nela em outro aparelho.',
            'Essa nota já era. Arquivaram ou excluíram por outro aparelho.',
            'Não achei a nota. Arquivaram ou excluíram em outro aparelho.'] },
        { id: 'forn-sumiu', re: /^Este fornecedor não existe mais: foi alterado em outro aparelho\.?$/, s: [
            'Fornecedor sumido. Mexeram nele em outro aparelho.',
            'Esse fornecedor já era. Alteraram por outro aparelho.',
            'Não achei o fornecedor. Alteraram em outro aparelho.'] },
        { id: 'forn-sem-cnpj', re: /^Este fornecedor não tem CNPJ cadastrado: o recurso fixo precisa de CNPJ\.?$/, s: [
            'Sem CNPJ nesse fornecedor. O recurso fixo exige CNPJ.',
            'Falta CNPJ nesse fornecedor. Sem ele o recurso fixo não anda.',
            'Esse fornecedor tá sem CNPJ. O recurso fixo precisa de um.'] },
        { id: 'forn-sem-cnpj-cot', re: /^Este fornecedor não tem CNPJ na cotação: não dá pra marcar\.?$/, s: [
            'Sem CNPJ na cotação, não marca. Cadastra primeiro.',
            'Falta CNPJ na cotação desse fornecedor. Sem ele não marca.',
            'Esse fornecedor tá sem CNPJ na cotação. Não dá pra marcar.'] },
        { id: 'pedido-sem-cnpj', re: /^Este pedido não tem fornecedores com CNPJ\.?$/, s: [
            'Pedido sem fornecedor com CNPJ. Não tem como seguir.',
            'Nenhum fornecedor com CNPJ nesse pedido.',
            'Esse pedido tá sem fornecedor com CNPJ. Cadastra um.'] },
        { id: 'pedido-principal', re: /^Este é o pedido principal da NF\. Mova a NF para outro pedido para trocá-lo\.?$/, s: [
            'Pedido principal da NF. Move a NF pra outro pedido se quiser trocar.',
            'É o pedido principal. Pra trocar, move a NF.',
            'Pra trocar o pedido principal, move a NF pra outro pedido.'] },
        { id: 'fator-invalido', re: /^Fator fixo inválido: use um número inteiro maior que zero ou deixe em branco\.?$/, s: [
            'Fator inválido. Tem que ser inteiro maior que zero, ou em branco.',
            'Esse fator não vale. Inteiro maior que zero, ou deixa em branco.',
            'Fator fixo errado. Usa um inteiro maior que zero, ou deixa em branco.'] },
        { id: 'gere-relatorio', re: /^Gere o relatório primeiro\.?$/, s: [
            'Falta gerar o relatório. Gera antes.',
            'Primeiro o relatório. Depois o resto.',
            'Sem o relatório gerado não anda. Gera ele.'] },
        { id: 'integracao-nao-config', re: /^Integração com o Controle de NFs não configurada\.?$/, s: [
            'Sem integração com o Controle de NFs. Configura aí.',
            'A integração com o Controle de NFs tá faltando.',
            'Falta configurar a integração com o Controle de NFs.'] },
        { id: 'item-direta', re: /^Item marcado como compra direta \(sem cotação do SmartCompras\)\.?$/, s: [
            'Marquei o item como compra direta. Não tem cotação do SmartCompras.',
            'Compra direta marcada. Sem cotação do SmartCompras.',
            'O item tá como compra direta. Sem cotação.'] },
        { id: 'item-nao-encontrado', re: /^Item não encontrado\.?$/, s: [
            'Não achei o item. Confere o nome ou o código.',
            'Item sumido. Vê se é esse mesmo.',
            'Procurei o item e não achei. Confere o código.'] },
        { id: 'ja-vazio', re: /^Já está vazio\.?$/, s: [
            'Já tá vazio. Não tem nada aí.',
            'Vazio. Já tava assim.',
            'Já tá vazio. Nada pra fazer.'] },
        { id: 'mantenha-material', re: /^Mantenha ao menos um material\.?$/, s: [
            'Deixa ao menos um material. Sem ele não fecha.',
            'Precisa de ao menos um material. Não apaga tudo.',
            'Não dá pra zerar. Deixa ao menos um material.'] },
        { id: 'marque-devolver', re: /^Marque os itens a devolver\.?$/, s: [
            'Marca aí o que vai devolver.',
            'Falta marcar os itens pra devolver.',
            'Quais itens vão devolver? Marca aí.'] },
        { id: 'nf-nao-controle', re: /^NF não encontrada no Controle de NFs\.?$/, s: [
            'Não achei essa NF no Controle de NFs. Confere o número.',
            'NF sumida no Controle de NFs. Vê se é essa mesmo.',
            'Procurei no Controle de NFs e não achei. Confere o número.'] },
        { id: 'nf-nao-historico', re: /^NF não encontrada no histórico\.?$/, s: [
            'Não achei essa NF no histórico. Confere o número.',
            'NF sumida no histórico. Vê se é essa mesmo.',
            'Procurei no histórico e não achei. Confere o número.'] },
        { id: 'nota-nao-encontrada', re: /^Nota não encontrada\.?$/, s: [
            'Não achei a nota. Confere o número.',
            'Nota sumida. Vê se é essa mesmo.',
            'Procurei a nota e não achei. Confere o número.'] },
        { id: 'nao-achei-alteracoes', re: /^Não achei alterações nesse texto\. Abra o Histórico de Pedidos e toque no marcador de novo\.?$/, s: [
            'Nada de alteração nesse texto. Abre o Histórico de Pedidos e tenta o marcador de novo.',
            'Não encontrei alteração aí. Histórico de Pedidos, marcador de novo.',
            'Esse texto não tem alteração. Abre o Histórico de Pedidos e toca no marcador de novo.'] },
        { id: 'xml-original', re: /^O XML original desta NF não está guardado \(NF antiga ou arquivo muito grande\)\.?$/, s: [
            'XML original sumido. NF antiga ou arquivo muito grande.',
            'Sem XML original dessa NF. Pode ser NF antiga ou arquivo grande.',
            'O XML original não tá guardado. NF antiga ou arquivo grande demais.'] },
        { id: 'campo-fornecedor', re: /^O campo 'Fornecedor' é obrigatório\.?$/, s: [
            'Falta o Fornecedor. É obrigatório.',
            'Sem Fornecedor não vai. O campo é obrigatório.',
            'Preenche o Fornecedor. Não dá pra deixar em branco.'] },
        { id: 'nome-branco', re: /^O nome não pode ficar em branco\.?$/, s: [
            'Nome em branco não dá. Preenche.',
            'Falta o nome. Não pode ficar em branco.',
            'Escreve o nome aí. Em branco não vai.'] },
        { id: 'origem-sem-recurso', re: /^Origem sem recurso configurado\.?$/, s: [
            'Essa origem tá sem recurso. Configura aí.',
            'Sem recurso nessa origem. Resolve antes de seguir.',
            'Falta configurar o recurso dessa origem.'] },
        { id: 'equip-nao-carregou', re: /^Os equipamentos ainda não carregaram; aguarde um instante e tente de novo\.?$/, s: [
            'Equipamento ainda carregando. Aguenta um pouco e tenta de novo.',
            'Os equipamentos não carregaram ainda. Dá um tempo e tenta outra vez.',
            'Ainda carregando os equipamentos. Espera um instante.'] },
        { id: 'permissao-negada', re: /^Permissão negada ou não suportada\. Cole manualmente \(Ctrl\+V\)\.?$/, s: [
            'Sem permissão pra colar. Vai ter que ser Ctrl+V na mão.',
            'Colar automático não foi. Cola manual com Ctrl+V.',
            'O navegador não deixou colar. Ctrl+V na mão.'] },
        { id: 'pode-fechar', re: /^Pode fechar esta janela\.?$/, s: [
            'Fecha a janela. Já acabou.',
            'Pode fechar. Tá tudo certo por aqui.',
            'Janela liberada. Pode fechar.'] },
        { id: 'sem-origem', re: /^Sem origem \(destino\) definida para esta NF: escolha Santa Casa ou CTI em "Dados desta NF" \(ou defina na cotação do pedido\)\.?$/, s: [
            'Sem origem definida pra essa NF. Escolhe Santa Casa ou CTI em "Dados desta NF".',
            'Falta a origem dessa NF. Santa Casa ou CTI, em "Dados desta NF".',
            'Origem não definida. Escolhe Santa Casa ou CTI nos dados da NF.'] },
        { id: 'sem-recurso', re: /^Sem recurso único conhecido para esta nota — escolha em Editar\.?$/, s: [
            'Não sei o recurso dessa nota. Escolhe em Editar.',
            'Recurso desconhecido. Escolhe em Editar.',
            'Essa nota tá sem recurso conhecido. Escolhe em Editar.'] },
        { id: 'sincronizando', re: /^Sincronizando\.\.\.?$/, s: [
            'Sincronizando. Já já acaba.',
            'Sincronizando. Não fecha não.',
            'Aguenta um pouco. Tá sincronizando.'] },
        { id: 'so-recebidas', re: /^Só NFs "Recebidas" podem ir como "Não vai ao financeiro"\.?$/, s: [
            'Só NF "Recebida" vai como "Não vai ao financeiro".',
            'Só as Recebidas viram "Não vai ao financeiro".',
            'Essa NF não tá Recebida. Só as Recebidas vão pra lá.'] },
        { id: 'area-vazia', re: /^Área de transferência vazia\.?$/, s: [
            'Nada na área de transferência. Copia primeiro.',
            'Copia alguma coisa antes. Tá vazio por aqui.',
            'Não tem nada copiado. Copia primeiro.'] },
        { id: 'marcacao-nao-gravou', re: /^A marcação não ficou gravada\. Tente de novo; se repetir, me avise\.?$/, s: [
            'Marcação não gravou. Tenta outra vez — se repetir, me avisa.',
            'Não gravou a marcação. Tenta de novo; se insistir, me avisa.',
            'A marcação não pegou. Tenta de novo e me avisa se repetir.'] },
        { id: 'cnpj-invalido', re: /^CNPJ inválido ou é um valor placeholder — confira os dígitos\.?$/, s: [
            'CNPJ inválido ou placeholder. Confere os dígitos.',
            'Esse CNPJ não vale. Confere os dígitos aí.',
            'CNPJ errado ou placeholder. Dá uma olhada nos dígitos.'] },
        { id: 'envie-png', re: /^Envie um arquivo PNG\.?$/, s: [
            'Preciso de um PNG. Manda um arquivo PNG.',
            'Só PNG. Envia um arquivo PNG.',
            'Formato errado. Manda um PNG.'] },
        { id: 'xml-invalido', re: /^Esse arquivo não é um XML válido \(a extensão \.txt não é problema; o conteúdo precisa começar com <\?xml ou <nfeProc\)\.?$/, s: [
            'Arquivo inválido. O conteúdo tem que começar com <?xml ou <nfeProc.',
            'Não é XML válido. O conteúdo precisa começar com <?xml ou <nfeProc.',
            'Esse arquivo não vale como XML. O conteúdo tem que começar com <?xml ou <nfeProc.'] },
        { id: 'forn-nao-encontrado', re: /^Fornecedor cadastrado não encontrado\.?$/, s: [
            'Não achei esse fornecedor cadastrado. Confere o nome.',
            'Fornecedor sumido. Vê se tá cadastrado mesmo.',
            'Procurei o fornecedor e não achei. Confere o nome.'] },
        { id: 'logo-grande', re: /^Logo muito grande \(máx\. 1 MB\)\. Use uma imagem menor\.?$/, s: [
            'Essa logo passou de 1 MB. Manda uma menor.',
            'Logo grande demais. Máximo 1 MB — usa uma imagem menor.',
            'A logo não cabe. Usa uma imagem menor, até 1 MB.'] },
        { id: 'modulo-equip', re: /^Módulo de equipamentos não carregou\.?$/, s: [
            'Equipamentos não carregaram. Recarrega e tenta outra vez.',
            'Módulo de equipamentos fora do ar. Tenta de novo.',
            'Os equipamentos não carregaram. Tenta recarregar.'] },
        { id: 'recurso-nao-refletiu', re: /^O recurso foi salvo na NF, mas não consegui refletir na nota do Repasse de NF\.?$/, s: [
            'Recurso salvo na NF. Na nota do Repasse não refletiu — dá uma olhada.',
            'Salvei o recurso na NF, mas a nota do Repasse não pegou. Confere.',
            'O recurso tá na NF, mas não chegou na nota do Repasse. Confere lá.'] },
        { id: 'so-contas-especiais', re: /^Só contas com acesso especial podem criar contas\.?$/, s: [
            'Só conta com acesso especial cria conta. Essa não é uma delas.',
            'Criar conta é só pra quem tem acesso especial.',
            'Sua conta não cria conta. Só as especiais.'] },
        // 2.92.0 — Batch E: textos dinâmicos com dado próprio (o dado vai em $1 e é preservado).
        { id: 'nota-dados', re: /^Nota atualizada com os dados da (ERP|XML)\.?$/, s: [
            'Atualizei a nota com os dados da $1. Pode conferir.',
            'A nota pegou os dados da $1. Tá valendo.',
            'Dados da $1 na nota. Atualizei tudo.'] },
        { id: 'cotacao-pedido-criada', re: /^Cotação do pedido #(\d+) criada\. Defina a Origem no app quando puder\.?$/, s: [
            'Criei a cotação do pedido #$1. Define a Origem no app quando der.',
            'A cotação do pedido #$1 tá criada. Falta definir a Origem no app.',
            'Cotação do pedido #$1 pronta. Define a Origem no app quando puder.'] },
        { id: 'cotacao-pedido-adicionada', re: /^Cotação do pedido #(\d+) adicionada\.?$/, s: [
            'Adicionei a cotação do pedido #$1. Tá lá.',
            'A cotação do pedido #$1 tá adicionada. Pode conferir.',
            'Tá adicionada a cotação do pedido #$1.'] },
        { id: 'escolha-xml-pedido', re: /^Escolha o XML do pedido #(\d+)\.?$/, s: [
            'Escolhe o XML do pedido #$1 aí. Qual é o certo?',
            'Falta escolher o XML do pedido #$1.',
            'Escolhe o XML do pedido #$1. Sem ele não anda.'] },
        { id: 'historico-pedido', re: /^Ainda não há histórico salvo do pedido (\d+)\.?$/, s: [
            'Ainda não tem histórico salvo desse pedido #$1.',
            'Sem histórico salvo do pedido #$1 por enquanto.',
            'Histórico do pedido #$1 ainda não existe.'] },
        { id: 'havia-itens', re: /^Havia itens de outro pedido: gerei só o pedido (\d+)\. Repita para os demais\.?$/, s: [
            'Tinha item de outro pedido. Gerei só o pedido #$1 — repete pros demais.',
            'Item de outro pedido misturado. Gerei só o #$1. Repete pros demais.',
            'Gerei só o pedido #$1. Tinha item de outro pedido — repete pros demais.'] },
        { id: 'sem-permissao-conta', re: /^Sua conta não tem permissão para (.+?)\. Fale com o administrador\.?$/, s: [
            'Sua conta não tem permissão pra $1. Fala com quem manda.',
            'Sem permissão pra $1 nessa conta. Fala com o administrador.',
            'Sua conta não tem permissão pra $1. Pede pra quem tem.'] },
        { id: 'novo-pedido-acesso', re: /^Novo pedido de acesso: (.+)$/, s: [
            'Chegou pedido de acesso. É $1 — dá uma olhada.',
            'Pedido de acesso novo de $1. Vai lá ver.',
            '$1 pediu acesso. Confere aí.'] },
        { id: 'nf-numero-nao-encontrada', re: /^NF (\d+) não encontrada no app\.?$/, s: [
            'Não achei a NF $1 no app. Confere o número.',
            'NF $1 sumida no app. Vê se é essa mesmo.',
            'Procurei a NF $1 no app e não achei.'] },
    ];
    // Textos fixos (não rotacionam): orientações, telas vazias, saudação. Só valem na linguagem "Sem paciência";
    // na Normal vale o texto original que o chamador já tem.
    const FIXAS = {
        'forn-dica': 'Toca no fornecedor pra abrir o pedido. Na seta do lado estão os produtos que ainda não chegaram. O resumo pra mandar pro fornecedor fica em Início > Resumo de pendências — o documento sai limpo, a bronca fica só aqui.',
        'vazio-saida': { t: 'Nada pra saída por enquanto', p: 'Silêncio total. Aproveita antes que apareça alguma coisa.' },
        'ini-sem-forn': 'Nenhum fornecedor pendente nos pedidos. Alguém entregou no prazo? Anota a data.',
        'ini-sem-nf': { t: 'Nenhuma NF aberta', p: 'Relação vazia. Nem parece o almoxarifado.' },
        'ini-calc': 'Calculando… paciência, a pressa aqui só atrapalha.',
        // 2.92.0 — rótulos e descrições da escolha de avisos da agenda (js/40).
        'ag-av-entregas': 'Entregas — reagentes e controle',
        'ag-av-entregas-d': 'Véspera e dia da entrega. Se passar da janela sem marcar, eu aviso.',
        'ag-av-reunioes': 'Reuniões',
        'ag-av-reunioes-d': 'Véspera e antes do horário. Pra não chegar atrasado.',
        'ag-av-lembretes': 'Outros lembretes',
        'ag-av-lembretes-d': 'Véspera e no dia. Sem desculpa pra esquecer.',
        'ag-av-nfVencendo': 'NFs vencendo hoje ou amanhã',
        'ag-av-nfVencendo-d': 'Notas da relação perto de vencer. Corre que dá tempo.',
        'ag-av-ocorrencias': 'Ocorrências em aberto sem relato',
        'ag-av-ocorrencias-d': 'Divergências que o app achou e você ainda não relatou. Tá esperando.',
        'ag-av-pedidosParados': 'Pedidos parados',
        'ag-av-pedidosParados-d': 'Prazo vencido e sem sinal de entrega. O fornecedor sumiu?'
    };

    // Textos de orientação e telas vazias (2.62.1). Chave = começo do texto original; valor = versão "Sem paciência".
    // A troca é feita por varredura da tela (só <p>, <small>, .empty-state, .ini-vazio) e só quando o texto bate; o original fica guardado para voltar ao Normal.
    const FRASES = [
        ['Procura o lote nos dados atuais', 'Procura o lote nas NFs processadas no app e nas NFs antigas (lotes lidos dos PDFs). Cada resultado diz de onde veio, pra ninguém ter que adivinhar.'],
        ['Um lote por linha. Procura só no modelo novo', 'Um lote por linha. Procura só nas NFs antigas, aquelas que a gente jurava que nunca ia precisar rever.'],
        ['O PDF da NF usa uma fonte parecida com a Times', 'O PDF da NF usa uma fonte parecida com a Times. Quer a fonte exata (a Times New Roman do seu Windows)? Carrega os arquivos aqui. Ficam só neste aparelho (nunca vão pro Firebase nem pro GitHub) e o tamanho e a posição do texto não mudam.'],
        ['Escolha de uma vez os três arquivos', 'Escolhe os três arquivos de uma vez: Normal, Negrito e Itálico (times.ttf, timesbd.ttf e timesi.ttf, na pasta de fontes do Windows). Sem o Itálico, ele usa a fonte padrão. Cada aparelho guarda a sua cópia, então repete no iPhone e no computador. No iPhone, deixa os arquivos no app Arquivos (iCloud Drive). O uso segue a licença que você já tem.'],
        ['Histórico de alterações do SmartCompras', 'Aqui ficam as alterações de quantidade do SmartCompras, guardadas por pedido, pra busca e conferência não dependerem da memória de ninguém.'],
        ['Arraste o botão abaixo para a barra de favoritos', 'Arrasta o botão aí embaixo pra barra de favoritos do Chrome ou do Edge. Sem copiar código, que a gente já sofre o bastante.'],
        ['Depois, abra o Histórico de Pedidos', 'Depois abre o Histórico de Pedidos no SmartCompras e toca no favorito. Abre uma janelinha pra conferir e salvar.'],
        ['No celular não dá para arrastar', 'No celular não dá pra arrastar. Copia o código aí embaixo, cria um favorito qualquer, edita o endereço e cola o código. É um jeitinho, mas funciona.'],
        ['No iPhone, este favorito abre o app inteiro', 'No iPhone, esse favorito abre o app inteiro, como antes. Depois de confirmar aqui, o histórico salva normalmente.'],
        ['Cole ou envie o relatório de cadastro de fornecedores', 'Cola ou envia o relatório de cadastro de fornecedores do SP Data (código, CNPJ, nome real e nome exibido). Serve pra confirmar a qual NF/cotação cada lançamento do ERP corresponde — e nunca por semelhança de nome, porque achismo já tem demais. Atualização incremental: nunca apaga o que já está cadastrado.'],
        ['Baixa um arquivo com todas as suas notas pendentes', 'Baixa um arquivo com todas as notas pendentes, histórico, anotações, fornecedores e configurações. É a cópia de segurança no aparelho, independente do Firebase. Melhor ter e não precisar.'],
        ['Exporta TODOS os dados do app', 'Exporta TODOS os dados do app (NFs processadas, entradas do ERP, cotações, associações, fornecedores, exceções de conversão e o resto) num arquivo só, pra analisar casos reais fora do app. Só lê, não mexe em nada.'],
        ['Guarde o arquivo em um lugar seguro', 'Guarda o arquivo num lugar seguro (iCloud Drive, Google Drive, e-mail pra você mesmo). Ele não vai pra lugar nenhum: o download acontece direto no seu navegador.'],
        ['Cadastro manual: use quando a NF não tem XML', 'Cadastro manual é pra quando a NF não tem XML. Com XML, volta pra "Por XML" e poupa o trabalho.'],
        ['Importe o XML da NF-e do fornecedor', 'Importa o XML da NF-e. O sistema identifica os produtos, ajusta a conversão pra unidade de dispensação e tenta ligar cada item à cotação antes de ir pro ERP. Menos digitação, menos dor de cabeça.'],
        ['Cole o texto do relatório do SGH', 'Cola o texto do relatório do SGH com Código, Nome e Unidade. Qualquer um serve (Listagem de itens, por grupo, por subgrupo...), mas prefira um com a coluna de nome mais larga, como "Itens por subgrupo II", pra vir menos cortado.'],
        ['Complementa a cotação com a quantidade de fornecedores', 'Complementa a cotação com a quantidade de fornecedores que participaram de cada item (nunca decide recurso ou pagamento sozinho). Cola o texto ou envia o arquivo do relatório.'],
        ['Nenhuma cotação cadastrada para este pedido ainda.', 'Nenhuma cotação nesse pedido ainda. Quando alguém lembrar de cadastrar, aparece aqui.'],
        ['Salva automaticamente. Pra formatação completa', 'Salva sozinho. Pra formatação completa (cores, tabelas, negrito), usa a edição completa.'],
        ['Nenhuma anotação para este pedido ainda.', 'Nenhuma anotação nesse pedido. Raro, mas acontece.'],
        ['Cole aqui o texto copiado do relatório de fornecedores ganhadores', 'Cola aqui o texto do relatório de fornecedores ganhadores. Ele traz o nome oficial dos produtos — o XML se recusa a trazer.'],
        ['Usado só pra personalizar as mensagens do app', 'Serve só pra personalizar as mensagens do app. Pode deixar em branco.'],
        ['Sua conta usa login por e-mail e senha', 'Sua conta usa e-mail e senha. Dá pra trocar a senha quando quiser — inclusive antes de esquecer.'],
        ['Sua conta usa login pelo Google ou telefone', 'Sua conta entra pelo Google ou pelo telefone. A senha é problema deles; aqui não tem o que trocar.'],
        ['Criar conta (e-mail e senha)', 'Cria uma conta (e-mail e senha). A pessoa já entra aprovada e você continua conectado.'],
        ['Pessoas que entraram pelo Google ou telefone', 'Quem entrou pelo Google ou pelo telefone aparece aqui. Aprova pra liberar o acesso ao app.'],
        ['Tema, fonte, menus, dock', 'Tema, fonte, menus, dock e o resto dessas telas valem só pra sua conta e te acompanham em qualquer aparelho. A logo da instituição é a mesma pra todo mundo, sem exceção.'],
        ['Sai no fim de cada página do Resumo de pendências', 'Sai no fim de cada página do Resumo de pendências (PDF e Word), junto da logo da instituição. É só sua: cada usuário tem a própria assinatura. Campo vazio não aparece.'],
        ['O quadro tracejado é o espaço da logo', 'O quadro tracejado é o espaço da logo no PDF e no Word. Escolhe como a imagem entra nele.'],
        ['Os pedidos entram sozinhos', 'Os pedidos entram sozinhos: todo pedido recente com fornecedor que não entregou, ou que entregou e deixou pendência. Só entram ocorrências de auditoria que ainda não foram relatadas.'],
        ['Toque no fornecedor para abrir o pedido', 'Toca no fornecedor pra abrir o pedido. Na seta do lado estão os produtos que ainda não chegaram. O resumo pra mandar pro fornecedor fica em Início > Resumo de pendências — o documento sai limpo, a bronca fica só aqui.'],
        // telas vazias (dinâmicas)
        ['Nenhuma nota próxima do vencimento', 'Nenhuma nota perto de vencer. Aproveita enquanto dura.'],
        ['Nenhuma nota em espera', 'Nenhuma nota em espera. As que forem seguradas aparecem aqui, até alguém lembrar delas.'],
        ['Nenhum registro encontrado', 'Nada por aqui. Ou não existe, ou a informação resolveu tirar férias.'],
        ['Nenhum registro neste ano', 'Nenhum registro neste ano. O ano anda quieto.'],
        ['Nenhum registro neste mês', 'Nenhum registro neste mês. Silêncio suspeito.'],
        ['Nenhum registro no histórico ainda', 'Histórico vazio por enquanto. Processa uma NF pelo Editor XML ou importa o relatório do ERP e começa a encher.'],
        ['O histórico está vazio', 'O histórico está vazio. Ainda.'],
        ['Nenhuma NF do histórico encontrada', 'Nenhuma NF do histórico com esses dados. Confere o número ou tenta outro fornecedor.'],
        ['Nenhuma NF neste filtro', 'Nenhuma NF nesse filtro. Ou ninguém lançou, ou o filtro tá caprichado demais.'],
        ['Nenhuma NF processada ainda pra este fornecedor', 'Nenhuma NF processada desse fornecedor nesse pedido. Pelo visto nem pra isso ele colaborou.'],
        ['Nenhuma cotação cadastrada ainda. Cadastre', 'Nenhuma cotação cadastrada. Cadastra a cotação correspondente pra associar os itens, ou marca "Esta NF não possui cotação do SmartCompras".'],
        ['Nenhuma cotação cadastrada ainda. Importe', 'Nenhuma cotação cadastrada. Importa o arquivo da primeira cotação pra começar.'],
        ['Nenhuma cotação encontrada', 'Nenhuma cotação encontrada. Confere a busca, que o sistema não esconde de propósito.'],
        ['Nenhuma divergência adicionada ainda', 'Nenhuma divergência por enquanto. Feliz coincidência.'],
        ['Nenhuma ocorrência registrada ainda', 'Nenhuma ocorrência registrada. Se fosse sempre assim...'],
        ['Nenhum fornecedor adicionado ainda', 'Nenhum fornecedor adicionado ainda. Alguém precisa começar.'],
        ['Nenhum pedido de acesso ainda', 'Nenhum pedido de acesso. Ninguém batendo na porta, por enquanto.'],
        ['Nenhum produto cotado registrado', 'Nenhum produto cotado registrado. Cadê o produto?'],
        ['Nenhum produto encontrado nas cotações', 'Nenhum produto encontrado nas cotações. Ou não tem, ou tem com outro nome, que é a especialidade do mercado.'],
        ['Nenhum produto encontrado.', 'Nenhum produto encontrado. Tenta outro nome ou código.'],
        ['Nenhuma sugestão automática', 'Nenhuma sugestão automática. Busca manual pelo nome ou código, no jeito tradicional.'],
        ['Nenhum fornecedor reconhecido neste texto', 'Não reconheci nenhum fornecedor nesse texto. Confere o formato do arquivo.'],
        ['Nenhuma nota fiscal foi reconhecida neste texto', 'Nenhuma nota fiscal reconhecida nesse texto. Vê se o que você colou é o relatório certo.'],
        ['Sem produtos pendentes', 'Sem produtos pendentes. Não é todo dia que isso acontece.'],
        ['Nada encontrado com esses dados', 'Nada encontrado com esses dados. Tenta de novo com outro lote, produto ou validade.'],
        ['Preencha pelo menos um campo', 'Preenche pelo menos um campo. Eu busco bastante coisa, mas adivinhar eu não faço.'],
        ['Digite o lote, o produto ou a validade', 'Digita o lote, o produto ou a validade e toca em Buscar.'],
        ['Cole os lotes, um por linha', 'Cola os lotes, um por linha (mínimo de 4 caracteres).'],
        ['Confira se faturaram no pedido certo', 'Confere se faturaram no pedido certo. Se a NF for de outro pedido, move no Editor da NF, que o sistema não adivinha.'],
        ['Se a NF for de outro pedido, mova-a em', 'Se a NF for de outro pedido, move em "Mover esta NF para outro pedido".'],
        ['Este fornecedor não ganhou nenhum item neste pedido', 'Esse fornecedor não ganhou nenhum item nesse pedido. Nem pra isso.'],
        ['Sem cotação cadastrada para o pedido desta NF', 'Esse pedido ainda não tem cotação cadastrada. Alguém precisa resolver isso.'],
        ['Só lê os dados do app e pode errar', 'Só lê os dados do app e pode errar — ninguém é perfeito. Confere os números.'],
        ['Toque no botão destacado para ver o efeito', 'Toca no botão destacado pra ver o efeito. É só demonstração, ninguém vai ser cobrado.'],
        ['Se for a mesma nota, envie pelo Controle de NFs', 'Se for a mesma nota, envia pelo Controle de NFs ("Enviar para a relação"): os dados já estão lá. Se salvar aqui, a nota fica ligada a essa NF automaticamente.'],
        ['Entende perguntas livres', 'Entende pergunta livre (usa o limite grátis do dia — então não abusa).'],
        ['Mostrando as 8 primeiras', 'Mostrando só as 8 primeiras. Digita mais do número da NF pra refinar.']
    ];
    // 2.67.0 — Textos de painéis montados direto no código (Atenção, Relatórios). Chave = começo do texto neutro.
    // Só valem no Modo Leandro; no Modo Normal o chamador usa o texto original (LING.t devolve o neutro).
    const DICAS = [
        ['Ainda não foram enviadas ao financeiro', 'Ainda não foram pro financeiro. Alguém precisa decidir isso.'],
        ['Estão recebidas (ERP ou XML), sem decisão', 'Já chegaram (ERP ou XML) e ninguém decidiu o que fazer. Abre a NF e manda pra relação, pro financeiro ou marca que não vai.'],
        ['Sem NF no app, sem NF do ERP ligada', 'Sem NF no app, sem NF do ERP e sem marca de "já chegou". O fornecedor sumiu ou ninguém lançou.'],
        ['O app achou diferença entre cotação e NF', 'O app achou diferença entre cotação e NF e ninguém relatou. Toca pra abrir o fornecedor e o produto e registrar a auditoria.'],
        ['Todos os itens já tinham chegado em outra NF', 'Tudo isso já tinha chegado em outra NF do pedido. Decide: aceita, devolve tudo ou devolve parte.'],
        ['Material que não ficou conosco', 'Material que não ficou com a gente. Recolheu? Marca no card da NF, no Controle de NFs.'],
        ['Itens da cotação que ainda não vieram em NF', 'Itens da cotação que ainda não vieram em NF. Não é divergência, pode vir em outra nota. Dá pra relatar na Auditoria se o fornecedor continuar enrolando.'],
        ['Já relatadas ao responsável', 'Já foram pro responsável. Mesma lista de Relatórios → Divergências. Toca pra abrir o pedido.'],
        ['A Auditoria Retroativa mostra a conferência', 'A Auditoria Retroativa mostra a conferência de valor, datas e itens. Confere e confirma.'],
        ['Atualizam sozinhos; o botão na Auditoria', 'Atualizam sozinhos. O botão na Auditoria Retroativa faz na hora, pra quem não tem paciência.'],
        ['Decidir no Controle de NFs', 'Decide no Controle de NFs: relação, financeiro ou "não vai pro financeiro". Já passou da hora.'],
        ['Vincule a um pedido ou marque como compra direta', 'Vincula a um pedido ou marca como compra direta. Solta desse jeito ninguém acha.'],
        ['Defina no Editor da NF', 'Define no Editor da NF (Dados desta NF → recurso da NF inteira). Sem recurso a nota fica incompleta.'],
        ['Associe o produto no Editor da NF', 'Associa o produto no Editor da NF ou na Entrada de NF. Sem isso não fecha.'],
        ['Sem CNPJ, o app não acha o pedido', 'Sem CNPJ o app não acha o pedido das NFs do ERP sozinho. Toca pra abrir o cadastro do fornecedor e completar.'],
        ['O que está parado ou envelhecendo', 'O que está parado ou envelhecendo, do mais urgente pro menos. Toca no grupo pra abrir e no item pra ir direto na tela que resolve.'],
        ['Escolha o relatório que quer emitir', 'Escolhe o relatório. Todos dão pra copiar ou baixar em PDF, Word ou texto.'],
        ['Pedidos com entregas pendentes, para enviar', 'Pedidos com entrega ainda pendente, pra cobrar o fornecedor.'],
        ['Cada divergência com produto, quantidades e valores', 'Cada divergência com produto, quantidades e valores, já agrupada por fornecedor.'],
        ['Situação de cada fornecedor em cada pedido', 'Situação de cada fornecedor em cada pedido, com o que ainda falta chegar (se chegar).'],
        ['Notas arquivadas (enviadas) no período', 'Notas que já foram pro financeiro no período, por fornecedor, com total.'],
        ['Bloqueadas. Libere em Ajustes do iPhone', 'Bloqueadas. Libera em Ajustes do iPhone → Notificações → este app. Sem isso o app fala sozinho.'],
        ['Desativadas. Toque em Ativar e permita', 'Desativadas. Toca em Ativar e permite quando o iPhone perguntar.'],
        ['✓ Nada parado por aqui. Tudo em dia.', '✓ Nada parado por aqui. Tudo em dia. Anota a data.'],
        // 2.92.0 — cartão de notificações (js/41) e diagnóstico de push.
        ['Ativadas. Você recebe os avisos escolhidos abaixo, mesmo com o app fechado.', 'Ligadas. Os avisos que você escolheu chegam mesmo com o app fechado.'],
        ['App aberto pelo ícone da Tela de Início', 'App aberto pelo ícone da Tela de Início. Assim o iPhone deixa avisar.'],
        ['App aberto pelo Safari', 'App aberto pelo Safari. Pelo Safari o iPhone não deixa avisar.'],
        ['Não é iPhone', 'Não é iPhone. As regras aqui são outras.'],
        ['No iPhone as notificações só funcionam abrindo pelo ícone da Tela de Início.', 'No iPhone só avisa abrindo pelo ícone da Tela de Início.'],
        ['Este aparelho aceita notificações', 'Esse aparelho aceita notificações. Até aqui, tudo certo.'],
        ['Este aparelho/navegador não aceita notificações', 'Esse aparelho ou navegador não aceita notificações. Não tem o que fazer aqui.'],
        ['Precisa de iOS 16.4 ou mais novo, com o app na Tela de Início.', 'Tem que ser iOS 16.4 ou mais novo, com o app na Tela de Início.'],
        ['Permissão: concedida', 'Permissão: concedida. O iPhone deixou avisar.'],
        ['Permissão: negada', 'Permissão: negada. O iPhone barrou os avisos.'],
        ['Permissão: ainda não pedida', 'Permissão: ainda não pedida. Falta pedir.'],
        ['Libere em Ajustes do iPhone → Notificações → este app.', 'Libera em Ajustes do iPhone → Notificações → este app.'],
        ['Toque em Ativar notificações.', 'Toca em Ativar notificações.'],
        ['Serviço de notificações (sw.js) registrado', 'Serviço de notificações (sw.js) registrado. Tá no lugar.'],
        ['sw.js não registrado', 'sw.js não registrado. O arquivo sumiu ou não carregou.'],
        ['Confira se o arquivo sw.js está na mesma pasta do index.html.', 'Confere se o sw.js tá na mesma pasta do index.html.'],
        ['Aparelho inscrito no serviço de push da Apple', 'Aparelho inscrito no serviço de push da Apple. Tá dentro.'],
        ['Aparelho ainda não inscrito', 'Aparelho ainda não inscrito. Falta ativar.'],
        ['Aparelho cadastrado no Firebase', 'Aparelho cadastrado no Firebase. Tá tudo ligado.'],
        ['Aparelho NÃO está cadastrado no Firebase', 'Aparelho NÃO tá cadastrado no Firebase. Falta cadastrar.'],
        ['Toque em Desativar e depois em Ativar notificações.', 'Toca em Desativar e depois em Ativar notificações.'],
        ['Worker de avisos não responde', 'Worker de avisos não responde. Pode estar desligado.'],
        ['Confira se o Worker foi implantado e o endereço em js/41 (PUSH_URL).', 'Confere se o Worker foi implantado e o endereço em js/41 (PUSH_URL).'],
        ['Worker respondeu estranho', 'O Worker respondeu estranho. Alguma coisa tá errada por lá.'],
        ['O Worker ainda não registrou nenhuma rodada', 'O Worker ainda não registrou nenhuma rodada. Não rodou nenhuma vez.'],
        ['Falta o agendamento (Configurações → Gatilhos → Cron Triggers) ou ele ainda não rodou.', 'Falta o agendamento em Configurações → Gatilhos → Cron Triggers, ou ele ainda não rodou.'],
        ['Cota do Firebase acabou; volta por volta das 05:00.', 'Cota do Firebase acabou. Volta por volta das 05:00.'],
        ['A cota diária do Firebase acabou; volta por volta das 05:00.', 'A cota diária do Firebase acabou. Volta por volta das 05:00.'],
        ['Faz tempo: confira o agendamento (cron) do Worker.', 'Faz tempo. Confere o agendamento (cron) do Worker.']
    ];
    // 2.67.0 — Ajuda: resumos e dicas no tom do Modo Leandro (texto exato neutro -> versão Leandro).
    const AJ = new Map([
        ["Para que serve cada aba da barra inferior.", "Pra que serve cada aba da barra de baixo."],
        ["No computador a barra não encolhe; no iPhone ela fica só com ícones e abre ao tocar.", "No computador a barra não encolhe; no iPhone fica só com ícones e abre ao tocar."],
        ["Se sair no meio, o app guarda o que você já preencheu e retoma do mesmo passo.", "Se sair no meio, o app guarda o que já foi preenchido e retoma do mesmo passo."],
        ["O que acontece com o que você salva depois do limite.", "O que acontece com o que você salva depois que o limite diário estoura."],
        ["Trazer para o app as alterações de quantidade e prazo que o setor de compras faz no SmartCompras.", "Trazer pro app as alterações de quantidade e prazo que o setor de compras faz no SmartCompras."],
        ["O marcador só enxerga o que está visível no Histórico de Pedidos. Abra o histórico antes de tocar nele.", "O marcador só enxerga o que está visível no Histórico de Pedidos. Abre o histórico antes de tocar nele."],
        ["Definir o que cada conta pode alterar no app.", "Definir o que cada conta pode (e não pode) alterar no app."],
        ["Onde tirar dúvidas: o botão ? e o Assistente.", "Onde tirar dúvida: o botão ? e o Assistente."],
        ["O Assistente ainda não substitui a Ajuda: ele é um atalho para perguntas rápidas.", "O Assistente ainda não substitui a Ajuda: é um atalho pra pergunta rápida."],
        ["Cadastrar uma NF sem XML, na aba \"Manual (sem XML)\" da Entrada de NF.", "Cadastrar uma NF sem XML, pela aba Manual da Entrada de NF."],
        ["Se um item mostra pendência, toque nela: o app leva ao ponto de resolver.", "Se um item mostra pendência, toca nela: o app leva ao ponto de resolver."],
        ["Trabalhar com a relação de notas pendentes.", "Trabalhar a relação de notas que ainda estão pendentes."],
        ["O app só aplica o recurso quando a NF tem um único recurso; com mais de um, você escolhe em Editar.", "O app só aplica o recurso quando a NF tem um único recurso; com mais de um, escolhe em Editar."],
        ["Por que só algumas notas arquivadas aparecem e como carregar as demais.", "Por que só algumas notas arquivadas aparecem e como carregar o resto."],
        ["Como o app guarda produtos, fornecedores e associações no aparelho para gastar menos leituras do Firebase.", "Como o app guarda produtos, fornecedores e associações no aparelho pra gastar menos leitura do Firebase."],
        ["Ver o que foi ligado sozinho nas NFs do ERP e resolver só o que depende de você.", "Ver o que o app ligou sozinho nas NFs do ERP e resolver só o que ainda depende de você."],
        ["Você não precisa associar NF por NF: os itens se ligam ao produto pelo código SP Data, e o pedido é encontrado pelo CNPJ, pelos itens e pelo valor.", "Você não precisa associar NF por NF. Os itens se ligam ao produto pelo código SP Data, e o pedido é encontrado pelo CNPJ, pelos itens e pelo valor. O que ainda depende de você aparece como sugestão ou pendência."],
        ["O app nunca apaga uma ligação sozinho: só preenche ou corrige para um produto que existe.", "O app nunca apaga uma ligação sozinho: só preenche ou corrige pra um produto que existe."],
        ["Mostra, neste aparelho, quantas leituras do Firebase foram gastas hoje, por coleção, por tela e por abertura do app.", "Mostra, neste aparelho, quantas leituras do Firebase foram gastas hoje — por coleção, por tela e por abertura do app."],
        ["Cadastre entregas de reagentes, reuniões e lembretes, com aviso na véspera e no dia.", "Cadastra entregas de reagentes, reuniões e lembretes, com aviso na véspera e no dia."],
        ["Uma IA que responde perguntas sobre os dados do app, só lendo, sem alterar nada.", "Uma IA que responde pergunta sobre os dados do app — só lê, não altera nada."],
        ["Um painel com o que está parado ou envelhecendo, do mais urgente ao menos.", "Um painel com o que está parado ou envelhecendo, do mais urgente pro menos."],
        ["C/C ou Recurso Próprio: onde definir e como chega à Saída de Texto.", "C/C ou Recurso Próprio: onde definir e como chega na Saída de Texto."],
        ["Apelido único para filiais e vínculo automático por CNPJ.", "Apelido único pras filiais e vínculo automático por CNPJ."],
        ["Duas cópias dos dados: o backup simples e a exportação completa para análise.", "Duas cópias dos dados: o backup simples e a exportação completa pra análise."],
        ["Ver e corrigir tudo sobre uma NF em um só lugar.", "Ver e corrigir tudo de uma NF num lugar só."],
        ["Acompanhar um pedido fornecedor a fornecedor.", "Acompanhar um pedido fornecedor por fornecedor."],
        ["Escolha uma modalidade, o período, o fornecedor ou produto e o que incluir; copie ou baixe.", "Escolhe a modalidade, o período, o fornecedor ou produto e o que incluir; copia ou baixa."],
        ["Controle de aparelhos ligado às NFs, com movimentações e estoque.", "Controle de aparelhos ligado às NFs, com movimentação e estoque."],
        ["Seu nome, senha e (para o administrador) criar contas e liberar acessos.", "Seu nome, senha e (pro administrador) criar contas e liberar acessos."],
        ["Como o app leva você ao lugar de resolver e traz de volta.", "Como o app te leva ao lugar de resolver e te traz de volta."]
    ]);
    function t(neutro) {
        if (modo !== 's' || !neutro) return neutro;
        const x = String(neutro).replace(/\s+/g, ' ').trim();
        if (AJ.has(x)) return AJ.get(x);
        for (const [k, v] of DICAS) if (x.startsWith(k)) return v;
        return neutro;
    }
    const FRASES_ATIVAS = new Map();   // preenchido abaixo
    const ultimo = {};
    let modo = 'n';
    try { const v = localStorage.getItem(CHAVE); if (v === 's') modo = 's'; } catch (e) { }

    function sorteia(id, lista) {
        if (lista.length === 1) return lista[0];
        let i; do { i = Math.floor(Math.random() * lista.length); } while (i === ultimo[id]);
        ultimo[id] = i; return lista[i];
    }
    // Para o toast: devolve o texto na linguagem escolhida, ou null para manter o original.
    function toast(texto, ehSucesso, ehErro) {
        if (modo !== 's' || !texto) return null;
        for (const r of REGRAS) {
            const m = texto.match(r.re); if (!m) continue;
            let t = sorteia(r.id, r.s).replace('$1', m[1] || '');
            return (r.pre || '') + t;
        }
        // 2.92.0: confirmação curta de sucesso sem regra própria ganha uma moldura Leandro. Só vale para texto curto,
        // sem números, sem "—", sem ":" e sem parênteses — texto com dado próprio continua neutro.
        if (ehSucesso && /^[A-ZÀ-Ú][^.!?—:;()#\d·]{2,55}[.!]?$/.test(texto)) {
            // 2.92.1 (leandromendonssa): o que foi feito continua escrito; a frase do Modo Leandro vem depois (assim não se perde a informação).
            return texto.replace(/[.!]+$/, '') + '. ' + sorteia('ok-generico', ['Nem doeu.', 'Uma a menos.', 'Pode seguir.', 'Até que enfim.']);
        }
        // 2.73.31: sem frase própria, o aviso fica como está. Não se acrescenta mais comentário solto no final.
        return null;
    }
    function fixa(id, neutro) { if (modo !== 's') return neutro; const v = FIXAS[id]; return v === undefined ? neutro : v; }
    // leandromendonssa
    // Comentário do Início conforme o horário (expediente: seg a qui 7h-11h30 e 13h30-17h; sexta até 16h). Estável por meia hora.
    const ROT_MSG = {};
    // 2.73.14: frases de almoço e café dependem do horário de quem trabalha; só a conta mestre as vê. As demais contas recebem as frases do resto do dia.
    function ehMestreLing() { try { return typeof isContaAdmin === 'function' && isContaAdmin(auth.currentUser); } catch (e) { return false; } }
    const REF_REFEICAO = /almo[çc]o|caf[ée]|estômago|digest|sagrado/i;
    const NEUTRAS_DIA = ['Meio do expediente: a pendência segue no mesmo lugar. 🧐', 'O dia anda e a lista também. 😒', 'Calma, uma NF de cada vez. 🤨'];
    function comentarioBase() {
        if (modo !== 's') return '';
        const d = new Date(), dia = d.getDay(), min = d.getHours() * 60 + d.getMinutes(), sexta = dia === 5, fim = sexta ? 16 * 60 : 17 * 60;
        const sem = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + Math.floor(min / 30) * 7;
        // 2.73.10: rodízio de verdade. Sorteia uma frase diferente da anterior e a mantém por 10 min (para não piscar a cada abertura do Início).
        const esc = l => {
            if (!ehMestreLing()) { const f = l.filter(x => !REF_REFEICAO.test(x)); l = f.length ? f : NEUTRAS_DIA; }
            const k = l[0], c = ROT_MSG[k], agora = Date.now();
            if (c && agora - c.t < 600000) return l[c.i];
            let i; do { i = Math.floor(Math.random() * l.length); } while (l.length > 1 && c && i === c.i);
            ROT_MSG[k] = { i, t: agora }; return l[i];
        };
        const hm = n => n >= 60 ? Math.floor(n / 60) + 'h' + (n % 60 ? String(n % 60).padStart(2, '0') : '') : n + ' min';
        if (dia === 6) return esc(['Sábado e você aqui? Respeito a dedicação. 🧐', 'Sábado de sol lá fora e a pendência aqui dentro. 😶‍🌫️', 'Sábado: o único dia em que a NF atrasada não cobra ninguém. Ou cobra? 🤔', 'Fim de semana não tem expediente, mas você tem pendência. 🫠', 'Sábado é dia de descansar. O app discorda de você. 😒', 'Vai passear! A NF aguenta até segunda. 🤨', 'Sábado trabalhando? A pendência agradece, o seu descanso não. 🙄', 'Até o fornecedor atrasado folga no sábado. Você também podia. 😤', 'Sábado produtivo ou só não aguenta ver o app fechado? 🧐', 'Respeito quem abre app de trabalho no sábado. E me preocupo. 🫥', 'Nada vence no sábado... ou vence e ninguém avisa. 🫠', 'Café, sofá e pendência: combinação perigosa de sábado. ☕🤡']);
        if (dia === 0) return esc(['Domingo e o app aberto? Respeito a dedicação. 🧐', 'Domingo é dia de descanso. A pendência não leu o calendário. 🫠', 'Domingo à tarde já dá aquele friozinho de segunda, né? 😶‍🌫️', 'Quem abre app de trabalho no domingo merece um dia de folga extra. 🙄', 'Domingo: a segunda-feira já está na fila, esperando. 😒', 'Almoço de domingo primeiro, NF depois. 🤨', 'Domingo não tem pendência. Só as que você inventa. 😤', 'Vai descansar, a segunda chega rápido sem a sua ajuda. 🫥', 'Domingo de plantão voluntário? Anotado. 🧐', 'Sem expediente hoje. Só você e a sua consciência. 🫠', 'Domingo preparando a segunda: o tipo de pessoa que eu respeito. 🤔', 'Fecha o app e vai tomar um suco gelado. 🤡']);
        if (min < 5 * 60) return esc(['Madrugada. Ou você acordou cedo demais, ou nem dormiu. 🫠', 'Esse horário só existe pra quem tem pendência ou insônia. 🫥', 'A essa hora até o fornecedor atrasado tá dormindo. 😶‍🌫️']);
        if (min < 7 * 60) return esc(['Ainda nem é expediente. O café já saiu? 🧐', 'Cedo demais pra problema. Mas ele não pergunta o horário. 😒']);
        if (min < 9 * 60) return sexta ? esc(['Sextou! Só falta aguentar até as 16h. 😤', 'Sexta-feira: a pendência não sabe, mas a gente sabe. 🤨']) : dia === 1 ? esc(['Segunda-feira. Não tem como disfarçar. 😒', 'Começo de semana, começo de pendência. 😤']) : esc(['Expediente começou. Respira fundo. 😤', 'Mais um dia, a mesma pilha de pendência. 🙄', 'Bom dia pra quem tem fornecedor no prazo. Se existir. 🤔']);
        if (min < 11 * 60) return esc(['Meio da manhã: a pilha de pendência continua do mesmo tamanho. 🧐', 'Ainda dá tempo de resolver algo antes do almoço. Ainda. 🤨', 'Manhã passando e o fornecedor atrasado continua firme. 😒']);
        if (min < 11 * 60 + 30) return esc(['Quase hora do almoço. O estômago já avisou. 🤨', 'Falta pouco pro almoço. Ninguém mais resolve nada. 😶‍🌫️']);
        if (min < 13 * 60 + 30) return esc(['Hora do almoço. Pendência não sai correndo, vai comer. 🫠', 'Almoço! Ninguém resolve nada de estômago vazio. 🤔', 'Horário sagrado. O app aguenta, você precisa comer. 😤']);
        if (min < 15 * 60) return esc(['Pós-almoço: o sono bate, o fornecedor continua atrasado. 🙄', 'Voltou do almoço. A fila de pendência também. 🤔', 'A digestão ganha do raciocínio agora. 🫠']);
        if (min < 15 * 60 + 45) return esc(['Hora do café das 15h. Sem ele o resto do dia não sai. 🫠', 'Café das 15h. Pausa de respeito. 🧐']);
        if (min < fim - 30) return sexta ? esc(['Sextou. A tarde não acaba, mas a semana sim. 😤', 'Sexta à tarde: corpo aqui, cabeça no fim de semana. 🫠']) : esc(['Reta final do expediente. Aguenta. 😒', 'A tarde se arrasta, mas o relógio é implacável. 🤨']);
        if (min < fim) return esc(['Quase na hora de ir. Melhor não abrir mais nada novo. 🤨', 'Falta pouco. Nenhuma pendência nova, por favor. 😤']);
        if (min < 19 * 60) return sexta ? esc(['Passou das 16h numa sexta e você ainda aqui? Vai curtir o fim de semana! 🤨', 'Sextou faz tempo. Fecha esse app. 😤']) : esc(['Já deu o horário. Vai embora, a pendência amanhã continua aqui. 😒', 'Fora do expediente. A pendência agradece, mas ela não paga hora extra. 🙄']);
        if (min < 22 * 60) return esc(['Ainda aqui? O expediente acabou faz tempo. 🙄', 'Noite no app. Respeito, mas isso não é saudável. 🫥']);
        return esc(['Tarde da noite. A NF não vai fugir, vai dormir. 🫠', 'Nesse horário o único que responde é o app. 🤡', 'Quem trabalha uma hora dessas merece pelo menos um café. 🫥']);
    }
    // 2.68.0 — contagem regressiva (almoço, café das 15h, ir embora): aparece só às vezes (sorteio estável por meia hora, para não piscar) e só em dia útil de expediente.
    function comentarioHora() {
        if (modo !== 's') return '';
        const d = new Date(), dia = d.getDay(), min = d.getHours() * 60 + d.getMinutes(), sexta = dia === 5, fim = sexta ? 16 * 60 : 17 * 60;
        if (dia > 0 && dia < 6) {
            const mestreLing = ehMestreLing();
            const sem = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + Math.floor(min / 30) * 7;
            const alea = (salt, p) => (((sem % 9973) * 7919 + salt * 31) % 100) < p;
            const hm = n => n >= 60 ? Math.floor(n / 60) + 'h' + (n % 60 ? String(n % 60).padStart(2, '0') : '') : n + ' min';
            const esc = (salt, l) => l[(sem + salt) % l.length];
            let c = null;
            if (mestreLing && min >= 9 * 60 && min < 11 * 60 + 30) c = esc(1, [`Faltam ${hm(11 * 60 + 30 - min)} pro almoço. 🤨`, `Almoço em ${hm(11 * 60 + 30 - min)}. Aguenta firme. 😤`]);
            else if (mestreLing && min >= 12 * 60 && min < 13 * 60 + 30) c = esc(2, [`O almoço acaba em ${hm(13 * 60 + 30 - min)}. A pendência esperou. 🫠`, `Faltam ${hm(13 * 60 + 30 - min)} pra voltar. Aproveita. 🧐`]);
            else if (mestreLing && min >= 13 * 60 + 30 && min < 15 * 60) c = esc(3, [`Faltam ${hm(15 * 60 - min)} pro café das 15h. 🫠`, `Café das 15h em ${hm(15 * 60 - min)}. O corpo já sabe. 🤔`]);
            else if (min >= fim - 150 && min < fim) c = sexta ? `Sextou. Faltam ${hm(fim - min)} pra ir embora. 😤` : esc(4, [`Faltam ${hm(fim - min)} pra ir embora. 😒`, `Contagem regressiva: ${hm(fim - min)} pra liberdade. 🤨`]);
            if (c && alea(5, min >= fim - 30 && min < fim ? 80 : 45)) return c;
        }
        return comentarioBase();
    }
    const saudacaoExtra = comentarioHora;
    function aplicarFixas() {
        const el = document.getElementById('forn-dica');
        if (el) { if (!el.dataset.neutro) el.dataset.neutro = el.textContent; el.textContent = fixa('forn-dica', el.dataset.neutro); }
        const sw = document.getElementById('ling-sw'); if (sw) { sw.classList.toggle('on', modo === 's'); sw.setAttribute('aria-checked', String(modo === 's')); }
    }
    // Varredura da tela: troca os textos de orientação/vazio que batem com FRASES. Só <p>, <small>, .empty-state, .ini-vazio.
    const norm = t => (t || '').replace(/\s+/g, ' ').trim();
    let varrendo = false, obs = null;
    // leandromendonssa
    function varrer() {
        if (varrendo) return; varrendo = true;
        try {
            if (obs) obs.disconnect();
            document.querySelectorAll('p, small, .empty-state, .ini-vazio').forEach(el => {
                if (el.children.length) return;
                if (el.dataset.lgNeutro !== undefined) { if (modo !== 's') { el.textContent = el.dataset.lgNeutro; delete el.dataset.lgNeutro; } return; }
                if (modo !== 's') return;
                const t = norm(el.textContent); if (t.length < 12) return;
                for (const [k, v] of FRASES) if (t.startsWith(k)) { el.dataset.lgNeutro = el.textContent; el.textContent = v; break; }
            });
        } catch (e) { }
        varrendo = false;
        try { if (obs) obs.observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    }
    // leandromendonssa
    let agenda = 0;
    // leandromendonssa
    function agendar() { if (agenda) return; agenda = setTimeout(() => { agenda = 0; varrer(); }, 120); }
    try { obs = new MutationObserver(() => { if (modo === 's') agendar(); }); obs.observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    function definir(m) {
        modo = m === 's' ? 's' : 'n';
        try { localStorage.setItem(CHAVE, modo); } catch (e) { }
        aplicarFixas(); varrer();
        try { if (typeof renderInicioSeAtivo === 'function') renderInicioSeAtivo(); } catch (e) { }
        try { if (typeof rebuildNotasPendentesList === 'function') rebuildNotasPendentesList(); } catch (e) { }
    }
    document.querySelectorAll('[data-ling]').forEach(b => b.addEventListener('click', () => definir(b.dataset.ling)));
    aplicarFixas(); if (modo === 's') varrer();
    return { toast, fixa, t, saudacaoExtra, comentarioHora, definir, modo: () => modo };
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/62-linguagem.js'] = '2.92.1';
