import { t } from '../lib/i18n'
import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { haversineKm, scoreMapYear } from '../lib/scoring'
import { Reveal, RoundHeader, RoundPhoto, buttonClass } from './shared'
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

export default function MapYear({ matches, image, onComplete }: RoundProps) {
  const match = matches[0]
  const answer: LatLng = [match.lat, match.lng]
  const [pin, setPin] = useState<LatLng | null>(null)
  const [year, setYear] = useState(1970)
  const [result, setResult] = useState<{ score: number; km: number } | null>(null)

  const lock = () => {
    if (!pin) return
    const km = haversineKm(pin[0], pin[1], answer[0], answer[1])
    setResult({ km, score: scoreMapYear(km, year, match.year) })
  }

  return (
    <div>
      <RoundHeader title={t('Map & year')}>{t('Pin where this was taken and guess the year of the match.')}</RoundHeader>
      <RoundPhoto image={image} />
      <div dir="ltr" className="card mb-4 h-64 overflow-hidden md:h-96 p-0">
        <MapContainer center={[30, 10]} zoom={2} minZoom={1} className="h-full w-full" worldCopyJump>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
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
      <p className="glow-number mb-2 text-center text-5xl font-extrabold">{year}</p>
      <input
        type="range"
        className="mb-5 w-full"
        min={1900}
        max={2026}
        step={1}
        value={year}
        disabled={result !== null}
        aria-label={t('Year')}
        onChange={(e) => setYear(Number(e.target.value))}
      />
      {result === null ? (
        <button className={buttonClass} disabled={!pin} onClick={lock}>
          {pin ? t('Lock in') : t('Tap the map to drop a pin')}
        </button>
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
