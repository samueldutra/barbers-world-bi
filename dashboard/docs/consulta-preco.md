# Consulta de Preço

Tela para um terminal fixo: lê o código de barras (ou SKU digitado) e mostra foto, título, preço de
venda, estoque total e estoque por depósito. Volta sozinha para a leitura.

## Dados: tempo real no Bling

Não usa o ETL (que roda poucas vezes por dia). Cada leitura chama a API v3:

| Passo | Endpoint | Para quê |
|---|---|---|
| 1 | `GET /produtos?gtins[]=` ou `?codigos[]=` (só ativos) | Achar o id pelo código de barras ou SKU |
| 2 | `GET /produtos/{id}` | Título, preço, marca, foto grande, variações |
| 3 | `GET /estoques/saldos?idsProdutos[]=` | Saldo (virtual) por depósito |
| — | `GET /depositos` (cache de 10 min) | Nome dos depósitos e quais somam no total |

- 3 a 4 chamadas por leitura, dentro do limite de 3 req/s dividido com o ETL (429 é repetido).
- Token OAuth: o mesmo do ETL (`public.bling_oauth`, conta do tenant).
- O link da foto é assinado e vence; como é lido na hora, não precisa do Storage.
- O total é o do Bling: depósitos com "desconsiderar saldo" aparecem marcados e não somam.
- Produto com variações: estoque é a soma das variações, listadas com preço e saldo.
- Preço é o de cadastro do Bling (não considera promoção da loja virtual). Custo nunca é enviado à tela.

## Experiência

- O campo fica sempre focado; o leitor "digita" e envia Enter (ou Tab).
- Uma nova leitura substitui o resultado na hora, sem esperar.
- Produto fica 10 s na tela; "não encontrado"/erro, 5 s. Barra mostra o tempo restante.

## Montar o terminal

1. Criar um usuário só com o módulo **Consulta de Preço** (ele cai direto na tela após o login).
2. Abrir `/consulta-preco?terminal=1` (sem menu nem cabeçalho).
3. Para tela cheia permanente, abrir o Chrome em modo quiosque:
   `chrome --kiosk "https://bw.findash.com.br/consulta-preco?terminal=1"`.
4. Leitor USB em modo teclado (HID), com sufixo Enter. Layout de teclado igual ao do computador.

## Próximos passos possíveis

- Bloquear o menu para o usuário do terminal (hoje o botão "Sair do modo terminal" mostra o menu).
- Esconder depósitos internos (carros, eventos) se o cliente final vir a tela.
