-- KIT DIVERSOS (produto 489): o cliente via só "Adicionar ao carrinho",
-- sem saber qual aparelho levava. Cadastra os 4 aparelhos em estoque como
-- variações (uma unidade de cada, preço do produto) com a foto da caixa.
-- A sequência do id estava atrás do maior id já gravado.
select setval(pg_get_serial_sequence('public.variacoes', 'id'), (select max(id) from public.variacoes));

insert into public.variacoes (produto_id, nome, preco, estoque, ordem, ativo, imagem_url)
select 489, v.nome, null, 1, v.ordem, true, v.imagem_url
from (values
  ('Vaporesso XROS Mini', 1, 'https://www.alphagalerie.com/vape/kit-diversos/xros-mini.jpg'),
  ('Geekvape 1FC · Blue Silver', 2, 'https://www.alphagalerie.com/vape/kit-diversos/geekvape-1fc.jpg'),
  ('Geekvape Wenax K1 · Blue', 3, 'https://www.alphagalerie.com/vape/kit-diversos/wenax-k1.jpg'),
  ('Uwell Caliburn G', 4, 'https://www.alphagalerie.com/vape/kit-diversos/caliburn-g.jpg')
) as v(nome, ordem, imagem_url)
where exists (select 1 from public.produtos where id = 489)
  and not exists (select 1 from public.variacoes x where x.produto_id = 489 and x.nome = v.nome);

update public.produtos
set estoque = (select coalesce(sum(estoque), 0) from public.variacoes where produto_id = 489 and ativo),
    imagem_url = 'https://www.alphagalerie.com/vape/kit-diversos/kit-diversos.jpg',
    descricao = coalesce(descricao, 'Escolha o aparelho: Vaporesso XROS Mini, Geekvape 1FC, Geekvape Wenax K1 ou Uwell Caliburn G.')
where id = 489;
