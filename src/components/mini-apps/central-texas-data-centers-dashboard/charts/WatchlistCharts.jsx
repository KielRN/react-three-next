'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, PieChart, Pie, Cell, Tooltip } from 'recharts'
import { regions, statuses } from '../../../../../lib/centralTexasDataCenters'
import styles from '../Dashboard.module.css'

const colors = ['#2c75ff', '#ffcc00', '#ff6c00', '#b99aff']
const shortStages = { Operational: 'Operating', 'Operating + expansion': 'Expanding', 'In development': 'Developing', 'Planned / contracted': 'Planned' }
const tooltipStyle = { background: '#0e2042', border: '1px solid #2c75ff', color: '#fff', borderRadius: 4 }

export function RegionalWatchlistChart({ projects }) {
  const reducedMotion = useReducedMotion()
  const [selectedRegions, setSelectedRegions] = useState(regions.slice(1))
  const data = statuses.slice(1).map(status => ({
    stage: shortStages[status],
    ...Object.fromEntries(regions.slice(1).map(region => [region, projects.filter(p => p.region === region && p.status === status).length])),
  }))
  const maxCount = Math.max(2, ...data.flatMap(row => regions.slice(1).map(region => row[region])))
  return (
    <motion.article className={styles.chartPanel} initial={reducedMotion ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .55, delay: .12 }}>
      <div className={styles.chartHeading}><div><h3>Regional project radar</h3><p>Curated watchlist · project records by stage</p></div></div>
      <div className={styles.regionButtons} role='group' aria-label='Radar regions'>{regions.slice(1).map((region, index) => <button key={region} aria-pressed={selectedRegions.includes(region)} style={{ '--region-color': colors[index] }} onClick={() => setSelectedRegions(current => current.includes(region) ? current.filter(r => r !== region) : [...current, region])}>{region}</button>)}</div>
      <div className={styles.radarChart} role='img' aria-label='Regional watchlist counts by project stage. Exact counts are available below.'>
        <ResponsiveContainer width='100%' height='100%'>
          <RadarChart data={data} outerRadius='70%'>
            <PolarGrid stroke='#31507a' /><PolarAngleAxis dataKey='stage' tick={{ fill: '#c8d8ef', fontSize: 10 }} /><PolarRadiusAxis domain={[0, maxCount]} tickCount={3} allowDecimals={false} tick={{ fill: '#8eacd1', fontSize: 9 }} />
            <Tooltip contentStyle={tooltipStyle} />
            {regions.slice(1).filter(r => selectedRegions.includes(r)).map(region => <Radar key={region} name={region} dataKey={region} stroke={colors[regions.indexOf(region) - 1]} fill={colors[regions.indexOf(region) - 1]} fillOpacity={.25} strokeWidth={2} isAnimationActive={!reducedMotion} animationDuration={1300} />)}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      {!selectedRegions.length && <p className={styles.footnote}>Select a region to display its projects.</p>}
      <details className={styles.chartData}><summary>View exact counts</summary><table><caption className={styles.srOnly}>Curated project counts by region and stage</caption><thead><tr><th scope='col'>Region</th><th scope='col'>Operating</th><th scope='col'>Expanding</th><th scope='col'>Developing</th><th scope='col'>Planned</th></tr></thead><tbody>{regions.slice(1).map(region => <tr key={region}><th scope='row'>{region}</th>{data.map(row => <td key={row.stage}>{row[region]}</td>)}</tr>)}</tbody></table></details>
      <p className={styles.footnote}>Counts describe this watchlist, not regional market size.</p>
    </motion.article>
  )
}

export function WatchlistStageChart({ projects }) {
  const reducedMotion = useReducedMotion()
  const data = statuses.slice(1).map((status, index) => ({ name: status, value: projects.filter(p => p.status === status).length, color: colors[index] }))
  return (
    <motion.article className={styles.chartPanel} initial={reducedMotion ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .55 }}>
      <div className={styles.chartHeading}><div><h3>Project stage breakdown</h3><p>{projects.length} sourced records · not a capacity share</p></div></div>
      <div className={styles.donutChart} role='img' aria-label={data.map(p => `${p.name}: ${p.value} records`).join('; ')}>
        <ResponsiveContainer width='100%' height='100%'><PieChart><Pie data={data} dataKey='value' nameKey='name' cx='50%' cy='50%' innerRadius='55%' outerRadius='82%' paddingAngle={5} stroke='#111c35' strokeWidth={3} isAnimationActive={!reducedMotion} animationDuration={1500}>{data.map(item => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={value => [`${value} records`, 'Projects']} /></PieChart></ResponsiveContainer>
        <div className={styles.donutCenter} aria-hidden='true'><strong>{projects.length}</strong><span>RECORDS</span></div>
      </div>
      <ul className={styles.stageLegend}>{data.map(item => <li key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><strong>{item.value}</strong></li>)}</ul>
      <p className={styles.footnote}>Multiple records can describe one campus.</p>
    </motion.article>
  )
}
