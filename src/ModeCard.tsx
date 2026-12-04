import { asset } from './lib/asset'
import { t } from './lib/i18n'
import type { ReactNode } from 'react'
import type { MatchImage } from './types'

/** Photo card on the home screen: a big one for Daily, small tiles for the other modes. */
export default function ModeCard({
  title,
  subtitle,
  image,
  delay,
  onClick,
  badge,
  collage,
  cover,
  art,
  hero,
  glow,
  cta,
}: {
  title: string
  subtitle: string
  image?: MatchImage
  delay: number
  onClick: () => void
  badge?: string
  /** Several portraits side by side instead of one photo. */
  collage?: { file: string; author: string; license: string }[]
  /** A picture drawn in code (no photo credit). */
  cover?: string
  /** A drawn illustration used when there is no photo (see Trophies.tsx). */
  art?: ReactNode
  /** The dominant card: Daily. */
  hero?: boolean
  /** Call to action shown on the hero card. */
  cta?: string
  /** The gold edge: the one card to look at first (Career). Other hero cards get a plain border. */
  glow?: boolean
}) {
  const credit = image
    ? `${t('Photo: {author}', { author: image.author })} · ${image.license}`
    : collage
      ? `${t('Photos: {authors}', { authors: [...new Set(collage.map((c) => c.author))].join(', ') })} · CC BY-SA`
      : ''
  return (
    <button
      onClick={onClick}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        e.currentTarget.style.transform = `perspective(700px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = ''
      }}
      style={{ animationDelay: `${delay}ms` }}
      className={`mode-card group relative block w-full animate-rise overflow-hidden rounded-3xl text-start shadow-xl shadow-black/40 transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] ${
        hero ? `${glow ? 'season-card mode-glow' : 'border-2 border-white/15'} h-40 max-[700px]:h-[7.5rem] md:col-span-2 lg:h-64` : 'h-[7.25rem] max-[700px]:h-24 border border-white/10 lg:h-40'
      }`}
    >
      {cover && <img src={asset(cover)} alt="" loading={hero ? 'eager' : 'lazy'} decoding="async" width={640} height={288} className="absolute inset-0 h-full w-full object-cover" />}
      {art}
      {!image && !collage && !cover && !art && <div className="absolute inset-0 bg-gradient-to-br from-grass/50 via-[#1b2250] to-[#060b1e]" />}
      {collage && (
        <div className="absolute inset-0 flex">
          {collage.map((c) => (
            <img key={c.file} src={asset(c.file)} alt="" loading="lazy" decoding="async" width={240} height={288} className="h-full min-w-0 flex-1 object-cover object-top transition-transform duration-500 group-hover:scale-105" />
          ))}
        </div>
      )}
      {image && (
        <img src={asset(image.file)} alt="" loading={hero ? 'eager' : 'lazy'} decoding="async" width={640} height={288} className="absolute inset-0 h-full w-full animate-kenburns object-cover transition-transform duration-500 group-hover:scale-110" />
      )}
      <div className={`absolute inset-0 bg-gradient-to-t ${glow ? 'from-black/75 via-black/10' : 'from-black/85 via-black/30'} to-transparent`} />
      {badge && (
        <span className={`absolute end-2 top-2 rounded-full px-2.5 py-0.5 text-xs font-bold shadow-lg ${glow ? 'badge-new' : ''} ${hero ? 'bg-amber-400 text-[#1b1400]' : 'bg-grass text-ink'}`}>{badge}</span>
      )}
      <div className={`absolute inset-x-0 bottom-0 p-3 ${cta ? 'pe-28' : ''}`}>
        <p className={`display ${hero ? 'text-4xl lg:text-6xl' : 'text-2xl'}`}>{title}</p>
        <p className={`text-white/85 ${hero ? 'line-clamp-2 text-sm' : 'line-clamp-2 text-xs leading-snug'}`}>{subtitle}</p>
      </div>
      {cta && (
        <span className="absolute bottom-3 end-3 rounded-full bg-grass px-4 py-2 text-sm font-bold text-ink shadow-lg" aria-hidden="true">
          {cta}
        </span>
      )}
      {credit && (
        <span className="absolute start-2 top-2 rounded-full bg-black/60 px-1.5 py-0.5 text-xs text-white/85" title={credit} aria-label={credit}>
          📷
        </span>
      )}
    </button>
  )
}
