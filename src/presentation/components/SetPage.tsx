import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { CardBrief, CardDetails, CardFilter, CardSet, Ownership } from '../../domain/models'
import { filterCards } from '../../application/collection'
import { recordSetTotals, setTotalCount } from '../../application/setTotals'
import { TcgdexCatalog } from '../../adapters/tcgdex/TcgdexCatalog'
import { ExcelXmlExporter } from '../../adapters/export/ExcelXmlExporter'
import { cardVariantOwnershipKey, cardVariants, rarityKind } from '../card-utils'
import { BinderPage } from './BinderPage'
import type { BinderPageSize } from './BinderPage'
import { DetailedCardRow } from './DetailedCardRow'
import { GridCard } from './GridCard'
import { Logo } from './Logo'
import { RarityBreakdown } from './RarityBreakdown'
import { RaritySymbol } from './RaritySymbol'

const catalog = new TcgdexCatalog()
const exporter = new ExcelXmlExporter()
const cardDetailsCache = new Map<string, CardDetails>()
const filters: { id: CardFilter; label: string }[] = [
  { id: 'all', label: 'All cards' },
  { id: 'owned', label: 'Owned' },
  { id: 'need', label: 'Needed' },
]

type DisplayCard = { card: CardBrief; variant: NonNullable<CardDetails['variants_detailed']>[number] }
type RarityOption = { id: string; label: string; count: number; reverse: boolean; unknown: boolean }

const REVERSE_HOLO_RARITY = 'Reverse Holo'
const UNKNOWN_RARITY = 'Missing card details'
const RARITY_ORDER: Record<string, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  double: 3,
  'ace-spec': 4,
  illustration: 5,
  ultra: 6,
  'secret-art': 7,
  hyper: 8,
}

type CardLayout = 'grid' | 'details' | 'binder'

function readLayout(saved: string | null): CardLayout {
  return saved === 'details' || saved === 'binder' ? saved : 'grid'
}

function readPageSize(saved: string | null): BinderPageSize {
  const size = Number(saved)
  // 16 was an earlier 4 x 4 page; it maps onto today's 3 x 4 page.
  return size === 12 || size === 16 ? 12 : 9
}

type GridColumnProfile = 'compact' | 'mobile' | 'tablet' | 'desktop'

function gridColumnProfile(width: number): GridColumnProfile {
  if (width <= 420) return 'compact'
  if (width <= 600) return 'mobile'
  if (width <= 1000) return 'tablet'
  return 'desktop'
}

function defaultGridColumns(profile: GridColumnProfile): number {
  if (profile === 'compact') return 3
  if (profile === 'mobile') return 4
  if (profile === 'tablet') return 6
  return 8
}

function maxGridColumns(profile: GridColumnProfile): number {
  if (profile === 'compact') return 3
  if (profile === 'mobile') return 4
  if (profile === 'tablet') return 6
  return 8
}

function readGridColumns(width: number): number {
  const profile = gridColumnProfile(width)
  const key = `mikudex.grid-columns.${profile}`
  const saved = localStorage.getItem(key) ?? (profile === 'desktop' ? localStorage.getItem('mikudex.grid-columns') : null)
  const columns = Number(saved)
  return Number.isInteger(columns) && columns >= 2
    ? Math.min(columns, maxGridColumns(profile))
    : defaultGridColumns(profile)
}

type Props = {
  cardSet: CardSet
  ownership: Ownership
  onToggleOwnership: (id: string) => void
  onSetOwnership: (ids: string[], owned: boolean) => void
}

async function loadSetDetails(cards: CardBrief[]): Promise<Record<string, CardDetails>> {
  const cacheKey = `mikudex.set-details.v2.${cards[0].id.split('-')[0]}`
  const stored = localStorage.getItem(cacheKey)

  if (stored) {
    try {
      const details = JSON.parse(stored) as CardDetails[]
      if (details.length === cards.length) return Object.fromEntries(details.map(card => [card.id, card]))
    } catch {
      // Refresh an invalid cache from TCGdex.
    }
  }

  const results: CardDetails[] = []
  const queue = [...cards]

  async function worker() {
    while (queue.length) {
      const card = queue.shift()
      if (!card) return

      const detail = cardDetailsCache.get(card.id) ?? await catalog.getCard(card.id)
      cardDetailsCache.set(card.id, detail)
      results.push(detail)
    }
  }

  await Promise.all(Array.from({ length: Math.min(6, cards.length) }, () => worker()))
  localStorage.setItem(cacheKey, JSON.stringify(results))
  return Object.fromEntries(results.map(card => [card.id, card]))
}

