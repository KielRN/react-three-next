'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { formatReportingPeriod } from '../../../../../lib/centralTexasDataCenters'
import styles from '../Dashboard.module.css'

function Gauge({ value, label, progress, color, minLabel, maxLabel, note, reducedMotion }) {
  return <div className={styles.gauge}>
    <h4>{label}</h4>
    <svg viewBox='0 0 220 140' role='img' aria-label={`${label}: ${value}. ${note}`}>
      <path d='M25 110 A85 85 0 0 1 195 110' fill='none' stroke='#243451' strokeWidth='17' />
      <motion.path d='M25 110 A85 85 0 0 1 195 110' fill='none' stroke={color} strokeWidth='17' strokeLinecap='round' initial={{ pathLength: reducedMotion ? progress : 0 }} whileInView={{ pathLength: progress }} viewport={{ once: true }} transition={{ duration: reducedMotion ? 0 : 1.6, ease: 'easeOut' }} />
      <text x='110' y='100' textAnchor='middle' className={styles.gaugeValue}>{value}</text>
      <text x='18' y='137' className={styles.gaugeScale}>{minLabel}</text><text x='202' y='137' textAnchor='end' className={styles.gaugeScale}>{maxLabel}</text>
    </svg>
    <p>{note}</p>
  </div>
}

export default function MarketTelemetry({ market, sourceUrl }) {
  const reducedMotion = useReducedMotion()
  const occupancy = 100 - market.vacancy
  const ratio = market.construction / market.inventory
  return (
    <motion.article className={`${styles.chartPanel} ${styles.telemetryPanel}`} initial={reducedMotion ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .55, delay: .1 }}>
      <div className={styles.chartHeading}><div><h3>The market at a glance</h3><p>Austin–San Antonio · {formatReportingPeriod(market.period)}</p></div><a href={sourceUrl} target='_blank' rel='noopener noreferrer' className={styles.telemetrySource}>CBRE source ↗</a></div>
      <div className={styles.gaugeGrid}>
        <Gauge value={`${occupancy.toFixed(1)}%`} label='Existing capacity leased' progress={occupancy / 100} color='#2c75ff' minLabel='0%' maxLabel='100%' note={`If ${market.vacancy}% is available to lease, the remaining ${occupancy.toFixed(1)}% is leased.`} reducedMotion={reducedMotion} />
        <Gauge value={`${ratio.toFixed(2)}×`} label='How much more is being built?' progress={Math.min(ratio / 3, 1)} color='#ffcc00' minLabel='0×' maxLabel='3× scale' note={`Power capacity being built is ${ratio.toFixed(2)} times the existing capacity. It is not online yet.`} reducedMotion={reducedMotion} />
      </div>
      <div className={styles.telemetryReadout}><span>Existing power capacity <strong>{market.inventory} MW</strong></span><span>Power capacity being built <strong>{market.construction} MW</strong></span></div>
    </motion.article>
  )
}
