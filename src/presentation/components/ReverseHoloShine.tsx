import { useId } from 'react'
import type { HoloPattern } from '../card-utils'

type Props = { pattern: HoloPattern }

function TypeIcon({ type }: { type: string }) {
  if (type === 'team-rocket') return <text x="4" y="27" fill="#e32636" stroke="#4b0710" strokeWidth=".7" fontFamily="Arial, sans-serif" fontSize="29" fontWeight="900">R</text>
  if (type === 'grass') return <><path d="M5 25C5 12 16 5 27 5c0 12-7 22-20 20C13 20 18 15 24 11"/><path d="M7 25l9-10"/></>
  if (type === 'fire') return <path d="M16 3C18 10 10 12 13 18c-2-2-3-4-3-7C5 16 5 21 8 25c4 5 13 4 16 0 4-6-1-12-5-17 0 5-1 7-3 9 1-5 1-9 0-14z"/>
  if (type === 'water') return <path d="M16 3C13 9 7 15 7 20a9 9 0 0 0 18 0c0-5-6-11-9-17zm0 22a5 5 0 0 1-5-5"/>
  if (type === 'lightning') return <path d="M18 2L7 18h8l-1 12 11-17h-8z"/>
  if (type === 'psychic') return <><path d="M3 16s5-9 13-9 13 9 13 9-5 9-13 9S3 16 3 16z"/><circle cx="16" cy="16" r="5"/><circle cx="16" cy="16" r="1.5"/></>
  if (type === 'fighting') return <path d="M8 15V9a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v3a2 2 0 0 1 4 1v6c0 5-4 8-9 8h-2c-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-3l2 2z"/>
  if (type === 'darkness') return <path d="M5 7c2 10 6 17 11 20 5-3 9-10 11-20-4 4-8 6-11 6S9 11 5 7z"/>
  if (type === 'metal') return <><path d="M12 5h8l6 6v8l-6 6h-8l-6-6v-8z"/><path d="M16 9v8m-3 0h6m-7 5h8"/></>
  if (type === 'dragon') return <path d="M5 8l7 2 4-5 2 6 8 2-5 3 2 8-6-4-6 4 1-7-6-4 7-1zM18 13l3 1"/>
  if (type === 'fairy') return <><path d="M15 15C10 6 4 7 5 14c0 3 4 5 10 3-6 2-8 7-4 9 3 2 6-2 5-9 1 7 4 11 7 9 4-2 2-7-4-9 6 2 10 0 10-3 1-7-5-8-10 1z"/><path d="M15 14l-2-6m4 6 2-6"/></>
  if (type === 'colorless') return <><path d="M16 2L29 25H3z"/><path d="M16 30L3 7h26z"/></>
  return null
}

export function ReverseHoloShine({ pattern }: Props) {
  const patternId = useId().replaceAll(':', '')
  const energyType = pattern.startsWith('energy-') ? pattern.slice('energy-'.length) : null
  return (
    <svg className={`reverse-holo-shine holo-pattern-${pattern}`} viewBox="0 0 100 140" aria-hidden="true" focusable="false">
      {pattern === 'standard' && <>
        <path d="M19 13l2.1 6.9L28 22l-6.9 2.1L19 31l-2.1-6.9L10 22l6.9-2.1z"/>
        <path d="M74 18l2.8 9.2L86 30l-9.2 2.8-2.8 9.2-2.8-9.2L62 30l9.2-2.8z"/>
        <path d="M49 49l2.4 7.6L59 59l-7.6 2.4L49 69l-2.4-7.6L39 59l7.6-2.4z"/>
        <path d="M20 87l3 9.8 9.8 3-9.8 3-3 9.8-3-9.8-9.8-3 9.8-3z"/>
        <path d="M76 95l2.1 6.9L85 104l-6.9 2.1-2.1 6.9-2.1-6.9L67 104l6.9-2.1z"/>
        <circle cx="34" cy="37" r="1.8"/><circle cx="88" cy="63" r="1.6"/><circle cx="39" cy="119" r="1.7"/><circle cx="12" cy="56" r="1.3"/>
      </>}
      {pattern === 'pokeball' && <>
        <g transform="translate(22 28)"><circle r="14"/><path d="M-13 0h26a13 13 0 0 0-26 0z"/><path d="M-14 0h28" fill="none" stroke="currentColor" strokeWidth="3"/><circle r="4"/></g>
        <g transform="translate(72 68)"><circle r="18"/><path d="M-17 0h34a17 17 0 0 0-34 0z"/><path d="M-18 0h36" fill="none" stroke="currentColor" strokeWidth="3"/><circle r="5"/></g>
        <g transform="translate(25 116)"><circle r="12"/><path d="M-11 0h22a11 11 0 0 0-22 0z"/><path d="M-12 0h24" fill="none" stroke="currentColor" strokeWidth="2.5"/><circle r="3.5"/></g>
      </>}
      {pattern === 'masterball' && <>
        <g transform="translate(24 32)"><circle r="15"/><path d="M-14 0h28a14 14 0 0 0-28 0z"/><path d="M-15 0h30" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M-8-10l-6-5M8-10l6-5" fill="none" stroke="currentColor" strokeWidth="3"/><circle r="4"/></g>
        <g transform="translate(73 76)"><circle r="19"/><path d="M-18 0h36a18 18 0 0 0-36 0z"/><path d="M-19 0h38" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M-10-13l-7-6M10-13l7-6" fill="none" stroke="currentColor" strokeWidth="3"/><circle r="5"/></g>
        <g transform="translate(27 122)"><circle r="10"/><path d="M-9 0h18a9 9 0 0 0-18 0z"/><path d="M-10 0h20" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M-6-7l-4-4M6-7l4-4" fill="none" stroke="currentColor" strokeWidth="2"/><circle r="3"/></g>
      </>}
      {energyType && <>
        <defs>
          <filter id={`${patternId}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.1"/>
          </filter>
        </defs>
        <g fill="currentColor" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${patternId}-glow)`} opacity=".42">
          <TypeIconSet type={energyType}/>
        </g>
        <g fill="currentColor" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <TypeIconSet type={energyType}/>
        </g>
      </>}
      {pattern === 'team-rocket' && <>
        <g className="team-rocket-mark" fill="currentColor" stroke="currentColor" strokeWidth=".4">
          <TypeIconSet type="team-rocket"/>
        </g>
      </>}
    </svg>
  )
}

const scatteredIconPositions = [
  { x: 4, y: 1, scale: .54, rotate: -13 },
  { x: 55, y: 12, scale: .47, rotate: 9 },
  { x: 26, y: 31, scale: .59, rotate: 16 },
  { x: 73, y: 45, scale: .43, rotate: -8 },
  { x: 6, y: 68, scale: .49, rotate: 11 },
  { x: 46, y: 77, scale: .57, rotate: -17 },
  { x: 22, y: 104, scale: .45, rotate: 7 },
  { x: 70, y: 116, scale: .55, rotate: -10 },
]

function TypeIconSet({ type }: { type: string }) {
  return <>{scatteredIconPositions.map(({ x, y, scale, rotate }, index) => (
    <g key={index} transform={`translate(${x} ${y}) rotate(${rotate} 16 16) scale(${scale})`}>
      <TypeIcon type={type}/>
    </g>
  ))}</>
}
