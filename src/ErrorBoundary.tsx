import { Component, type ReactNode } from 'react'
import { t } from './lib/i18n'
import { resetProgress } from './lib/progress'

/** Last line of defence: a crash shows a friendly screen instead of a blank page. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 text-center">
        <p className="text-5xl" aria-hidden="true">⚽</p>
        <h1 className="text-2xl font-extrabold">{t('Something went wrong')}</h1>
        <p className="text-white/70">{t('Try reloading. If it keeps happening, resetting your saved data usually fixes it (this erases your streak and scores).')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          {t('Reload')}
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            resetProgress()
            window.location.reload()
          }}
        >
          {t('Reset my data')}
        </button>
      </main>
    )
  }
}
