// 31-ajuda.js — Ajuda do app (2.10.0): artigos "como fazer" + tutorial guiado com dados ilustrativos
// Parte do script do app. Arquivo comum, carregado em ordem pelo index.html; compartilha funções e variáveis globais com os demais.
// ===================================================================
// REGRA DE MANUTENÇÃO (combinada com o dono do app): TODA entrega que muda um procedimento do app precisa atualizar o artigo
// correspondente aqui (texto + campo "versao" = versão em que o artigo foi revisado pela última vez) e registrar isso no
// histórico de mudanças (js/14). Artigo novo = função nova. O tutorial guiado (TUTORIAIS) também acompanha o fluxo real.
// ===================================================================
// Campos do artigo: id, cat (categoria), titulo, resumo, palavras (busca), versao, tela [{id,titulo,rotulo}] (botão "Abrir"),
// passos [texto], dicas [texto], tutorial (id de TUTORIAIS, opcional)
const AJUDA_CATEGORIAS = ['Primeiros passos', 'Notas fiscais', 'Cotações e recurso', 'Fornecedores e produtos', 'Auditoria', 'Equipamentos', 'Ajustes e dados'];
const AJUDA_ARTIGOS = [
    { id: 'visao-geral', cat: 'Primeiros passos', titulo: 'Conhecendo as abas do app', versao: '2.10.0',
      resumo: 'Para que serve cada aba da barra inferior.',
      palavras: 'abas menu dock barra navegar inicio',
      passos: [
        'Início: tela que abre sozinha, com o que vence, atalhos para as telas, busca de NF/fornecedor/pedido o número de fornecedores a chegar (toque nele para ver quais fornecedores e de qual pedido; não chegaram ou com mais de 2 itens faltando, pedidos dos últimos 60 dias) e a Busca de lote (lote, produto e validade nas NFs processadas; só encontra NFs que tiveram o lote gravado).',
        'Adicionar: cadastro rápido de uma nota (data, NF, vencimento, valor, fornecedor e recurso).',
        'Repasse de NF: a relação de notas pendentes, com seleção em lote, espera, edição e arquivamento.',
        'No Repasse de NF, a aba "Exportar texto" (ao lado de "Em espera") monta o texto das notas; Importar relatório (ERP) fica no "+".',
        'Relatórios e Cotações: acompanhamento dos pedidos, fornecedores e divergências.',
        'Entrada de NF: leitura do XML, fator de conversão, cotação, SP Data e recurso por item.',
        'Anotações: auditorias e ocorrências. Ajustes: fornecedores, produtos, personalização, backup, conta e esta Ajuda.',
        'Qualquer tela pode ir para a dock (até Ajustes); o que você não colocar nela fica em "Mais". Com mais de 5 itens a dock rola. Os atalhos da tela Início têm o seu próprio botão Editar. Escolha em Ajustes → Personalização → Menus.'
      ],
      dicas: ['No computador a barra não encolhe; no iPhone ela fica só com ícones e abre ao tocar.'], tutorial: null },
    { id: 'primeira-entrada', cat: 'Primeiros passos', titulo: 'Apresentação do app e assinatura dos relatórios', versao: '2.53.0',
      resumo: 'Rever o tour e refazer o cadastro da assinatura (nome, função, ramal e e-mail).',
      palavras: 'primeira entrada apresentacao tour onboarding assinatura funcao almoxarifado compras ramal email logo',
      tela: [{ id: 'screen-pz-assinatura', titulo: 'Assinatura dos relatórios', rotulo: 'Abrir Assinatura dos relatórios' }],
      acoes: [{ rotulo: 'Rever o tour do app', js: "onbAbrir('tour')" }, { rotulo: 'Refazer a primeira entrada', js: "onbAbrir('tudo')" }],
      passos: [
        'Na primeira entrada o app pede nome e sobrenome, a função (Almoxarifado, Compras ou outra) e mostra a prévia da assinatura com a logo da instituição.',
        'Telefone, site e endereço são os mesmos para todos. O ramal e o e-mail vêm da função: Almoxarifado ramal 249; Compras ramal 212 e e-mail do convênio. Em "Outra função" você informa o nome, o ramal e o e-mail.',
        'Todos os campos continuam editáveis, na própria apresentação ou depois em Ajustes › Personalização › Assinatura dos relatórios, onde o botão "Usar dados padrão" refaz telefone, site e endereço.',
        'A conta mestre altera os dados da instituição (telefone, site, endereço, ramais e e-mails por função) na mesma tela Assinatura dos relatórios.',
        'A logo vem de Personalização › Logo da instituição; troque lá e ela muda na assinatura e nos relatórios.'
      ],
      dicas: ['Se sair no meio, o app guarda o que você já preencheu e retoma do mesmo passo.'], tutorial: null },
    { id: 'cota-diaria', cat: 'Ajustes e dados', titulo: 'Quando o limite diário do Firebase acaba', versao: '2.55.12',
      resumo: 'O que acontece com o que você salva depois do limite.',
      palavras: 'cota limite firebase diario leitura gravacao offline fila salvar aparelho nao salvou',
      passos: [
        'Quando o Firebase atinge o limite diário, aparece um aviso no pé da tela: "Limite diário do Firebase atingido".',
        'O que você salva nesse momento (cotações, anotações e outras alterações) fica guardado neste aparelho e aparece no aviso com a quantidade.',
        'Quando o limite volta (no dia seguinte), o app envia essas alterações sozinho e avisa "Alterações guardadas neste aparelho foram enviadas".',
        'Enquanto o limite estiver estourado, o que ainda não está no aparelho pode não aparecer. Não feche o app antes do envio, para não perder nada.'
      ], dicas: [], tutorial: null },
    { id: 'historico-smartcompras', cat: 'Ajustes e dados', titulo: 'Histórico de alterações do SmartCompras', versao: '2.57.0',
      resumo: 'Trazer para o app as alterações de quantidade e prazo que o setor de compras faz no SmartCompras.',
      palavras: 'smartcompras historico alteracoes quantidade prazo pagamento marcador favorito pedido compras',
      tela: [],
      passos: [
        'No computador, abra o SmartCompras, entre no pedido e toque em "Histórico" para abrir o Histórico de Pedidos.',
        'Toque no marcador "Enviar ao Minhas Notas" que você salvou nos favoritos. Ele abre o app já com o histórico.',
        'Confira a lista e toque em "Salvar histórico do pedido". Salvar substitui o histórico anterior desse pedido.',
        'Para ver o histórico salvo de um pedido, use o marcador de visualização (pedido com o endereço #smartHistVer=número).'
      ], dicas: ['O marcador só enxerga o que está visível no Histórico de Pedidos. Abra o histórico antes de tocar nele.'], tutorial: null },
    { id: 'permissoes-contas', cat: 'Ajustes e dados', titulo: 'Perfis e permissões de cada pessoa (conta mestre)', versao: '2.54.0',
      resumo: 'Definir o que cada conta pode alterar no app.',
      palavras: 'permissao perfil acesso aprovar conta mestre admin somente leitura apagar arquivar cotacoes entrada nf',
      tela: [{ id: 'screen-aprovacoes', titulo: 'Aprovações de Acesso', rotulo: 'Abrir Aprovações de Acesso' }],
      passos: [
        'Abra Aprovações de Acesso (só a conta mestre vê). Pedidos novos aparecem com um contador no menu e um aviso na tela.',
        'Toque em "Permissões" na pessoa e escolha um perfil: Almoxarifado, Compras, Somente leitura ou Acesso total.',
        'Ajuste cada chave se precisar: dar entrada em NF, editar cotações, arquivar e enviar ao financeiro, apagar registros e mudar ajustes compartilhados.',
        'Quando a pessoa tenta algo que não pode, o app mostra o aviso e não grava. Conta sem perfil definido continua com acesso total.',
        'Para tirar da lista uma conta de teste ou antiga, toque em "Excluir" na pessoa (a sua própria conta não aparece com esse botão). Se a pessoa entrar de novo, volta como pedido novo.',
        'Quem pede acesso pelo Google ou telefone fica numa tela de espera e entra sozinha quando você aprovar. Se ativar os avisos ali, recebe um push de "Acesso aprovado"; e você recebe um push a cada pedido novo (precisa ter ativado as notificações em Agenda de trabalho).'
      ],
      dicas: ['O bloqueio é feito pelo app. Para valer também no servidor, as regras do Firebase precisam ser ajustadas (trecho sugerido na entrega 2.53.0).'], tutorial: null },
    { id: 'ajuda-duvidas', cat: 'Primeiros passos', titulo: 'Dúvidas, Ajuda e o Assistente', versao: '2.55.0',
      resumo: 'Onde tirar dúvidas: o botão ? e o Assistente.',
      palavras: 'ajuda duvida assistente conversa ia pergunta consulta rapida desenvolvimento',
      passos: [
        'Em qualquer tela, o botão ? no topo abre a Ajuda, com um passo a passo de cada função. Use a busca para achar o assunto.',
        'O ícone de conversa no topo abre o Assistente, para consultas rápidas sobre o app.',
        'Se a resposta do Assistente não resolver, use a Ajuda ou fale com a conta mestre.'
      ],
      dicas: ['O Assistente ainda não substitui a Ajuda: ele é um atalho para perguntas rápidas.'], tutorial: null },
    { id: 'adicionar-nf', cat: 'Notas fiscais', titulo: 'Adicionar uma nota manualmente', versao: '2.10.0',
      resumo: 'Cadastrar uma NF sem XML, na aba "Manual (sem XML)" da Entrada de NF.',
      palavras: 'adicionar nota nf cadastrar manual vencimento valor fornecedor recurso salvar',
      tela: [{ id: 'screen-xml-editor', titulo: 'Entrada de NF', rotulo: 'Abrir Entrada de NF' }],
      passos: [
        'Abra a Entrada de NF (a antiga aba Adicionar foi unida a ela). No topo há duas abas: "Por XML" (padrão) e "Manual (sem XML)". Toque em Manual para ver só o formulário; ao subir um XML o app volta sozinho para "Por XML".',
        'Preencha Data, NF, Vencimento e Valor Total.',
        'Informe o Nome do Fornecedor (se ele tem apelido cadastrado, o app usa o apelido).',
        'Em Observações, escolha o Recurso a ser pago.',
        'Toque em Salvar. A nota entra na relação do Repasse de NF.'
      ],
      dicas: ['Os atalhos antigos "Adicionar nota" (Início e Controle) abrem a Entrada de NF já na aba Manual.', 'Notas que vêm do ERP ou do XML não precisam ser digitadas: use a Importação do ERP ou a Entrada de NF.'], tutorial: null },
    { id: 'entrada-xml', cat: 'Notas fiscais', titulo: 'Entrada de NF pelo XML (do XML à nota conferida)', versao: '2.18.0',
      resumo: 'Ler o XML (também aceita .txt, como o iPhone salva), conferir os itens, definir o recurso e salvar.',
      palavras: 'xml txt iphone entrada nf itens fator conversao cotacao sp data lote validade salvar associar pedido',
      tela: [{ id: 'screen-xml-editor', titulo: 'Entrada de NF', rotulo: 'Abrir Entrada de NF' }],
      passos: [
        'Abra Entrada de NF e carregue o arquivo XML da nota.',
        'Em "Pedido/Cotação correspondente", confirme o pedido. Se a NF não tem cotação do SmartCompras (compra direta), informe o Destino dos itens (Santa Casa ou CTI).',
        'Item por item, confira o fator de conversão (vem da descrição, como "C/10" = 10; a sua correção fica lembrada para a próxima NF). O fator multiplica a quantidade da NF; para o caso inverso (cotado por caixa, NF por unidade) digite uma fração, como 1/100, ou decimal, como 0,01, a associação com a cotação e o SP Data.',
        'Se o quadro "Verificações da entrada" aparecer, leia antes de seguir: ele avisa itens ligados ao mesmo produto, valor unitário ou quantidade diferentes da cotação, quantidade diferente da lançada no ERP, valor total diferente do ERP (com a diferença, a explicação pelo frete, seguro ou desconto do próprio XML quando houver, e o botão "Abrir lançamento do ERP"), fornecedor fora do pedido e datas estranhas. Entrega parcial aparece só como informação. Só avisa; nada é bloqueado.',
        'Na lista de itens da cotação, o app esconde os que outro item da NF já associou e mostra só os do fornecedor; "Ver outros itens desse fornecedor" traz todos de volta (útil quando o fornecedor manda o mesmo produto em dois códigos, marcas ou validades). As sugestões "Parecidos pelo nome" não dependem da ordem das palavras.',
        'Item que não é o da cotação: "Remover associação" desfaz uma associação errada do fornecedor; "Veio produto trocado" (escolha o item que era o pedido) deixa o item sem associação e a conferência registra "Solicitamos X, porém foi faturado Y"; "Aceito como outro produto" vale como o item pedido só nesta NF e não grava a associação (use quando o comprador aceitou a diferença).',
        'Quando o mesmo produto está em mais de um pedido, o app escolhe o pedido citado na NF ("SMART 1744" nas informações adicionais) e, depois, o que tem o CNPJ do fornecedor da nota.',
        'Se aparecer o quadro vermelho "Possível NF duplicada", TODOS os itens desta NF (de número diferente) já chegaram em outra NF do mesmo pedido e fornecedor. Toque em Decidir: Aceito (ficamos com o material), Não aceito com devolução total ou parcial, ou Não é duplicidade. Pode salvar sem decidir: fica como Pedido duplicado na Central do pedido, em um grupo só, onde você resolve e gera a auditoria. Se vier algum item novo, não é duplicidade (fica como divergência por item). Mesmo número de NF é atualização e não avisa.',
        'Itens com pendência já abrem sozinhos; o selo mostra o que falta.',
        'Defina o recurso: um botão por item, ou "Recurso da NF inteira" no quadro acima dos itens (veja o artigo de Recurso).',
        'Lote e validade escritos no texto do produto entram no XML sozinhos; só os casos impossíveis ficam com aviso.',
        'Salve a NF. Ao salvar, o recurso dos itens é gravado na cotação.',
        'O PDF e o XML baixados usam o nome "APELIDO DO FORNECEDOR + número da NF" (ex.: FUTURA 38301.pdf). "Baixar PDF (DANFE)" gera o PDF da nota no padrão da Sefaz, exatamente como o XML original (sem o fator de conversão). Ao tocar nele, o app pergunta o modelo — novo ou antigo — e já deixa marcado o automático daquela NF; a escolha vale só para aquele PDF. No iPhone, salve pela folha de compartilhamento em "Salvar em Arquivos". No computador baixa direto. Também dá para gerar o PDF no Editor de NF, aba XML (usa o XML original guardado da NF). Para usar a fonte exata (ex.: Times New Roman), abra Ajustes > Fonte do PDF da NF e carregue os arquivos .ttf; ficam só neste aparelho.'
      ],
      dicas: ['Se um item mostra pendência, toque nela: o app leva ao ponto de resolver.'], tutorial: 'xml-ao-texto' },
    { id: 'gerenciar', cat: 'Notas fiscais', titulo: 'Repasse de NF: espera, edição em lote e arquivamento', versao: '2.19.2',
      resumo: 'Trabalhar com a relação de notas pendentes.',
      palavras: 'gerenciar notas pendentes espera lote editar arquivar excluir selecionar conferida divergencia',
      tela: [{ id: 'screen-manage', titulo: 'Repasse de NF', rotulo: 'Abrir Repasse de NF' }],
      passos: [
        'Cada nota mostra um selo de situação: Conferida, Compra direta, Sem pedido vinculado, Pendência relatada, Divergência resolvida ou Divergência (ainda sem relato). O selo olha só os itens daquela NF. Pendência relatada e resolvida têm o mesmo peso: não pedem ação sua. Toque no selo para ir direto ao pedido.',
        'Para agir em várias notas, ative a seleção e marque as notas. Enquanto você seleciona, a dock principal dá lugar à dock de seleção: Todas, marcar como pendente (em espera), remover a pendência, editar em lote, arquivar e excluir. O ✕ à esquerda cancela a seleção.',
        'O número do pedido no cartão é um atalho: leva direto à Central do pedido, no cartão do fornecedor daquela nota. Notas sem XML processado mostram só a linha discreta "sem XML processado".',
        'Notas em espera não entram na Saída de Texto.',
        'O botão "+" flutuante abre a Entrada de NF para adicionar uma nota. "Ordenar" (acima das abas) muda a ordem: mais recentes, mais antigas, vencimento mais próximo, fornecedor ou número da NF. O botão de atualizar do topo foi removido (os dados já atualizam sozinhos).',
        'Se aparecer o aviso de notas sem recurso mas com recurso já conhecido pela Entrada de NF, toque em "Aplicar em todas" (ou aplique nota a nota).'
      ],
      dicas: ['O app só aplica o recurso quando a NF tem um único recurso; com mais de um, você escolhe em Editar.'], tutorial: null },
    { id: 'historico-arquivadas', cat: 'Notas fiscais', titulo: 'Notas arquivadas: o que aparece ao abrir o app', versao: '2.21.0',
      resumo: 'Por que só algumas notas arquivadas aparecem e como carregar as demais.',
      palavras: 'historico arquivadas antigas carregar todas servidor lentidao relatorio controle duplicada repetida',
      tela: [{ id: 'screen-controle-nfs', titulo: 'Controle de NFs', rotulo: 'Abrir Controle de NFs' }],
      passos: [
        'Ao abrir o app, aparecem as notas arquivadas dos últimos 2 meses. As mais antigas ficam no servidor, para o app abrir mais rápido e gastar menos da cota do Firebase.',
        'Quando precisar delas, toque em "Carregar todas as arquivadas" no aviso que aparece na aba Arquivadas (ou ao abrir um relatório de arquivadas).',
        'Ao importar um relatório do ERP ou enviar uma NF para a relação, o app busca no servidor as NFs de mesmo número, para não reimportar uma nota que já foi arquivada.'
      ],
      dicas: ['Notas antigas só entram na lista quando carregadas; o botão de limpeza do legado some enquanto a lista estiver parcial.'], tutorial: null },
    { id: 'cache-catalogos', cat: 'Configurações', titulo: 'Cache dos catálogos no aparelho', versao: '2.22.0',
      resumo: 'Como o app guarda produtos, fornecedores e associações no aparelho para gastar menos leituras do Firebase.',
      palavras: 'cache catalogo produtos fornecedores associacoes xml leituras cota firebase uso versao aparelho',
      tela: [],
      passos: [
        'Produtos, fornecedores, associações e exceções de XML ficam guardados no aparelho. Ao abrir, o app confere uma versão no Firebase: igual = usa a cópia local; diferente = baixa de novo uma vez.',
        'Ao editar um item desses cadastros, o app atualiza só aquele item e muda a versão, para os outros aparelhos baixarem na próxima abertura.',
        'Para conferir, abra Mais → Uso do Firebase: depois da primeira abertura, esses cadastros devem aparecer com poucas leituras do servidor.'
      ],
      dicas: ['Se limpar os dados do site ou remover o atalho da tela inicial, a cópia local some e o app baixa tudo de novo uma vez.'], tutorial: null },
    { id: 'saida-texto', cat: 'Notas fiscais', titulo: 'Saída de Texto: copiar, compartilhar e arquivar', versao: '2.10.0',
      resumo: 'Gerar o texto das notas e arquivar depois de enviar.',
      palavras: 'exportar saida texto copiar compartilhar pdf arquivar ordenar recurso contabilizacao',
      tela: [{ id: 'screen-export', titulo: 'Exportar', rotulo: 'Abrir Exportar' }],
      passos: [
        'No Repasse de NF, toque na aba "Exportar texto". O texto mostra as notas "Para saída" (as em espera ficam de fora).',
        'Use "Ordenar por Recurso" para agrupar as notas pelo recurso a ser pago.',
        'Copie, Compartilhe ou gere o PDF.',
        'Depois de enviado, use "Arquivar Tudo": as notas vão para o Histórico.'
      ],
      dicas: ['O recurso de cada nota no texto é o campo Recurso dela. Se uma nota sai sem recurso, aplique o recurso no Repasse de NF ou edite a nota.',
              'Os vencimentos dos próximos 7 dias aparecem na tela Início.'], tutorial: 'xml-ao-texto' },
    { id: 'controle-nfs', cat: 'Notas fiscais', titulo: 'Controle de NFs e suas pendências', versao: '2.78.0',
      resumo: 'Ver todas as NFs e resolver o que falta tocando na pendência.',
      palavras: 'controle nfs pendencia erp xml vinculo cartao divergencia editor',
      tela: [{ id: 'screen-controle-nfs', titulo: 'Controle de NFs', rotulo: 'Abrir Controle de NFs' }],
      passos: [
        'Cada NF é um cartão com iniciais do fornecedor, situação, valor, vencimento e uma faixa de pendências.',
        'Toque numa pendência (texto vermelho ou o selo "N pendências"): o app abre o lugar certo e destaca o ponto em amarelo.',
        'Pelos ícones do cartão você abre o Editor da NF ou vê a nota no Repasse de NF.',
        'O ícone de selecionar (canto superior direito, igual ao de Cotações, Anotações e Repasse de NF) permite marcar várias NFs em aberto; a dock de seleção traz "Financeiro" (enviada ao financeiro) e "Direta" (não vai ao financeiro).',
        'Pendente p/ financeiro: marque no cartão da NF no Controle de NF ou no botão "Pendência" do cartão do Repasse de NF (vale para NF de XML/ERP e para NF digitada à mão); o Editor da NF não tem mais esse botão. Enquanto houver pendência a NF sai da lista do Repasse de NF e fica só no Controle. Quando resolver, remova a pendência: a NF NÃO volta sozinha para o Repasse; aparece o botão "Enviar à relação" para você mandar quando quiser.',
        'Para voltar ao ponto exato de onde veio, use o Voltar (botão ou gesto).',
        'Repasse de NF: NF que veio de XML/ERP só tem "Editar NF" (abre o Editor da NF no Controle), porque o cartão mostra exatamente o que sai no texto. NF digitada à mão tem "Editar" simples, mostra "Nota manual · Recurso" e também aceita "Pendência".',
        'No Repasse de NF, se o valor ou o vencimento da nota ficar diferente da NF/ERP ligada, o cartão mostra o aviso "A ERP mudou" com o botão "Usar da ERP". Nada muda sozinho; se você editou a nota de propósito, o aviso some até a fonte mudar de novo.'
      ],
      dicas: ['Itens com seta (›) ou sublinhado pontilhado são tocáveis.'], tutorial: null },
    { id: 'auditoria-central', cat: 'Auditoria', titulo: 'Auditoria: todas as ocorrências em um lugar', versao: '2.79.0',
      resumo: 'Ver, relatar, resolver, excluir e restaurar as ocorrências (uma por item) de todos os pedidos.',
      palavras: 'auditoria pendencias avulsas nf pendente cotacao pendente resumo relatadas ocorrencia divergencia relatar relatada resolvida excluir restaurar unidade fator embalagem falso positivo total nf cotacao',
      tela: [{ id: 'screen-auditoria-central', titulo: 'Auditoria', rotulo: 'Abrir Auditoria' }],
      passos: [
        'Abra Auditoria (na dock ou em Mais). A lista reúne uma ocorrência por item, de todos os pedidos. Os mesmos dados aparecem na Central do pedido, na Entrada de NF, na Central de notificações e nos relatórios: aqui é onde você mexe.',
        'Os filtros são: Em aberto (o app achou e você ainda não relatou), Relatadas (já avisado ao responsável), Resolvidas e Excluídas.',
        'Salvar uma NF só cria as ocorrências em aberto. Gerar o texto da auditoria também não relata nada: a ocorrência só vira "relatada" quando você toca em "Marcar como relatada". Se marcou sem querer, use "Voltar para em aberto".',
        'Quando a quantidade e o valor mudam em proporção inversa e o total da NF fecha com o da cotação (por exemplo, cotado por unidade e faturado em pacote com 50), o app mostra UMA ocorrência de unidade e sugere o fator. Toque em "Aplicar fator" para resolver; "Desfazer fator" volta atrás.',
        'Para um falso positivo, use "Excluir". A ocorrência sai das listas e dos avisos, e dá para recuperar no filtro Excluídas com "Restaurar".',
        'Com várias ocorrências do mesmo fornecedor em aberto (por exemplo, vários itens não faturados), use "Relatar as N de ..." para marcar todas de uma vez.',
        'Na Entrada de NF, o resumo mostra o total da NF contra o total cotado só dos itens que vieram. A diferença é de preço, já com a unidade convertida; a de quantidade aparece como ocorrência própria.',
        '"Não chegou" é o item da cotação que ainda não veio em NF. Não conta como divergência (pode vir em outra NF), tem selo azul e filtro próprio, e dá para relatar igual. O cartão do fornecedor mostra "20 de 37 itens chegaram".',
        'Aba Pendências: reúne as pendências que não dependem de pedido nem de NF. Para cadastrar, abra a Nova Auditoria, escolha o tipo "NF pendente" (falta a NF de um produto) ou "Cotação pendente" (falta cotação) e informe o fornecedor; produto, quantidade e número da NF são opcionais. Elas ficam na aba Pendências, com Exportar, Editar, Histórico e status (relatada, resolvida, encerrada), igual às divergências do pedido.',
        'Início: o cartão "notas pendentes" também conta as pendências avulsas (NF pendente e Cotação pendente). Ao tocar, a lista mostra as NFs paradas e as avulsas; tocar numa avulsa abre Auditoria > Pendências. O relatório do cartão inclui os dois grupos.',
        'Ao criar uma divergência ou pendência pela tela Auditoria (Nova pendência), o Voltar e o Salvar levam de volta à Auditoria, na mesma aba, e não mais às Anotações.',
        'No Resumo de pendências, ligue "Pendências avulsas" para elas saírem nos blocos "COTAÇÃO PENDENTE" e "N.F PENDENTE", com os dias em aberto. Ligue "Já relatadas (não resolvidas)" para incluir também as divergências que você já marcou como relatadas e ainda não resolveu. Resolvidas e encerradas nunca saem.',
        'Para enviar tudo de uma vez, use "Exportar divergências do pedido" na Central do pedido: gera um texto com as divergências em aberto de todos os fornecedores e depois pergunta se marca como relatadas.'
      ] },
    { id: 'auditoria-retroativa', cat: 'Notas fiscais', titulo: 'Auditoria Retroativa: o que o app entendeu das NFs do ERP', versao: '2.80.0',
      resumo: 'Ver o que foi ligado sozinho nas NFs do ERP e resolver só o que depende de você.',
      palavras: 'auditoria retroativa erp nf itens produto pedido sugerido sugestao defasado associacao reprocessar conferencia',
      tela: [{ id: 'screen-auditoria-central', titulo: 'Auditoria', rotulo: 'Abrir Auditoria (aba Retroativa)', aba: 'retro' }],
      passos: [
        'A Retroativa tem 3 abas: "Pedido e vínculos" (pedido confirmado, sugerido ou sem pedido), "XML × ERP" (compara o XML com o lançamento do ERP, NF por NF) e "Itens" (itens sem produto e defasados, com os botões de atualizar e aprender).',
        'Aba XML × ERP: cada cartão mostra ERP × XML lado a lado, com o que difere em amarelo: valor total, número de parcelas, vencimento e valor de cada parcela, CNPJ e itens (quantidade e valor unitário, já com o fator de conversão do item). Os botões são Abrir NF, Conferida (a NF sai da lista e só volta se algum dado mudar) e Divergência (abre a Nova Auditoria já preenchida e, ao salvar, volta para esta aba).',
        'Itens com código ou nome diferente entre ERP e XML, mas com o mesmo valor total, são casados automaticamente e não aparecem como divergência. O cartão informa quantos foram casados.',
        'Quando há NF com XML e ERP divergentes sem conferir, a Início mostra o cartão "NFs com XML × ERP divergente", que abre direto essa aba.',
        'Abra Auditoria (na dock ou em Mais) e toque na aba "Retroativa". O topo resume as NFs do ERP: quantas têm pedido confirmado, sugerido ou nenhum, e quantos itens já estão ligados a um produto da cotação.',
        'Você não precisa associar NF por NF: os itens se ligam ao produto pelo código SP Data, e o pedido é encontrado pelo CNPJ, pelos itens e pelo valor.',
        'Itens defasados são itens antigos que hoje já teriam produto (porque você associou o SP Data depois). O app os atualiza sozinho; o botão \"Atualizar itens defasados\" faz isso na hora.',
        'Pedido sugerido: o app achou um pedido provável, mas pede sua confirmação. Toque em "Conferir a sugestão" no cartão: ele mostra o valor total da NF × cotado, as datas do pedido, do limite e da NF e quais itens da NF estão na cotação, com um resumo (bate em tudo, conferir ou não parece). "Abrir o pedido" leva à cotação e "Confirmar" aceita aquele pedido.',
        'O botão "Confirmar as N que batem em tudo" confirma de uma vez só as sugestões com valor até 5% de diferença, data coerente e pelo menos 60% dos itens na cotação; as demais você confere uma a uma.',
        'Depois de confirmar, o cartão fica no mesmo lugar marcado com \"✓ Confirmado: pedido N\" e o botão some, para você não ficar na dúvida se já confirmou.',
        'Quando o pedido é confirmado e os itens da NF batem com a cotação (mesma quantidade e valor unitário, casamento único e pelo menos 90% do valor), o app aprende sozinho o código do fornecedor → produto da cotação e o produto → SP Data. Só preenche o que falta e nunca troca uma associação sua. O botão "Aprender N associações dos pedidos confirmados" faz isso para os pedidos já confirmados.',
        'Sem pedido: o cartão mostra o motivo (por exemplo, o fornecedor ainda não tem cotação). Isso nem sempre é um problema.',
        'Use os filtros (Pedido sugerido, Sem pedido, Itens sem produto, Itens defasados) e toque em \"Ver itens\" para ver cada item e se ele tem produto. \"Abrir NF\" leva ao Editor da NF.'
      ],
      dicas: ['O app nunca apaga uma ligação sozinho: só preenche ou corrige para um produto que existe.', 'Na entrada (XML e relatório do ERP) o app já mostra "Verificações da entrada" com os avisos que valem conferir na hora.'], tutorial: null },
    { id: 'uso-firebase', cat: 'Ajustes e dados', titulo: 'Uso do Firebase: quantas leituras o app gastou', versao: '2.20.5',
      resumo: 'Mostra, neste aparelho, quantas leituras do Firebase foram gastas hoje, por coleção, por tela e por abertura do app.',
      palavras: 'firebase uso leituras cota limite gratis consumo requisicoes contador',
      tela: [{ id: 'screen-uso-firebase', titulo: 'Uso do Firebase', rotulo: 'Abrir Uso do Firebase' }],
      passos: [
        'Em Ajustes → Uso do Firebase aparece o total de leituras de hoje neste aparelho, a barra em relação ao limite grátis de 50 mil e quais coleções e telas mais gastaram.',
        '"Aberturas do app hoje" lista cada vez que o app foi aberto ou recarregado, com as leituras daquela abertura. Serve para achar o que está gastando.',
        'O cartão "Todos os aparelhos · hoje" soma o que cada aparelho publicou (a cada ~4 min) e lista cada um separado. Use "Renomear este aparelho" para dar nomes e "Atualizar aparelhos" para ver o mais recente.',
        '"Gerar relatório geral" monta um texto com o total, a soma por coleção e tela e o detalhe de cada aparelho, para copiar e colar na conversa.',
        'O limite de 50 mil vale para o projeto inteiro. O total oficial está no console do Firebase (Firestore → Uso); a soma do app pode ficar um pouco abaixo se algum aparelho ainda não publicou.'
      ] },
    { id: 'agenda-trabalho', cat: 'Ajustes e dados', titulo: 'Agenda de trabalho: entregas, reuniões e lembretes', versao: '2.20.0',
      resumo: 'Cadastre entregas de reagentes, reuniões e lembretes, com aviso na véspera e no dia.',
      palavras: 'agenda lembrete reuniao entrega reagente calendario aviso notificacao centervida expansao hora repetir',
      tela: [{ id: 'screen-agenda', titulo: 'Agenda de trabalho', rotulo: 'Abrir a Agenda de trabalho' }],
      passos: [
        'Em Agenda de trabalho (dock ou Mais), use + Entrega, + Reunião ou + Lembrete. Escolha a data (ou "de/até" para janelas), a hora se quiser, se repete e se avisa na véspera e no dia.',
        '"Carregar calendário" cadastra o calendário de entregas 2026 (Expansão e Centervida). Quando a entrega chegar, toque em "Marcar como entregue" e informe o dia em que chegou.',
        'Entrega que passou da janela sem ser marcada aparece como atrasada, também na Central de notificações.',
        '"Avisos que você quer receber" define o que deve notificar (entregas, reuniões, lembretes, NFs vencendo, ocorrências sem relato e pedidos parados; esses dois chegam uma vez por dia e refletem a última vez que o app foi aberto).',
        'Notificações no iPhone: abra o app pelo ícone da Tela de Início, toque em "Ativar notificações" no cartão da Agenda e permita. "Enviar teste" confirma que funciona. Precisa do Worker de avisos instalado (veja a pasta avisos).'
      ] },
    { id: 'assistente', cat: 'Ajustes e dados', titulo: 'Assistente: perguntar sobre NFs, pedidos, materiais e fornecedores', versao: '2.19.3',
      resumo: 'Uma IA que responde perguntas sobre os dados do app, só lendo, sem alterar nada.',
      palavras: 'assistente ia inteligencia artificial pergunta consulta chat divergencia material quantidade fornecedor pedido nf',
      tela: [{ id: 'screen-assistente', titulo: 'Assistente', rotulo: 'Abrir o Assistente' }],
      passos: [
        'Funciona de graça e sem instalar nada, no "modo básico": ele entende pedido, NF, fornecedor, material, divergências e pendências por palavras-chave (ex.: "situação do pedido 1726", "NF 1067970", "NFs da MINAS SUL", "lanceta").',
        'A IA (Cloudflare, grátis) já vem ligada e com o endereço fixo, sem nada para digitar. Embaixo do campo de digitar há um seletor: "IA" (perguntas em linguagem livre) ou "Modo básico" (sem IA, resposta na hora); a escolha fica lembrada neste aparelho. Se o limite grátis do dia acabar, o modo básico responde no lugar.',
        'Toque no ícone de balões, fixo no canto superior direito de qualquer tela (abre uma janela sobre a tela em que você está), ou abra o Assistente pela dock/Mais, e escreva a pergunta, por exemplo: "quais divergências estão pendentes?", "situação do pedido 1726", "quanto temos de lanceta cotado e recebido?", "NFs da MINAS SUL sem pedido".',
        'As respostas vêm com negrito e listas. "pedido 1731" e "NF 36435" aparecem como links: toque para abrir a Central do pedido ou a NF. Enquanto a IA responde, o botão vira "■ Parar" e mostra os segundos; no fim aparece o tempo da resposta e o botão Copiar. "+ Nova conversa" limpa a conversa.',
        'A IA também sabe média, mínimo e máximo dos preços das compras e a marca dos produtos (ela sai da descrição da cotação do SmartCompras): pergunte, por exemplo, "média de preço das últimas compras de atadura crepom 15cm" ou "cotações de norepinefrina da marca Fresenius".',
        'A conversa fica guardada neste aparelho (as últimas 40 mensagens) e volta quando você abre o Assistente de novo. "+ Nova conversa" apaga o histórico.',
        'Também responde sobre cotações: "do pedido 1744, algum item do fornecedor X ficou abaixo de 3 cotações?" (item com menos de 3 cotações é pago com Recurso Próprio).',
        'Sob cada resposta aparece "Consultas feitas": são as consultas que o Assistente fez nos dados do app. Ele não inventa números: quando não acha, diz que não achou.',
        'O Assistente só lê. Para resolver algo (confirmar pedido, marcar chegada), use as telas do app.'
      ],
      dicas: ['Seja específico: um fornecedor, um pedido ou um material por vez dá respostas melhores e mais baratas.', 'A IA usa o limite grátis diário da Cloudflare (10.000 neurons); passando dele, ela recusa até o dia seguinte e o modo básico continua respondendo.'], tutorial: null },
    { id: 'atencao', cat: 'Ajustes e dados', titulo: 'Central de notificações: o que está parado', versao: '2.17.0',
      resumo: 'Um painel com o que está parado ou envelhecendo, do mais urgente ao menos.',
      palavras: 'central notificacoes notificação atencao pendencia urgente vencida vencido parado alerta painel o que precisa notas pedidos divergencias recurso',
      tela: [{ id: 'screen-atencao', titulo: 'Central de notificações', rotulo: 'Abrir a central' }],
      passos: [
        'Abra Central de notificações (dock ou Mais; o número ao lado mostra quantos itens precisam de atenção). No Controle de NFs, a faixa no topo conta só os itens que são de NF (vencidas, duplicadas, sem pedido, ERP a confirmar) e leva ao mesmo painel.',
        'Os grupos vêm por urgência. Urgente: notas na relação com vencimento vencido, NFs recebidas (do ERP ou do XML) com vencimento já passado e ainda sem envio ao financeiro, e pedidos com prazo vencido sem nenhum sinal de entrega.',
        'Importante: ocorrências detectadas pelo app e ainda sem relato em auditoria (abra o pedido e registre), NFs do ERP com pedido sugerido ou itens defasados, NFs do ERP esperando decisão há mais de 7 dias e NFs com XML sem pedido.',
        'Quando der: NFs com itens sem recurso ou sem produto da cotação e fornecedores sem CNPJ no SP Data.',
        'As pendências de cada NF vêm da mesma "visão única da NF" usada pelo Controle, pelo Editor e pela Auditoria Retroativa; as auditorias abertas aparecem em "Pendências relatadas" (prioridade baixa: já estão com o responsável e não entram na contagem de atenção), vindas da mesma lista de Relatórios → Divergências. Por isso os números são sempre os mesmos nas telas.',
        'Os botões no topo trocam a forma de ver: Por urgência (padrão), Por pedido ou Por fornecedor, que reúne num só cartão tudo o que está pendente do mesmo pedido ou do mesmo fornecedor.',
        'Toque num grupo para abrir a lista e num item para ir direto à tela que resolve (pedido, Editor da NF, Relatórios, Auditoria Retroativa...).'
      ],
      dicas: ['O painel só lê o que já está salvo: nada é alterado ao abri-lo.'], tutorial: null },
    { id: 'recurso', cat: 'Cotações e recurso', titulo: 'Definir o recurso da NF (item a item ou a NF inteira)', versao: '2.10.0',
      resumo: 'C/C ou Recurso Próprio: onde definir e como chega à Saída de Texto.',
      palavras: 'recurso cc c/c proprio santa casa cti nf inteira item cotacao fornecedores ganhadores saida texto',
      tela: [{ id: 'screen-xml-editor', titulo: 'Entrada de NF', rotulo: 'Abrir Entrada de NF' }],
      passos: [
        'Regra: recurso C/C exige o mínimo de fornecedores que cotaram o item (padrão 3, ajustável em Ajustes → Análise de Cotações); abaixo disso, vale Recurso Próprio.',
        'O número de fornecedores vem do Relatório de Fornecedores Ganhadores do próprio pedido (importado em Cotações). Sem ele, o app não chuta: a escolha é manual.',
        'Na Entrada de NF, cada item mostra o recurso e o motivo; use "Trocar pra…" ou "Corrigir recurso" no item.',
        'Para a NF inteira, use o quadro "Recurso da NF inteira" acima dos itens: um toque aplica C/C ou Recurso Próprio a todos os itens que têm base.',
        'Ao importar o relatório do ERP, o campo Recurso da nota vem preenchido com o recurso da NF (quando ele é único).'
      ],
      dicas: ['Itens sem Origem na cotação ou sem destino não são alterados pelo botão da NF inteira.'], tutorial: 'xml-ao-texto' },
    { id: 'cotacoes', cat: 'Cotações e recurso', titulo: 'Cotações: importar e acompanhar pedidos', versao: '2.24.0',
      resumo: 'Importar o XML do SmartCompras e o relatório de ganhadores.',
      palavras: 'cotacoes smartcompras importar xml ganhadores pedido fornecedores divergencia previa',
      tela: [{ id: 'screen-cotacoes', titulo: 'Cotações', rotulo: 'Abrir Cotações' }],
      passos: [
        'Em Cotações, toque no botão "+" flutuante (canto de baixo), escolha o XML do SmartCompras, confira a Prévia da Importação e confirme. A cotação só nasce do XML.',
        'Para complementar com o Relatório de Fornecedores Ganhadores, use a opção de complementar dentro da própria importação por XML (o botão "Complementar com relatório" da lista foi removido porque sozinho ele não gera cotação).',
        'Para mudar a ordem da lista, toque em "Ordenar" (abaixo da busca): mais recentes, mais antigas, número do pedido crescente ou decrescente. A escolha fica guardada neste aparelho.',
        'A lista mostra um cartão por pedido (status, fornecedores, limite e itens). Toque num cartão para abrir o pedido.',
        'Para fixar pedidos no topo da lista: toque no botão Selecionar (à direita de Ordenar, abaixo da busca), marque as cotações e use "Fixar" na barra de baixo (a mesma barra de seleção de Anotações e Controle de NFs). "Soltar" desfaz. Um pino aparece ao lado do número do pedido.',
        'Dentro do pedido, o ícone de exportar no cabeçalho do app (ao lado do ⋯) gera um relatório Básico (fornecedores ganhadores, recurso, quantidade de itens, valor total e status da entrega) ou Completo (inclui divergências por fornecedor, especificação dos itens e, na entrega parcial, os itens não entregues em destaque), em TXT, Word ou PDF. O PDF e o Word têm o mesmo visual: selos coloridos de status, divergência em vermelho, observação do SmartCompras em azul e, na entrega parcial, os itens não entregues em destaque.',
        'Notificações: em fornecedor sem CNPJ, toque no ✕ para parar de avisar (só silencia o aviso; o cadastro não muda). Veja em "Ignoradas" e toque em "Voltar a notificar" para reativar. Resumo de pendências: toque em "Resumo de pendências" na tela Início (ou em "Pendências" na barra de seleção de Cotações, que já abre com os pedidos marcados). O resumo é uma tela própria, com seta de voltar no topo e "Copiar" e "Baixar" fixos embaixo. Os pedidos entram sozinhos: todo pedido recente com fornecedor que ainda não entregou ou que entregou e deixou pendência (você ainda pode incluir outros pedidos digitando o número). Marque o que entra: fornecedores que não entregaram, produtos não faturados, divergências em aberto e observação da ocorrência (as duas últimas vêm desligadas). Só entram ocorrências de auditoria ainda não relatadas; anotações de texto livre não são usadas. A prévia mostra o relatório no layout antigo; "Editar texto" permite ajustar frases antes de gerar PDF, Word, TXT ou copiar.',
        'Ao importar um pedido novo, a data limite sugerida é a data do pedido + 5 dias ÚTEIS (segunda a sexta; feriados não entram na conta). Você pode mudar a data à mão.',
        'No pedido, cada fornecedor tem seu cartão: abra para ver itens, valor cotado e divergências; os botões do cartão abrem a NF ou associam uma NF.'
      ],
      dicas: ['Tocar no selo ou no quadro "Em aberto" do cartão leva direto ao item.'], tutorial: null },
    { id: 'fornecedores', cat: 'Fornecedores e produtos', titulo: 'Fornecedores: apelido e CNPJs vinculados', versao: '2.19.4',
      resumo: 'Apelido único para filiais e vínculo automático por CNPJ.',
      palavras: 'fornecedor apelido nome exibicao cnpj vincular desvincular filial grupo',
      tela: [{ id: 'screen-fornecedores', titulo: 'Fornecedores', rotulo: 'Abrir Fornecedores' }],
      passos: [
        'Em Ajustes → Fornecedores, abra o cartão do fornecedor.',
        'Defina o apelido (nome de exibição). Ele vale para todos os CNPJs vinculados ao mesmo fornecedor.',
        'O cadastro fica guardado neste aparelho por até 12 horas (para gastar menos leituras do Firebase). Ao abrir Fornecedores, Importar ou a Entrada de NF ele é atualizado na hora. Se você mudou algo em outro aparelho, abra Fornecedores aqui para ver.',
        'Para juntar filiais, use "Vincular": digite parte do nome e escolha (o app sugere nomes parecidos).',
        'CNPJs com os mesmos 8 primeiros dígitos (mesma empresa) são vinculados automaticamente ao subir um XML ou importar o relatório.',
        'Para separar um CNPJ do grupo, use "Desvincular este CNPJ".',
        'Recurso fixo: em cada CNPJ do fornecedor, escolha o recurso que ele sempre tem (C/C Santa Casa, Recurso Próprio Santa Casa, C/C CTI ou Recurso Próprio CTI) ou "Nenhum". Na Entrada de NF, as NFs desse fornecedor já vêm com esse recurso; você pode trocar em cada NF. NFs já salvas não mudam. Na Auditoria Retroativa, essas NFs contam como compra direta, não como "Sem pedido".'
      ],
      dicas: [], tutorial: null },
    { id: 'backup', cat: 'Ajustes e dados', titulo: 'Backup dos dados e exportação para diagnóstico', versao: '2.10.4',
      resumo: 'Duas cópias dos dados: o backup simples e a exportação completa para análise.',
      palavras: 'backup copia seguranca exportar dados json diagnostico completo cotacoes divergencias',
      tela: [{ id: 'screen-backup', titulo: 'Backup dos Dados', rotulo: 'Abrir Backup' }],
      passos: [
        'Abra Ajustes → Backup dos Dados. A tela tem dois botões.',
        'Baixar Backup (JSON), o de cima: baixa um arquivo com as notas pendentes, o histórico, as anotações, os fornecedores, as configurações e os equipamentos. É uma cópia de segurança que fica no seu aparelho, independente do Firebase.',
        'Exportar dados para diagnóstico (JSON), o de baixo: exporta TODOS os dados do app (NFs processadas, entradas do ERP, cotações, associações, fornecedores, exceções de conversão e o resto) num único arquivo. Só lê os dados; não altera nada.',
        'Aguarde a mensagem de status abaixo dos botões: ela mostra o andamento e avisa se algo deu errado.'
      ],
      dicas: ['A exportação para diagnóstico nasceu de uma investigação das divergências apontadas pela auditoria: serve para analisar casos reais fora do app. No dia a dia você não precisa dela.',
              'O app só gera os arquivos; não há botão para restaurar a partir deles.'], tutorial: null },
    { id: 'aparencia-web', cat: 'Ajustes e dados', titulo: 'Personalização e modo web', versao: '2.10.3',
      resumo: 'Tema, menus, animações e o comportamento no computador.',
      palavras: 'personalizacao tema animacao dock menu web computador mac',
      tela: [{ id: 'screen-personalizacao', titulo: 'Personalização', rotulo: 'Abrir Personalização' }],
      passos: [
        'Em Ajustes → Personalização você escolhe aparência, animações, dock, menus e logo (na logo há uma prévia para ajustar enquadramento, tamanho e posição na impressão; por padrão ela mantém a proporção).',
        'No computador (mouse e tela larga) o app entra em modo web: sem dock que encolhe nem telas deslizando; só dissolve curto, estilo macOS. Todas as abas ficam juntas no menu, na ordem escolhida (não existe "Na barra / Em Mais" no computador).',
        'Para ver o modo web no celular, abra o app com ?plataforma=web no endereço (?plataforma=aparelho volta ao normal).'
      ],
      dicas: [], tutorial: null },
    { id: 'importar-erp', cat: 'Notas fiscais', titulo: 'Importar o relatório do ERP (Relação de Notas Fiscais)', versao: '2.80.0',
      resumo: 'Trazer várias notas de uma vez, já com recurso e apelido do fornecedor.',
      palavras: 'importar relatorio erp relacao notas fiscais txt colar processar recurso duplicata marcadas',
      tela: [{ id: 'screen-import', titulo: 'Importar Relatório (ERP)', rotulo: 'Abrir a importação' }],
      passos: [
        'No Repasse de NF, toque no "+" e em "Importar relatório (ERP)".',
        'Cole o texto do relatório ("Colar") ou envie o arquivo ("Subir Arquivo TXT") e toque em "Processar Relatório".',
        'Revise cada nota: fornecedor, NF, data, vencimento, valor e recurso. Notas com aviso merecem atenção; o app marca as que já existem pendentes (bloqueadas) ou já foram arquivadas.',
        'Além dos avisos do relatório, o app acrescenta verificações na hora: valor ou itens zerados, NF já processada pelo XML com valor diferente, fornecedor sem CNPJ no SP Data e item com código SP Data fora da lista. Eles só avisam; não bloqueiam.',
        'Se você corrigir o nome de um fornecedor, o app aprende o apelido e aplica nas outras linhas.',
        'O campo Recurso já vem preenchido quando a NF passou pela Entrada de NF e tem um único recurso ("Sugerido pela Entrada de NF desta nota"). Para várias notas de uma vez, marque-as, escolha o recurso e use "Aplicar Recurso às Marcadas".',
        'Use Marcar Todas / Desmarcar Todas, a busca e "Mostrar Apenas Novas" para filtrar, e confirme a importação.'
      ],
      dicas: ['A partir da 2.80.0 o app também guarda o usuário do ERP que cadastrou cada NF (linha "Usuário consolidacao") e mostra "lançada em ... por USUÁRIO" no Editor da NF e nos detalhes do Controle de NF. NFs importadas antes só mostram o usuário depois de importar o relatório de novo; reimportar não apaga pendências nem nomes editados.', 'Duas notas com o mesmo fornecedor e NF ativas ao mesmo tempo são sempre tratadas como erro: o app trava a importação da repetida.'], tutorial: 'importar-erp' },
    { id: 'editor-nf', cat: 'Notas fiscais', titulo: 'Editor da NF: abas e situação', versao: '2.17.0',
      resumo: 'Ver e corrigir tudo sobre uma NF em um só lugar.',
      palavras: 'editor nf abas itens financeiro fiscal emitente destinatario transporte xml erp chips',
      passos: [
        'Abra o editor tocando numa NF no Controle de NFs (ou pelos botões dos cartões).',
        'No topo, os selos mostram a situação: XML processado, vínculo com o ERP e se o XML completo está guardado.',
        'As abas organizam os dados: Itens, Financeiro (pagamento e ERP), Fiscal, Emitente/Dest., Transporte e XML.',
        'NFs que só existem no relatório do ERP mostram um aviso de "sem XML" e o cartão "Dados desta NF": ali você edita o nome do fornecedor (vale para todas as NFs do mesmo CNPJ e o app lembra para as próximas importações), escolhe o recurso e marca "não tem pedido" (compra direta).',
        'Na aba Itens, em cada item, o bloco "Item da cotação" também permite marcar "Produto trocado" (veio outro produto no lugar do pedido) ou "Aceitar como o item pedido" (vale só nesta NF, sem gravar associação do fornecedor), sem precisar subir o XML de novo. "Desfazer" volta o item para sem associação. Na aba XML há "Baixar XML" (e o PDF).',
        'Quando a NF do ERP já está ligada a um pedido cujo recurso o app conhece pela cotação, o cartão mostra "Vem da cotação do pedido" em vez de perguntar; "Mudar só nesta NF" continua disponível.',
        'Nas NFs com XML há também o cartão "Dados desta NF": nome do fornecedor, recurso da NF inteira (uma NF tem um recurso só: se algum item teve menos de 3 cotações, é Recurso Próprio; senão C/C. O app define sozinho e leva para o Repasse de NF e para Exportar; você só troca aqui se precisar) e "Esta NF não tem cotação" (compra direta, que tira a NF do pedido).',
        'Ao marcar "Esta NF não tem cotação (compra direta)", aparece "Destino da compra direta": escolha Santa Casa ou CTI. Com o destino, os botões de recurso (C/C ou próprio) funcionam mesmo sem cotação do SmartCompras, e a NF deixa de aparecer como "sem produto da cotação".',
        'Se aparecer o aviso "Itens diferentes com o mesmo produto da cotação", dois itens da NF estão associados ao mesmo produto: corrija a associação na aba Itens.',
        'No cartão do topo, "Cotações desta NF" lista o pedido principal e os complementares. Mesmo com a NF já enviada ao Controle, "Adicionar outra cotação a esta NF" inclui mais um pedido (como a cotação adicional da Entrada de NF) e "Remover" tira um complementar.',
        'Pendências do Controle de NFs levam direto à aba e ao cartão certos, destacados em amarelo.'
      ],
      dicas: ['O Voltar devolve você ao ponto de onde chegou (por exemplo, o pedido ou o Controle).'], tutorial: null },
    { id: 'central-pedido', cat: 'Cotações e recurso', titulo: 'Pedido (Central do Pedido): fornecedores, NF e divergências', versao: '2.78.0',
      resumo: 'Acompanhar um pedido fornecedor a fornecedor.',
      palavras: 'pedido central aba divergencias editar historico versao anterior fornecedor cartao divergencia associar nf abrir nf chegou parcial entrega itens',
      tela: [{ id: 'screen-cotacoes', titulo: 'Cotações', rotulo: 'Abrir Cotações' }],
      passos: [
        'A Central do Pedido tem abas que rolam para o lado: Dados, Alterações, Anotações, Divergências e as demais. Em Anotações ficam só os textos; as divergências têm aba própria (o número na aba mostra quantas há).',
        'Na aba Divergências ficam os botões Nova Auditoria e Exportar divergências do pedido. Na aba Produtos, "+ Divergência" no cabeçalho do fornecedor abre a Nova Auditoria já com pedido, fornecedor e NF; dentro de um produto, "+ Divergência deste produto" preenche também o produto e a quantidade (você só escolhe o tipo). Ao salvar, o app volta para a aba Divergências do pedido.',
        'Aba Divergências: um cartão por divergência, agrupado por fornecedor. "Exportar" gera o texto da divergência; "Histórico (n)" abre uma folha por baixo com todo o histórico (nada é apagado). Para várias de uma vez, toque em Selecionar, marque os cartões e use Compartilhar na dock.',
        'Editar abre uma tela só daquela divergência, com os mesmos campos do registro da auditoria (tipo, materiais, vínculo com o item da cotação, botões Puxar, observação e status). Veja o quadro "Vai ficar no histórico" e toque em Salvar alterações no fim da tela, ou em Cancelar.',
        'Se a divergência foi alterada em outro aparelho enquanto você editava, o app mostra o que mudou e pergunta se quer salvar mesmo assim. Cada edição guarda a versão anterior: no Histórico, toque em "Ver versão anterior".',
        'Cada divergência da auditoria é um cartão: tipo, fornecedor, NF e pedido, o texto, a linha do tempo (data e o que foi registrado) e "Alterar status". "Pendência relatada" é a auditoria aberta (já com o responsável).',
        'Ao abrir um produto, o card traz Produto, Quantidade e valores, Cotação e recurso e o SP Data. Em "Cotação e recurso" você vê quantos fornecedores cotaram, o vencedor e o recurso: "Pela cotação" (previsto pelo número de fornecedores, gravado ao salvar a NF) ou "Confirmado na NF".',
        'Em Cotações, toque no cartão do pedido.',
        'Cada fornecedor tem um cartão recolhível: o cabeçalho traz o nome (apelido), CNPJ, situação da entrega e os botões. Abra para ver itens, valor cotado, divergências e produtos.',
        'Logo abaixo do CNPJ, o cartão diz se todos os itens do fornecedor tiveram 3+ cotações ou quantos ficaram abaixo (esses são pagos com Recurso Próprio). Ao abrir o cartão, a lista mostra quais itens e quantos fornecedores cotaram cada um.',
        'Botões do cartão (três botões separados): Associar NF, Já chegou (azul) e Cancelar (o app para de esperar e de avisar que não chegou). Quando há notas ligadas aparece também Abrir NF. O que está marcado fica destacado (✓ Já chegou, Cancelada) e tocar nele desfaz. Em "Marcar parcial resolvida" quando a entrega é parcial. No ⋯ do cabeçalho do pedido, "Entrega cancelada (pedido todo)" faz isso em todos os fornecedores de uma vez. Quando o fornecedor tem mais de uma ocorrência em aberto, aparece também "Gerar auditorias (N)": ele junta todas no mesmo rascunho de auditoria, já classificadas e com as quantidades preenchidas.',
        'Em Associar NF, a lista mostra as NFs da mesma entidade do fornecedor. Se ele entregou por outro CNPJ, digite o número da NF: a busca passa a valer para todos os fornecedores e indica o nome e "outro CNPJ".',
        'Ao associar uma NF do histórico, o app liga sozinho os itens à cotação (por SP Data, e também por nome, quantidade e preço próximo, mesmo sem o texto do SmartCompras colado). Só liga quando é inequívoco e nunca troca uma associação sua. Abaixo da NF associada, "Itens lançados" mostra o que foi lançado e a qual produto da cotação cada item ficou ligado. A NF aparece aí mesmo que ainda esteja esperando decisão no Controle. Itens sem nome oficial (relatório do SmartCompras não colado) mostram o nome lançado no ERP, marcado como tal.',
        'No ⋯ do cabeçalho do pedido, "Marcar toda a cotação como entregue" marca todos os fornecedores de uma vez como "já chegou" (manual); "Voltar tudo para aguardando" remove as marcas e cancelamentos de todos.',
        'Cada problema de um item é uma ocorrência só, com três estados: Divergência (o app viu e você ainda não relatou), Pendência relatada (há auditoria aberta, já com o responsável) e Resolvido. O quadro "Em aberto" conta só as divergências ainda sem relato e, quando maior que zero, é tocável e leva ao item. A pendência relatada tem o peso de resolvido: não deixa o cartão vermelho.',
        'Entrega parcial: se o fornecedor faturou menos do que foi cotado e você já relatou a falta em auditoria, o fornecedor mostra "Entrega parcial — já chegou (falta relatada)" em cinza: não se espera nova entrega, então não fica aguardando e não precisa marcar nada. Sem o relato, continua como entrega parcial em amarelo.',
        'Itens do pedido sem fornecedor definido aparecem como "soltas".'
      ],
      dicas: ['O cálculo da entrega usa as NFs processadas no app; a marca manual existe para quando o recebimento não passou por ele.'], tutorial: null },
    { id: 'relatorios', cat: 'Cotações e recurso', titulo: 'Relatórios: emitir texto, Word ou PDF', versao: '2.48.2',
      resumo: 'Escolha uma modalidade, o período, o fornecedor ou produto e o que incluir; copie ou baixe.',
      palavras: 'relatorios emitir periodo divergencias fornecedor entregas pedido financeiro auditorias pendencias pdf word txt abnt',
      tela: [{ id: 'screen-reports', titulo: 'Relatórios', rotulo: 'Abrir Relatórios' }],
      passos: [
        'Em Relatórios, escolha a modalidade: Resumo de pendências, Divergências por fornecedor, Entregas por pedido, NFs enviadas ao financeiro ou Auditorias do período.',
        'Para trocar de relatório, toque na seta de voltar do cabeçalho: ela leva à lista. Defina o período por 7 dias, 30 dias, Este mês ou Personalizado (De/Até). Entregas por pedido mostra a situação atual e não usa período.',
        'Em "Isolar", escolha um fornecedor ou digite um produto para ver só ele. Fornecedores ligados (por exemplo FUTURA e FUTURA MEDICAMENTOS) aparecem juntos, sob um único nome.',
        'Em "O que incluir", marque o que deve entrar (por exemplo, divergências pendentes, resolvidas ou encerradas).',
        'A prévia mostra o relatório no papel, já com o conteúdo final. No fim da página, toque em Copiar ou em Baixar (PDF, Word ou TXT).',
        'PDF e Word saem com margens iguais de 2 cm nos quatro lados. No Resumo de pendências, o aviso fica logo acima da assinatura, no fim do documento.',
        'O Resumo de pendências também continua na tela Início.'
      ],
      dicas: [], tutorial: null },
    { id: 'anotacoes', cat: 'Auditoria', titulo: 'Anotações: acompanhar e enviar ao financeiro', versao: '2.23.1',
      resumo: 'Lista de anotações em aberto e arquivadas.',
      palavras: 'anotacoes em aberto arquivadas selecionar enviada financeiro exportar relatorio nova anotacao',
      tela: [{ id: 'screen-anotacoes', titulo: 'Anotações', rotulo: 'Abrir Anotações' }],
      passos: [
        'A tela tem duas listas: Em aberto e Arquivadas.',
        'Toque no botão "+" flutuante: "Nova anotação" cria uma anotação livre; "Nova auditoria" abre o formulário de auditoria (veja o artigo seguinte).',
        'Para mudar a ordem, toque em "Ordenar": mais recentes, mais antigas ou título (A–Z / Z–A, com números em ordem crescente ou decrescente). Títulos longos quebram em quantas linhas precisar.',
        'Com o botão Selecionar (à direita de Ordenar, abaixo da busca), marque as anotações: a dock de seleção aparece embaixo com o ✕ (cancelar) e o botão Exportar.',
        '"Exportar Relatório" gera o relatório das anotações.',
        'Tocar numa anotação de pedido abre a anotação. Se o pedido existe em Cotações, o ícone de documento no cartão abre a cotação.',
        'Ao abrir uma anotação, o editor segue o estilo das Notas da Apple: no topo, "✓" conclui (salva e volta) e "⋯" abre as ações (copiar tudo, colar, limpar texto, excluir). Enquanto a anotação está aberta, a barra de formatação (negrito, listas, cor, tamanho, tabela...) ocupa o lugar da dock principal: é uma cápsula fina que sobe junto com o teclado e rola para o lado. Ao voltar para a lista, a dock principal reaparece. No computador, a barra fica no topo da anotação. O título do topo acompanha o título da anotação. Se a barra ficar alta ou baixa demais no seu aparelho, use "Altura da barra" (− e +) no menu "⋯".'
      ],
      dicas: [], tutorial: null },
    { id: 'nova-auditoria', cat: 'Auditoria', titulo: 'Registrar uma auditoria e gerar mensagem e e-mail', versao: '2.18.0',
      resumo: 'Um formulário gera a mensagem e o e-mail sem digitar duas vezes.',
      palavras: 'auditoria nova divergencia pedido nf fornecedor destinatario email mensagem gerar textos padrao copiar compartilhar salvar anotacao',
      tela: [{ id: 'screen-auditoria-nova', titulo: 'Nova Auditoria', rotulo: 'Abrir Nova Auditoria' }],
      passos: [
        'Em Anotações, toque em Nova Auditoria.',
        'Preencha Pedido SmartCompras (ao digitar, o app procura a cotação e sugere fornecedor e produtos), Nota Fiscal, Fornecedor, Data da Auditoria e Destinatário do E-mail.',
        'Toque em "Adicionar Divergência", escolha o tipo (não faturado, não entregue, avariado, valor diferente etc.) e preencha os campos; vários materiais cabem na mesma ocorrência.',
        'No campo de produto, escolha da lista da cotação: o produto fica ligado ao item (aparece "Ligado ao item…" com o nome real). Pode renomear o texto à vontade que a ligação continua; "usar este nome" volta ao nome real e "desligar" remove a ligação. Se o produto não está ligado, use "Sem ligação com a cotação — ligar a um item…".',
        'No tipo "Produto diferente do pedido": "Produto Pedido" lista os itens da cotação (o campo abre mostrando todos) e "Produto Faturado" lista o cadastro inteiro do SP Data, sem filtro, para o produto que veio no lugar.',
        'O Destinatário do E-mail é opcional: em branco, a saudação sai sem nome.',
        'Use Observação Geral se precisar. Em "Configurar Textos Padrão" ajuste o destinatário padrão, a abertura, a frase de fotos, o fechamento e o modelo de frase de cada tipo de divergência: {campo} entra com o valor digitado e [[ trecho ]] só aparece se os campos dentro dele estiverem preenchidos. {DESTINATARIO}, {FORNECEDOR}, {NF} e {PEDIDO} são substituídos sozinhos na abertura.',
        'Toque em "Gerar Auditoria": o resultado traz as abas Mensagem e E-mail, com Copiar e Compartilhar.',
        '"Salvar como Anotação" guarda a ocorrência para acompanhar depois. Se o mesmo fornecedor e a mesma NF já estão na anotação do pedido, só as novas ocorrências são acrescentadas, sem repetir o cabeçalho.',
        'Na Central do pedido, quando um fornecedor tem várias ocorrências sem relato, "Gerar uma auditoria com as N ocorrências" reúne todas num rascunho só.'
      ],
      dicas: ['O resultado continua visível e editável depois de salvar.'], tutorial: 'auditoria' },
    { id: 'equipamentos', cat: 'Equipamentos', titulo: 'Equipamentos: cadastrar e movimentar', versao: '2.10.1',
      resumo: 'Controle de aparelhos ligado às NFs, com movimentações e estoque.',
      palavras: 'equipamentos aparelho movimentar troca extravio perda entrega nova outras estoque almoxarifado patrimonio serie leitor codigo barras exportar setor',
      tela: [{ id: 'screen-equipamentos', titulo: 'Equipamentos', rotulo: 'Abrir Equipamentos' }],
      passos: [
        'Cadastre o aparelho (tipo, marca/modelo, nº de série, patrimônio, nota fiscal e fornecedor). Pela NF você abre o Controle de NFs.',
        'Para registrar o que aconteceu, toque em Movimentar e escolha: Troca, Extravio / perda, Entrega nova ou Outras.',
        'Troca: escolha o setor, o aparelho que sai e o novo; diga para onde vai o devolvido (estoque utilizável, manutenção ou baixa).',
        'Extravio / perda e Entrega nova: setor, aparelho entregue e quem assinou (RT / solicitante). O termo é assinado no papel; o app só registra.',
        'Outras: transferir para outro setor, devolver ao estoque, enviar ou voltar da manutenção, ou baixar definitivamente.',
        'Procure o aparelho digitando ou bipando o patrimônio/nº de série (há leitura de código de barras pela câmera).',
        '"Estoque por modelo" resume o que está disponível; "Exportar lista" gera a planilha (.xlsx), com opção de só o que é novo desde a última exportação.'
      ],
      dicas: ['O estoque se chama Almoxarifado. Se o aparelho consta em outro setor, o app avisa e registra o local real.'], tutorial: null },
    { id: 'sp-data', cat: 'Fornecedores e produtos', titulo: 'Produtos SP Data e associação com a cotação', versao: '2.15.0',
      resumo: 'Importar o cadastro de produtos e ligar cada item ao SP Data.',
      palavras: 'sp data sgh produtos importar relatorio codigo nome unidade cadastrar associacao ativo ignorar divergencia',
      tela: [{ id: 'screen-spdata', titulo: 'Produtos SP Data', rotulo: 'Abrir Produtos SP Data' }],
      passos: [
        'Em Ajustes → Produtos SP Data, toque em "Importar relatório do SGH" (a área fica recolhida até você tocar), cole o relatório do SGH com Código, Nome e Unidade (prefira um com a coluna de nome larga, como "Itens por subgrupo II") e toque em Processar.',
        'Confira a prévia e use Confirmar Importação.',
        'Para um produto que não está no relatório, use "Cadastrar produto" (Código SP Data, Nome, Unidade).',
        'A associação do item da cotação com o produto SP Data pode ser feita na própria Entrada de NF, sem sair dela.',
        'Por produto, você pode ativar/desativar ou ignorar a divergência de quantidade/valor unitário.'
      ],
      dicas: [], tutorial: null },
    { id: 'fornecedores-cadastro', cat: 'Fornecedores e produtos', titulo: 'Importar o cadastro de fornecedores (SP Data)', versao: '2.15.0',
      resumo: 'Trazer código, CNPJ, nome real e nome exibido.',
      palavras: 'fornecedores cadastro importar atualizar sp data cnpj nome real exibido selecionar multiplos xml',
      tela: [{ id: 'screen-fornecedores', titulo: 'Fornecedores', rotulo: 'Abrir Fornecedores' }],
      passos: [
        'Em Ajustes → Fornecedores, toque em "Importar/Atualizar Cadastro" (fica recolhido até você tocar).',
        'Cole o relatório de cadastro ou envie o arquivo e toque em "Processar Cadastro".',
        'O cadastro serve para confirmar automaticamente a qual NF/cotação um lançamento do ERP corresponde.',
        '"Selecionar Múltiplos" e "Todos Visíveis" ajudam nas ações em vários fornecedores.',
        'CNPJs da mesma empresa (mesmos 8 primeiros dígitos) são vinculados sozinhos; o aviso aparece no final da importação.'
      ],
      dicas: [], tutorial: null },
    { id: 'analise-cotacoes', cat: 'Cotações e recurso', titulo: 'Configurar a análise de cotações (mínimos de fornecedores)', versao: '2.10.1',
      resumo: 'Define quando um item é C/C ou Recurso Próprio.',
      palavras: 'analise cotacoes minimo fornecedores cc proprio configurar regra',
      tela: [{ id: 'screen-config-analise-cotacoes', titulo: 'Análise de Cotações', rotulo: 'Abrir Análise de Cotações' }],
      passos: [
        'Em Ajustes → Análise de Cotações, preencha "Mínimo de fornecedores cotando — itens em C/C" e o mesmo para Recurso Próprio.',
        'Em branco, valem 3 (C/C) e 1 (Recurso Próprio).',
        'Toque em Salvar. A regra passa a valer na Entrada de NF.'
      ],
      dicas: [], tutorial: null },
    { id: 'observacoes', cat: 'Ajustes e dados', titulo: 'Observações (lista de recursos do campo Recurso)', versao: '2.10.1',
      resumo: 'As opções que aparecem em "Recurso a ser pago".',
      palavras: 'observacoes recurso lista opcoes texto padrao',
      tela: [{ id: 'screen-observacoes', titulo: 'Observações', rotulo: 'Abrir Observações' }],
      passos: ['Em Ajustes → Observações, mantenha a lista de recursos que aparece ao cadastrar ou editar uma nota e na importação do ERP.'],
      dicas: ['O recurso que você escolhe aqui é o que sai na Saída de Texto.'], tutorial: null },
    { id: 'conta-acesso', cat: 'Ajustes e dados', titulo: 'Conta, senha e aprovação de pessoas', versao: '2.19.5',
      resumo: 'Seu nome, senha e (para o administrador) criar contas e liberar acessos.',
      palavras: 'conta senha nome alterar criar conta aprovacao acesso google telefone admin gerar senha',
      tela: [{ id: 'screen-conta', titulo: 'Conta', rotulo: 'Abrir Conta' }],
      passos: [
        'Se aparecer o aviso "O Firebase negou o acesso aos dados", a conta não está aprovada (o administrador aprova em Aprovações de Acesso) ou as regras do Firestore precisam de ajuste. "Limite diário do Firebase atingido" é o plano gratuito: volta a funcionar no dia seguinte.',
        'Em Ajustes → Conta, defina seu Nome (só personaliza mensagens) e, se entra por e-mail e senha, use "Alterar Senha".',
        'O administrador cria contas ali mesmo: e-mail, nome (opcional) e senha temporária (mín. 6 caracteres; "Gerar senha" sugere uma). A pessoa já entra aprovada.',
        'Pessoas que entram pelo Google ou telefone aparecem em Aprovações de Acesso; aprove para liberar.'
      ],
      dicas: [], tutorial: null },
    { id: 'historico-mudancas', cat: 'Ajustes e dados', titulo: 'Histórico de mudanças e novidades', versao: '2.10.1',
      resumo: 'O que mudou em cada versão e o que testar.',
      palavras: 'historico mudancas versao novidades atualizacao testar',
      tela: [{ id: 'screen-historico-mudancas', titulo: 'Histórico de Mudanças', rotulo: 'Abrir o histórico' }],
      passos: [
        'Em Ajustes → Histórico de Mudanças, a versão mais recente fica no topo e destacada.',
        'No topo do Histórico há "Versões dos arquivos carregados": mostra a versão de cada arquivo do app e quais estão desatualizados (útil depois de publicar no GitHub). "Conferir de novo" refaz a checagem. O aviso de atualização incompleta também confere de novo sozinho alguns segundos depois e ao voltar para o app.',
        'Cada versão traz o que há de novo, o que mudou e o que testar, com atalhos quando houver.',
        'Ao abrir uma versão nova, o app mostra as novidades numa janela.'
      ],
      dicas: ['A Ajuda é revisada junto: o selo "Revisado na versão" de cada artigo mostra quando foi conferido.'], tutorial: null },
    { id: 'links-voltar', cat: 'Primeiros passos', titulo: 'Toques que levam direto ao ponto e Voltar ao ponto exato', versao: '2.10.1',
      resumo: 'Como o app leva você ao lugar de resolver e traz de volta.',
      palavras: 'link tocar destaque amarelo voltar ponto exato gesto pendencia divergencia',
      passos: [
        'Selos, pendências e quadros com seta (›) ou sublinhado pontilhado são tocáveis.',
        'Ao tocar, o app abre a tela certa, rola até o ponto e o destaca: um tom de amarelo dentro do cartão que dissolve de volta ao normal.',
        'O Voltar (botão ou gesto da borda) devolve você exatamente ao ponto de onde saiu: a mesma NF, o mesmo pedido e a mesma rolagem.',
        'Trocar de aba pela barra zera esse caminho de volta.'
      ],
      dicas: [], tutorial: null }
];

