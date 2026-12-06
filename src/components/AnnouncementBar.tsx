import { useClubeRegras } from '../hooks/useClube';
import { percentualDeVolta } from '../lib/clube';
import { FRETE_BENEFICIO_A_PARTIR } from '../lib/frete';
import styles from './AnnouncementBar.module.css';

const ITEMS = [
  `Frete grátis acima de R$ ${FRETE_BENEFICIO_A_PARTIR}`,
  'Atendimento via WhatsApp',
  'Headshop · Charutaria · Arguile · Lifestyle',
  'Agora com bebidas e mercearia',
];

export default function AnnouncementBar() {
  const clube = useClubeRegras();
  const itens = clube?.ativo
    ? [`Comprou, ganhou: ${percentualDeVolta(clube).toLocaleString('pt-BR')}% de volta em toda compra`, ...ITEMS]
    : ITEMS;
  // Duplicar para que o marquee seja contínuo (sem gap visível no loop)
  const ALL = [...itens, ...itens];

  return (
    <div className={styles.bar} aria-hidden="true">
      <div className={styles.track}>
        {ALL.map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </div>
    </div>
  );
}
