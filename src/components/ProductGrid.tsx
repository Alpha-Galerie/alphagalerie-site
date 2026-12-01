// src/components/ProductGrid.tsx
import { useState, useEffect, useRef, useMemo } from 'react';
import { useCategories } from '../hooks/useCategories';
import { useSubcategories, type Subcategoria } from '../hooks/useSubcategories';
import { useMarcas, type Marca } from '../hooks/useMarcas';
import { useSubcategoriasOcultas } from '../hooks/useSubcategoriasOcultas';
import { useProducts } from '../hooks/useProducts';
import { useCarrinhoActions } from '../hooks/useCarrinhoActions';
import { registrarInteresse } from '../lib/interesse';
import { EVENTO_BUSCAR } from '../lib/busca';
import type { Produto, Variacao } from '../types';
import ProductCard from './ProductCard';
import VariacoesModal from './VariacoesModal';
import MarcaCabecalho from './MarcaCabecalho';
import { marcaDaSubcategoria } from '../lib/marcas';

interface ProductGridProps {
  categoryId: number | null;
  onCategoryChange: (id: number | null) => void;
  initialSearch?: string;
  initialSubcat?: string | null;
  /** Avisa quando o cliente troca de categoria, subcategoria ou busca, para
   *  a página levar a escolha ao endereço (link compartilhável). */
  onFiltroChange?: (categoryId: number | null, subcategoria: string | null, busca?: string) => void;
}

const PAGE_SIZE = 24;

// Quantas subcategorias a barra mostra antes de oferecer "ver mais".
// Headshop sozinha tem 28: despejar todas de uma vez é o que fazia o
// cliente se perder em vez de achar o produto.
const SUBCATS_VISIVEIS = 8;

// Mesma regra para as marcas. O normal dentro de uma subcategoria são 2 a 8,
// mas Headshop > Headshop chega a 37 — essas ficam atrás do "ver mais".
const MARCAS_VISIVEIS = 8;

function SkeletonCard() {
  return (
    <div
      style={{
        background: '#111',
        border: '1px solid rgba(244,244,244,0.07)',
        borderRadius: 2,
        overflow: 'hidden',
      }}
      aria-hidden="true"
    >
      <div
        style={{
          width: '100%',
          aspectRatio: '1/1',
          background: 'linear-gradient(90deg,#1a1a1a 25%,#222 50%,#1a1a1a 75%)',
          backgroundSize: '200% 100%',
          animation: 'shimmer 1.5s infinite',
        }}
      />
      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div style={{ height: 12, width: '60%', background: '#222', borderRadius: 2 }} />
        <div style={{ height: 16, width: '80%', background: '#1e1e1e', borderRadius: 2 }} />
        <div style={{ height: 12, width: '40%', background: '#222', borderRadius: 2 }} />
      </div>
    </div>
  );
}