// ---------------- Tutoriais guiados (dados de exemplo; NADA é gravado) ----------------
// Cada passo: t (título), d (explicação), alvo (o que fica destacado), acao (true = tem botão para tocar), mock(e, A) -> HTML do exemplo.
// e = estado da demonstração (e.recurso, e.salva, e.tipo, e.gerado, e.lote, e.aplicado, e.salvaAnot); A(k) = classe de destaque se o alvo é k.
const DEMO_ITENS = [['Dipirona 500 mg/ml amp. C/10', '10 cx', 'Fator 10'], ['Soro fisiológico 0,9% 500 ml', '24 un', 'Fator 1'], ['Luva nitrílica M C/100', '5 cx', 'Fator 100']];
function demoItensHTML(e) {
    return DEMO_ITENS.map(it => `<div class="aj-item"><div><strong>${it[0]}</strong><small>${it[1]} · ${it[2]}</small></div><span class="xml-item-badge pronto">✓ Pronto</span>${e.recurso ? `<small class="aj-rec">Recurso: ${e.recurso}</small>` : ''}</div>`).join('');
}
const TIPOS_DEMO = { nao_entregue: 'Não entregue', valor_diferente: 'Valor diferente do pedido', avariado: 'Material avariado' };
const TUTORIAIS = {
    'xml-ao-texto': { titulo: 'Da NF em XML até a Saída de Texto', resumo: 'Entrada de NF, recurso da NF inteira, salvar, Repasse de NF e Saída de Texto.', passos: [
        { t: 'Entrada de NF: carregue o XML', d: 'Em Entrada de NF você carrega o arquivo XML da nota. Aqui usamos uma nota de exemplo; nada disso é gravado.', alvo: 'carregar',
          mock: (e, A) => `<div class="ctl-card"><div class="ctl-top"><div class="ctl-av">DE</div><div class="ctl-nm"><b>DISTRIBUIDORA EXEMPLO LTDA</b><small>NF 004512 · R$ 2.450,00</small></div></div><button type="button" class="manage-toolbar-btn${A('carregar')}">Escolher XML</button></div>` },
        { t: 'Confira os itens', d: 'Cada item mostra o fator de conversão (vem da descrição, como "C/10") e se está pronto. Itens com pendência abrem sozinhos e mostram o que falta.', alvo: 'itens',
          mock: (e, A) => `<div class="card${A('itens')}">${demoItensHTML(e)}</div>` },
        { t: 'Defina o recurso da NF inteira', d: 'Toque em um dos botões abaixo: o recurso é aplicado a todos os itens de uma vez. Também dá para trocar item por item.', alvo: 'recurso', acao: v => !!v.recurso,
          mock: (e, A) => `<div class="xml-recurso-todos${A('recurso')}"><div class="xml-recurso-todos-txt"><strong>Recurso da NF inteira</strong><span>${e.recurso ? 'Os 3 itens estão em <strong>' + e.recurso + '</strong>.' : '3 itens ainda sem recurso.'}</span></div><div class="xml-recurso-todos-bt"><button type="button" class="central-status-toggle" onclick="tutorialSet('recurso','C/C SANTA CASA')">C/C SANTA CASA</button><button type="button" class="central-status-toggle" onclick="tutorialSet('recurso','Recurso Proprio Santa Casa')">Recurso Proprio Santa Casa</button></div></div><div class="card">${demoItensHTML(e)}</div>` },
        { t: 'Salve a NF', d: 'Salvar é a sua confirmação: o recurso dos itens é gravado na cotação e a nota passa a existir no Repasse de NF.', alvo: 'salvar', acao: v => !!v.salva,
          mock: (e, A) => `<div class="card">${demoItensHTML(e)}</div><button type="button" class="manage-toolbar-btn${A('salvar')}" onclick="tutorialSet('salva',true)">${e.salva ? '✓ NF salva (demonstração)' : 'Salvar NF'}</button>` },
        { t: 'Repasse de NF: a nota conferida', d: 'A nota entra na relação com o selo de situação. Tocar no selo leva ao pedido onde uma divergência se resolve.', alvo: 'nota',
          mock: (e, A) => `<div class="ctl-card${A('nota')}"><div class="ctl-top"><div class="ctl-av">DE</div><div class="ctl-nm"><b>DISTRIBUIDORA EXEMPLO LTDA</b><small>NF 004512 · venc. 30/10</small></div><span class="ctl-st ok">✓ Conferida</span></div><div class="ctl-dd"><div><small>Valor</small><div class="ctl-vl">R$ 2.450,00</div></div><div><small>Recurso</small><div class="ctl-vl">${e.recurso || '—'}</div></div><div><small>Pedido</small><div class="ctl-vl">12345</div></div></div></div>` },
        { t: 'Exportar: Saída de Texto', d: 'Na aba "Exportar texto" do Repasse de NF o texto das notas "Para saída" é montado, com o recurso de cada nota. Copie, compartilhe ou gere o PDF e, depois de enviar, arquive. (O texto abaixo é só ilustração; o formato real é o da tela Exportar.)', alvo: 'texto',
          mock: (e, A) => `<div class="card${A('texto')}"><pre class="aj-pre">DISTRIBUIDORA EXEMPLO LTDA\nNF 4512 · R$ 2.450,00 · venc. 30/10\nRecurso: ${e.recurso || '—'}</pre></div>` }
    ] },
    'auditoria': { titulo: 'Registrar uma auditoria', resumo: 'Dados, divergência, gerar a mensagem e salvar como anotação.', passos: [
        { t: 'Dados da auditoria', d: 'Em Anotações → Nova Auditoria, comece pelo Pedido SmartCompras: ao digitar, o app procura a cotação e sugere fornecedor e produtos. Depois NF, Fornecedor, Data e Destinatário do E-mail.', alvo: 'dados',
          mock: (e, A) => `<div class="card${A('dados')}"><div class="aj-campo"><small>Pedido SmartCompras (Cotação)</small><div class="aj-input">12345</div><div class="aj-ok">✓ Cotação encontrada — Santa Casa · 3 fornecedores · 8 itens</div></div><div class="aj-campo"><small>Nota Fiscal</small><div class="aj-input">4512</div></div><div class="aj-campo"><small>Fornecedor</small><div class="aj-input">DISTRIBUIDORA EXEMPLO</div></div></div>` },
        { t: 'Escolha o tipo da divergência', d: 'Toque em "Adicionar Divergência" e escolha o tipo. Cada tipo mostra os campos que fazem sentido. Toque em um dos tipos abaixo.', alvo: 'tipo', acao: v => !!v.tipo,
          mock: (e, A) => `<div class="card${A('tipo')}"><div class="aj-chips">${Object.entries(TIPOS_DEMO).map(([k, l]) => `<button type="button" class="central-status-toggle${e.tipo === k ? ' aj-sel' : ''}" onclick="tutorialSet('tipo','${k}')">${l}</button>`).join('')}</div></div>` },
        { t: 'Preencha o material', d: 'Os campos mudam conforme o tipo escolhido. Vários materiais cabem na mesma ocorrência, sem criar outra auditoria.', alvo: 'campos',
          mock: (e, A) => { const t = e.tipo || 'nao_entregue';
              const campos = t === 'valor_diferente' ? [['Produto', 'DIPIRONA 500 MG/ML'], ['Quantidade', '10'], ['Valor unitário cotado', 'R$ 4,00'], ['Valor unitário faturado', 'R$ 4,80'], ['Diferença (calculada)', 'R$ 0,80 a mais por unidade · R$ 8,00 a mais no total']]
                  : t === 'avariado' ? [['Produto', 'SORO FISIOLÓGICO 0,9%'], ['Quantidade', '3'], ['Tipo de Avaria', 'quebradas'], ['Lote', 'L2231'], ['Validade', '30/06/2028']]
                  : [['Produto', 'LUVA NITRÍLICA M'], ['Quantidade', '5']];
              return `<div class="card${A('campos')}"><strong>${TIPOS_DEMO[t]}</strong>${campos.map(c => `<div class="aj-campo"><small>${c[0]}</small><div class="aj-input">${c[1]}</div></div>`).join('')}</div>`; } },
        { t: 'Gere a auditoria', d: 'Toque em "Gerar Auditoria": o app monta a Mensagem e o E-mail sozinho, com as frases padrão (que você ajusta em "Configurar Textos Padrão").', alvo: 'gerar', acao: v => !!v.gerado,
          mock: (e, A) => `<button type="button" class="manage-toolbar-btn${A('gerar')}" onclick="tutorialSet('gerado',true)">Gerar Auditoria</button>${e.gerado ? `<div class="card"><div class="aj-abas"><b>Mensagem</b> · E-mail</div><pre class="aj-pre">Boa tarde! Na NF 4512 da DISTRIBUIDORA EXEMPLO (pedido 12345) encontramos: ${TIPOS_DEMO[e.tipo || 'nao_entregue']}. Segue em anexo o registro.</pre></div>` : ''}` },
        { t: 'Copie, compartilhe e salve', d: 'Com o resultado pronto você pode Copiar, Compartilhar e "Salvar como Anotação" para acompanhar a ocorrência depois, em Anotações. (Texto ilustrativo.)', alvo: 'salvar', acao: v => !!v.salvaAnot,
          mock: (e, A) => `<div class="aj-btns"><button type="button" class="manage-toolbar-btn">Copiar</button><button type="button" class="manage-toolbar-btn">Compartilhar</button><button type="button" class="manage-toolbar-btn${A('salvar')}" onclick="tutorialSet('salvaAnot',true)">${e.salvaAnot ? '✓ Salva (demonstração)' : 'Salvar como Anotação'}</button></div>` }
    ] },
    'importar-erp': { titulo: 'Importar o relatório do ERP', resumo: 'Colar, revisar, aplicar o recurso às notas marcadas e confirmar.', passos: [
        { t: 'Cole o relatório', d: 'No Repasse de NF, "+" → Importar relatório (ERP), cole o texto da Relação de Notas Fiscais (ou envie o TXT) e toque em "Processar Relatório".', alvo: 'colar',
          mock: (e, A) => `<div class="card${A('colar')}"><div class="aj-input aj-area">DISTRIBUIDORA EXEMPLO LTDA  4512  30/10  2.450,00\nCOMERCIAL MODELO S/A  8801  02/11  980,50\nLABORATÓRIO TESTE  311  05/11  1.120,00</div><button type="button" class="manage-toolbar-btn">Processar Relatório</button></div>` },
        { t: 'Revise as notas', d: 'Cada nota vira um bloco editável. Notas que já estão pendentes ficam bloqueadas (duplicata). Se o recurso já é conhecido pela Entrada de NF, ele vem preenchido com a indicação "Sugerido pela Entrada de NF".', alvo: 'notas',
          mock: (e, A) => `<div class="card${A('notas')}">${[['DISTRIBUIDORA EXEMPLO LTDA', '4512', 'R$ 2.450,00', 'C/C SANTA CASA', 'Sugerido pela Entrada de NF desta nota.'], ['COMERCIAL MODELO S/A', '8801', 'R$ 980,50', e.aplicado || '—', ''], ['LABORATÓRIO TESTE', '311', 'R$ 1.120,00', e.aplicado || '—', '']].map(n => `<div class="aj-item"><div><strong>${n[0]}</strong><small>NF ${n[1]} · ${n[2]}</small></div><span class="xml-item-badge neutro">Recurso: ${n[3]}</span>${n[4] ? `<small class="aj-rec">${n[4]}</small>` : ''}</div>`).join('')}</div>` },
        { t: 'Aplique o recurso às marcadas', d: 'Marque as notas, escolha o recurso e use "Aplicar Recurso às Marcadas": todas recebem o mesmo recurso de uma vez. Toque em um recurso abaixo.', alvo: 'lote', acao: v => !!v.aplicado,
          mock: (e, A) => `<div class="xml-recurso-todos${A('lote')}"><div class="xml-recurso-todos-txt"><strong>Aplicar Recurso às Marcadas</strong><span>${e.aplicado ? 'Aplicado a 2 notas marcadas: <strong>' + e.aplicado + '</strong>.' : '2 notas marcadas sem recurso.'}</span></div><div class="xml-recurso-todos-bt"><button type="button" class="central-status-toggle" onclick="tutorialSet('aplicado','C/C SANTA CASA')">C/C SANTA CASA</button><button type="button" class="central-status-toggle" onclick="tutorialSet('aplicado','Recurso Proprio Santa Casa')">Recurso Proprio Santa Casa</button></div></div>` },
        { t: 'Confirme a importação', d: 'Use a busca e "Mostrar Apenas Novas" se precisar, desmarque o que não quer e confirme. As notas entram no Repasse de NF, prontas para a Saída de Texto.', alvo: 'confirmar',
          mock: (e, A) => `<button type="button" class="manage-toolbar-btn${A('confirmar')}">Confirmar importação (3 notas)</button>` }
    ] }
};
let ajudaEstado = { aberto: null, busca: '' };
let tutorialEstado = null;

