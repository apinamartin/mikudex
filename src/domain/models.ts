export type CardBrief = { id: string; localId: string; name: string; image?: string }
type MarketPrice = { marketPrice?: number | null }
type CardPricing = {
  cardmarket?: { avg?: number | null; 'avg-holo'?: number | null; unit?: string }
  tcgplayer?: {
    unit?: string
    normal?: MarketPrice
    holofoil?: MarketPrice
    'reverse-holofoil'?: MarketPrice
  }
}
export type DetailedCardVariant = {
  type: 'normal' | 'holo' | 'reverse'
  subtype?: string
  size?: 'standard' | 'jumbo'
  stamp?: string[]
  foil?: string
  variantId?: string
  pricing?: CardPricing
}
export type CardDetails = CardBrief & {
  rarity?: string
  types?: string[]
  category?: string
  variants?: { normal?: boolean; reverse?: boolean; holo?: boolean; firstEdition?: boolean }
  variants_detailed?: DetailedCardVariant[]
  pricing?: CardPricing
}
export type CardSet = { id: string; name: string; logo?: string; symbol?: string; releaseDate?: string; cardCount: { total: number; official?: number; reverse?: number }; cards?: CardBrief[] }
export type EraBrief = { id: string; name: string; logo?: string; sets?: CardSet[] }
export type Ownership = Record<string, number>
export type CardFilter = 'all' | 'owned' | 'need'

export interface CatalogPort {
  getEras(): Promise<EraBrief[]>
  getEra(id: string): Promise<EraBrief>
  getSet(id: string): Promise<CardSet>
  getCard(id: string): Promise<CardDetails>
}
export interface OwnershipPort {
  load(): Ownership
  save(ownership: Ownership): void
}
export interface ExportPort {
  exportSet(set: CardSet, ownership: Ownership, filter: CardFilter, details?: Record<string, CardDetails>, showReverseHolos?: boolean): void
}
