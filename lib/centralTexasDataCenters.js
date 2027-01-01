// Editorial snapshot. Update evidence and dates together; this is not a live feed.
export const reviewedAt = '2027-01-01'
export const reviewNote = 'January source check: the most recent comparable CBRE figures we located still describe Jan–Jun 2026. The market figures remain unchanged; the review date is not a new measurement period. Riot’s December 30 update reaffirms future delivery targets for its Rockdale AI project.'
export const marketSource = {
  name: 'CBRE · North America Data Center Trends H1 2026',
  url: 'https://www.cbre.com/insights/books/north-america-data-center-trends-h1-2026',
  publishedAt: '2026-08-27',
  fundamentalsFigure: 'https://e.infogram.com/ad25668b-d191-4467-abc2-922af4d77e17',
  constructionFigure: 'https://e.infogram.com/b7fece0f-9115-4dac-be4b-2b8be1a35d17',
}
export const historicalSource = {
  name: 'CBRE · H2 2024 market inventory and construction',
  url: 'https://www.cbre.com/press-releases/atlanta-emerges-as-national-leader-in-data-center-net-absorption',
}
export const marketSnapshots = [
  { period: 'H2 2024', inventory: 191.1, construction: 463.5, sourceUrl: historicalSource.url },
  { period: 'H1 2026', inventory: 243.1, construction: 550.2, sourceUrl: marketSource.url },
]
export const market = { period: 'H1 2026', inventory: 243.1, construction: 550.2, vacancy: 1.4, absorption: 48.5 }

export const regions = ['All regions', 'Austin', 'San Antonio', 'Temple / Waco', 'Wider corridor']
export const statuses = ['All statuses', 'Operational', 'Operating + expansion', 'In development', 'Planned / contracted']

export const projects = [
  {
    id: 'meta-temple', name: 'Temple Data Center', operator: 'Meta', region: 'Temple / Waco', location: 'Temple · Bell County',
    status: 'Operational', capacity: null, capacityBasis: 'IT capacity not published',
    note: 'Serving traffic since July 2026. Meta reports more than $1.2 billion invested in its first operational AI-optimized data center.',
    sourceLabel: 'Meta · opening announcement', sourceDate: '2026-07-22',
    sourceUrl: 'https://datacenters.atmeta.com/2026/07/temple-we-are-online/',
    lat: 31.0982, lon: -97.3428,
  },
  {
    id: 'skybox-hutto', name: 'PowerCampus Austin', operator: 'Skybox / Prologis', region: 'Austin', location: 'Hutto · Williamson County',
    status: 'In development', capacity: 400, capacityBasis: 'Up to 400 MW critical load',
    note: 'Operator lists up to 400 MW of critical load. The separately advertised 600 MW is campus power availability, not delivered IT capacity.',
    sourceLabel: 'Skybox · Austin portfolio', sourceDate: null,
    sourceUrl: 'https://skyboxdatacenters.com/locations/austin',
    lat: 30.5427, lon: -97.5467,
  },
  {
    id: 'stream-satb', name: 'San Antonio West Campus', operator: 'Stream Data Centers', region: 'San Antonio', location: 'West San Antonio · Bexar County',
    status: 'Operating + expansion', capacity: 200, capacityBasis: 'Campus capacity at full build',
    note: 'First building fully leased; 200 MW describes the campus at full build, not the capacity currently operating.',
    sourceLabel: 'Stream · San Antonio portfolio', sourceDate: null,
    sourceUrl: 'https://www.streamdatacenters.com/locations/san-antonio-data-centers/',
    lat: 29.4241, lon: -98.4936,
  },
  {
    id: 'riot-amd', name: 'Rockdale · AMD', operator: 'Riot Platforms', region: 'Wider corridor', location: 'Rockdale · Milam County',
    status: 'Operating + expansion', capacity: 25, capacityBasis: 'Delivered IT load; 50 MW contracted',
    note: '25 MW remains the latest delivered capacity confirmed in the sources checked. The August announcement targeted another 10 MW for November 2026 and 15 MW for May 2027. The January review found no confirmation of the November delivery, so it is not counted as operating.',
    sourceLabel: 'Riot · Q2 2026 results', sourceDate: '2026-08-10',
    sourceUrl: 'https://www.riotplatforms.com/riot-platforms-reports-second-quarter-2026-financial-results-and-strategic-highlights/',
    lat: 30.6555, lon: -97.0014,
  },
  {
    id: 'riot-ai', name: 'Rockdale · AI lab lease', operator: 'Riot Platforms', region: 'Wider corridor', location: 'Rockdale · Milam County',
    status: 'Planned / contracted', capacity: 191, capacityBasis: 'Contracted critical IT capacity',
    note: 'Contracted to an unnamed AI lab. Riot’s December 30 update says construction remains on schedule, with initial 96 MW delivery targeted for December 2027 and full 191 MW deployment for June 2028. Its $573 million interim financing now matures February 28, 2027; long-term financing is still being pursued.',
    sourceLabel: 'Riot · Rockdale financing update', sourceDate: '2026-12-30',
    sourceUrl: 'https://www.riotplatforms.com/riot-extends-573-million-rockdale-interim-financing-facility/',
    lat: 30.6555, lon: -97.0014,
  },
  {
    id: 'tract-caldwell', name: 'Caldwell Valley Technology Park', operator: 'Tract', region: 'Wider corridor', location: 'Caldwell County',
    status: 'Planned / contracted', capacity: 4000, capacityBasis: 'More than 4 GW potential buildout',
    note: 'Nearly 3,000 acres with developer-stated potential above 4 GW. The first 250 MW of utility capacity is contracted for delivery in Jan–Mar 2028. This is planned grid supply, not delivered computing capacity.',
    sourceLabel: 'Tract · land acquisition announcement', sourceDate: '2026-01-13',
    sourceUrl: 'https://www.tract.com/news/tract-closes-on-two-incremental-acquisitions-adding-1458-acres-to-caldwell-valley-technology-park-in-caldwell-county-texas-bringing-total-campus-to-nearly-3000-acres/',
    lat: 29.8849, lon: -97.669,
  },
  {
    id: 'databank-waco', name: 'ACT1 · Waco', operator: 'DataBank', region: 'Temple / Waco', location: 'Waco · McLennan County',
    status: 'Operational', capacity: 0.8, capacityBasis: 'Critical IT load',
    note: 'Downtown colocation facility at 700 Austin Avenue. Operator lists 12 onsite carriers and 14,210 IT square feet.',
    sourceLabel: 'DataBank · ACT1 specifications', sourceDate: null,
    sourceUrl: 'https://www.databank.com/data-centers/waco/waco-700-austin-avenue/',
    lat: 31.5493, lon: -97.1467,
  },
]

