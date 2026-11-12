'use client'

import { useState } from 'react'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { motion, useReducedMotion } from 'framer-motion'
import { formatReportingPeriod } from '../../../../../lib/centralTexasDataCenters'
import styles from '../Dashboard.module.css'

export default function MarketCapacityChart({ data }) {
  const [measure, setMeasure] = useState('both')
  const reducedMotion = useReducedMotion()
  return (
    <motion.article className={`${styles.chartPanel} ${styles.capacityPanel}`} initial={reducedMotion ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55 }}>
      <div className={styles.chartHeading}><div><h3>Data center power capacity</h3><p>Austin–San Antonio · power in megawatts (MW)</p></div><label><span className={styles.srOnly}>Chart measure</span><select value={measure} onChange={e => setMeasure(e.target.value)}><option value='both'>Both measures</option><option value='inventory'>Existing capacity</option><option value='construction'>Capacity being built</option></select></label></div>
      <div className={styles.chartLegend}><span><i className={styles.inventoryKey} />Existing power capacity</span><span><i className={styles.constructionKey} />Power capacity being built</span></div>
      <div className={styles.chart} role='img' aria-label='Austin–San Antonio existing power capacity increased from 191.1 megawatts in July–December 2024 to 243.1 megawatts in January–June 2026. Capacity being built increased from 463.5 to 550.2 megawatts. These are power figures, not counts of data centers. Exact figures follow in the data table.'>
        <ResponsiveContainer width='100%' height='100%'>
          <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 8, left: 0 }}>
            <defs><linearGradient id='ctdc-inventory-fill' x1='0' y1='0' x2='0' y2='1'><stop offset='0%' stopColor='#2c75ff' stopOpacity={0.8} /><stop offset='100%' stopColor='#2c75ff' stopOpacity={0.12} /></linearGradient><linearGradient id='ctdc-construction-fill' x1='0' y1='0' x2='0' y2='1'><stop offset='0%' stopColor='#ffcc00' stopOpacity={0.5} /><stop offset='100%' stopColor='#ffcc00' stopOpacity={0.04} /></linearGradient></defs>
            <CartesianGrid strokeDasharray='3 5' stroke='#294364' />
            <XAxis dataKey='period' tickFormatter={formatReportingPeriod} tickLine={false} axisLine={false} tick={{ fill: '#b4c1c8', fontSize: 10 }} dy={10} padding={{ left: 12, right: 20 }} />
            <YAxis width={70} tickFormatter={value => `${value} MW`} tickLine={false} axisLine={false} tick={{ fill: '#a5b7d7', fontSize: 10 }} />
            <Tooltip labelFormatter={formatReportingPeriod} contentStyle={{ background: '#0e2042', border: '1px solid #2c75ff', borderRadius: 4, color: '#fff' }} formatter={(value, name) => [`${value} megawatts`, name]} />
            {measure !== 'inventory' && <Area type='linear' dataKey='construction' name='Capacity being built' stroke='#ffcc00' strokeWidth={3} fill='url(#ctdc-construction-fill)' dot={{ r: 5, fill: '#ffcc00' }} activeDot={{ r: 8 }} isAnimationActive={!reducedMotion} animationDuration={1700} />}
            {measure !== 'construction' && <Area type='linear' dataKey='inventory' name='Existing power capacity' stroke='#2c75ff' strokeWidth={3} fill='url(#ctdc-inventory-fill)' dot={{ r: 5, fill: '#2c75ff' }} activeDot={{ r: 8 }} isAnimationActive={!reducedMotion} animationDuration={1300} />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className={styles.footnote}>The vertical scale measures power capacity, not the number of data centers. Lines connect two reported snapshots.</p>
      <details className={styles.chartData}><summary>View exact figures & sources</summary><table><caption className={styles.srOnly}>CBRE wholesale power capacity snapshots in megawatts</caption><thead><tr><th scope='col'>Period</th><th scope='col'>Existing capacity</th><th scope='col'>Being built</th></tr></thead><tbody>{data.map(row => <tr key={row.period}><th scope='row'><a href={row.sourceUrl} target='_blank' rel='noopener noreferrer'>{formatReportingPeriod(row.period)} ↗</a></th><td>{row.inventory} MW</td><td>{row.construction} MW</td></tr>)}</tbody></table></details>
    </motion.article>
  )
}
