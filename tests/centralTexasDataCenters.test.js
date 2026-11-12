import { describe, expect, it } from 'vitest'
import { projects, filterProjects, projectsToCsv, formatCapacity } from '../lib/centralTexasDataCenters'

describe('Central Texas project exploration', () => {
  it('combines region, status, and case-insensitive operator or location search', () => {
    expect(filterProjects(projects, { region: 'Temple / Waco', status: 'Operational', query: '  META  ' }).map(p => p.id)).toEqual(['meta-temple'])
    expect(filterProjects(projects, { region: 'San Antonio', query: 'Waco' })).toEqual([])
    expect(filterProjects(projects, { query: 'Rockdale' }).length).toBeGreaterThan(0)
    expect(filterProjects(projects, {})).toEqual(projects)
  })

  it('keeps undisclosed capacity distinct from zero', () => {
    expect(formatCapacity(null)).toBe('Not disclosed')
    expect(formatCapacity(0)).toBe('0 MW')
    expect(formatCapacity(0.8)).toBe('0.8 MW')
  })

  it('exports only the supplied records with provenance, escaped fields, and safe spreadsheet cells', () => {
    const csv = projectsToCsv([{ ...projects[0], name: '=SUM(1,2)', note: 'A "quoted" note, with\na newline' }])
    expect(csv).toContain("'=SUM(1,2)")
    expect(csv).toContain('"A ""quoted"" note, with\na newline"')
    expect(csv).toContain('Source URL')
    expect(csv).toContain(projects[0].sourceUrl)
    expect(csv).not.toContain(projects[1].name)
  })
})