export const developments = [
  { date: '2026-12-30', title: 'Rockdale AI project keeps its delivery targets', text: 'Riot extended its $573 million interim financing to February 28, 2027. The 191 MW project remains under development: first delivery is targeted for December 2027, with full deployment by June 2028.', url: 'https://www.riotplatforms.com/riot-extends-573-million-rockdale-interim-financing-facility/', source: 'Riot Platforms' },
  { date: '2026-08-27', title: 'Construction exceeds existing inventory', text: 'CBRE’s H1 2026 wholesale snapshot reports 550.2 MW under construction against 243.1 MW of inventory in Austin–San Antonio.', url: marketSource.url, source: 'CBRE Research' },
  { date: '2026-07-22', title: 'Meta Temple begins serving traffic', text: 'The Temple campus is now operational, adding an AI infrastructure anchor north of Austin.', url: projects[0].sourceUrl, source: 'Meta Data Centers' },
]

export function filterProjects(items, { region = 'All regions', status = 'All statuses', query = '' } = {}) {
  const term = query.trim().toLowerCase()
  return items.filter(item =>
    (region === 'All regions' || item.region === region) &&
    (status === 'All statuses' || item.status === status) &&
    (!term || `${item.name} ${item.operator} ${item.location} ${item.region}`.toLowerCase().includes(term)),
  )
}

export function formatCapacity(value) {
  return value == null ? 'Not disclosed' : `${value.toLocaleString('en-US')} MW`
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

export function formatReportingPeriod(value) {
  return value.replace(/^H1 (\d{4})$/, 'Jan–Jun $1').replace(/^H2 (\d{4})$/, 'Jul–Dec $1')
}

export function projectsToCsv(items) {
  const cell = value => {
    let text = String(value ?? '')
    if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }
  const rows = [
    ['Project', 'Operator', 'Region', 'Location', 'Status', 'Capacity MW', 'Capacity basis', 'Notes', 'Source date', 'Reviewed', 'Source URL'],
    ...items.map(p => [p.name, p.operator, p.region, p.location, p.status, p.capacity ?? 'Not disclosed', p.capacityBasis, p.note, p.sourceDate ?? 'Undated operator page', reviewedAt, p.sourceUrl]),
  ]
  return rows.map(row => row.map(cell).join(',')).join('\r\n')
}
