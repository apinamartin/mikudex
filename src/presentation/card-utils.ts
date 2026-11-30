import type { CardBrief, CardDetails, DetailedCardVariant } from '../domain/models'

export function reverseKey(cardId: string): string {
  return `${cardId}::reverse`
}

export function cardVariants(details?: CardDetails): DetailedCardVariant[] {
  const variants: DetailedCardVariant[] = details?.variants_detailed?.length
    ? details.variants_detailed
    : [
    { type: 'normal' },
    ...(details?.variants?.holo ? [{ type: 'holo' as const }] : []),
    ...(details?.variants?.reverse ? [{ type: 'reverse' as const }] : []),
  ]
  const order: Record<DetailedCardVariant['type'], number> = { normal: 0, holo: 1, reverse: 2 }
  return variants
    .map((variant, index) => ({ variant, index }))
    .sort((left, right) => order[left.variant.type] - order[right.variant.type] || left.index - right.index)
    .map(({ variant }) => variant)
}

export function cardVariantOwnershipKey(cardId: string, variant: DetailedCardVariant): string {
  const plain = !variant.subtype
    && (!variant.size || variant.size === 'standard')
    && !variant.stamp?.length
    && !variant.foil
  if (plain && variant.type === 'normal') return cardId
  if (plain && variant.type === 'reverse') return reverseKey(cardId)
  const identity = variant.variantId ?? [
    variant.type,
    variant.subtype ?? '',
    variant.size ?? '',
    variant.stamp?.slice().sort().join(',') ?? '',
    variant.foil ?? '',
  ].join(':')
  return `${cardId}::variant:${identity}`
}

function titleCase(value: string): string {
  return value.split(/[-_ ]+/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join(' ')
}

export function cardVariantLabel(variant: DetailedCardVariant): string {
  const type = variant.type === 'normal' ? 'Normal' : variant.type === 'holo' ? 'Holo' : 'Reverse Holo'
  const foilLabels: Record<string, string> = {
    pokeball: 'Poké Ball',
    greatball: 'Great Ball',
    ultraball: 'Ultra Ball',
    masterball: 'Master Ball',
    'player-reward': 'Player Reward',
    'professor-program': 'Professor Program',
  }
  const descriptors = [
    variant.foil ? foilLabels[variant.foil] ?? titleCase(variant.foil) : '',
    variant.subtype ? titleCase(variant.subtype) : '',
    ...(variant.stamp ?? []).map(titleCase),
    variant.size === 'jumbo' ? 'Jumbo' : '',
  ].filter(Boolean)
  return [type, ...descriptors].join(' · ')
}

export type EnergyType = 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'dragon' | 'fairy' | 'colorless'
export type HoloPattern = 'standard' | 'pokeball' | 'masterball' | 'team-rocket' | `energy-${EnergyType}`

function cardEnergyType(card: CardBrief, details?: CardDetails): EnergyType | undefined {
  const types = [...(details?.types ?? [])]
  if (details?.category?.toLowerCase() === 'energy') types.push(card.name)
  const energyTypes: EnergyType[] = ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'darkness', 'metal', 'dragon', 'fairy', 'colorless']
  return types
    .map(value => energyTypes.find(type => value.toLowerCase().includes(type)))
    .find((type): type is EnergyType => type !== undefined)
}

export function cardHoloPattern(card: CardBrief, details: CardDetails | undefined, variant: DetailedCardVariant): HoloPattern | null {
  if (/(?:^|\s)ex$/i.test(card.name)) return null
  if (variant.type !== 'reverse') return null
  if (variant.foil === 'masterball') return 'masterball'
  if (variant.foil?.includes('ball')) return 'pokeball'
  if (variant.foil === 'energy') {
    const type = cardEnergyType(card, details)
    if (type) return `energy-${type}`
  }
  if (/team rocket|rocket['’]s/i.test(card.name) || variant.stamp?.some(stamp => /team.?rocket/i.test(stamp))) return 'team-rocket'
  return 'standard'
}

/** Coarse rarity family used both by the on-screen symbol and by the Excel export. */
export function rarityKind(rarity?: string): string {
  const value = rarity?.toLowerCase() ?? ''
  if (value.includes('ace spec')) return 'ace-spec'
  if (value.includes('hyper')) return 'hyper'
  if (value.includes('special illustration') || value.includes('secret')) return 'secret-art'
  if (value.includes('illustration')) return 'illustration'
  if (value.includes('ultra')) return 'ultra'
  if (value.includes('double') || value.includes('ex')) return 'double'
  if (value.includes('uncommon')) return 'uncommon'
  if (value.includes('common')) return 'common'
  return 'rare'
}

/** Star count of the printed symbol, shared by the on-screen badge and the Excel export. */
export function rarityStars(kind: string): number {
  if (kind === 'hyper') return 3
  if (kind === 'double' || kind === 'ultra' || kind === 'secret-art') return 2
  return 1
}

export type RarityPrint = { symbol: string; color: string; outline: boolean }

/**
 * Rarity symbol as it should be printed in the spreadsheet: the regular rarities use black ink,
 * exactly like the symbol stamped on the card, while the special rarities keep the colours designed
 * for the on-screen badge and are outlined in black so they stay readable on a white sheet.
 */
export function rarityPrint(rarity?: string): RarityPrint {
  if (!rarity) return { symbol: '—', color: '#6b6b70', outline: false }

  const kind = rarityKind(rarity)
  if (kind === 'common') return { symbol: '●', color: '#000000', outline: false }
  if (kind === 'uncommon') return { symbol: '◆', color: '#000000', outline: false }
  if (kind === 'rare') return { symbol: '★', color: '#000000', outline: false }

  const colors: Record<string, string> = {
    'ace-spec': '#f05bba',
    'illustration': '#f2ca63',
    'secret-art': '#f2ca63',
    'hyper': '#f2ca63',
    'ultra': '#d9dce5',
    'double': '#ffffff',
  }
  return { symbol: '★'.repeat(rarityStars(kind)), color: colors[kind] ?? '#d9dce5', outline: true }
}

export function formatCardNumber(localId: string, total: number): string {
  const number = /^\d+$/.test(localId) ? localId.padStart(3, '0') : localId
  return `${number}/${total}`
}

export function slugify(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}
