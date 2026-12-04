import { t } from '../lib/i18n'
import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { haversineKm, scoreMapYear } from '../lib/scoring'
import { asset } from '../lib/asset'
import { Reveal, RoundHeader, buttonClass } from './shared'
import type { RoundProps } from './types'

type LatLng = [number, number]

function ClickCatcher({ onPick, disabled }: { onPick: (p: LatLng) => void; disabled: boolean }) {
  useMapEvents({
    click(e) {
      if (!disabled) onPick([e.latlng.lat, e.latlng.lng])
    },
  })
  return null
}

function FitBounds({ a, b }: { a: LatLng; b: LatLng }) {
  const map = useMap()
  useEffect(() => {
    map.fitBounds([a, b], { padding: [40, 40], maxZoom: 6 })
  }, [map, a, b])
  return null
}

/** Leaflet does not notice its box changing size, so tell it after the photo shrinks and the map grows. */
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

/** How long the photo stays big before it shrinks and the map opens. */
const LOOK_MS = 3000

export default function MapYear({ matches, image, onComplete }: RoundProps) {
  const match = matches[0]
  const answer: LatLng = [match.lat, match.lng]
  const [pin, setPin] = useState<LatLng | null>(null)
  const [year, setYear] = useState(1970)
  const [result, setResult] = useState<{ score: number; km: number } | null>(null)
  // First the photo is shown big; then it shrinks and the map opens under it, so the whole round fits one screen.
  const [look, setLook] = useState(true)
  useEffect(() => {
    const id = setTimeout(() => setLook(false), LOOK_MS)
    return () => clearTimeout(id)
  }, [])

  const lock = () => {
    if (!pin) return
    const km = haversineKm(pin[0], pin[1], answer[0], answer[1])
    setResult({ km, score: scoreMapYear(km, year, match.year) })
  }

  return (
    <div>
      <RoundHeader title={t('Map & year')}>{t('Pin where this was taken and guess the year of the match.')}</RoundHeader>
      {image && (
        <button
          type="button"
          className="card mb-3 block w-full overflow-hidden p-0 transition-[height] duration-700 ease-out"
          style={{ height: result ? '0vh' : look ? '40vh' : '13vh', marginBottom: result ? 0 : undefined, borderWidth: result ? 0 : undefined }}
          aria-label={look ? t('Show map') : t('Photo to identify')}
          onClick={() => setLook((v) => !v)}
        >
          <img src={asset(image.file)} alt={t('Photo to identify')} className="h-full w-full object-cover" />
        </button>
      )}
      <div
        dir="ltr"
        className="card mb-3 overflow-hidden p-0 transition-[height,opacity] duration-700 ease-out"
        style={{ height: look ? '0vh' : result ? '36vh' : '26vh', opacity: look ? 0 : 1, minHeight: look ? 0 : 130, borderWidth: look ? 0 : undefined }}
      >
        <MapContainer center={[30, 10]} zoom={2} minZoom={1} className="h-full w-full" worldCopyJump>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ResizeWatcher />
          <ClickCatcher onPick={setPin} disabled={result !== null} />
          {pin && <CircleMarker center={pin} radius={9} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#db5049', fillOpacity: 1 }} />}
          {result && pin && (
            <>
              <CircleMarker center={answer} radius={9} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#22c55e', fillOpacity: 1 }} />
              <Polyline positions={[pin, answer]} pathOptions={{ color: '#fbbf24', weight: 3, dashArray: '2 8', lineCap: 'round' }} />
              <FitBounds a={pin} b={answer} />
            </>
          )}
        </MapContainer>
      </div>
      <p className="glow-number mb-1 text-center text-4xl font-extrabold">{year}</p>
      <input
        type="range"
        className="mb-3 w-full"
        min={1900}
        max={2026}
        step={1}
        value={year}
        disabled={result !== null}
        aria-label={t('Year')}
        onChange={(e) => setYear(Number(e.target.value))}
      />
      {result === null ? (
        <div className="sticky bottom-0 z-[1100] bg-gradient-to-t from-[#0b1020] via-[#0b1020]/90 to-transparent pb-3 pt-6">
          <button className={buttonClass} disabled={!pin} onClick={lock}>
            {pin ? t('Lock in') : t('Tap the map to drop a pin')}
          </button>
        </div>
      ) : (
        <Reveal
          score={result.score}
          matches={[match]}
          image={image}
          headline={t('{km} km away · year off by {years}', { km: Math.round(result.km).toLocaleString('en-GB'), years: Math.abs(year - match.year) })}
          onContinue={() => onComplete({ score: result.score, answer: { pin, year } })}
        >
          <p className="text-sm text-white/70">
            {t('{km} km away · year off by {years}', { km: Math.round(result.km).toLocaleString('en-GB'), years: Math.abs(year - match.year) })}
          </p>
        </Reveal>
      )}
    </div>
  )
}
