// One-off development utility.
//
// TCGdex only exposes partial card counters on /series/:id, so the app cannot know how many
// collectible card variants a set holds without asking for every single card. This script walks the
// whole English catalog once and writes the exact numbers into src/adapters/tcgdex/generatedSetTotals.ts,
// which ships with the build so the home page renders final counts immediately.
//
//   npm run sync:totals            # refresh every set
//   npm run sync:totals -- --force # ignore the cached partial results and start from scratch
//
// The run is resumable: progress is stored in scripts/.set-totals.partial.json.

import { readFile, writeFile, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const API = 'https://api.tcgdex.net/v2/en'
const GRAPHQL = 'https://api.tcgdex.net/v2/graphql'
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const OUTPUT = join(ROOT, 'src', 'adapters', 'tcgdex', 'generatedSetTotals.ts')
const PARTIAL = join(ROOT, 'scripts', '.set-totals.partial.json')
const FORCE = process.argv.includes('--force')

async function getJSON(path, attempts = 6) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(`${API}${path}`)
      if (response.status === 429) {
        const wait = 1000 * 2 ** attempt
        console.warn(`  rate limited on ${path}, waiting ${wait}ms`)
        await new Promise(resolve => setTimeout(resolve, wait))
        continue
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.json()
    } catch (cause) {
      lastError = cause
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)))
    }
  }
  throw new Error(`${path}: ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

async function getGraphQL(query, attempts = 6) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(GRAPHQL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      })
      if (response.status === 429) {
        const wait = 1000 * 2 ** attempt
        console.warn(`  rate limited on GraphQL, waiting ${wait}ms`)
        await new Promise(resolve => setTimeout(resolve, wait))
        continue
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const payload = await response.json()
      if (payload.errors?.length) throw new Error(payload.errors.map(error => error.message).join('; '))
      return payload.data
    } catch (cause) {
      lastError = cause
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)))
    }
  }
  throw new Error(`GraphQL: ${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

async function countCardVariants(setId, cards) {
  const query = `{
    cards(filters: { id: ${JSON.stringify(`${setId}-`)} }) {
      id
      variants_detailed { type }
    }
  }`
  const result = await getGraphQL(query)
  const expectedIds = new Set(cards.map(card => card.id))
  const cardVariants = Array.isArray(result?.cards)
    ? result.cards.filter(card => expectedIds.has(card.id))
    : result?.cards
  if (!Array.isArray(cardVariants) || cardVariants.length !== cards.length) {
    throw new Error(`GraphQL returned ${cardVariants?.length ?? 0} cards; expected ${cards.length}`)
  }

  let reverse = 0
  let extraVariants = 0
  for (const card of cardVariants) {
    const variants = card.variants_detailed ?? []
    const reverseCount = variants.filter(variant => variant.type === 'reverse').length
    reverse += reverseCount
    extraVariants += Math.max(0, (variants.length || 1) - 1 - reverseCount)
  }

  return { reverse, extraVariants }
}

let writeQueue = Promise.resolve()
function savePartial(totals) {
  writeQueue = writeQueue.then(() => writeFile(PARTIAL, JSON.stringify(totals, null, 2)))
}

async function main() {
  let totals = {}
  if (!FORCE) {
    try {
      totals = JSON.parse(await readFile(PARTIAL, 'utf8'))
    } catch {
      totals = {}
    }
  }

  const series = await getJSON('/series')
  const sets = []
  for (const entry of series) {
    const detail = await getJSON(`/series/${entry.id}`)
    for (const set of detail.sets ?? []) sets.push({ ...set, series: entry.id })
  }
  console.log(`${series.length} series · ${sets.length} sets · ${Object.keys(totals).length} already resolved`)

  let done = 0
  for (const set of sets) {
    if (totals[set.id]) {
      done += 1
      continue
    }

    let metadata
    try {
      metadata = await getJSON(`/sets/${set.id}`)
    } catch (cause) {
      console.warn(`skip ${set.id}: ${cause.message}`)
      continue
    }

    const cards = metadata.cards ?? []
    let variantTotals
    try {
      variantTotals = await countCardVariants(set.id, cards)
    } catch (cause) {
      console.warn(`skip ${set.id}: ${cause.message}`)
      continue
    }

    const { reverse, extraVariants } = variantTotals
    totals[set.id] = { total: cards.length, reverse, extraVariants }
    done += 1
    console.log(`[${done}/${sets.length}] ${set.id.padEnd(8)} ${cards.length} cards + ${reverse} reverse + ${extraVariants} other variants`)
    savePartial(totals)
  }

  await writeQueue
  await writeFile(PARTIAL, JSON.stringify(totals, null, 2))

  const sorted = Object.fromEntries(Object.entries(totals).sort(([a], [b]) => a.localeCompare(b)))
  const body = Object.entries(sorted)
    .map(([id, entry]) => `  ${JSON.stringify(id)}: { total: ${entry.total}, reverse: ${entry.reverse}, extraVariants: ${entry.extraVariants ?? 0} },`)
    .join('\n')

  const source = `// Generated by scripts/sync-set-totals.mjs — do not edit by hand.
// Exact checklist counters per set, straight from TCGdex card variants.

export type SetTotals = { total: number; reverse: number; extraVariants: number }

export const generatedSetTotals: Record<string, SetTotals> = {
${body}
}
`

  const temporary = `${OUTPUT}.tmp`
  await writeFile(temporary, source)
  await rename(temporary, OUTPUT)
  console.log(`wrote ${Object.keys(sorted).length} sets to ${OUTPUT}`)
}

main().catch(cause => {
  console.error(cause)
  process.exitCode = 1
})
