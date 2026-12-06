import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCategories } from '../hooks/useCategories';
import { useClubeRegras } from '../hooks/useClube';
import { percentualDeVolta } from '../lib/clube';
import { buscarNaVitrine } from '../lib/busca';
import styles from './AppTopo.module.css';

interface AppTopoProps {
  /** Toque num departamento: a vitrine abre já filtrada. */
  onEscolherDepartamento: (categoriaId: number) => void;
}

// Ícone de cada departamento pelo slug da categoria. Categoria nova sem
// ícone cadastrado aqui ganha o genérico e continua aparecendo.
const ICONES: Record<string, string> = {
  headshop: '🌿',
  charutaria: '🚬',
  narguile: '💨',
  arguile: '💨',
  lifestyle: '✦',
  bebidas: '🥃',
  mercearia: '🛒',
};

// O que mais se procura: um toque já busca.
const ATALHOS = ['Seda', 'Piteira', 'Tabaco', 'Essência', 'Isqueiro', 'Carvão'];

/**
 * Topo da home em formato de app: quem chega (muitas vezes do celular, na
 * praia) vê a busca e os departamentos na primeira tela e já sai comprando,
 * sem rolar textos de apresentação.
 */
export default function AppTopo({ onEscolherDepartamento }: AppTopoProps) {
  const { data: categorias = [] } = useCategories();
  const clube = useClubeRegras();
  const [termo, setTermo] = useState('');

  function buscar(e: React.FormEvent) {
    e.preventDefault();
    buscarNaVitrine(termo);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  return (
    <section className={styles.topo} aria-label="Buscar e departamentos">
      <div className={styles.inner}>
        <p className={styles.selo}>Tabacaria referência em Alphaville desde 2014</p>

        <form className={styles.busca} role="search" onSubmit={buscar}>
          <label htmlFor="app-busca" className={styles.srOnly}>Buscar produto</label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            id="app-busca"
            type="search"
            enterKeyHint="search"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            placeholder="O que você procura?"
            autoComplete="off"
          />
          <button type="submit">Buscar</button>
        </form>

        <div className={styles.atalhos} aria-label="Mais procurados">
          {ATALHOS.map((a) => (
            <button key={a} type="button" onClick={() => buscarNaVitrine(a)}>{a}</button>
          ))}
        </div>

        <nav id="departamentos" className={styles.deptos} aria-label="Departamentos">
          {categorias.map((c) => (
            <button key={c.id} type="button" className={styles.depto} onClick={() => onEscolherDepartamento(c.id)}>
              <span className={styles.icone} aria-hidden="true">{ICONES[c.slug] ?? '◆'}</span>
              <span>{c.nome}</span>
            </button>
          ))}
          <Link to="/kit" className={`${styles.depto} ${styles.deptoKit}`}>
            <span className={styles.icone} aria-hidden="true">🎁</span>
            <span>Kits</span>
          </Link>
        </nav>

        {clube?.ativo && (
          <a href="#clube" className={styles.cashback}>
            <strong>Comprou, ganhou.</strong>
            <span>{percentualDeVolta(clube).toLocaleString('pt-BR')}% de volta em toda compra</span>
            <span aria-hidden="true" className={styles.seta}>→</span>
          </a>
        )}
      </div>
    </section>
  );
}
