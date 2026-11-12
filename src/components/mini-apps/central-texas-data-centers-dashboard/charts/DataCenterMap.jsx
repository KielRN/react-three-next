'use client'

import { useEffect, useMemo, useState } from 'react'
import styles from '../Dashboard.module.css'

const WIDTH = 640
const HEIGHT = 450
const localBounds = { minLon: -99.25, maxLon: -96.25, minLat: 29.0, maxLat: 31.95 }
const stateBounds = { minLon: -106.7, maxLon: -93.4, minLat: 25.8, maxLat: 36.6 }
const cities = [
  { name: 'Waco', lon: -97.1467, lat: 31.5493 },
  { name: 'Temple', lon: -97.3428, lat: 31.0982 },
  { name: 'Austin', lon: -97.7431, lat: 30.2672 },
  { name: 'San Marcos', lon: -97.9414, lat: 29.8833 },
  { name: 'San Antonio', lon: -98.4936, lat: 29.4241 },
]

function project(lon, lat, bounds) {
  const aspect = Math.cos(31 * Math.PI / 180)
  const scale = Math.min((WIDTH - 80) / ((bounds.maxLon - bounds.minLon) * aspect), (HEIGHT - 70) / (bounds.maxLat - bounds.minLat))
  return {
    x: WIDTH / 2 + (lon - (bounds.minLon + bounds.maxLon) / 2) * aspect * scale,
    y: HEIGHT / 2 - (lat - (bounds.minLat + bounds.maxLat) / 2) * scale,
  }
}

export default function DataCenterMap({ projects, selectedId, onSelect }) {
  const [rings, setRings] = useState([])
  const [view, setView] = useState('corridor')
  const [mapState, setMapState] = useState('loading')
  const bounds = view === 'corridor' ? localBounds : stateBounds

  useEffect(() => {
    const controller = new AbortController()
    fetch('/apps/central-texas-data-centers/texas.geojson', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Map boundary unavailable'); return response.json() })
      .then(data => {
        const geometry = data.geometry
        const polygons = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates]
        setRings(polygons.flatMap(polygon => polygon))
        setMapState('ready')
      })
      .catch(error => { if (error.name !== 'AbortError') setMapState('error') })
    return () => controller.abort()
  }, [])

  const path = useMemo(() => rings.map(ring => ring.map(([lon, lat], i) => {
    const { x, y } = project(lon, lat, bounds)
    return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ') + 'Z').join(' '), [rings, bounds])

  const locations = useMemo(() => {
    const groups = new Map()
    projects.forEach(item => {
      const key = `${item.lon},${item.lat}`
      if (!groups.has(key)) groups.set(key, { ...item, items: [] })
      groups.get(key).items.push(item)
    })
    return [...groups.values()]
  }, [projects])

  const corridorLine = cities.map(city => { const point = project(city.lon, city.lat, bounds); return `${point.x},${point.y}` }).join(' ')

  function selectLocation(location) {
    onSelect(location.items.some(item => item.id === selectedId) ? selectedId : location.items[0].id)
  }

  return (
    <div className={styles.mapPanel}>
      <div className={styles.mapTop}><span className={styles.eyebrow}>LOCATION EXPLORER</span><div className={styles.mapToggle} role='group' aria-label='Map view'><button aria-pressed={view === 'corridor'} onClick={() => setView('corridor')}>Corridor</button><button aria-pressed={view === 'texas'} onClick={() => setView('texas')}>Texas</button></div></div>
      <svg className={styles.mapSvg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role='group' aria-label='Central Texas project localities. Select a marker to view its project.'>
        <defs><pattern id='ctdc-map-grid' width='38' height='38' patternUnits='userSpaceOnUse'><path d='M38 0H0V38' fill='none' stroke='#769198' strokeOpacity='.10' /></pattern><clipPath id='ctdc-map-clip'><rect width={WIDTH} height={HEIGHT} /></clipPath></defs>
        <rect width={WIDTH} height={HEIGHT} fill='#0a1428' />
        <g clipPath='url(#ctdc-map-clip)'>
          {path && <path d={path} fill='#0e2042' stroke='#2c75ff' strokeWidth='1.2' />}
          <rect width={WIDTH} height={HEIGHT} fill='url(#ctdc-map-grid)' />
          <polyline points={corridorLine} fill='none' stroke='#2c75ff' strokeWidth={view === 'corridor' ? 18 : 8} strokeOpacity='.1' />
          <polyline points={corridorLine} fill='none' stroke='#4b91ff' strokeWidth='1.5' strokeDasharray='5 6' strokeOpacity='.8' />
          {view === 'corridor' && cities.filter(city => city.name === 'Austin' || city.name === 'San Marcos').map(city => {
            const point = project(city.lon, city.lat, bounds)
            return <g key={city.name}><circle cx={point.x} cy={point.y} r='3' fill='#b4c9c7' /><text x={point.x - 14} y={point.y + 5} textAnchor='end' className={styles.mapCityText}>{city.name}</text></g>
          })}
          {locations.map(location => {
            const point = project(location.lon, location.lat, bounds)
            const active = location.items.some(item => item.id === selectedId)
            const label = location.id === 'tract-caldwell' ? 'Caldwell Co.' : location.location.split(' · ')[0].replace('West San Antonio', 'San Antonio')
            return <g key={location.location} transform={`translate(${point.x},${point.y})`} className={`${styles.mapMarker} ${active ? styles.mapMarkerActive : ''}`} role='button' tabIndex={0} aria-label={`${label}: ${location.items.map(item => item.name).join(', ')}`} aria-pressed={active} onClick={() => selectLocation(location)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectLocation(location) } }}>
              <title>{location.items.map(item => `${item.name} · ${item.status}`).join('; ')}</title>
              <circle r='22' fill='transparent' /><circle className={styles.markerHalo} r='17' fill={active ? '#ffcc00' : '#2c75ff'} fillOpacity={active ? '.15' : '.08'} stroke={active ? '#ffcc00' : '#2c75ff'} strokeOpacity={active ? '.8' : '.5'} /><circle r={active ? '6' : '4.5'} fill={active ? '#ffcc00' : '#4b91ff'} stroke='#0a1428' strokeWidth='2' />
              {view === 'corridor' && <text x='24' y='5' className={styles.mapCityText}>{label}{location.items.length > 1 ? ` (${location.items.length})` : ''}</text>}
            </g>
          })}
        </g>
        <g transform='translate(38,48)' aria-hidden='true'><path d='M0 18V0M-4 7 0 0 4 7' stroke='#94abae' fill='none' /><text y='-10' x='0' textAnchor='middle' fill='#94abae' fontSize='11'>N</text></g>
        <text x='38' y='400' className={styles.mapWatermark}>{view === 'corridor' ? 'CENTRAL TEXAS' : 'TEXAS'}</text>
        <text x='38' y='420' fill='#8da5ad' fontSize='10'>Localities · connecting line is schematic</text>
      </svg>
      {mapState === 'loading' && <p className={styles.mapMessage} role='status'>Loading state boundary…</p>}
      {mapState === 'error' && <p className={styles.mapMessage} role='status'>State boundary unavailable. Project locations remain selectable.</p>}
      <div className={styles.mapLocationList} aria-label='Project locations'>{locations.map(location => <button key={location.location} aria-pressed={location.items.some(item => item.id === selectedId)} onClick={() => selectLocation(location)}>{location.location.split(' · ')[0]}{location.items.length > 1 ? ` (${location.items.length})` : ''}</button>)}</div>
    </div>
  )
}
