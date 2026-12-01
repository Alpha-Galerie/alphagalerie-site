import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useVisita } from '../hooks/useVisita';
import { useOfertaSaida } from '../hooks/useOfertaSaida';
import { useAllCategories } from '../hooks/useAllCategories';
import { paramsDaVitrine } from '../lib/busca';
import { registrarInteresse } from '../lib/interesse';
import RecuperacaoPopup from '../components/RecuperacaoPopup';
import AnnouncementBar from '../components/AnnouncementBar';
import AppTopo from '../components/AppTopo';
import AppTabBar from '../components/AppTabBar';
import Header from '../components/Header';
import ProductGrid from '../components/ProductGrid';
import DestaquesSection from '../components/DestaquesSection';
import KitsSection from '../components/KitsSection';
import ClubeSection from '../components/ClubeSection';
import BlackNovemberSection from '../components/BlackNovemberSection';
import MontaKit from '../components/MontaKit';
import MontaKitBotao from '../components/MontaKitBotao';
import CartDrawer from '../components/CartDrawer';
import ProductModal from '../components/ProductModal';
import FloatingWhatsApp from '../components/FloatingWhatsApp';
import AddedToCartToast from '../components/AddedToCartToast';
import Footer from '../components/Footer';
import HempSection from '../components/HempSection';
import MarcasBand from '../components/MarcasBand';

const CheckoutModal = lazy(() => import('../components/checkout/CheckoutModal'));

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Parse URL params synchronously so they're available on first render
  const urlParams = new URLSearchParams(globalThis.location.search);
  const [initialSearch] = useState(() => urlParams.get('q') ?? '');
  const [initialSubcat] = useState<string | null>(() => urlParams.get('sub'));

  useVisita();

  // A barra inferior (celular) precisa de espaço no fim da página e empurra
  // os botões flutuantes para cima; a classe sai quando a home desmonta.
  useEffect(() => {
    document.body.classList.add('tem-tabbar');
    return () => document.body.classList.remove('tem-tabbar');
  }, []);

  const [popupOpen, fecharPopup] = useOfertaSaida();



  const { data: allCategorias = [] } = useAllCategories();

  useEffect(() => {
    if (initialSearch || initialSubcat || urlParams.get('cat')) {
      setTimeout(() => {
        document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location.search);
    const catSlug = params.get('cat');
    if (catSlug && allCategorias.length > 0) {
      const match = allCategorias.find(
        (c) => c.slug === catSlug || c.nome.toLowerCase() === catSlug.toLowerCase()
      );
      if (match) setCategoryId(match.id);
    }
  }, [allCategorias]);

  // When ?sub= is present without ?cat=, auto-detect the category from the subcategory (once only)
  const subDetectedRef = useRef(false);
  useEffect(() => {
    if (!initialSubcat || categoryId !== null || subDetectedRef.current) return;
    let cancelled = false;
    subDetectedRef.current = true;
    (async () => {
      const { data } = await supabase
        .from('produtos')
        .select('categoria_id')
        .eq('ativo', true)
        .ilike('subcategoria', initialSubcat)
        .limit(1)
        .maybeSingle();
      if (!cancelled && data?.categoria_id) {
        setCategoryId(data.categoria_id);
      }
    })();
    return () => { cancelled = true; };
  }, [initialSubcat, categoryId]);

  const produtoIdParam = searchParams.get('p');
  const produtoId = produtoIdParam ? Number.parseInt(produtoIdParam, 10) : null;

  // A escolha da vitrine vai para o endereço, sem criar entrada no
  // histórico: quem copia o link do navegador manda a categoria certa.
  function levarFiltroAoEndereco(id: number | null, subcategoria: string | null, busca?: string) {
    const cat = allCategorias.find((c) => c.id === id);
    setSearchParams(
      (prev) => paramsDaVitrine(prev, { categoriaSlug: cat?.slug ?? null, subcategoria, busca }),
      { replace: true },
    );
  }

  // Toque num departamento do topo: abre a vitrine já filtrada.
  function escolherDepartamento(id: number) {
    setCategoryId(id);
    levarFiltroAoEndereco(id, null);
    const cat = allCategorias.find((c) => c.id === id);
    if (cat) registrarInteresse({ tipo: 'categoria', termo: cat.nome });
    setTimeout(() => {
      document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  }

  function closeProductModal() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('p');
      return next;
    });
  }

  return (
    <>
      <AnnouncementBar />
      <Header onOpenCart={() => setCartOpen(true)} />

      <AppTopo onEscolherDepartamento={escolherDepartamento} />

      <BlackNovemberSection />

      <DestaquesSection />

      <KitsSection />

      <main id="main-content">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              Todos os <em>produtos</em>
            </h2>
          </div>
          <p className="section-sub">
            Escolha o departamento e adicione direto ao carrinho.
          </p>
        </div>

        <ProductGrid
          categoryId={categoryId}
          onCategoryChange={setCategoryId}
          initialSearch={initialSearch}
          initialSubcat={initialSubcat}
          onFiltroChange={levarFiltroAoEndereco}
        />
      </main>

      <ClubeSection />

      <HempSection />

      <MarcasBand />

      <Footer />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onOpenCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      {checkoutOpen && (
        <Suspense fallback={null}>
          <CheckoutModal onClose={() => setCheckoutOpen(false)} />
        </Suspense>
      )}

      <ProductModal produtoId={produtoId} onClose={closeProductModal} />

      <FloatingWhatsApp />
      <MontaKitBotao flutuante />
      <MontaKit />
      <AddedToCartToast onOpenCart={() => setCartOpen(true)} />
      <AppTabBar onOpenCart={() => setCartOpen(true)} />

      {popupOpen && (
        <RecuperacaoPopup onClose={fecharPopup} />
      )}
    </>
  );
}
