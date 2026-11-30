import type { CardBrief, CardDetails, DetailedCardVariant } from '../../domain/models'
import { cardHoloPattern, cardVariantLabel, formatCardNumber } from '../card-utils'
import { RaritySymbol } from './RaritySymbol'
import { ReverseHoloShine } from './ReverseHoloShine'

type Props = { card: CardBrief; total: number; variant: DetailedCardVariant; owned: boolean; details?: CardDetails; onToggle: () => void }

export function GridCard({ card, total, variant, owned, details, onToggle }: Props) {
  const isReverse = variant.type === 'reverse'
  const isFoil = variant.type !== 'normal'
  const holoPattern = cardHoloPattern(card, details, variant)
  const label = cardVariantLabel(variant)
  return (
    <button data-card-key={`${card.id}:${variant.variantId ?? label}`} className={`card-tile ${owned ? 'is-owned' : 'is-needed'} ${isReverse ? 'is-reverse-holo' : ''} ${isFoil ? 'is-foil-variant' : ''}`} onClick={onToggle} aria-label={`${card.name}, ${label}, ${formatCardNumber(card.localId, total)}, ${owned ? 'owned' : 'needed'}`} aria-pressed={owned}>
      <img className="card-art-image" src={card.image ? `${card.image}/high.png` : ''} alt="" loading="lazy" onError={event => event.currentTarget.classList.add('image-missing')}/>
      {holoPattern && <ReverseHoloShine pattern={holoPattern}/>}
      <span className="card-variant-badge" aria-hidden="true">{label}</span>
      <span className="card-index">{formatCardNumber(card.localId, total)}</span>
      <span className="rarity-badge"><RaritySymbol rarity={details?.rarity}/></span>
      <span className={`card-owned-check ${owned ? 'checked' : ''}`} aria-hidden="true">{owned ? '✓' : ''}</span>
    </button>
  )
}
