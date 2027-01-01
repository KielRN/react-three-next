'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import DashboardHeader from './DashboardHeader'
import MarketCapacityChart from './charts/MarketCapacityChart'
import DataCenterMap from './charts/DataCenterMap'
import { RegionalWatchlistChart, WatchlistStageChart } from './charts/WatchlistCharts'
import MarketTelemetry from './charts/MarketTelemetry'
import {
  market, marketSource, historicalSource, marketSnapshots, projects, regions, statuses,
  developments, filterProjects, projectsToCsv, formatCapacity, formatDate, formatReportingPeriod, reviewedAt, reviewNote,
} from '../../../../lib/centralTexasDataCenters'
import styles from './Dashboard.module.css'

function SourceLink({ href, children, className }) {
  return <a className={className} href={href} target='_blank' rel='noopener noreferrer'>{children} <span aria-hidden='true'>↗</span></a>
}

function Status({ value }) {
  return <span className={`${styles.status} ${value === 'Operational' ? styles.operational : ''}`}><span />{value}</span>
}

export default function DashboardLayout({ chartRefs }) {
  const [region, setRegion] = useState('All regions')
  const [status, setStatus] = useState('All statuses')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(projects[0].id)
  const filtered = useMemo(() => filterProjects(projects, { region, status, query }), [region, status, query])
  const selected = filtered.find(p => p.id === selectedId) || filtered[0]
  const nearbyRecords = selected ? filtered.filter(p => p.lat === selected.lat && p.lon === selected.lon) : []
  const hasFilters = region !== 'All regions' || status !== 'All statuses' || query !== ''

  function resetFilters() { setRegion('All regions'); setStatus('All statuses'); setQuery('') }

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(['\uFEFF', projectsToCsv(filtered)], { type: 'text/csv;charset=utf-8;' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `central-texas-data-centers-${reviewedAt}.csv`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className={styles.dashboard}>
      <a href='#dashboard-main' className={styles.skipLink}>Skip to dashboard</a>
      <div className={styles.container}>
        <DashboardHeader />
        <main id='dashboard-main'>
          <section id='market-capacity' ref={chartRefs['market-capacity']} className={styles.section} aria-labelledby='market-title'>
            <div className={styles.sectionHeading}>
              <div><p className={styles.eyebrow}>01 / MARKET OVERVIEW</p><h2 id='market-title'>Market capacity & activity</h2></div>
              <span className={styles.period}>Austin–San Antonio · {formatReportingPeriod(market.period)}</span>
            </div>
            <p className={styles.scope}>These figures cover the Austin–San Antonio data centers tracked by CBRE, not all of Texas. CBRE tracks the wholesale market: large blocks of data center capacity leased to business customers.</p>
            <div className={styles.unitGuide}><strong>How to read the numbers</strong><p><b>MW means megawatts:</b> how much electrical power the data centers can support at one time. It is a measure of power capacity, not a count of buildings or the amount of electricity used over a month.</p></div>
            <div className={styles.metrics}>
              {[
                { label: 'Existing power capacity', value: market.inventory, unit: 'MW', caption: 'Capacity already in place', figure: marketSource.fundamentalsFigure },
                { label: 'Power capacity being built', value: market.construction, unit: 'MW', caption: 'Under construction; not yet online', figure: marketSource.constructionFigure },
                { label: 'Capacity available to lease', value: market.vacancy, unit: '%', caption: 'Share of existing capacity unleased', figure: marketSource.fundamentalsFigure },
                { label: 'Net increase in leased capacity', value: market.absorption, unit: 'MW', caption: `Change during ${formatReportingPeriod(market.period)}`, figure: marketSource.fundamentalsFigure },
              ].map((metric, index) => (
                <article className={styles.metric} key={metric.label}>
                  <div className={styles.metricTop}><span>{metric.label}</span><SourceLink href={metric.figure}><span className={styles.srOnly}>Source for {metric.label}</span></SourceLink></div>
                  <p className={index === 1 ? styles.goldValue : ''}>{metric.value.toFixed(1)}<span>{metric.unit}</span></p>
                  <small>{metric.caption}</small>
                </article>
              ))}
            </div>
            <div className={styles.overviewGrid}>
              <MarketCapacityChart data={marketSnapshots} />
              <div ref={chartRefs['regional-comparison']} id='regional-comparison' className={styles.chartAnchor}><RegionalWatchlistChart projects={projects} /></div>
            </div>
            <div className={styles.secondaryCharts}>
              <div ref={chartRefs['market-segmentation']} id='market-segmentation' className={styles.chartAnchor}><WatchlistStageChart projects={projects} /></div>
              <div ref={chartRefs.forecast} id='forecast' className={styles.chartAnchor}><MarketTelemetry market={market} sourceUrl={marketSource.url} /></div>
            </div>
              <aside className={`${styles.contextPanel} ${styles.readingStrip}`}>
                <p className={styles.eyebrow}>WHAT THIS MEANS</p><h3>More capacity is on the way.</h3>
                <p>The power capacity being built is <strong>{(market.construction / market.inventory).toFixed(2)} times</strong> the existing capacity in this tracked market. It is not available yet: projects still need power connections, permits, and completed construction.</p>
                <div className={styles.contextRule} /><p className={styles.contextLabel}>A wider lens, a different measure</p>
                <p>JLL reports 1.7 GW completed across Austin–San Antonio in H1 2026. Its market coverage differs from CBRE’s wholesale series; the figures are presented separately.</p>
                <SourceLink href='https://www.jll.com/en-us/newsroom/data-center-demand-exceeds-expectations-in-h1-2026'>Read JLL’s market update</SourceLink>
              </aside>
          </section>

          <section id='map' ref={chartRefs.map} className={styles.section} aria-labelledby='explorer-title'>
            <div className={styles.sectionHeading}>
              <div><p className={styles.eyebrow}>02 / PROJECT EXPLORER</p><h2 id='explorer-title'>Central Texas project map</h2></div>
              <button className={styles.outlineButton} onClick={exportCsv} disabled={!filtered.length}>Export {filtered.length} records <span aria-hidden='true'>↓</span></button>
            </div>
            <p className={styles.scope}>Explore selected projects, not a complete count of data centers. Each entry explains whether its power capacity is already operating, promised to a customer, or planned for a future buildout.</p>
            <div className={styles.filters}>
              <label className={styles.searchField}><span className={styles.srOnly}>Search projects</span><svg viewBox='0 0 24 24' fill='none' aria-hidden='true'><circle cx='10.5' cy='10.5' r='6.5' /><path d='m16 16 4 4' /></svg><input type='search' placeholder='Search operator, project, or city…' value={query} onChange={e => setQuery(e.target.value)} /></label>
              <label className={styles.selectField}><span>Region</span><select value={region} onChange={e => setRegion(e.target.value)}>{regions.map(r => <option key={r}>{r}</option>)}</select></label>
              <label className={styles.selectField}><span>Status</span><select value={status} onChange={e => setStatus(e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
              {hasFilters && <button onClick={resetFilters} className={styles.textButton}>Clear filters</button>}
            </div>
            <p className={styles.resultCount} aria-live='polite'>{filtered.length} of {projects.length} project records{hasFilters ? ' match your filters' : ' · select a location or project to explore'}</p>
            <div className={styles.explorerGrid}>
              <DataCenterMap projects={filtered} selectedId={selected?.id} onSelect={setSelectedId} />
              <aside className={styles.projectDetail} aria-label='Selected project'>
                {selected ? <>
                  <div className={styles.detailTop}><span className={styles.eyebrow}>PROJECT IN FOCUS</span><span className={styles.recordNumber}>{String(projects.findIndex(p => p.id === selected.id) + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</span></div>
                  <p className={styles.operator}>{selected.operator}</p><h3>{selected.name}</h3><p className={styles.location}>{selected.location}</p>
                  {nearbyRecords.length > 1 && <label className={styles.locationChooser}><span>Project at this location</span><select value={selected.id} onChange={event => setSelectedId(event.target.value)}>{nearbyRecords.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
                  <Status value={selected.status} />
                  <div className={styles.capacity}><strong>{selected.id === 'tract-caldwell' ? '>4,000 MW' : formatCapacity(selected.capacity)}</strong><span>{selected.capacityBasis}</span></div>
                  <p className={styles.projectNote}>{selected.note}</p>
                  <div className={styles.detailSource}><SourceLink href={selected.sourceUrl}>{selected.sourceLabel}</SourceLink><span>{selected.sourceDate ? `Published ${formatDate(selected.sourceDate)}` : `Undated operator page · reviewed ${formatDate(reviewedAt)}`}</span></div>
                </> : <div className={styles.empty}><h3>No matching projects</h3><p>Try a different operator, region, or status.</p><button className={styles.outlineButton} onClick={resetFilters}>Clear filters</button></div>}
              </aside>
            </div>
            <p className={styles.tableHint}>Swipe the table to see capacity and sources <span aria-hidden='true'>→</span></p>
            <div className={styles.tableWrapper}>
              <table className={styles.projectTable}>
                <caption className={styles.srOnly}>Project watchlist. Capacities have different definitions and must not be totaled.</caption>
                <thead><tr><th scope='col'>Project / operator</th><th scope='col'>Location</th><th scope='col'>Project stage</th><th scope='col'>Power capacity & meaning</th><th scope='col'>Source</th></tr></thead>
                <tbody>{filtered.map(project => <tr key={project.id} className={selected?.id === project.id ? styles.selectedRow : ''}>
                  <td><button className={styles.projectButton} aria-pressed={selected?.id === project.id} onClick={() => setSelectedId(project.id)}>{project.name} <span aria-hidden='true'>↗</span></button><span className={styles.tableSecondary}>{project.operator}</span></td>
                  <td>{project.location}<span className={styles.tableSecondary}>{project.region}</span></td>
                  <td><Status value={project.status} /></td>
                  <td><span className={styles.tableCapacity}>{project.id === 'tract-caldwell' ? '>4,000 MW' : formatCapacity(project.capacity)}</span><span className={styles.tableSecondary}>{project.capacityBasis}</span></td>
                  <td><SourceLink href={project.sourceUrl}>Source<span className={styles.srOnly}> for {project.name}</span></SourceLink><span className={styles.tableSecondary}>{project.sourceDate ? formatDate(project.sourceDate) : `Undated · reviewed ${formatDate(reviewedAt)}`}</span></td>
                </tr>)}</tbody>
              </table>
              {!filtered.length && <div className={styles.tableEmpty}>No projects match these filters.</div>}
            </div>
            <p className={styles.footnote}>Multiple records can describe one campus. Map markers identify approximate localities, not verified facility entrances. Source dates describe the evidence available, not a real-time status feed.</p>
          </section>

          <section id='developments' className={styles.section} aria-labelledby='developments-title'>
            <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>03 / DEVELOPMENTS</p><h2 id='developments-title'>What changed.</h2></div><span className={styles.period}>Selected source updates</span></div>
            <div className={styles.newsGrid}>{developments.map(item => <article className={styles.newsItem} key={item.title}><time dateTime={item.date}>{formatDate(item.date)}</time><h3>{item.title}</h3><p>{item.text}</p><SourceLink href={item.url}>{item.source}</SourceLink></article>)}</div>
          </section>

          <section id='sources' ref={chartRefs.sources} className={`${styles.section} ${styles.sourcesSection}`} aria-labelledby='sources-title'>
            <div><p className={styles.eyebrow}>04 / SOURCES & METHODOLOGY</p><h2 id='sources-title'>Know what you’re comparing.</h2><p className={styles.scope}>Source-checked research. Last updated <time dateTime={reviewedAt}>{formatDate(reviewedAt)}</time>. Reporting periods and publication dates remain visible because research dates are not measurement dates.</p></div>
            <p className={styles.scope}>{reviewNote}</p>
            <div className={styles.methodGrid}>
              <div><h3>One series for market fundamentals</h3><p>The KPI strip and comparison chart use CBRE’s Austin–San Antonio wholesale market observations. H2 2024 and H1 2026 are separate snapshots, not an annual forecast. No Waco or Temple market total is inferred.</p><ul><li><SourceLink href={marketSource.url}>{marketSource.name}</SourceLink> · Aug 27, 2026</li><li><SourceLink href={marketSource.fundamentalsFigure}>Figure 2 · inventory, vacancy, absorption</SourceLink></li><li><SourceLink href={marketSource.constructionFigure}>Figure 7 · under-construction capacity</SourceLink></li><li><SourceLink href={historicalSource.url}>{historicalSource.name}</SourceLink></li></ul></div>
              <div><h3>Project capacity is not a market total</h3><p>Operator records retain their own definitions: delivered IT load, contracted capacity, or potential campus buildout. Utility supply is not IT capacity. Undisclosed capacity stays undisclosed, and future delivery targets stay targets.</p><p>Every project links to its operator source. Undated pages show the review date. The project list is curated and may omit facilities; it must not be summed into a regional inventory estimate.</p></div>
            </div>
            <div className={styles.archive}><div><strong>Looking for the original research?</strong><span>The 2025 article and PDF remain available as historical background. Their forecasts are not the current market snapshot.</span></div><Link href='/blog/central-texas-data-centers-2025'>Read the 2025 archive <span aria-hidden='true'>↗</span></Link></div>
          </section>
        </main>
        <footer className={styles.footer}><Link href='/'>Texas AI Consulting</Link><span>Practical intelligence. Clear sources.</span><a href='mailto:elliott@texasaiconsulting.com'>Discuss your project <span aria-hidden='true'>↗</span></a></footer>
      </div>
    </div>
  )
}
