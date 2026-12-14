// Número da versão: único lugar. O app (index.html) e o sw.js leem daqui.
const VERSAO = '70.12';
const NOVIDADES = {
  '70.12': [
    'Fatura: o desconto por pagar adiantado aparece e conta na fatura de todos os meses, e não só quando foi ligado à mão. Uma fatura paga com desconto não aparece mais como paga em parte.',
  ],
  '70.11': [
    'Cartão de loja com fatura mensal (Shopee, Riachuelo): o pagamento passa a ser ligado à fatura, já descontando o "desconto por pagar adiantado".',
    'Pagamento com o mesmo valor de uma fatura (até R$ 0,02) fica com ela antes de tudo; um mês atrasado não empurra os outros.',
    'Conta fixa: o texto do extrato aceita mais de um nome, separados por vírgula (ex.: Sanepar, Companhia de Saneamento do Paraná).',
  ],
  '70.10': [
    'Categorias: ao juntar duas, as regras prontas também passam para a que fica, e ela herda o papel da outra (o app não recria a antiga).',
    'O backup passa a guardar o papel, o grupo e se a categoria está arquivada; ao restaurar, nada volta duplicado.',
  ],
  '70.9': [
    'Cartão por fatura: quando o dia do vencimento mudou (ex.: 15 para 9), o pagamento vai para a fatura que vencia de verdade.',
    'Diferença de centavos no pagamento (arredondamento do banco) não adianta mais a fatura seguinte.',
  ],
  '70.8': [
    'Fatura do cartão: o "Pagamento recebido" do cartão que é o mesmo dinheiro do pagamento da conta não aparece mais repetido.',
    'Toque num pagamento da fatura para ver onde ele entrou, ligar a outras faturas, desligar ou abrir o lançamento. Desligado, ele fica parado: o app não liga de novo sozinho.',
    'Fatura, mesmo paga: Ligar pagamento (escolhe um pagamento que já existe, sem criar outro) e Reabrir fatura.',
  ],
  '70.7': [
    'Dívida com alguém e Outra dívida: Valor total (opcional), como no Financiamento. Com ele, o app calcula a última parcela para fechar a conta.',
  ],
  '70.6': [
    'Contratos do Mercado Crédito: o PDF novo (Documento Descritivo) volta a trazer as parcelas, e o PDF antigo (Cédula de Crédito Bancário) passa a ser lido, com valor, IOF, juros e parcelas.',
  ],
  '70.5': [
    'Dívida com alguém e Outra dívida: o cadastro tem Entrada (valor, data e se já foi paga), como no Financiamento. A entrada entra na soma, nos juros e, se ainda não foi paga, no que falta.',
  ],
  '70.4': [
    'BônusCred (crédito em que cada compra vence sozinha): a tela mostra o limite, o que está em aberto hoje (vencido e a vencer), as compras do mês escolhido nas setas com a situação de cada uma e os pagamentos do mês e do ano, com os juros.',
    'Pagar compras: marque as compras que vai pagar; o que o pagamento passa delas vira juros das vencidas.',
    'Tocar num pagamento mostra as compras que ele quitou, com Trocar as compras, Editar lançamento e Desfazer ligação.',
    'Na importação, o pagamento do BônusCred quita as compras em aberto dos meses anteriores; as ligações feitas à mão não mudam.',
  ],
  '70.3': [
    'Botão + da Início no padrão das outras telas (6 opções) e + próprio no Extrato, que já usa a conta do filtro. Depois de escolher no +, dá para voltar a ele.',
    'Menu: “Pessoas e transferências” numa tela só (nome no Pix e CPF de cada um, MEIs e Reclassificar), Tema numa linha própria e o grupo Cuidado no fim. Backup só com Salvar e Abrir.',
    'MEIs em lista, com nome, de quem é e os textos do extrato; o lançamento do MEI mostra de qual MEI é.',
    'Cheque especial: limite opcional em Mais opções da conta, aviso quando o saldo real fica negativo e barra na tela da conta. O limite nunca entra no saldo.',
    'Fatura do cartão que vence no fim de semana ou feriado passa para o próximo dia útil (o mês da fatura não muda).',
    'Início: avisos em “Fazer hoje” e “Quando der” (até 3, o resto em Ver mais) e “Nada para hoje” quando está tudo em dia.',
    '“?” em Saldo nas contas, Saldo previsto e Sobrou/Faltou mostra a conta feita.',
  ],
  '70.2': [
    'Símbolos simples (+, X, ✓, setas, pontos, Menu e listas) ficam só no traço: a camada de fundo parecia uma sombra.',
  ],
  '70.1': [
    'Animações: telas entram em cascata, barras de limite e metas enchem, o saldo conta até o valor, o gráfico do Ano cresce mês a mês e o selo “Pago” carimba.',
    'Trocar o mês desliza para o lado, as abas têm um marcador que desliza e os botões respondem ao toque.',
    'Folhas sobem com mola e fecham puxando para baixo (pela alça ou pela folha, quando está no topo). Tocar num cartão faz a tela crescer a partir dele.',
    'Extrato: arraste um lançamento para a esquerda para Editar ou Excluir.',
    'Meta batida solta confete; pagamento confirmado mostra um ✓; ao importar aparece um esqueleto enquanto lê.',
    'Com “reduzir movimento” ligado no celular, nada se mexe.',
  ],
  '70.0': [
    'Ícones novos em todo o app (Phosphor): duas camadas no conteúdo e cheio na aba ativa da barra de baixo.',
    'Escolher ícone: além dos sugeridos, todos os 1.512 ícones, separados em 18 categorias e com busca em português (carro, remédio, pet…).',
    'Categorias revisadas: 22 de gasto (Essenciais, Estilo de vida, Financeiro) e 13 de entrada, com subcategorias novas e cada assunto num lugar só. Novas: Restaurantes e delivery, Viagens, Assinaturas, Doações e ajuda, Seguros, Impostos e taxas, Renda extra, Reembolsos e outras.',
    'Tudo que já estava lançado, as regras, as contas fixas, os limites e as metas passaram para as categorias novas sozinhos. As que vocês criaram continuam iguais.',
  ],
  '69.9': [
    'Contas, Cartões e Crédito: o + de cada lista segue o padrão (lançar, pagar, ligar, cadastrar e importar) e saíram os botões repetidos do topo.',
    'Nova conta abre direto no cadastro: a logo fica em “Selecionar logo” (só as logos) e o nome vem preenchido. Poupança e investimento ficam no mesmo cadastro, já na conta do mesmo banco. Tem cartão no banco? Ligue a linha e o cadastro do cartão abre em seguida.',
    'Novo cartão e Novo crédito abrem direto, com a mesma escolha de logo; a conta que paga vem sugerida pelo banco.',
    'Mercado Crédito agora é um crédito como Shopee e BônusCred: cadastro em Novo crédito (Parcelas com juros), um por pessoa, com limite, Dinheiro Extra, dia do vencimento e conta que paga no próprio cadastro (lápis na tela dele). Os contratos não mudam.',
    'Arquivadas sem nada arquivado não trava mais.',
    'Nova dívida abre direto, com o Tipo no cadastro e a logo em “Selecionar logo”.',
    'Transferir entre contas sem sugestões de categoria; o aviso de extrato atrasado não aparece se o saldo foi conferido nos últimos 15 dias.',
  ],
  '69.8': [
    'Importar print do Caju: a tela “Benefícios” (com “Caiu benefícios” e “Caiu saldo”) agora é reconhecida; as entradas entram como entrada e não como compra. Avisa quando o nome vem cortado ou o print começa sem a data.',
  ],
  '69.7': [
    'Importar PDF: quando o banco quebra a descrição em duas linhas (ex.: Sicredi, nomes longos), o lançamento não se perde mais. Antes sumiam, por exemplo, o salário e um Pix para a Maria.',
  ],
  '69.6': [
    'Mercado Crédito com tela própria, como Shopee e BônusCred: limite, usado e disponível, juros, parcelas do mês e a lista de compras e empréstimos.',
    'Botões Compras (extrato), Pagar (as parcelas do dia, num débito só), Limite e Vencimentos (a pagar e pagos, por dia, com Pagar e Ligar pagamento).',
    'Cada contrato do Mercado Crédito abre a mesma tela dos empréstimos. Tocar no Mercado Crédito em Crédito ou em O que devemos abre a tela dele.',
  ],
  '69.5': [
    'Menu: o “Planejamento” virou telas próprias. Em Contas e crédito entra “Empréstimos e financiamentos”; em Planejar ficam Contas do mês, O que devemos, Metas e orçamento e Ano.',
    'Empréstimos: lista com o que falta e as parcelas do mês, e a tela de cada empréstimo com Pagar, Ligar pagamento, Antecipar e Parcelas.',
    'O que devemos (antes Dívidas): dois grupos, Cartões e crédito e Empréstimos e financiamentos; cada item abre a sua tela.',
    'Parcela paga em partes (ex.: metade para cada pessoa): os pagamentos para os nomes do empréstimo somam, e a parcela mostra “parte paga · falta R$ …”.',
    'Empréstimo lançado à mão: vencimento no fim de semana ou feriado vai para o próximo dia útil, e dá para usar os dias 29, 30 e 31.',
    'Pagamento muito antes do vencimento e maior que a parcela não dá baixa sozinho; crédito sem contrato quitado depois (ex.: Crédito em Parcelas Fixas) pode ser registrado com um toque.',
    'Contas do mês: tocar na parcela de um empréstimo abre o empréstimo. Ano: “abrir o mês” abre o Extrato e as linhas do patrimônio abrem a tela de cada parte. O + muda conforme a tela.',
  ],
  '69.4': [
    'Desconto por pagar adiantado que veio no print da fatura (Shopee) entra junto ao ligar o pagamento: a fatura fica paga, sem “faltam R$ …”.',
    'Pagamento menor que a fatura feito antes do vencimento: o app pergunta se foi desconto por adiantar ou se falta pagar (antes decidia sozinho acima de 3%).',
    'Pix do banco que bate com a fatura menos o desconto é sugerido para ligar, mesmo com a fatura importada como “já paga”.',
    'Crédito: o aviso “Conta que paga: a definir” some quando já houve pagamento, e o Pagar vem com a conta do último pagamento.',
    'Crédito: o quadro mostra “Usado” só com o valor das compras (sem juros e IOF), como o limite da loja; o total com juros fica na linha de baixo.',
    'Importar print da Shopee: compra na seção Parcelado sem a parcela lida fica marcada para conferir.',
  ],
  '69.3': [
    'Tela do crédito (Shopee, BônusCred…): Ligar pagamentos, como no cartão, para os pagamentos feitos pelo banco.',
    'Limite do crédito mostra o que está ocupando o limite, os juros das parcelas e quando foi conferido no app; “Atualizar pelo app” abre o formulário.',
    'Vencimentos separa “A pagar” e “Pagos”; o próximo mês vem aberto, com Pagar e Ver fatura.',
    'Pagar abre na mais antiga em aberto (a atrasada primeiro) e as contas da dona aparecem primeiro.',
    'Compras do crédito mostra o que vence no mês e as atrasadas, não só o que foi comprado no mês.',
    'Pagamento que cobre uma compra atrasada antiga quita essa compra em vez de virar juros.',
    'Próximos vencimentos mostra a data real da compra; o aviso de limite abre o Limite; o + oferece compra, pagar, importar e novo crédito.',
  ],
  '69.2': [
    'Tela do cartão: “Conciliar” virou “Ligar pagamentos”, só com os pagamentos para ligar, os já ligados e as faturas pagas sem pagamento no app.',
    'Tocar num mês do histórico abre a fatura daquele mês: pagamentos, juros, conferir com o banco, ver compras e pagar o que falta.',
    'Botão Limite no lugar de Faturas: quanto está usado e o que ocupa o limite. O aviso “Passou do limite · Ver” abre essa tela.',
    'Histórico de faturas mostra os juros e multa do ano e o “Refazer a situação”.',
    'O + na tela do cartão: nova compra, pagar fatura, importar fatura e novo cartão.',
  ],
  '69.1': [
    'Tela da conta: Guardar mostra só os guardados ligados a essa conta (e o botão para criar outro). Conta sem guardado pergunta se você quer abrir um.',
    'Guardado ligado a uma conta só guarda e resgata nessa conta.',
    'Ver extrato a partir de uma conta, cartão ou crédito tem o botão “Voltar” para a tela de onde você veio.',
    'O + muda conforme a tela: na tela de uma conta, oferece novo gasto e nova receita já nessa conta, nova conta e importar extrato.',
  ],
  '69.0': [
    'Crédito em app e loja no formato dos cartões: limite, usado e disponível (e quando o limite foi conferido no app), dinheiro emprestado à parte, juros e IOF, e o que vence no mês com o selo. O Mercado Crédito aparece na mesma lista.',
    'Tocar no app abre a tela dele: Compras, Pagar, Limite e Vencimentos, os próximos vencimentos com a compra de cada um e o empréstimo do app.',
    'Cadastro do crédito em linhas: como cobra, vencimento ou prazo, limite, limite do empréstimo e conta que paga ("Definir depois").',
  ],
  '68.9': [
    'Parcelas da mesma compra agora ficam ligadas de verdade (um código da compra em cada parcela). O "em aberto" e o limite do cartão param de contar a mesma compra duas vezes quando a 1ª parcela tem centavos, juros ou IOF diferentes, quando falta a data da fatura ou quando você antecipa.',
    'Mudar ou apagar uma parcela pergunta o alcance: só esta, esta e as próximas, ou todas. Apagar "esta e as próximas" encerra a compra (o app para de contar as que viriam).',
    'Antecipar: na tela do cartão (ou em "Parcelas que vêm"), traga as parcelas que faltam para a fatura aberta, com o desconto do banco se houver.',
    'Quando o app não tem certeza de qual compra é uma parcela, ela aparece em Saúde dos dados para você decidir.',
  ],
  '68.8': [
    'Cartões com o mês de cada um: limite, em aberto e disponível com a barra e a %, fecha e vence, e a fatura do mês com o selo Paga, Parte paga, Em aberto ou Atrasada. Avisos no cartão: passou do limite e conta que paga a definir.',
    'Tocar no cartão abre a tela do cartão: resumo, Extrato, Pagar, Conciliar e Faturas, parcelas que vêm, compras do mês e o histórico de faturas por ano.',
    'Cadastro do cartão em linhas: bandeira e final, limite, fatura atual (cria o saldo anterior na fatura aberta), fecha e vence dia e conta que paga ("Definir depois").',
    'Pagamento adiantado: um Pix menor que a fatura, feito antes do vencimento, agora aparece para ligar. E o valor inteiro pago abate a fatura (antes, o que não cobria uma compra inteira se perdia).',
  ],
  '68.7': [
    'Conta fechada: quando você confere o saldo e bate com o banco, a conta fica fechada até aquela data (dá para desfazer na hora). A tela da conta mostra "fechada até" e tem o botão Reabrir.',
    'Dentro do período fechado, categoria e nome continuam livres. Mudar valor, data ou conta, ou apagar um lançamento, pergunta antes e reabre a conta a partir daquela data.',
    'Importação: linha nova com data dentro do período já conferido vem desmarcada, com aviso. Se você marcar, a conta reabre.',
  ],
  '68.6': [
    'Cadastro de conta novo, em linhas: banco (com "trocar"), nome, categoria, de quem, agrupar em e saldo inicial com a data. O que o app preencheu aparece num quadro, e cada campo difícil tem um "?".',
    'Categoria da conta: conta corrente, conta digital, poupança, cotas de capital, investimento ou cartão benefício.',
    'Agrupar em: junta a conta com outra na tela de Contas (poupança, cotas e investimento ficam guardados dentro da conta escolhida).',
    'Vindo de "Nova conta" com mais de um item marcado, o cadastro mostra o passo (ex.: Passo 1 de 2 · depois: Cartão de crédito).',
  ],
  '68.5': [
    'Contas com o mês de cada uma: saldo no início do mês, entradas, transferências recebidas e enviadas, saídas e o saldo de hoje (ou do fim do mês escolhido). Conta sem movimento no mês fica numa linha só.',
    'Tocar numa conta abre a tela da conta, com Extrato, Conferir, Transferir e Guardar, o que está guardado nela e os últimos lançamentos. Para editar, use o lápis.',
    'Avisos no próprio cartão da conta: saldo que não bate com o extrato e extrato atrasado.',
    'Cadastro de conta mais limpo: vindo do "Nova conta", mostra só o banco escolhido (com "trocar"), o que o app preencheu sozinho num quadro, e a explicação do saldo inicial fica no botão "?".',
  ],
  '68.4': [
    'Nova barra: Início, Extrato (o antigo Lançamentos) e Menu. O botão + agora flutua no canto direito, acima da barra.',
    'Menu: abre de baixo e reúne tudo o que não é do dia a dia, em grupos: Contas e crédito (contas, cartões, crédito em app e loja, dívidas e empréstimos), Planejar (contas do mês, metas e orçamento, ano), Organizar e Dados (importar, saúde dos dados, histórico, backup, tema).',
    'O que era Planejamento e Mais continua igual, só mudou de lugar: está no Menu.',
    'Ponto vermelho no Menu quando há algo urgente: cartão acima do limite, conta vencida sem pagar ou saldo previsto negativo. O Início também avisa quando um cartão passa do limite.',
  ],
  '68.3': [
    'Saldo previsto dia a dia: o Início avisa quando o saldo das contas correntes deve ficar negativo (ou abaixo de um valor que você define) nas próximas 5 semanas, e mostra o dia e o que pesa. Considera contas fixas, parcelas de dívidas e faturas em aberto.',
    'Importar em 2 passos: "Conferir" mostra só transferências, pagamentos de fatura e itens duplicados ou suspeitos; "Categorias" mostra uma linha por loja sem categoria; "Todas" mostra a lista inteira como antes. O botão Importar grava tudo o que está marcado, em qualquer aba.',
    'Corrigido: "Lançar o pagamento" não cria mais um segundo pagamento quando o extrato já tem um que combina. O app leva para ligar o que já existe, e avisa se você tentar lançar um repetido.',
    'Nova conta ou cartão começa pelo banco: você escolhe o banco, marca o que tem lá (conta, guardado, cartão, crédito) e o app abre um cadastro por vez, já com a logo e o nome.',
    'Para onde foi, Início e totais do mês: a compra de cartão conta no mês em que o dinheiro saiu (data do pagamento ligado). Um pagamento que cobre Nov, Dez e Jan aparece inteiro em janeiro, com o juros. Faturas ainda sem pagamento ligado continuam no mês da fatura.',
    'Faturas: um pagamento pode cobrir várias faturas de uma vez (ex.: Nov, Dez e Jan do BônusCred). O que sobra vira juros e multa, o que falta vira desconto, e você vê o resultado antes de ligar.',
    'Pagamentos já marcados como de um cartão aparecem em "Pagamentos para ligar" mesmo sem combinar com uma fatura; é só tocar em "Escolher faturas".',
    'Juros de um pagamento que cobre vários meses aparece só uma vez (no último mês).',
    'Lançamentos: resumo Efetivado e Previsto por conta, e a lista simples (sem ícones) com um toque.',
    'O tipo "Investimento" agora se chama "Guardado".',
  ],
  '68.2': [
    'Faturas: botão "Calcular juros" em cada mês com pagamento ligado (Shopee, BônusCred, cartões). Mostra o que saiu do banco, as compras ligadas e o total do banco, e só lança juros ou desconto quando você toca.',
    'Pagar fatura: quando o pagamento tem a mais que as compras do app, o padrão é juros e multa; se for compra que falta lançar, é só trocar a opção.',
    'Ligação automática do pagamento (BônusCred, Shopee): a diferença a mais sempre vira "Juros e multa" e o app avisa; se não for juros, corrija em Faturas › Calcular juros.',
    'O desconto que veio da importação (Shopee) é reaproveitado em vez de lançado de novo.',
    'O total do banco já inclui os juros e o desconto na comparação com as compras do app.',
  ],
  '68.1': [
    'Importação: Pix com o nome de vocês e um CNPJ (ex.: o MEI da Maria) vira pergunta "É o MEI?"; se sim, conta como aporte no MEI.',
    'Importação: quando o extrato não traz o saldo, há um campo para informar o saldo do banco no fim do extrato.',
    'Mais › Contas: contas do mesmo banco ficam juntas.',
  ],
  '68.0': [
    'O app foi dividido em partes (leitores, ícones, dados, contas, telas e telas-mais) para ficar mais leve de baixar e de manter. Nada mudou no funcionamento.',
    'Se algum arquivo ficar de uma versão diferente, o app avisa em vez de abrir com erro.',
  ],
  '67.6': [
    'Fatura paga ou em aberto: ao importar (ou lançar), você diz se a fatura está em aberto, já foi paga ou em parte. O vencimento nunca vira data de pagamento.',
    'O app liga cada pagamento do banco à fatura certa (Nubank e BônusCred); pagamento adiantado, parcial e "paga mas sem o pagamento no app" aparecem em Faturas. Botão "Reabrir" refaz a situação.',
    'Nova tela do cartão: limite, em aberto, disponível, mês a mês, e abas Extrato (com parcela [1/3] e Ordenar), Conciliar e Faturas por ano.',
    'Sicredi (PDF): não entram mais os lançamentos futuros; o saldo é lido; o "+" sai do nome. Extrato zerado cria a conta com saldo zero.',
    'Pix sem nome (Sicredi) liga com a outra conta de vocês; o app não inventa mais a saída de R$ 392 no Mercado Pago. Em Todos, cada transferência aparece numa linha só.',
    'Pagamentos de Shopee e Riachuelo não contam em dobro quando as compras estão importadas. Mercado e recarga de celular da BônusCred ganham categoria.',
  ],
  '67.5': [
    'Fatura paga vira um bloco em Lançamentos: o pagamento, a conta de onde saiu, o desconto ou os juros e, embaixo, as compras da fatura como no extrato.',
    'Fatura paga com pouca diferença (até R$ 5 ou 3%) vira desconto sozinha; pagar a mais vira juros e multa. O aviso aparece para você corrigir.',
    'Novo "Faturas e pagamentos" no cartão e no crédito em app: cada mês com paga/atrasada/parcial, quanto pagou, juros e multa e o total para conferir com o banco.',
    'Ligar pagamentos: o app sugere o pagamento certo pelo valor e pela data e liga com um toque; também dá para ligar a partir do pagamento.',
    '"Bate com o banco?" na conta: compara o saldo do banco com o do app em qualquer dia e cria um ajuste, sem apagar nada.',
    'O saldo da conta agora tem data (por exemplo, 31/12 do ano passado) e o botão +/Voltar/X no menu Adicionar.',
    'Toque no nome do mês para escolher o mês numa grade. Início mostra o saldo do início do mês.',
    'Importação: extrato de outra pessoa não cai mais na conta errada; empréstimo do Mercado Pago (aprovação, parcela e reembolso) lido certo.',
    'Subcategorias repetidas viram uma só (Juros e multas, Tarifas e seguros, Cabelo, Cursos e capacitação, Cosméticos e perfumes…); lançamentos antigos acompanham.'
  ],
  '67.4': [
    'Mercado Crédito, BônusCred e Shopee ficam na mesma tela: as compras do Mercado Crédito aparecem dentro do cartão dele, sem sair para Dívidas ou Lançamentos.',
    'Lançar no Mercado Crédito pergunta "Compra, Dinheiro na conta ou Dinheiro Extra", igual aos outros apps.',
    'A Riachuelo passa a ser cartão de crédito e sai de Crédito em app.',
    'Novo "Pagar fatura" no cartão: lança a saída da conta, baixa as compras do mês e separa juros e multa quando pagou a mais.',
    'Lê o novo extrato do cliente do BônusCred (parcelas pagas e em aberto).'
  ],
  '67.3': [
    'Crédito em app: ao escolher Shopee, BônusCred ou outro app, você diz se foi Compra ou Dinheiro na conta.',
    'Dinheiro na conta: informe o valor recebido, a parcela e quantas; o juros (e IOF) é calculado sozinho e só ele conta como gasto.',
    'Pode dizer em qual conta o dinheiro caiu: entra como dívida, não como receita.',
    'Shopee: compras e dinheiro emprestado usam o mesmo limite. BônusCred: limite do empréstimo separado (campo novo na conta).'
  ],
  '67.2': [
    'Categorias novas: 16 grupos (Moradia, Contas e serviços, Alimentação, Saúde, Veículos, Dívidas, Reservas, MEI…) com subcategorias e ícone próprios.',
    'Agora dá para renomear a categoria (não só a subcategoria): lançamentos, regras, contas fixas e limites acompanham o novo nome.',
    'Biblioteca com 300 ícones, todos pesquisáveis por nome.',
    'Mercado Crédito deixou de aparecer como "Empréstimo" nos lançamentos e nos contratos.',
    'Financiamento da casa fica em Moradia; carro e moto, em Dívidas. Juros, IOF e multas ficam dentro de Dívidas.'
  ],
  '67.1': [
    'Tela Adicionar em blocos: Lançar, Crédito (Compra no cartão, Crédito em app, Paguei dívida ou fatura) e Planejar.',
    'Gasto novo com Mais opções: pago ou a pagar, vão me devolver, repetir todo mês e pagou parcela de dívida, já na criação.',
    'Botão Lançar dentro de Contas, Cartões e Crédito em app.',
    'Riachuelo como cartão de crédito: a importação acha a conta e o alerta de fatura vale para ela.',
    'Mais › Recomeçar do zero: backup, apagar, os dois celulares confirmam que estão vazios (os lançamentos só liberam depois), revisão de categorias uma a uma e configuração guiada.',
    'Configuração guiada: contas com saldo de hoje, cartões, crédito em app com limites e contas fixas.'
  ]
};
