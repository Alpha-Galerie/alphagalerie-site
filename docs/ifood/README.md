# Catálogo para o iFood

Planilha com todo o catálogo ativo (Head Shop, Tabacaria/Charutos, Narguilé, Cigarros, Bebidas, Mercearia e Lifestyle), pronta para subir no Portal do Parceiro iFood.

- `catalogo-ifood-alpha-galerie.xlsx`: abas **Catálogo iFood** (682 SKUs; cada sabor ou modelo vira uma linha), **Resumo**, **Config** e **Fora do iFood**.
- `catalogo-ifood-alpha-galerie.csv`: mesmo catálogo, com `;` como separador e preço da loja, para importadores que pedem CSV.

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
- Só 32 itens têm código de barras (EAN). O iFood Mercado pede EAN para puxar a foto e a ficha automaticamente.
- Tabaco, cigarro e bebida alcoólica vêm marcados como +18. Confirme com o iFood se a sua conta está liberada para essas categorias.

## Gerar de novo
Os dados vêm das tabelas `produtos`, `categorias` e `variacoes` do Supabase. Exporte `produtos.json` e `variacoes.json` com as colunas que o script espera e rode
`python3 scripts/gerar-planilha-ifood.py <pasta-dos-json> docs/ifood`.
