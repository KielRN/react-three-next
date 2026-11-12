'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef } from 'react'
import DashboardLayout from './DashboardLayout'
import styles from './Dashboard.module.css'

export default function DashboardWrapper() {
  const searchParams = useSearchParams()
  const highlightedChart = searchParams?.get('chart')
  const market = useRef(null)
  const regional = useRef(null)
  const map = useRef(null)
  const sources = useRef(null)
  const segmentation = useRef(null)
  const telemetry = useRef(null)
  // Preserve historical chart links without reviving unsupported forecasts.
  const chartRefs = useMemo(() => ({
    'market-capacity': market, 'regional-comparison': regional, map, sources,
    'market-segmentation': segmentation, forecast: telemetry, 'advantage-factors': sources,
  }), [])

  useEffect(() => {
    const element = chartRefs[highlightedChart]?.current
    if (!element) return
    element.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
    element.classList.add(styles.highlight)
    const timeout = setTimeout(() => element.classList.remove(styles.highlight), 2200)
    return () => { clearTimeout(timeout); element.classList.remove(styles.highlight) }
  }, [highlightedChart, chartRefs])

  return <DashboardLayout chartRefs={chartRefs} />
}
