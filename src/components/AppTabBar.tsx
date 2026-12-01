import { Link } from 'react-router-dom';
import { useCartStore } from '../store/cart';
import { formatCurrency } from '../lib/format';
import styles from './AppTabBar.module.css';

interface AppTabBarProps {
  onOpenCart: () => void;
}

function rolarPara(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

/**
 * Barra inferior do celular, como num app: início, departamentos, busca,
 * kits e o carrinho sempre a um toque, com o total já à vista.
 */
export default function AppTabBar({ onOpenCart }: AppTabBarProps) {
  const itens = useCartStore((s) => s.selectItemCount());
  const total = useCartStore((s) => s.selectTotal());

  function buscar() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Foco depois da rolagem: no iPhone o teclado só abre com foco direto no toque.
    document.getElementById('app-busca')?.focus({ preventScroll: true });
  }

  return (
    <nav className={styles.bar} aria-label="Navegação rápida">
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
        <span>Início</span>
      </button>
      <button type="button" onClick={() => rolarPara('produtos')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
        <span>Produtos</span>
      </button>
      <button type="button" onClick={buscar}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.5" y2="16.5" /></svg>
        <span>Buscar</span>
      </button>
      <Link to="/kit">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="1.5" /><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S10 8 12 8zm0 0c2-4 6-4 6-1.5S14 8 12 8z" /></svg>
        <span>Kits</span>
      </Link>
      <button type="button" className={itens > 0 ? styles.carrinhoCheio : undefined} onClick={onOpenCart} aria-label={`Abrir carrinho, ${itens} ${itens === 1 ? 'item' : 'itens'}`}>
        <span className={styles.iconeCarrinho}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
          {itens > 0 && <span className={styles.badge}>{itens}</span>}
        </span>
        <span>{itens > 0 ? formatCurrency(total) : 'Carrinho'}</span>
      </button>
    </nav>
  );
}