function ajEsc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function ajNorm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

function prepararAjuda() { ajudaEstado = { aberto: null, busca: '' }; renderAjuda(); }
// leandromendonssa
function abrirAjuda(artigoId) {
    ajudaEstado = { aberto: artigoId || null, busca: '' };
    renderAjuda();
    switchToScreen('screen-ajuda', 'Ajuda');
}
function renderAjuda() {
    const el = document.getElementById('ajuda-conteudo'); if (!el) return;
    const art = ajudaEstado.aberto ? AJUDA_ARTIGOS.find(a => a.id === ajudaEstado.aberto) : null;
    const anim = ajudaEstado.anim || ''; ajudaEstado.anim = '';
    el.className = ''; if (anim) { void el.offsetWidth; el.className = 'aj-anim-' + anim; }
    if (art) { el.innerHTML = htmlArtigoAjuda(art); return; }
    // 2.57.3: o campo de busca fica fixo; só a lista de resultados é redesenhada (antes tudo era refeito a cada letra e travava no iPhone).
    if (!document.getElementById('aj-resultados')) {
        el.innerHTML = `<div class="campo ajustes-busca"><input type="search" id="ajuda-busca" class="form-field" placeholder="Buscar na Ajuda..." value="${ajEsc(ajudaEstado.busca)}" oninput="buscarAjuda(this.value)" autocomplete="off" autocapitalize="off" spellcheck="false"></div><div id="aj-resultados"></div>`;
    }
    ajudaMontarResultados();
    if (!document.getElementById('aj-credito')) el.insertAdjacentHTML('beforeend', '<div id="aj-credito" class="aj-credito">Desenvolvido por Leandro Mendonça</div>');
}
function ajudaMontarResultados() {
    const out = document.getElementById('aj-resultados'); if (!out) return;
    const q = ajNorm(ajudaEstado.busca).trim();
    const lista = q ? AJUDA_ARTIGOS.filter(a => ajNorm(a.titulo + ' ' + a.resumo + ' ' + a.palavras + ' ' + a.cat + ' ' + a.passos.join(' ')).includes(q)) : AJUDA_ARTIGOS;
    const tutHTML = q ? '' : `<div class="aj-cat">Tutoriais guiados (com dados de exemplo)</div><ul class="settings-list-group">${Object.entries(TUTORIAIS).map(([id, t]) =>
        `<li><a onclick="iniciarTutorial('${id}')"><span class="aj-li"><strong><i class="fa-solid fa-graduation-cap"></i> ${ajEsc(t.titulo)}</strong><small>${ajEsc(t.resumo)} Nada é gravado.</small></span><i class="fa-solid fa-chevron-right"></i></a></li>`).join('')}</ul>`;
    const porCat = AJUDA_CATEGORIAS.map(c => {
        const itens = lista.filter(a => a.cat === c); if (!itens.length) return '';
        return `<div class="aj-cat">${ajEsc(c)}</div><ul class="settings-list-group">${itens.map(a =>
            `<li><a onclick="abrirArtigoAjuda('${a.id}')"><span class="aj-li"><strong>${ajEsc(a.titulo)}</strong><small>${ajEsc((typeof LING !== 'undefined' ? LING.t : x => x)(a.resumo))}</small></span><i class="fa-solid fa-chevron-right"></i></a></li>`).join('')}</ul>`;
    }).join('');
    out.innerHTML = tutHTML + (porCat || '<div class="card aj-resumo">Nada encontrado. Tente outra palavra.</div>');
}
let ajudaBuscaTimer = null;
function buscarAjuda(v) { ajudaEstado.busca = v; clearTimeout(ajudaBuscaTimer); ajudaBuscaTimer = setTimeout(ajudaMontarResultados, 120); }
function abrirArtigoAjuda(id) { ajudaEstado.aberto = id; ajudaEstado.anim = 'frente'; renderAjuda(); const s = document.getElementById('screen-ajuda'); if (s) s.scrollTop = 0; }
function voltarListaAjuda() { ajudaEstado.aberto = null; ajudaEstado.anim = 'volta'; renderAjuda(); }
function htmlArtigoAjuda(a) {
    const botoes = (a.tela || []).map(t => `<button type="button" class="manage-toolbar-btn" onclick="switchToScreen('${t.id}','${ajEsc(t.titulo)}'); prepararTelaMenu('${t.id}')${t.aba ? `; prepararAuditoriaUnificada('${t.aba}')` : ''}">${ajEsc(t.rotulo)}</button>`).join('')
        + (a.acoes || []).map(x => `<button type="button" class="manage-toolbar-btn" onclick="${x.js}">${ajEsc(x.rotulo)}</button>`).join('')
        + (a.tutorial ? `<button type="button" class="manage-toolbar-btn" onclick="iniciarTutorial('${a.tutorial}')">Ver o tutorial guiado</button>` : '');
    return `<div class="card aj-artigo"><div class="aj-cat">${ajEsc(a.cat)}</div><h2 class="aj-h">${ajEsc(a.titulo)}</h2>
        <div class="aj-resumo">${ajEsc((typeof LING !== 'undefined' ? LING.t : x => x)(a.resumo))}</div>
        <ol class="aj-passos">${a.passos.map(p => `<li>${ajEsc((typeof LING !== 'undefined' ? LING.t : x => x)(p))}</li>`).join('')}</ol>
        ${a.dicas && a.dicas.length ? `<div class="aj-dicas">${a.dicas.map(d => `<div><strong>Dica:</strong> ${ajEsc((typeof LING !== 'undefined' ? LING.t : x => x)(d))}</div>`).join('')}</div>` : ''}
        ${botoes ? `<div class="aj-acoes">${botoes}</div>` : ''}
        <div class="aj-versao">Revisado na versão ${ajEsc(a.versao)}</div></div>`;
}

