import { describe, expect, it } from 'vitest'
import { joinLabels, newlyUnlockedByApplication, openActions, scopeAspects } from '../reviews'

const scope = {
  stage: 'shortlisted',
  stage_label: 'Shortlisted',
  aspects: [{ key: 'communication', label: 'Communication' }, { key: 'process', label: 'Recruitment process' }, { key: 'posting_accuracy', label: 'Job posting accuracy' }],
  locked: [{ key: 'professionalism', label: 'Professionalism', reason: 'Opens after your interview.' }],
}

describe('review scope helpers', () => {
  it('turns a scope into the aspects to rate, falling back to all four', () => {
    expect(Object.keys(scopeAspects(scope).aspects)).toEqual(['communication', 'process', 'posting_accuracy'])
    expect(scopeAspects(scope).locked).toHaveLength(1)
    expect(Object.keys(scopeAspects(null).aspects)).toHaveLength(4)
  })

  it('carries each open review its scope', () => {
    const [action] = openActions([{ source: 'application', source_id: 5, employer: { id: 1, name: 'Mill' }, recruitment: { allowed: true, scope } }])
    expect(action.scope.stage_label).toBe('Shortlisted')
  })

  it('lists aspects that opened after a review, by application', () => {
    const opportunities = [
      { source: 'application', source_id: 5, recruitment: { review_id: 9, newly_unlocked: ['process'], scope } },
      { source: 'application', source_id: 6, recruitment: { review_id: 10, newly_unlocked: [], scope } },
    ]
    expect(newlyUnlockedByApplication(opportunities)).toEqual({ 5: ['Recruitment process'] })
  })

  it('joins labels into a sentence', () => {
    expect(joinLabels(['A'])).toBe('A')
    expect(joinLabels(['A', 'B', 'C'])).toBe('A, B and C')
  })
})
