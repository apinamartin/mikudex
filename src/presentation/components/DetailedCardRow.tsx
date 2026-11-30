import { useEffect, useRef, useState } from 'react'
import type { CardBrief, CardDetails, DetailedCardVariant } from '../../domain/models'
import { TcgdexCatalog } from '../../adapters/tcgdex/TcgdexCatalog'
import { cardHoloPattern, cardVariantLabel, formatCardNumber } from '../card-utils'
import { RaritySymbol } from './RaritySymbol'
import { ReverseHoloShine } from './ReverseHoloShine'

const catalog = new TcgdexCatalog()
const cache = new Map<string, CardDetails>()

function priceLabel(details: CardDetails | undefined, variant: DetailedCardVariant): string {
  const pricing = variant.pricing ?? details?.pricing
  const eur = variant.type === 'normal'
    ? pricing?.cardmarket?.avg
    : pricing?.cardmarket?.['avg-holo'] ?? pricing?.cardmarket?.avg
  if (eur != null) return new Intl.NumberFormat('en-GB', { style: 'currency', currency: pricing?.cardmarket?.unit || 'EUR' }).format(eur)
  const tcgplayer = pricing?.tcgplayer
  const usd = variant.type === 'reverse'
    ? tcgplayer?.['reverse-holofoil']?.marketPrice ?? tcgplayer?.holofoil?.marketPrice
    : variant.type === 'holo'
      ? tcgplayer?.holofoil?.marketPrice
      : tcgplayer?.normal?.marketPrice
  if (usd != null) return new Intl.NumberFormat('en-US', { style: 'currency', currency: tcgplayer?.unit || 'USD' }).format(usd)
  return 'Price unavailable'
}

type Props = { card: CardBrief; total: number; variant: DetailedCardVariant; owned: boolean; details?: CardDetails; onToggle: () => void }

export function DetailedCardRow({ card, total, variant, owned, details: suppliedDetails, onToggle }: Props) {
  const rowRef = useRef<HTMLButtonElement>(null)
  const [details, setDetails] = useState<CardDetails | undefined>(() => suppliedDetails ?? cache.get(card.id))
  const [loadingPrice, setLoadingPrice] = useState(false)
  useEffect(() => {
    if (!rowRef.current || suppliedDetails || details || loadingPrice) return
    const load = () => { setLoadingPrice(true); void catalog.getCard(card.id).then(value => { cache.set(card.id, value); setDetails(value) }).catch(() => undefined).finally(() => setLoadingPrice(false)) }
    if (!('IntersectionObserver' in window)) { load(); return }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load() } }, { rootMargin: '300px' })
    observer.observe(rowRef.current)
    return () => observer.disconnect()
  }, [card.id, details, loadingPrice, suppliedDetails])
  const isReverse = variant.type === 'reverse'
  const holoPattern = cardHoloPattern(card, suppliedDetails ?? details, variant)
  return (
  <div data-card-key={`${card.id}:${variant.variantId ?? cardVariantLabel(variant)}`} className={`detail-card-row ${owned ? 'is-owned' : 'is-needed'} ${isReverse ? 'is-reverse-holo' : ''}`}>
    <button ref={rowRef} className="detail-card-main" onClick={onToggle} aria-pressed={owned}>
      <span className="detail-check" aria-hidden="true">{owned ? '✓' : ''}</span>
      <img src={card.image ? `${card.image}/low.png` : ''} alt="" loading="lazy"/>
      {holoPattern && <ReverseHoloShine pattern={holoPattern}/>}
      <span className="detail-primary">
        <strong>{card.name}</strong>
        <span className="detail-rarity">
          {isReverse
            ? <span className="rarity-symbol reverse-holo" title="Reverse Holo" aria-label="Reverse Holo">✦</span>
            : <RaritySymbol rarity={details?.rarity} />}
          <small>{details?.rarity ?? 'Unknown rarity'}</small>
        </span>
        <small className="detail-variant-label">{cardVariantLabel(variant)}</small>
      </span>
      <span className="detail-number"><small>CARD NUMBER</small><strong>{formatCardNumber(card.localId, total)}</strong></span>
      <span className="detail-price"><small>MARKET PRICE</small><strong>{loadingPrice ? 'Loading…' : priceLabel(details, variant)}</strong></span>
    </button>
  </div>
  )
}
