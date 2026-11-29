import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ExportChart from '../ExportChart'

const LONG = 'Information and Communications Technology Specialist'
const words = (container) => [...container.querySelectorAll('tspan')].map((node) => node.textContent).join(' ')

describe('ExportChart labels', () => {
  it('prints full category names on horizontal bars', () => {
    const { container } = render(<ExportChart spec={{ kind: 'bar', items: [{ label: LONG, value: 5 }, { label: 'Welding', value: 2 }] }} />)

    expect(words(container)).toContain(LONG)
    expect(container.textContent).not.toContain('…')
  })

  it('prints full names under each column', () => {
    const spec = { kind: 'columns', rows: [{ x: LONG, applied: 3 }, { x: 'Sales', applied: 1 }], series: [{ key: 'applied', label: 'Applied' }] }
    const { container } = render(<ExportChart spec={spec} />)

    expect(words(container)).toContain(LONG)
    expect(container.textContent).not.toContain('…')
  })

  it('prints full names in the donut legend', () => {
    const { container } = render(<ExportChart spec={{ kind: 'donut', items: [{ label: `${LONG} and Data Analyst Graduates`, value: 5 }, { label: 'Other', value: 1 }] }} />)

    expect(container.textContent).toContain(`${LONG} and Data Analyst Graduates`)
    expect(container.textContent).not.toContain('…')
  })
})
