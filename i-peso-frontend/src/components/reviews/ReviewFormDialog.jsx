import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Lock, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { reviewService } from '@/services/reviewService'
import { aspectsFor, scopeAspects } from '@/utils/reviews'
import { StarInput } from './StarRating'

const HINTS = {
  communication: 'Did they keep you informed and reply on time?',
  process: 'Was it organized and fair?',
  professionalism: 'Were you treated with respect?',
  posting_accuracy: 'Did the job posting describe the job honestly?',
  work_environment: 'Safety, cleanliness, how coworkers treat each other.',
  management: 'How supervisors communicate and treat staff.',
  job_accuracy: 'Pay, duties and schedule compared with the posting.',
  overall: 'Your experience working there so far.',
}

/**
 * Write or edit THE review of one application: a review of the company's
 * hiring process, open from the moment the seeker applies. It asks only about
 * what the seeker went through (the API's "scope"): someone who just applied
 * rates the job posting; a reply, a shortlist and an interview each open more.
 * Closed aspects are listed with why, so nothing looks missing. A review
 * written earlier about working there keeps its own questions when edited.
 * target: { source: 'application', sourceId, employerName, jobTitle, scope }
 * existing: the seeker's own review when editing.
 */
export default function ReviewFormDialog({ target, existing, onClose, onSaved }) {
  const isEdit = !!existing
  const type = existing?.type ?? 'recruitment'
  const employment = type === 'employment'
  const scoped = scopeAspects(existing ? existing.scope : target?.scope)
  const aspects = employment ? aspectsFor(type) : scoped.aspects
  const locked = employment ? [] : scoped.locked
  // Opened since they last saved (e.g. after the interview).
  const isNew = (key) => isEdit && !employment && existing.ratings_map?.[key] == null

  const [ratings, setRatings] = useState(() => existing?.ratings_map ?? {})
  const [recommend, setRecommend] = useState(existing ? existing.recommend : null)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [agree, setAgree] = useState(isEdit)
  const [errors, setErrors] = useState({})

  const save = useMutation({
    mutationFn: () => {
      // Only the ratings for what this review is about.
      const body = {
        type,
        ratings: Object.fromEntries(Object.keys(aspects).filter((key) => ratings[key]).map((key) => [key, ratings[key]])),
        recommend,
        comment: comment.trim() || null,
      }
      if (isEdit) return reviewService.update(existing.id, body)
      return reviewService.submit({ ...body, application_id: target.sourceId, agree_guidelines: agree })
    },
    onSuccess: (data) => onSaved(data),
    onError: (error) => {
      const fieldErrors = Object.fromEntries(Object.entries(error?.response?.data?.errors ?? {}).map(([key, messages]) => [key, messages[0]]))
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: error?.response?.data?.message ?? 'Your review could not be saved. Please try again.' })
    },
  })

  const submit = (event) => {
    event.preventDefault()
    const next = {}
    Object.entries(aspects).forEach(([key, label]) => {
      if (!ratings[key]) next[`ratings.${key}`] = `Rate ${label.toLowerCase()}.`
    })
    if (recommend === null) next.recommend = 'Choose yes or no.'
    if (!isEdit && !agree) next.agree_guidelines = 'Please confirm your review follows the guidelines.'
    setErrors(next)
    if (!Object.keys(next).length) save.mutate()
  }

  const employerName = existing?.employer?.name ?? target.employerName
  const jobTitle = existing?.job_title ?? target.jobTitle

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review {employerName}</DialogTitle>
          <DialogDescription>
            {jobTitle ? `${jobTitle} · ` : ''}{employment ? 'Working here' : 'Hiring process'}
          </DialogDescription>
        </DialogHeader>

        <p className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Your name is never shown. Others see you as a <strong>Verified applicant</strong>.
            {!employment && ' Rate how the hiring was handled, not whether you got the job.'}
          </span>
        </p>
        {!employment && scoped.stageLabel && (
          <p className="text-sm text-slate-600">
            Your application: <strong className="text-slate-800">{scoped.stageLabel}</strong>. You rate what you went through, so your review counts only where you saw it for yourself.
          </p>
        )}
        {errors.form && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</p>}
        {errors.type && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errors.type}</p>}

        <form id="review-form" onSubmit={submit} noValidate className="space-y-5">

          {Object.entries(aspects).map(([key, label]) => (
            <div key={key}>
              {isNew(key) && <span className="mb-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800 ring-1 ring-blue-200">New: you can rate this now</span>}
              <StarInput
                label={label}
                value={ratings[key] ?? 0}
                onChange={(value) => { setRatings((current) => ({ ...current, [key]: value })); setErrors((current) => ({ ...current, [`ratings.${key}`]: undefined })) }}
                error={errors[`ratings.${key}`]}
              />
              <p className="mt-0.5 text-xs text-slate-500">{HINTS[key]}</p>
            </div>
          ))}

          {locked.length > 0 && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3" data-testid="locked-aspects">
              <p className="text-xs font-bold text-slate-600">Not part of your review yet</p>
              <ul className="mt-2 space-y-2">
                {locked.map((aspect) => (
                  <li key={aspect.key} className="flex gap-2 text-sm">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <span><span className="font-semibold text-slate-500">{aspect.label}</span> <span className="text-xs text-slate-500">· {aspect.reason}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-bold text-slate-800">{employment ? 'Would you recommend working here?' : 'Would you recommend applying here?'}</legend>
            <div className="mt-2 flex gap-2">
              {[[true, 'Yes'], [false, 'No']].map(([value, text]) => (
                <label key={text} className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-bold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-600 ${recommend === value ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'}`}>
                  <input type="radio" name="recommend" className="sr-only" checked={recommend === value} onChange={() => { setRecommend(value); setErrors((current) => ({ ...current, recommend: undefined })) }} />
                  {text}
                </label>
              ))}
            </div>
            {errors.recommend && <p className="mt-1 text-xs font-medium text-red-600">{errors.recommend}</p>}
          </fieldset>

          <label className="block text-sm font-bold text-slate-800">
            Your experience <span className="font-normal text-slate-500">(optional)</span>
            <textarea
              rows={4}
              maxLength={2000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder={employment ? 'What is it like to work there?' : 'What went well, and what could be better?'}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
            <span className="mt-1 flex justify-between text-xs font-normal text-slate-500">
              <span>Don't include names, phone numbers or other personal details.</span>
              <span>{comment.length}/2000</span>
            </span>
            {errors.comment && <span className="mt-1 block text-xs font-medium text-red-600">{errors.comment}</span>}
          </label>

          {!isEdit && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-0.5" />
                <span>
                  This is my honest experience and follows the <a href="/review-guidelines" target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline-offset-2 hover:underline">community guidelines</a>: no insults, discrimination,
                  accusations I can't back up, or anyone's personal information. PESO can hide reviews that break them.
                </span>
              </label>
              {errors.agree_guidelines && <p className="text-xs font-medium text-red-600">{errors.agree_guidelines}</p>}
            </div>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form="review-form" loading={save.isPending}>{isEdit ? 'Save changes' : 'Submit review'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