export default function ProductGrid({
  categoryId,
  onCategoryChange,
  initialSearch = '',
  initialSubcat = null,
  onFiltroChange,
}: ProductGridProps) {
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [activeSubcat, setActiveSubcat] = useState<string | null>(initialSubcat);
  const [page, setPage] = useState(0);
  const [verTodasSubcats, setVerTodasSubcats] = useState(false);
  const [activeMarca, setActiveMarca] = useState<string | null>(null);
  const [verTodasMarcas, setVerTodasMarcas] = useState(false);
  const [variacoesTarget, setVariacoesTarget] = useState<Produto | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameFromUrl = useRef(initialSubcat !== null);
  const isFirstCatChange = useRef(true);
  const subcatOriginCatRef = useRef<number | null>(null);
  // Busca vinda da home: se a vitrine estava numa categoria, a troca para
  // "Todos" dispara o reset abaixo, que tem que usar este termo, não ''.
  const buscaPendenteRef = useRef<string | null>(null);

  useEffect(() => {
    // Record which category the URL subcat belongs to (once categoryId resolves)
    if (cameFromUrl.current && categoryId !== null && subcatOriginCatRef.current === null) {
      subcatOriginCatRef.current = categoryId;
    }
    // Skip the first run (mount) — categoryId starts as null, cameFromUrl would be consumed too early
    if (isFirstCatChange.current) {
      isFirstCatChange.current = false;
      return;
    }
    setPage(0);
    const pendente = buscaPendenteRef.current ?? '';
    buscaPendenteRef.current = null;
    setSearchInput(pendente);
    setSearch(pendente);
    setVerTodasSubcats(false);
    setActiveMarca(null);
    setVerTodasMarcas(false);
    // Só reseta subcategoria se NÃO veio da URL
    if (!cameFromUrl.current) {
      setActiveSubcat(null);
    }
    cameFromUrl.current = false;
  }, [categoryId]);
  useEffect(() => { setPage(0); }, [search, activeSubcat, activeMarca]);

  // No celular a barra de departamentos é de arrastar: o escolhido (inclusive
  // pelo topo da home) tem que aparecer na tela, não ficar escondido à direita.
  useEffect(() => {
    const ativo = document.querySelector<HTMLElement>('.vitrine-filtros [aria-pressed="true"]');
    const barra = ativo?.parentElement;
    if (!ativo || !barra || barra.scrollWidth <= barra.clientWidth) return;
    barra.scrollTo?.({ left: ativo.offsetLeft - 16, behavior: 'smooth' });
  }, [categoryId]);

  useEffect(() => {
    function aoBuscar(e: Event) {
      const termo = (e as CustomEvent<string>).detail;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setActiveSubcat(null);
      setActiveMarca(null);
      onFiltroChange?.(null, null, termo);
      if (categoryId !== null) {
        buscaPendenteRef.current = termo;
        onCategoryChange(null);
      } else {
        setSearchInput(termo);
        setSearch(termo);
      }
    }
    window.addEventListener(EVENTO_BUSCAR, aoBuscar);
    return () => window.removeEventListener(EVENTO_BUSCAR, aoBuscar);
  }, [categoryId, onCategoryChange, onFiltroChange]);
  useEffect(() => {
    // Trocar de subcategoria muda o conjunto de marcas. Manter a marca
    // anterior deixaria o cliente numa lista vazia sem entender por quê.
    setActiveMarca(null);
    setVerTodasMarcas(false);
  }, [activeSubcat]);

  const { data: categorias = [] } = useCategories();
  const { data: subcategoriasOcultas = [] } = useSubcategoriasOcultas();
  const { data: rawSubcategorias = [] } = useSubcategories(categoryId, subcategoriasOcultas);
  const { data: marcas = [] } = useMarcas(categoryId, activeSubcat);

  // When ?sub= is in the URL, ensure that subcategory is visible even if hidden
  // Only show it on the correct parent category (or during initial load via cameFromUrl)
  const subcategorias = useMemo<Subcategoria[]>(() => {
    if (!initialSubcat) return rawSubcategorias;
    // Show the URL subcat on the origin category (or while cameFromUrl is still true)
    const isOriginCat = subcatOriginCatRef.current !== null && categoryId === subcatOriginCatRef.current;
    if (!cameFromUrl.current && !isOriginCat) return rawSubcategorias;
    const found = rawSubcategorias.some((s) => s.nome.toLowerCase() === initialSubcat.toLowerCase());
    if (found) return rawSubcategorias;
    // Subcategoria oculta que veio pela URL: entra no fim da barra para o
    // link continuar funcionando, sem furar a ordem de quem tem estoque.
    return [...rawSubcategorias, { nome: initialSubcat, total: 0, comEstoque: 0 }];
  }, [rawSubcategorias, initialSubcat, categoryId]);

  const subcatsVisiveis = useMemo<Subcategoria[]>(() => {
    if (verTodasSubcats) return subcategorias;
    const visiveis = subcategorias.slice(0, SUBCATS_VISIVEIS);
    // A subcategoria selecionada nunca pode sumir da barra, mesmo estando na
    // cauda: o cliente perderia a referência de onde está navegando.
    if (activeSubcat && !visiveis.some((s) => s.nome.toLowerCase() === activeSubcat.toLowerCase())) {
      const ativa = subcategorias.find((s) => s.nome.toLowerCase() === activeSubcat.toLowerCase());
      if (ativa) return [...visiveis, ativa];
    }
    return visiveis;
  }, [subcategorias, verTodasSubcats, activeSubcat]);

  const marcasVisiveis = useMemo<Marca[]>(() => {
    if (verTodasMarcas) return marcas;
    const visiveis = marcas.slice(0, MARCAS_VISIVEIS);
    if (activeMarca && !visiveis.some((m) => m.nome.toLowerCase() === activeMarca.toLowerCase())) {
      const ativa = marcas.find((m) => m.nome.toLowerCase() === activeMarca.toLowerCase());
      if (ativa) return [...visiveis, ativa];
    }
    return visiveis;
  }, [marcas, verTodasMarcas, activeMarca]);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setSearchInput(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(val), 600);
  }

  const extraCategoryIds = useMemo(() =>
    categoryId === null && search.trim().length > 0
      ? categorias
          .filter((c) => c.nome.toLowerCase().includes(search.trim().toLowerCase()))
          .map((c) => c.id)
      : []
  , [categoryId, search, categorias]);

  const { data, isLoading, isFetching } = useProducts(categoryId, page, search, activeSubcat, extraCategoryIds, activeMarca);
  const { adicionar, adicionarVariacao } = useCarrinhoActions();

  const serverProdutos = data?.produtos ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const produtos = serverProdutos;

  // Registra a busca quando o termo assenta e o resultado já chegou: o
  // número de resultados mostra no painel o que o cliente procura e a loja
  // não tem. A espera extra evita gravar "tab" no meio de "tabaco".
  useEffect(() => {
    const termo = search.trim();
    if (termo.length < 2 || isFetching || !data) return;
    const t = setTimeout(() => {
      registrarInteresse({ tipo: 'busca', termo, resultados: data.total });
    }, 1500);
    return () => clearTimeout(t);
  }, [search, isFetching, data]);

  function handleSelectVariacao(produto: Produto, variacao: Variacao) {
    adicionarVariacao(produto, variacao);
    setVariacoesTarget(null);
  }

  const btnBase: React.CSSProperties = {
    padding: '12px 22px',
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 11,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    cursor: 'pointer',
    borderRadius: 999,
    transition: 'all 0.2s',
  };

  return (
    <section
      id="produtos"
      className="products-section"
      style={{ maxWidth: 1320, margin: '0 auto' }}
      aria-label="Produtos"
    >
      {/* Filtro de categorias */}
      <div
        className="filter-scroll vitrine-filtros"
        style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 48, paddingBottom: 32, borderBottom: '1px solid #1a1a1a', overflowX: 'auto', WebkitOverflowScrolling: 'touch' as React.CSSProperties['WebkitOverflowScrolling'], scrollbarWidth: 'none' as React.CSSProperties['scrollbarWidth'] }}
        role="group"
        aria-label="Filtrar por categoria"
      >
        <button
          type="button"
          onClick={() => { onCategoryChange(null); setActiveSubcat(null); onFiltroChange?.(null, null); }}
          aria-pressed={categoryId === null}
          style={{
            ...btnBase,
            border: `1px solid ${categoryId === null ? '#c9a961' : '#222'}`,
            background: categoryId === null ? '#c9a961' : 'transparent',
            color: categoryId === null ? '#000' : '#888',
          }}
        >
          Todos
        </button>
        {categorias.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              onCategoryChange(cat.id);
              setActiveSubcat(null);
              onFiltroChange?.(cat.id, null);
              registrarInteresse({ tipo: 'categoria', termo: cat.nome });
            }}
            aria-pressed={categoryId === cat.id}
            style={{
              ...btnBase,
              border: `1px solid ${categoryId === cat.id ? '#c9a961' : '#222'}`,
              background: categoryId === cat.id ? '#c9a961' : 'transparent',
              color: categoryId === cat.id ? '#000' : '#888',
            }}
          >
            {cat.nome}
          </button>
        ))}
      </div>

      {/* Vitrine de marca (ex.: Puff Life): logo e frase no topo. */}
      {(() => {
        const marca = marcaDaSubcategoria(activeSubcat);
        return marca ? <MarcaCabecalho marca={marca} /> : null;
      })()}

      {/* Filtro de subcategorias — só dentro de uma categoria, ordenado pelo
          que tem estoque, com a cauda recolhida atrás de "+ N mais". Em
          "Todos" o hook devolve vazio e esta barra nem aparece. */}
      {subcategorias.length > 0 && (
        <div
          className="filter-scroll"
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24, overflowX: 'auto', WebkitOverflowScrolling: 'touch' as React.CSSProperties['WebkitOverflowScrolling'], scrollbarWidth: 'none' as React.CSSProperties['scrollbarWidth'] }}
          role="group"
          aria-label="Filtrar por subcategoria"
        >
          <button
            type="button"
            onClick={() => { setActiveSubcat(null); onFiltroChange?.(categoryId, null); }}
            style={{
              ...btnBase,
              padding: '8px 16px',
              border: `1px solid ${activeSubcat === null ? '#c9a961' : '#222'}`,
              background: activeSubcat === null ? '#c9a961' : 'transparent',
              color: activeSubcat === null ? '#000' : '#888',
            }}
          >
            Todas
          </button>
          {subcatsVisiveis.map((s) => {
            const ativa = activeSubcat?.toLowerCase() === s.nome.toLowerCase();
            const esgotada = !ativa && s.comEstoque === 0;
            return (
              <button
                key={s.nome}
                type="button"
                onClick={() => {
                  setActiveSubcat(s.nome);
                  onFiltroChange?.(categoryId, s.nome);
                  // "Acessorios" sozinho não diz se é de arguile ou de charutaria.
                  const cat = categorias.find((c) => c.id === categoryId);
                  registrarInteresse({ tipo: 'subcategoria', termo: cat ? `${s.nome} (${cat.nome})` : s.nome });
                }}
                title={esgotada ? `${s.nome} — nada disponível no momento` : undefined}
                style={{
                  ...btnBase,
                  padding: '8px 16px',
                  border: `1px solid ${ativa ? '#c9a961' : '#222'}`,
                  background: ativa ? '#c9a961' : 'transparent',
                  color: ativa ? '#000' : esgotada ? '#4a4a4a' : '#888',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  whiteSpace: 'nowrap',
                }}
              >
                {s.nome}
                {/* A contagem é do que está disponível, não do catálogo: o
                    cliente quer saber o que dá para comprar agora. */}
                {s.total > 0 && (
                  <span style={{ fontSize: 10, opacity: ativa ? 0.65 : 0.7 }}>
                    {esgotada ? 'esgotado' : s.comEstoque}
                  </span>
                )}
              </button>
            );
          })}

          {!verTodasSubcats && subcategorias.length > subcatsVisiveis.length && (
            <button
              type="button"
              onClick={() => setVerTodasSubcats(true)}
              style={{
                ...btnBase,
                padding: '8px 16px',
                border: '1px dashed #333',
                background: 'transparent',
                color: '#888',
                whiteSpace: 'nowrap',
              }}
            >
              + {subcategorias.length - subcatsVisiveis.length} mais
            </button>
          )}

          {verTodasSubcats && subcategorias.length > SUBCATS_VISIVEIS && (
            <button
              type="button"
              onClick={() => setVerTodasSubcats(false)}
              style={{
                ...btnBase,
                padding: '8px 16px',
                border: '1px dashed #333',
                background: 'transparent',
                color: '#888',
                whiteSpace: 'nowrap',
              }}
            >
              ver menos
            </button>
          )}
        </div>
      )}

      {/* Filtro de marca — só aparece com 2 marcas ou mais, senão é um botão
          que não filtra nada. Segue o recorte atual: dentro de Essências
          mostra ADALYA, ZIGGY, NAY e as demais daquela subcategoria. */}
      {marcas.length > 1 && (
        <div
          className="filter-scroll"
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24, alignItems: 'center', overflowX: 'auto', WebkitOverflowScrolling: 'touch' as React.CSSProperties['WebkitOverflowScrolling'], scrollbarWidth: 'none' as React.CSSProperties['scrollbarWidth'] }}
          role="group"
          aria-label="Filtrar por marca"
        >
          <button
            type="button"
            onClick={() => setActiveMarca(null)}
            style={{
              ...btnBase,
              padding: '8px 16px',
              border: `1px solid ${activeMarca === null ? '#c9a961' : '#222'}`,
              background: activeMarca === null ? '#c9a961' : 'transparent',
              color: activeMarca === null ? '#000' : '#888',
              whiteSpace: 'nowrap',
            }}
          >
            Todas as marcas
          </button>

          {marcasVisiveis.map((m) => {
            const ativa = activeMarca?.toLowerCase() === m.nome.toLowerCase();
            const esgotada = !ativa && m.comEstoque === 0;
            return (
              <button
                key={m.nome}
                type="button"
                onClick={() => setActiveMarca(ativa ? null : m.nome)}
                title={esgotada ? `${m.nome} — nada disponível no momento` : undefined}
                style={{
                  ...btnBase,
                  padding: '8px 16px',
                  border: `1px solid ${ativa ? '#c9a961' : '#222'}`,
                  background: ativa ? '#c9a961' : 'transparent',
                  color: ativa ? '#000' : esgotada ? '#4a4a4a' : '#888',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  whiteSpace: 'nowrap',
                }}
              >
                {m.nome}
                <span style={{ fontSize: 10, opacity: ativa ? 0.65 : 0.7 }}>
                  {esgotada ? 'esgotado' : m.comEstoque}
                </span>
              </button>
            );
          })}

          {!verTodasMarcas && marcas.length > marcasVisiveis.length && (
            <button
              type="button"
              onClick={() => setVerTodasMarcas(true)}
              style={{ ...btnBase, padding: '8px 16px', border: '1px dashed #333', background: 'transparent', color: '#888', whiteSpace: 'nowrap' }}
            >
              + {marcas.length - marcasVisiveis.length} marcas
            </button>
          )}

          {verTodasMarcas && marcas.length > MARCAS_VISIVEIS && (
            <button
              type="button"
              onClick={() => setVerTodasMarcas(false)}
              style={{ ...btnBase, padding: '8px 16px', border: '1px dashed #333', background: 'transparent', color: '#888', whiteSpace: 'nowrap' }}
            >
              ver menos
            </button>
          )}
        </div>
      )}

      {/* Campo de busca (server-side, debounced) — inclui categoria no placeholder */}
      <div style={{ position: 'relative', marginBottom: 32, maxWidth: 400 }}>
        <svg
          style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#555', pointerEvents: 'none' }}
          width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <label htmlFor="product-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
          Buscar produtos
        </label>
        <input
          id="product-search"
          type="search"
          placeholder="Buscar por categoria, nome ou marca..."
          value={searchInput}
          onChange={handleSearchChange}
          style={{
            width: '100%',
            padding: '12px 16px 12px 42px',
            background: '#111',
            border: '1px solid #222',
            color: '#f4f4f4',
            fontFamily: 'Inter, sans-serif',
            fontSize: 14,
            borderRadius: 0,
            outline: 'none',
          }}
        />
      </div>

      {/* Total e estado de carregamento */}
      {!isLoading && total > 0 && (
        <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '0.75rem', color: 'rgba(244,244,244,0.35)', letterSpacing: '0.06em', marginBottom: '1.25rem' }}>
          {total} produto{total !== 1 ? 's' : ''} encontrado{total !== 1 ? 's' : ''}
          {isFetching && ' · atualizando...'}
        </p>
      )}

      {/* Grid */}
      {isLoading ? (
        <div
          style={{ display: 'grid', gap: 12 }}
          className="products-grid-responsive"
          aria-busy="true"
          aria-label="Carregando produtos"
        >
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : produtos.length === 0 ? (
        <div role="status" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '80px 24px', color: '#888', fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontSize: 22 }}>
          Nenhum produto encontrado.
        </div>
      ) : (
        <div
          className="products-grid-responsive"
          style={{
            display: 'grid',
            gap: 12,
            opacity: isFetching ? 0.7 : 1,
            transition: 'opacity 0.15s',
          }}
        >
          {produtos.map((produto) => (
            <ProductCard
              key={produto.id}
              produto={produto}
              onAddToCart={adicionar}
              onOpenVariacoes={setVariacoesTarget}
            />
          ))}
        </div>
      )}

      {/* Paginação */}
      {totalPages > 1 && (
        <div
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginTop: '3rem', flexWrap: 'wrap' }}
          role="navigation"
          aria-label="Paginação"
        >
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            aria-label="Página anterior"
            style={{
              ...btnBase,
              padding: '0.5rem 1rem',
              border: '1px solid rgba(244,244,244,0.15)',
              background: 'transparent',
              color: page === 0 ? 'rgba(244,244,244,0.2)' : 'rgba(244,244,244,0.6)',
              cursor: page === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            ←
          </button>

          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            const pageNum = totalPages <= 7 ? i : (
              i === 0 ? 0 :
              i === 6 ? totalPages - 1 :
              page <= 2 ? i :
              page >= totalPages - 3 ? totalPages - 7 + i :
              page - 2 + i
            );
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                aria-current={page === pageNum ? 'page' : undefined}
                aria-label={`Página ${pageNum + 1}`}
                style={{
                  ...btnBase,
                  padding: '0.5rem 0.875rem',
                  border: `1px solid ${page === pageNum ? '#c9a961' : 'rgba(244,244,244,0.15)'}`,
                  background: page === pageNum ? 'rgba(201,169,97,0.1)' : 'transparent',
                  color: page === pageNum ? '#c9a961' : 'rgba(244,244,244,0.5)',
                  minWidth: 40,
                }}
              >
                {pageNum + 1}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            aria-label="Próxima página"
            style={{
              ...btnBase,
              padding: '0.5rem 1rem',
              border: '1px solid rgba(244,244,244,0.15)',
              background: 'transparent',
              color: page >= totalPages - 1 ? 'rgba(244,244,244,0.2)' : 'rgba(244,244,244,0.6)',
              cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer',
            }}
          >
            →
          </button>
        </div>
      )}

      {/* Modal de variações */}
      <VariacoesModal
        produto={variacoesTarget}
        onClose={() => setVariacoesTarget(null)}
        onSelect={handleSelectVariacao}
      />
    </section>
  );
}
