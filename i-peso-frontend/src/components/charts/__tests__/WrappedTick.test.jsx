import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarChart, Bar, XAxis, YAxis } from 'recharts'
import { wrapLabel } from '@/utils/wrapLabel'
import WrappedTick from '../WrappedTick'

describe('wrapLabel', () => {
  it('breaks a long name between words, keeping every word', () => {
    expect(wrapLabel('Technical-Vocational Graduate (TESDA)', 18)).toEqual(['Technical-Vocational', 'Graduate (TESDA)'])
    expect(wrapLabel('Information and Communications Technology', 18)).toEqual(['Information and', 'Communications', 'Technology'])
  })

  it('leaves a short name on one line', () => {
    expect(wrapLabel('Welding', 18)).toEqual(['Welding'])
  })

  it('never shortens a name with an ellipsis', () => {
    const lines = wrapLabel('Barangay San Vicente Este Poblacion Norte', 12)
    expect(lines.join(' ')).toBe('Barangay San Vicente Este Poblacion Norte')
    expect(lines.join('')).not.toContain('…')
  })

  it('shows "Not specified" for an empty label', () => {
    expect(wrapLabel('', 18)).toEqual(['Not specified'])
  })
})

describe('WrappedTick in a chart', () => {
  it('draws the full category name on the axis', () => {
    const data = [{ label: 'Information and Communications Technology', value: 4 }]
    const { container } = render(
      <BarChart width={600} height={300} data={data} layout="vertical">
        <XAxis type="number" />
        <YAxis dataKey="label" type="category" width={160} tick={<WrappedTick maxChars={18} />} />
        <Bar dataKey="value" isAnimationActive={false} />
      </BarChart>,
    )

    const lines = [...container.querySelectorAll('tspan')].map((node) => node.textContent)
    expect(lines).toEqual(expect.arrayContaining(['Information and', 'Communications', 'Technology']))
    expect(container.textContent).not.toContain('…')
  })
})