// ---- Tutorial: janela com cartões de exemplo (nunca toca no Firebase) ----
function iniciarTutorial(id) {
    if (!TUTORIAIS[id]) return;
    tutorialEstado = { id, i: 0 };
    let ov = document.getElementById('aj-tut-ov');
    if (!ov) { ov = document.createElement('div'); ov.id = 'aj-tut-ov'; ov.className = 'aj-tut-ov'; document.body.appendChild(ov); }
    ov.style.display = 'flex'; renderTutorial();
}
function sairTutorial() { const ov = document.getElementById('aj-tut-ov'); if (ov) ov.style.display = 'none'; tutorialEstado = null; }
function tutorialPasso(d) {
    if (!tutorialEstado) return;
    const n = TUTORIAIS[tutorialEstado.id].passos.length, ni = tutorialEstado.i + d;
    if (ni < 0) return; if (ni >= n) return sairTutorial();
    tutorialEstado.i = ni; renderTutorial();
}
function tutorialSet(k, v) { if (!tutorialEstado) return; tutorialEstado[k] = v; renderTutorial(); }
function renderTutorial() {
    const ov = document.getElementById('aj-tut-ov'); if (!ov || !tutorialEstado) return;
    const e = tutorialEstado, T = TUTORIAIS[e.id], p = T.passos[e.i], n = T.passos.length;
    const A = k => p.alvo === k ? ' aj-alvo' : '';
    const pendente = p.acao && !p.acao(e);
    const dica = pendente ? '<div class="aj-dica-acao">Toque no botão destacado para ver o efeito (é só demonstração).</div>' : '';
    ov.innerHTML = `<div class="aj-tut-box"><div class="aj-tut-topo"><span>${ajEsc(T.titulo)} · passo ${e.i + 1} de ${n}</span><button type="button" class="aj-sair" onclick="sairTutorial()">Sair</button></div>
        <h3 class="aj-h">${ajEsc(p.t)}</h3><div class="aj-resumo">${ajEsc(p.d)}</div>
        <div class="aj-demo">${p.mock(e, A)}</div>${dica}
        <div class="aj-tut-nav"><button type="button" class="manage-toolbar-btn" onclick="tutorialPasso(-1)" ${e.i === 0 ? 'disabled' : ''}>Voltar</button><button type="button" class="manage-toolbar-btn" onclick="tutorialPasso(1)">${e.i === n - 1 ? 'Concluir' : 'Próximo'}</button></div></div>`;
}

// O botão Voltar do topo (js/06) pergunta aqui antes: com um artigo aberto, sobe só para a lista; na lista, volta para Ajustes como sempre.
function voltarInternoDisponivel() { const at = document.querySelector('.app-screen.active'); return !!(at && at.id === 'screen-ajuda' && ajudaEstado.aberto); }
function voltarInternoTela() { if (!voltarInternoDisponivel()) return false; voltarListaAjuda(); return true; }

// Gesto de voltar (arrastar da borda esquerda) também dentro do artigo da Ajuda: sobe para a lista.
(function () {
    let g = null;
    document.addEventListener('pointerdown', e => { g = (e.clientX <= 28 && voltarInternoDisponivel()) ? { x: e.clientX, y: e.clientY } : null; }, true);
    document.addEventListener('pointerup', e => {
        if (g && e.clientX - g.x > 70 && Math.abs(e.clientY - g.y) < 90 && voltarInternoDisponivel()) voltarListaAjuda();
        g = null;
    }, true);
    document.addEventListener('pointercancel', () => { g = null; }, true);
})();
/* ARQ_V */ (window.ARQ_V = window.ARQ_V || {})['js/31-ajuda.js'] = '2.96.21';
