import { type CareerState, clubById, netWorth, reputationStars } from './lib/career'
import { type Negotiation, availableAsks, askFor, askOdds, acceptDeal, agentDeal, cfg, oddsLabel } from './lib/career-money'
import { ASK_TEXT, INVEST_TEXT, ODDS_TEXT, agentInvest, invest, investChoices, money, moneyReport, valueOf } from './lib/career-moves'
import { t } from './lib/i18n'
import { buttonClass, ghostClass } from './rounds/shared'

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)

/** Pay, seasons left, market value and net worth, on one card. */
export function ContractCard({ career }: { career: CareerState }) {
  const c = career.contract
  if (!c) return null
  return (
    <div className="card space-y-1 p-3 text-sm">
      <p className="flex justify-between gap-2">
        <span className="text-white/60">{t('Pay per year')}</span>
        <span dir="ltr" className="font-semibold">{money(c.wage)}</span>
      </p>
      <p className="flex justify-between gap-2">
        <span className="text-white/60">{t('Seasons left')}</span>
        <span dir="ltr" className="font-semibold">{c.left}</span>
      </p>
      <p className="flex justify-between gap-2">
        <span className="text-white/60">{t('Market value')}</span>
        <span dir="ltr" className="font-semibold">{money(valueOf(career))}</span>
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex justify-between gap-2 text-sm">
      <span className="text-white/60">{label}</span>
      <span dir="ltr" className="font-semibold">{value}</span>
    </p>
  )
}

/** One contract negotiation: a few asks, each with visible risk, or take the terms, or let the agent decide. */
export function Deal({ career, neg, onChange, onSign, onBack }: {
  career: CareerState
  neg: Negotiation
  onChange: (n: Negotiation) => void
  onSign: (n: Negotiation) => void
  onBack: () => void
}) {
  const club = clubById(neg.clubId)
  const value = valueOf(career)
  const o = neg.offer
  const asks = availableAsks(neg)
  const kind = neg.kind === 'renew' ? t('Renewal') : neg.kind === 'free' ? t('Free transfer') : t('Transfer, fee {fee}', { fee: money(neg.fee) })
  const lastText = neg.last === 'accepted' ? 'They agreed.' : neg.last === 'countered' ? 'They counter with a small wage rise.' : neg.last === 'withdrawn' ? 'They walked away. The offer is withdrawn.' : null
  return (
    <div className="animate-rise space-y-4">
      <header>
        <p className="eyebrow">{t('Contract talks')} · {t('Round {n} of {total}', { n: Math.min(neg.round + 1, cfg.negotiation.rounds), total: cfg.negotiation.rounds })}</p>
        <h2 className="mt-1 text-2xl font-extrabold">{club.name}</h2>
        <p className="text-sm text-white/60">{kind} · <span dir="ltr" className="text-gold">{stars(Math.min(5, club.tier))}</span> · {t('Reputation')} <span dir="ltr" className="text-gold">{stars(reputationStars(career.meters.rep))}</span></p>
      </header>
      <div className="card space-y-1.5 p-3">
        <Row label={t('Pay per year')} value={money(o.wage)} />
        <Row label={t('Length')} value={t('{n} years', { n: o.years })} />
        <Row label={t('Signing bonus')} value={money(o.bonus)} />
        <Row label={t('Release clause')} value={o.clause === null ? t('None') : money(o.clause)} />
      </div>
      {lastText && <p className={`text-sm font-semibold ${neg.last === 'withdrawn' ? 'text-coral' : 'text-gold'}`} role="status">{t(lastText)}</p>}
      {neg.status === 'open' && (
        <>
          <ul className="space-y-2">
            {asks.map((a) => (
              <li key={a}>
                <button className="choice flex min-h-14 items-center justify-between gap-3 text-start" onClick={() => onChange(askFor(neg, a, career.seed, career.season, value))}>
                  <span className="font-semibold">{t(ASK_TEXT[a])}</span>
                  <span className={`shrink-0 text-xs font-bold ${oddsLabel(askOdds(neg, a)) === 'likely' ? 'text-[#22c55e]' : oddsLabel(askOdds(neg, a)) === 'risky' ? 'text-gold' : 'text-coral'}`}>{t(ODDS_TEXT[oddsLabel(askOdds(neg, a))])}</span>
                </button>
              </li>
            ))}
          </ul>
          <button className={buttonClass} onClick={() => onSign(acceptDeal(neg))}>{t('Accept these terms')}</button>
          <button className={ghostClass} onClick={() => { const d = agentDeal(neg, career.seed, career.season, value); if (d.status === 'agreed') onSign(d); else onChange(d) }}>{t('Let my agent decide')}</button>
          <button className={ghostClass} onClick={onBack}>{t('Walk away')}</button>
        </>
      )}
      {neg.status === 'agreed' && <button className={buttonClass} onClick={() => onSign(neg)}>{t('Sign the contract')}</button>}
      {neg.status === 'withdrawn' && <button className={buttonClass} onClick={onBack}>{t('Back to offers')}</button>}
    </div>
  )
}

/** Between seasons: spend or invest. One choice, or let the agent decide, or skip. */
export function Invest({ career, onDone }: { career: CareerState; onDone: (c: CareerState) => void }) {
  const choices = investChoices(career)
  const held = netWorth(career) - (career.capital ?? 0)
  return (
    <div className="animate-rise space-y-4">
      <header>
        <p className="eyebrow">{t('Your money')}</p>
        <h2 className="mt-1 text-2xl font-extrabold">{t('What do you do with it?')}</h2>
      </header>
      <div className="card space-y-1 p-3">
        <Row label={t('Cash')} value={money(career.capital ?? 0)} />
        <Row label={t('Invested')} value={money(Math.round(held * 10) / 10)} />
        <Row label={t('Net worth')} value={money(netWorth(career))} />
      </div>
      <ul className="space-y-2.5">
        {choices.map((c) => (
          <li key={c.id}>
            <button className="choice min-h-16 w-full text-start" onClick={() => onDone(invest(career, c.id))}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{t(INVEST_TEXT[c.id].label)}</span>
                <span dir="ltr" className="shrink-0 text-xs text-white/60">{money(c.cost)}</span>
              </span>
              <span className="block text-xs font-normal text-white/60">{t(INVEST_TEXT[c.id].blurb)}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className={buttonClass} onClick={() => onDone(agentInvest(career))}>{t('Let my agent decide')}</button>
      <button className={ghostClass} onClick={() => onDone(career)}>{t('Skip')}</button>
    </div>
  )
}

/** The retirement report: earnings, fees, best contract, final net worth. */
export function MoneyReport({ career }: { career: CareerState }) {
  const r = moneyReport(career)
  return (
    <section className="card space-y-1.5 p-4">
      <p className="eyebrow">{t('Your money')}</p>
      <Row label={t('Career earnings')} value={money(r.earned)} />
      <Row label={t('Fees paid for you')} value={money(r.fees)} />
      <Row label={t('Best contract')} value={t('{wage} a year at {club}', { wage: money(r.best.wage), club: clubById(r.best.clubId).name })} />
      <Row label={t('Final net worth')} value={money(r.netWorth)} />
    </section>
  )
}
