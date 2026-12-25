import { useState } from 'react'

const LAYERS = [
  {
    id: 'canopy',
    name: 'Canopée',
    depth: 'palmes',
    text: 'Les palmes transpirent. C’est là que la palmeraie demande son eau.',
  },
  {
    id: 'stipe',
    name: 'Stipe',
    depth: 'tronc',
    text: 'Le stipe monte anneau après anneau et porte la couronne au-dessus du sol.',
  },
  {
    id: 'litter',
    name: 'Litière',
    depth: 'surface',
    text: 'Les feuilles tombées couvrent le sol et nourrissent la vie microbienne.',
  },
  {
    id: 'roots',
    name: 'Racines',
    depth: '0–40 cm',
    text: 'L’humidité se lit ici, dans la zone où les racines boivent.',
  },
  {
    id: 'deep',
    name: 'Profondeur',
    depth: 'sous 40 cm',
    text: 'Plus bas, salinité et nappe racontent ce que la surface ne montre pas.',
  },
]

export default function LivingCut() {
  const [active, setActive] = useState('roots')
  const layer = LAYERS.find(item => item.id === active)

  return (
    <section className="card living" aria-label="Coupe vivante de la palmeraie">
      <div className="living-copy">
        <p className="kicker">Coupe vivante</p>
        <h2>{layer.name}</h2>
        <p>{layer.text}</p>
        <p className="living-depth">{layer.depth}</p>
      </div>
      <div className={`living-scene is-${active}`}>
        <svg viewBox="0 0 220 180" aria-hidden="true">
          <path className="sky" d="M0 0h220v78H0Z" />
          <path className="litter" d="M0 92h220v16H0Z" />
          <path className="rootzone" d="M0 108h220v34H0Z" />
          <path className="deepzone" d="M0 142h220v38H0Z" />
          <g className="fronds">
            <path d="M108 96c-2-28-22-48-58-52 22 6 40 22 48 44 2 6 6 8 10 8Z" />
            <path d="M112 96c4-30 26-50 64-50-24 8-42 24-52 46-3 6-8 6-12 4Z" />
            <path d="M110 94c-18-16-46-20-74-10 24 2 46 12 60 26 4 4 9 0 14-16Z" />
            <path d="M112 94c20-14 50-16 78-4-26 2-50 10-66 26-5 5-8 1-12-22Z" />
            <path d="M110 92c0-24 2-46 8-62-4 20-6 40-8 62Z" />
          </g>
          <path className="trunk" d="M108 96c1 16 2 36 1 52" />
          <g className="fruit">
            <circle cx="124" cy="98" r="5" />
            <circle cx="132" cy="104" r="4" />
            <circle cx="120" cy="106" r="3.2" />
          </g>
          <g className="roots" fill="none">
            <path d="M110 132c-16 8-28 10-46 8" />
            <path d="M110 136c18 10 34 12 54 6" />
            <path d="M109 140c-8 14-10 22-6 30" />
            <path d="M114 142c10 12 14 20 12 28" />
          </g>
        </svg>
        <div className="strata" role="list">
          {LAYERS.map(item => (
            <button
              key={item.id}
              type="button"
              role="listitem"
              className={item.id === active ? 'on' : ''}
              aria-pressed={item.id === active}
              onMouseEnter={() => setActive(item.id)}
              onFocus={() => setActive(item.id)}
              onClick={() => setActive(item.id)}
            >
              <b>{item.name}</b>
              <span>{item.depth}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
