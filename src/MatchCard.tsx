import { asset } from './lib/asset'
import { t } from './lib/i18n'
import type { Match, MatchImage } from './types'
import { matchResult } from './rounds/shared'
import { CompetitionIcon } from './Trophies'

const formatDate = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The collectible match card shown on a reveal: competition, result, date, venue, the fun fact and a photo
 * when there is one. Match facts stay in English, like the rest of the match data.
 */
export default function MatchCard({ match, image, flip = true }: { match: Match; image?: Pick<MatchImage, 'file'> | null; flip?: boolean }) {
  return (
    <article className={`card data-text overflow-hidden ${flip ? 'card-flip' : ''}`} style={{ borderColor: 'rgba(251,191,36,.4)' }} aria-label={t('Match card')}>
      {image && (
        <div className="relative h-20">
          <img src={asset(image.file)} alt="" loading="lazy" width={320} height={80} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1630] to-transparent" />
        </div>
      )}
      <div className="space-y-1 p-3">
        <div className="flex items-center gap-2.5">
          <CompetitionIcon competition={match.competition} size={26} />
          <p className="min-w-0 text-xs font-extrabold uppercase tracking-wider text-gold">
            {match.competition} · {match.stage}
          </p>
        </div>
        <p className="display text-2xl">{matchResult(match)}</p>
        <p className="text-xs text-cream/75">
          {formatDate(match.date)} · {match.venue}, {match.city}
        </p>
        {match.funFact && <p className="border-s-2 border-gold/50 ps-2 text-sm italic text-cream/90">{match.funFact}</p>}
      </div>
    </article>
  )
}
