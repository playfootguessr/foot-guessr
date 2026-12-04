import { useMemo } from 'react'
import Career, { preloadFlags } from './Career'
import { parseCareerLink } from './lib/career'

export { preloadFlags }

type CareerProps = Parameters<typeof Career>[0]

/**
 * The Career screen as one lazy chunk: it carries career.json and the career rules, so the home page and
 * the Daily do not download them. App passes the raw `#career=...` hash and this parses it.
 */
export default function CareerEntry({ hash, ...rest }: Omit<CareerProps, 'link'> & { hash: string | null }) {
  const link = useMemo(() => (hash ? parseCareerLink(hash) : null), [hash])
  return <Career {...rest} link={link} />
}