export function SetPage({ cardSet, ownership, onToggleOwnership, onSetOwnership }: Props) {
  const cardContainerRef = useRef<HTMLDivElement>(null)
  const filterPositionsRef = useRef<Map<string, DOMRect> | null>(null)
  const bulkOwnershipMenuRef = useRef<HTMLDetailsElement>(null)
  const cardFilterMenuRef = useRef<HTMLDetailsElement>(null)
  const rarityFilterMenuRef = useRef<HTMLDetailsElement>(null)
  const [filter, setFilter] = useState<CardFilter>('all')
  const [showReverseHolos, setShowReverseHolos] = useState(() => localStorage.getItem('mikudex.show-reverse-holos') !== 'false')
  const [details, setDetails] = useState<Record<string, CardDetails>>({})
  const [columnProfile, setColumnProfile] = useState(() => gridColumnProfile(window.innerWidth))
  const [columns, setColumns] = useState(() => readGridColumns(window.innerWidth))
  const [layout, setLayout] = useState<CardLayout>(() => readLayout(localStorage.getItem('mikudex.card-layout')))
  const [rarityFilter, setRarityFilter] = useState<string | null>(null)
  const [pageSize, setPageSize] = useState<BinderPageSize>(() => readPageSize(localStorage.getItem('mikudex.binder-page-size')))
  const [page, setPage] = useState(0)
  const [loadingDetails, setLoadingDetails] = useState(() => Boolean(cardSet.cards?.length))
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    localStorage.setItem(`mikudex.grid-columns.${columnProfile}`, String(columns))
  }, [columnProfile, columns])

  useEffect(() => {
    const syncGridColumns = () => {
      const profile = gridColumnProfile(window.innerWidth)
      setColumnProfile(profile)
      setColumns(readGridColumns(window.innerWidth))
    }

    window.addEventListener('resize', syncGridColumns)
    return () => window.removeEventListener('resize', syncGridColumns)
  }, [])

  useEffect(() => {
    localStorage.setItem('mikudex.card-layout', layout)
  }, [layout])

  useEffect(() => {
    localStorage.setItem('mikudex.binder-page-size', String(pageSize))
  }, [pageSize])

  useEffect(() => {
    localStorage.setItem('mikudex.show-reverse-holos', String(showReverseHolos))
  }, [showReverseHolos])

  useEffect(() => {
    const cards = cardSet.cards ?? []
    if (!cards.length) return

    let current = true
    void loadSetDetails(cards)
      .then(nextDetails => {
        if (!current) return
        setDetails(nextDetails)
        // Card-level variant data keeps the home-page checklist size in sync with this set.
        if (Object.keys(nextDetails).length === cards.length) {
          const variants = Object.values(nextDetails).flatMap(card => cardVariants(card))
          const reverse = variants.filter(variant => variant.type === 'reverse').length
          recordSetTotals(cardSet.id, {
            total: cards.length,
            reverse,
            extraVariants: Math.max(0, variants.length - cards.length - reverse),
          })
        }
      })
      .catch(() => {
        if (current) setError('Some card variant information could not be loaded.')
      })
      .finally(() => {
        if (current) setLoadingDetails(false)
      })

    return () => {
      current = false
    }
  }, [cardSet.id, cardSet.cards])

  // The binder shows the full print checklist; only reverse holo prints can be hidden.
  const withReverseHolos = showReverseHolos

  const displayCards = useMemo<DisplayCard[]>(() => {
    const cards = filterCards(cardSet.cards ?? [], ownership, 'all')
    return cards.flatMap(card => cardVariants(details[card.id])
      .filter(variant => withReverseHolos || variant.type !== 'reverse')
      .map(variant => ({ card, variant })))
  }, [cardSet.cards, details, ownership, withReverseHolos])

  const rarityOptions = useMemo<RarityOption[]>(() => {
    const grouped = new Map<string, RarityOption>()
    displayCards.forEach(entry => {
      const reverse = entry.variant.type === 'reverse'
      const label = reverse ? REVERSE_HOLO_RARITY : details[entry.card.id]?.rarity ?? UNKNOWN_RARITY
      const id = label
      const option = grouped.get(id) ?? {
        id,
        label,
        count: 0,
        reverse,
        unknown: label === UNKNOWN_RARITY,
      }
      option.count += 1
      grouped.set(id, option)
    })
    return [...grouped.values()].sort((left, right) => {
      if (left.reverse) return right.reverse ? 0 : 1
      if (right.reverse) return -1
      if (left.unknown) return right.unknown ? 0 : 1
      if (right.unknown) return -1
      return (RARITY_ORDER[rarityKind(left.label)] ?? 500) - (RARITY_ORDER[rarityKind(right.label)] ?? 500)
        || left.label.localeCompare(right.label)
    })
  }, [displayCards, details])

  const setOwnershipKeys = useMemo(() => (cardSet.cards ?? []).flatMap(card =>
    cardVariants(details[card.id]).map(variant => cardVariantOwnershipKey(card.id, variant))), [cardSet.cards, details])

  const visibleCards = useMemo(() => {
    const term = search.trim().toLowerCase()
    return displayCards.filter(({ card, variant }) => {
      const owned = (ownership[cardVariantOwnershipKey(card.id, variant)] ?? 0) > 0
      const matchesFilter = filter === 'all' || (filter === 'owned' ? owned : !owned)
      const rarity = variant.type === 'reverse' ? REVERSE_HOLO_RARITY : details[card.id]?.rarity ?? UNKNOWN_RARITY
      const matchesRarity = rarityFilter === null || rarity === rarityFilter
      const matchesSearch = !term || card.name.toLowerCase().includes(term) || card.localId.toLowerCase().includes(term)
      return matchesFilter && matchesRarity && matchesSearch
    })
  }, [displayCards, details, filter, ownership, rarityFilter, search])

  // Binder pages walk the whole checklist, so only the search box narrows it down.
  const binderCards = useMemo(() => {
    const term = search.trim().toLowerCase()
    return displayCards.filter(({ card }) => !term || card.name.toLowerCase().includes(term) || card.localId.toLowerCase().includes(term))
  }, [displayCards, search])

  const pageCount = Math.max(1, Math.ceil(binderCards.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const pageCards = binderCards.slice(currentPage * pageSize, currentPage * pageSize + pageSize)
  const noCardsToShow = layout === 'binder' ? binderCards.length === 0 : visibleCards.length === 0

  const ownedCount = displayCards.filter(({ card, variant }) => (ownership[cardVariantOwnershipKey(card.id, variant)] ?? 0) > 0).length
  // Until the variants arrive, the synced counters already know the real size of the checklist.
  const totalCount = loadingDetails ? setTotalCount(cardSet) : displayCards.length
  const neededCount = totalCount - ownedCount
  const selectedFilterCount = filter === 'all' ? totalCount : filter === 'owned' ? ownedCount : neededCount
  const selectedRarity = rarityFilter === null ? undefined : rarityOptions.find(option => option.id === rarityFilter)
  const columnRangeProgress = (columns - 2) / (maxGridColumns(columnProfile) - 2) * 100
  const progress = {
    owned: ownedCount,
    total: totalCount,
    percent: totalCount ? Math.min(100, Math.round(ownedCount / totalCount * 100)) : 0,
  }

  useLayoutEffect(() => {
    const previousPositions = filterPositionsRef.current
    const container = cardContainerRef.current
    filterPositionsRef.current = null
    if (!previousPositions || !container) return

    container.querySelectorAll<HTMLElement>('[data-card-key]').forEach(element => {
      const oldPosition = previousPositions.get(element.dataset.cardKey ?? '')

      if (!oldPosition) {
        element.animate(
          [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 180, easing: 'ease-out' },
        )
        return
      }

      const currentPosition = element.getBoundingClientRect()
      const x = oldPosition.left - currentPosition.left
      const y = oldPosition.top - currentPosition.top
      if (x || y) {
        element.animate(
          [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 260, easing: 'cubic-bezier(.2,.75,.25,1)' },
        )
      }
    })
  }, [filter])

  function changeFilter(nextFilter: CardFilter) {
    if (cardFilterMenuRef.current) cardFilterMenuRef.current.open = false
    if (nextFilter === filter) return

    const container = cardContainerRef.current
    filterPositionsRef.current = container
      ? new Map([...container.querySelectorAll<HTMLElement>('[data-card-key]')].map(element => [element.dataset.cardKey ?? '', element.getBoundingClientRect()]))
      : null
    setFilter(nextFilter)
  }

  function changeRarityFilter(nextRarity: string | null) {
    if (rarityFilterMenuRef.current) rarityFilterMenuRef.current.open = false
    setRarityFilter(nextRarity)
  }

  function changeLayout(nextLayout: CardLayout) {
    if (nextLayout === layout) return
    // The binder is a full-checklist view: the owned / needed narrowing never carries over into it.
    if (nextLayout === 'binder') {
      setFilter('all')
      setRarityFilter(null)
    }
    setLayout(nextLayout)
  }

  function changePageSize(nextSize: BinderPageSize) {
    if (nextSize === pageSize) return
    setPageSize(nextSize)
    setPage(0)
  }

  const goToPage = useCallback((nextPage: number) => {
    setPage(Math.max(0, Math.min(nextPage, pageCount - 1)))
  }, [pageCount])

  function isOwned(displayCard: DisplayCard): boolean {
    return (ownership[cardVariantOwnershipKey(displayCard.card.id, displayCard.variant)] ?? 0) > 0
  }

  function setAllOwnership(owned: boolean) {
    onSetOwnership(setOwnershipKeys, owned)
    if (bulkOwnershipMenuRef.current) bulkOwnershipMenuRef.current.open = false
  }

  return (
    <section className="set-page">
      <div className="set-sticky-header" role="region" aria-label={`${cardSet.name} collection controls`}>
        <a className="back-link" href="/">
          <span className="material-symbols-outlined back-link-icon" aria-hidden="true">arrow_back</span>
          <span>All collections</span>
        </a>

        <div className="set-heading">
          <div className="set-title-group">
            <Logo src={cardSet.logo} fallbackSrc={cardSet.symbol} alt={`${cardSet.name} logo`} className="set-title-logo" />
            <div>
              <div className="kicker">{cardSet.releaseDate ?? 'POKÉMON TCG SET'}</div>
              <h1>{cardSet.name}</h1>
              <p>
                {progress.owned} / {progress.total} card prints
                <span className="set-percent" title={`${progress.owned} of ${progress.total} card prints owned`}>{progress.percent}%</span>
              </p>
            </div>
          </div>

          <div className="set-header-actions">
            <details className="bulk-ownership-menu" ref={bulkOwnershipMenuRef}>
              <summary aria-label="Bulk ownership actions">
                <span className="material-symbols-outlined bulk-ownership-icon" aria-hidden="true">cards</span>
                <span>Mark all</span>
                <span className="filters-toggle-arrow" aria-hidden="true" />
              </summary>
              <div className="bulk-ownership-menu-list">
                <button type="button" onClick={() => setAllOwnership(true)} disabled={loadingDetails || setOwnershipKeys.length === 0}>
                  Mark all owned
                </button>
                <button type="button" onClick={() => setAllOwnership(false)} disabled={loadingDetails || setOwnershipKeys.length === 0}>
                  Mark all needed
                </button>
              </div>
            </details>
            <button className="export-button" onClick={() => exporter.exportSet(cardSet, ownership, filter, details, showReverseHolos)} title={`Export ${filter} cards to Excel`}>
              <span className="material-symbols-outlined export-icon" aria-hidden="true">download_2</span> Export Excel <small className="export-filter-badge">{filter === 'all' ? 'All' : filter === 'owned' ? 'Owned' : 'Needed'}</small>
            </button>
          </div>
        </div>

        <div className="collection-summary">
          <RarityBreakdown cards={displayCards} details={details} isOwned={isOwned} />
          <div className="progress-track" role="progressbar" aria-label="Collection progress" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${progress.percent}%` }} />
          </div>
        </div>

        <div className="collection-controls">
          <div className="view-settings">
            <div className="filter-search-group">
              <details className={`card-filter-menu${layout === 'binder' ? ' is-disabled' : ''}`} ref={cardFilterMenuRef}>
                <summary
                  aria-label={`Card filter: ${filters.find(option => option.id === filter)?.label ?? 'All cards'}`}
                  aria-disabled={layout === 'binder'}
                  title={layout === 'binder' ? 'Binder always shows all cards' : undefined}
                  onClick={event => { if (layout === 'binder') event.preventDefault() }}
                >
                  <span className="material-symbols-outlined card-filter-icon" aria-hidden="true">playing_cards</span>
                  <span>{filters.find(option => option.id === filter)?.label ?? 'All cards'}</span>
                  <small className="card-filter-count">{selectedFilterCount}</small>
                  <span className="filters-toggle-arrow" aria-hidden="true" />
                </summary>
                <div className="card-filter-menu-list">
                  {filters.filter(option => option.id !== filter).map(option => (
                    <button key={option.id} type="button" onClick={() => changeFilter(option.id)}>
                      <span>{option.label}</span>
                      <small>
                        {option.id === 'all' ? totalCount : option.id === 'owned' ? ownedCount : neededCount}
                      </small>
                    </button>
                  ))}
                </div>
              </details>
              <span className="filter-search-divider" aria-hidden="true" />
              <label className="card-search">
                <span className="material-symbols-outlined search-icon" aria-hidden="true">search</span>
                <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by card name or number" aria-label="Search by card name or number" />
              </label>
              <details className={`rarity-filter-menu${layout === 'binder' ? ' is-disabled' : ''}`} ref={rarityFilterMenuRef}>
                <summary
                  aria-label={`Rarity filter: ${rarityFilter ?? 'All rarities'}`}
                  aria-disabled={layout === 'binder'}
                  title={layout === 'binder' ? 'Binder always shows all rarities' : undefined}
                  onClick={event => { if (layout === 'binder') event.preventDefault() }}
                >
                  {rarityFilter === null ? (
                    <span className="material-symbols-outlined rarity-filter-all-icon" aria-hidden="true">kid_star</span>
                  ) : (
                    <span className="rarity-filter-option-symbol" aria-hidden="true">
                      {selectedRarity?.reverse
                        ? <span className="rarity-symbol reverse-holo">✦</span>
                        : selectedRarity?.unknown
                          ? <span className="rarity-symbol unknown">—</span>
                          : <RaritySymbol rarity={rarityFilter} />}
                    </span>
                  )}
                  <span className="rarity-filter-label">{rarityFilter ?? 'All rarities'}</span>
                  <small className="card-filter-count">{rarityFilter === null ? totalCount : rarityOptions.find(option => option.id === rarityFilter)?.count ?? 0}</small>
                  <span className="filters-toggle-arrow" aria-hidden="true" />
                </summary>
                <div className="rarity-filter-menu-list">
                  {rarityFilter !== null && (
                    <button type="button" onClick={() => changeRarityFilter(null)}>
                      <span className="material-symbols-outlined rarity-filter-all-icon" aria-hidden="true">kid_star</span>
                      <span>All rarities</span>
                      <small>{totalCount}</small>
                    </button>
                  )}
                  {rarityOptions.filter(option => option.id !== rarityFilter).map(option => (
                    <button key={option.id} type="button" onClick={() => changeRarityFilter(option.id)}>
                      <span className="rarity-filter-option-symbol">
                        {option.reverse
                          ? <span className="rarity-symbol reverse-holo" title={REVERSE_HOLO_RARITY} aria-label={REVERSE_HOLO_RARITY}>✦</span>
                          : option.unknown
                            ? <span className="rarity-symbol unknown" title={UNKNOWN_RARITY} aria-label={UNKNOWN_RARITY}>—</span>
                            : <RaritySymbol rarity={option.label} />}
                      </span>
                      <span className="rarity-filter-option-label">{option.label}</span>
                      <small>{option.count}</small>
                    </button>
                  ))}
                </div>
              </details>
              <label className="reverse-holo-filter" title="Show reverse holo copies beside their normal card">
                <span className="tool-switch-label">Reverse holos</span>
                <input type="checkbox" checked={showReverseHolos} onChange={event => setShowReverseHolos(event.target.checked)} />
              </label>
            </div>

            <div className="view-settings-tools">
              {layout === 'binder' && (
                <div className="view-tools">
                  <label className={`tool-switch ${pageSize === 12 ? 'on' : ''}`} title="Off: 3 rows of 3 cards. On: 3 rows of 4 cards.">
                    <input type="checkbox" checked={pageSize === 12} onChange={event => changePageSize(event.target.checked ? 12 : 9)} />
                    <span className="tool-switch-track" aria-hidden="true"><i /></span>
                    <span className="tool-switch-label">Cards per page</span>
                    <output>{pageSize === 12 ? '3 × 4' : '3 × 3'}</output>
                  </label>
                </div>
              )}

              {layout === 'grid' && (
                <label className="density-control">
                  <span>Rows</span>
                  <input
                    type="range"
                    min="2"
                    max={maxGridColumns(columnProfile)}
                    step="1"
                    value={columns}
                    onChange={event => setColumns(Number(event.target.value))}
                    aria-label="Cards per row"
                    style={{ '--range-progress': `${columnRangeProgress}%` } as CSSProperties}
                  />
                  <output>{columns}</output>
                </label>
              )}

              <div className="layout-switch" aria-label="Card layout">
                <button className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')} aria-pressed={layout === 'grid'} title="Card grid"><span className="material-symbols-outlined layout-icon" aria-hidden="true">view_module</span> <span>Cards</span></button>
                <button className={layout === 'details' ? 'active' : ''} onClick={() => setLayout('details')} aria-pressed={layout === 'details'} title="Detailed rows"><span className="material-symbols-outlined layout-icon" aria-hidden="true">view_list</span> <span>Details</span></button>
                <button className={layout === 'binder' ? 'active' : ''} onClick={() => changeLayout('binder')} aria-pressed={layout === 'binder'} title="Card binder pages"><span className="material-symbols-outlined layout-icon" aria-hidden="true">book_ribbon</span> <span>Binder</span></button>
              </div>
            </div>
          </div>

          <div className="filter-panel">
            <div className="filter-panel-content" id="set-filter-controls">
              <div className="set-action-row">
                {error && <div className="error-banner">{error}</div>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {loadingDetails ? (
        <div className="loading-message"><span className="spinner" /> Loading card details and variants from TCGdex…</div>
      ) : !noCardsToShow ? (
        layout === 'binder' ? (
          <BinderPage
            key="binder"
            cards={binderCards}
            details={details}
            total={cardSet.cardCount?.total ?? cardSet.cards?.length ?? 0}
            pageSize={pageSize}
            page={currentPage}
            pageCount={pageCount}
            setName={cardSet.name}
            isOwned={isOwned}
            onToggle={entry => onToggleOwnership(cardVariantOwnershipKey(entry.card.id, entry.variant))}
            onPageChange={goToPage}
          />
        ) : layout === 'grid' ? (
          <div key="grid" className="cards-scroll card-view-enter">
            <div ref={cardContainerRef} className="cards-grid" style={{ '--card-columns': columns } as CSSProperties}>
              {visibleCards.map(displayCard => (
                <GridCard
                  key={cardVariantOwnershipKey(displayCard.card.id, displayCard.variant)}
                  card={displayCard.card}
                  total={cardSet.cardCount?.total ?? cardSet.cards?.length ?? 0}
                  variant={displayCard.variant}
                  details={details[displayCard.card.id]}
                  owned={isOwned(displayCard)}
                  onToggle={() => onToggleOwnership(cardVariantOwnershipKey(displayCard.card.id, displayCard.variant))}
                />
              ))}
            </div>
          </div>
        ) : (
          <div key="details" ref={cardContainerRef} className="detail-card-list card-view-enter">
            {visibleCards.map(displayCard => (
              <DetailedCardRow
                key={cardVariantOwnershipKey(displayCard.card.id, displayCard.variant)}
                card={displayCard.card}
                total={cardSet.cardCount?.total ?? cardSet.cards?.length ?? 0}
                variant={displayCard.variant}
                details={details[displayCard.card.id]}
                owned={isOwned(displayCard)}
                onToggle={() => onToggleOwnership(cardVariantOwnershipKey(displayCard.card.id, displayCard.variant))}
              />
            ))}
          </div>
        )
      ) : (
        <div className="empty-cards">
          <span>◇</span>
          <h2>{search ? 'No cards match that search' : filter === 'owned' ? 'No card prints collected yet' : 'You’ve collected every print!'}</h2>
          <p>{search ? 'Clear the search box to see the whole set again.' : filter === 'owned' ? 'Click or tap a card to mark it as owned.' : 'Try another filter to see the set.'}</p>
        </div>
      )}

      {!loadingDetails && !noCardsToShow && (
        <footer className="list-footer">
          {layout === 'binder'
            ? `Page ${currentPage + 1} of ${pageCount} - showing ${pageCards.length} of ${binderCards.length} card prints`
            : `Showing ${visibleCards.length} of ${displayCards.length} card prints`}
          <span>Changes save automatically on this device</span>
        </footer>
      )}
    </section>
  )
}
