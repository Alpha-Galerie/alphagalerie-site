# Catálogo para o iFood

Planilha com todo o catálogo ativo (Head Shop, Tabacaria/Charutos, Narguilé, Cigarros, Bebidas, Mercearia e Lifestyle), pronta para subir no Portal do Parceiro iFood.

- **`ifood-importacao-produtos.xlsx`: é este que sobe no portal.** É o modelo oficial do iFood (aba `produtos`) já preenchido: código de barras, nome, preço, estoque, ativo (1/0), preço em promoção e o código do sistema na coluna "Código Plu".
- `catalogo-ifood-alpha-galerie.xlsx`: abas **Catálogo iFood** (682 SKUs; cada sabor ou modelo vira uma linha), **Resumo**, **Config** e **Fora do iFood**.
- `catalogo-ifood-alpha-galerie.csv`: mesmo catálogo, com `;` como separador e preço da loja, para importadores que pedem CSV.

## Código de barras
O modelo do iFood exige código de barras numérico em todos os itens. Os 32 produtos que têm EAN de fábrica usam esse EAN. Os outros receberam um **EAN interno** (começa com `200`, faixa que a GS1 reserva para uso da loja, então não bate com o código de nenhum produto de fábrica), montado a partir do ID do produto e da variação. A coluna "Código de barras iFood" do catálogo mostra qual código foi usado em cada item.

## Preço
Na aba **Config**, a célula B3 é o acréscimo sobre o preço da loja (ex.: 15% para cobrir a comissão). A coluna *Preço iFood* recalcula sozinha e arredonda para terminar em ,90.

## O que ficou de fora (aba "Fora do iFood")
- Vape, e-liquid, salt, coils, baterias: a venda é proibida no Brasil (Anvisa RDC 855/2024).
- Produtos com CBD.
- E-books (produto digital).
- Itens marcados "Só na loja".

## Pendências
- 74 itens têm a foto salva só dentro do sistema (sem link): é preciso subir a foto pelo portal.
- 80 itens não têm foto nenhuma.
- Só 32 itens têm EAN de fábrica. Com EAN interno o iFood não puxa foto nem ficha sozinho: nesses itens a foto vai pelo portal.
- Tabaco, cigarro e bebida alcoólica vêm marcados como +18. Confirme com o iFood se a sua conta está liberada para essas categorias.

O modelo oficial recebe só números, sem fórmula. Para subir com acréscimo, gere de novo passando o percentual (veja abaixo).

## Gerar de novo
Os dados vêm das tabelas `produtos`, `categorias` e `variacoes` do Supabase. Exporte `produtos.json` e `variacoes.json` com as colunas que o script espera e rode
`python3 scripts/gerar-planilha-ifood.py <pasta-dos-json> docs/ifood <modelo-ifood.xlsx> [acrescimo]`, onde `acrescimo` é, por exemplo, `0.15` para +15%.
