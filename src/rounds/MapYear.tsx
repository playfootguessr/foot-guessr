import { t } from '../lib/i18n'
import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { haversineKm, scoreMapYear } from '../lib/scoring'
import { type LatLng, movePin } from '../lib/mapPin'
import { asset } from '../lib/asset'
import { ActionBar, Reveal, RoundHeader, RoundShell, buttonClass } from './shared'
import type { RoundProps } from './types'

function ClickCatcher({ onPick, disabled }: { onPick: (p: LatLng) => void; disabled: boolean }) {
  useMapEvents({
    click(e) {
      if (!disabled) onPick([e.latlng.lat, e.latlng.lng])
    },
  })
  return null
}

/** Frames both markers after the answer, and again whenever the map box changes size (the drawer opening). */
function FitBounds({ a, b }: { a: LatLng; b: LatLng }) {
  const map = useMap()
  useEffect(() => {
    const fit = () => map.fitBounds([a, b], { padding: [40, 40], maxZoom: 6, animate: false })
    fit()
    map.on('resize', fit)
    return () => void map.off('resize', fit)
  }, [map, a, b])
  return null
}

/** Leaflet does not notice its box changing size, so tell it when the layout moves. */
function ResizeWatcher() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer()
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [map])
  return null
}

export default function MapYear({ matches, image, onComplete }: RoundProps) {
  const match = matches[0]
  const answer: LatLng = [match.lat, match.lng]
  const [pin, setPin] = useState<LatLng | null>(null)
  const [year, setYear] = useState(1970)
  const [result, setResult] = useState<{ score: number; km: number } | null>(null)
  // The map is the main area; the photo is a thumbnail on it that opens full size on tap.
  const [big, setBig] = useState(false)

  const lock = () => {
    if (!pin) return
    const km = haversineKm(pin[0], pin[1], answer[0], answer[1])
    setResult({ km, score: scoreMapYear(km, year, match.year) })
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (result) return
    if (e.key === 'Enter' && pin && e.target === e.currentTarget) return lock()
    if (e.key === 'Escape') return setBig(false)
    const next = movePin(pin, e.key, e.shiftKey)
    if (next) {
      e.preventDefault()
      setPin(next)
    }
  }

  return (
    <RoundShell>
      <RoundHeader title={t('Map & year')}>
        <p className="text-sm font-normal">{t('Pin the venue (up to 500 points, 0 beyond ~2,500 km), then pick the year (up to 500, 0 if 30+ years off).')}</p>
      </RoundHeader>
      <div
        dir="ltr"
        className="card relative min-h-52 max-[700px]:min-h-36 flex-1 overflow-hidden p-0"
        tabIndex={0}
        role="group"
        aria-label={t('Map. Use the arrow keys to place the pin (Shift for small steps), Enter to lock in.')}
        onKeyDown={onKey}
      >
        <MapContainer center={[30, 10]} zoom={2} minZoom={1} className="!absolute inset-0 h-full w-full" worldCopyJump keyboard={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ResizeWatcher />
          <ClickCatcher onPick={setPin} disabled={result !== null} />
          {pin && <CircleMarker key={`${pin[0]},${pin[1]}`} center={pin} radius={9} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#db5049', fillOpacity: 1, className: 'pin-drop' }} />}
          {result && pin && (
            <>
              <CircleMarker center={answer} radius={9} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#22c55e', fillOpacity: 1, className: 'pin-drop' }} />
              <Polyline positions={[pin, answer]} pathOptions={{ color: '#fbbf24', weight: 3, dashArray: '2 8', lineCap: 'round' }} />
              <FitBounds a={pin} b={answer} />
            </>
          )}
        </MapContainer>
        {image && (
          <button
            type="button"
            aria-expanded={big}
            aria-label={big ? t('Shrink photo') : t('Enlarge photo')}
            onClick={() => setBig((v) => !v)}
            className={`absolute z-[1200] overflow-hidden rounded-xl border-2 border-white/70 bg-black p-0 shadow-xl transition-all duration-300 ${
              big ? 'inset-1' : 'start-2 top-2 h-20 w-28'
            }`}
          >
            <img src={asset(image.file)} alt={t('Photo to identify')} className={`h-full w-full ${big ? 'object-contain' : 'object-cover'}`} />
            {!big && <span aria-hidden="true" className="absolute bottom-0.5 end-0.5 rounded bg-black/70 px-1 text-xs">⤢</span>}
          </button>
        )}
        <p className="sr-only" aria-live="polite">
          {pin ? t('Pin at latitude {lat}, longitude {lng}', { lat: pin[0].toFixed(0), lng: pin[1].toFixed(0) }) : ''}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <p className="glow-number display w-20 text-center text-4xl" aria-hidden="true">{year}</p>
        <input
          type="range"
          className="flex-1"
          min={1900}
          max={2026}
          step={1}
          value={year}
          disabled={result !== null}
          aria-label={t('Year')}
          onChange={(e) => setYear(Number(e.target.value))}
        />
      </div>
      {result === null ? (
        <ActionBar>
          <button className={buttonClass} disabled={!pin} onClick={lock}>
            {pin ? t('Lock in') : t('Tap the map to drop a pin')}
          </button>
        </ActionBar>
      ) : (
        <Reveal
          score={result.score}
          matches={[match]}
          image={image}
          headline={t('{km} km away · year off by {years}', { km: Math.round(result.km).toLocaleString('en-GB'), years: Math.abs(year - match.year) })}
          onContinue={() => onComplete({ score: result.score, answer: { pin, year } })}
        />
      )}
    </RoundShell>
  )
}
