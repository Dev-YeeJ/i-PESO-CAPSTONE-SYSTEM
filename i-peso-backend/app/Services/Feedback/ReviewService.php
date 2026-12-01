<?php

namespace App\Services\Feedback;

use App\Models\Application;
use App\Models\EmployerReview;
use App\Models\EmployerReviewFlag;
use App\Models\JobSeeker;
use App\Models\PlacementRecord;
use App\Support\FeedbackAspects;
use Illuminate\Validation\ValidationException;

/** Writing, editing and taking back a job seeker's review, under the eligibility rules. */
class ReviewService
{
    public function __construct(private readonly FeedbackEligibility $eligibility) {}

    /**
     * @param  array{type: string, application_id?: int, placement_record_id?: int, ratings: array, recommend: bool, comment?: ?string}  $data
     */
    public function submit(JobSeeker $seeker, array $data, ?string $ip): EmployerReview
    {
        [$employerId, $allowed, $source] = $this->resolveInteraction($seeker, $data);

        // One review per application or hire: the hiring process OR working there.
        $existing = EmployerReview::query()
            ->where('seeker_id', $seeker->seeker_id)
            ->where($source)
            ->exists();
        if ($existing) {
            throw ValidationException::withMessages([
                'type' => 'You already reviewed this company for this job. You can edit your review instead, including what it is about.',
            ]);
        }

        $ratings = $this->validatedRatings($allowed, $data['ratings'] ?? []);
        $comment = $this->cleanComment($data['comment'] ?? null);
        $reasons = ContentScreen::check($comment);

        $review = EmployerReview::create([
            'employer_id' => $employerId,
            'seeker_id' => $seeker->seeker_id,
            ...$source,
            'type' => $data['type'],
            'ratings' => $ratings,
            'recommend' => (bool) $data['recommend'],
            'comment' => $comment,
            'limited' => $this->isLimited($data['type'], $ratings),
            'status' => $reasons === [] ? EmployerReview::PUBLISHED : EmployerReview::HELD,
            'hold_reason' => ContentScreen::describe($reasons),
            'submitted_ip' => $ip,
        ]);

        $this->flagForPeso($review, $reasons);

        return $review;
    }

    /**
     * Edits keep the same review (one per interaction). The seeker may switch
     * what it is about (hiring process ↔ working there) when that kind is
     * allowed for the job. A review PESO hid goes back to PESO instead of
     * reappearing on its own.
     */
    public function update(EmployerReview $review, array $data): EmployerReview
    {
        $type = $data['type'] ?? $review->type;
        if ($type !== $review->type) {
            $review->loadMissing(['application', 'placementRecord']);
            if (! in_array($type, $this->eligibility->allowedTypes($review->application, $review->placementRecord), true)) {
                $this->deny('Reviews are about the company\'s hiring process.');
            }
        }

        // A hiring review rates what the application has reached by now, so an
        // update can add aspects that opened since (after an interview, say).
        $review->loadMissing(['application.interviewSchedules']);
        $allowed = $type === FeedbackAspects::RECRUITMENT && $review->application
            ? $this->scopedAspects($review->application)
            : FeedbackAspects::forReview($type);

        $ratings = $this->validatedRatings($allowed, $data['ratings'] ?? []);
        $comment = $this->cleanComment($data['comment'] ?? null);
        $reasons = ContentScreen::check($comment);

        $wasHidden = $review->status === EmployerReview::HIDDEN;

        $status = match (true) {
            $reasons !== [] => EmployerReview::HELD,
            $wasHidden => EmployerReview::HELD,
            default => EmployerReview::PUBLISHED,
        };

        $review->update([
            'type' => $type,
            'limited' => $this->isLimited($type, $ratings),
            'ratings' => $ratings,
            'recommend' => (bool) $data['recommend'],
            'comment' => $comment,
            'status' => $status,
            'hold_reason' => ContentScreen::describe($reasons) ?? ($wasHidden ? 'Edited after PESO hid it' : null),
            'edited_at' => now(),
        ]);

        if ($reasons !== []) {
            $this->flagForPeso($review, $reasons);
        } elseif ($wasHidden) {
            EmployerReviewFlag::create([
                'review_id' => $review->id,
                'reporter_type' => EmployerReviewFlag::BY_SYSTEM,
                'reason' => 'other',
                'details' => 'The reviewer edited this review after PESO hid it. Check it again.',
            ]);
        }

        return $review;
    }

    /** @return array{0: int, 1: array<string, string>, 2: array} [employer id, aspects to rate, source columns] */
    private function resolveInteraction(JobSeeker $seeker, array $data): array
    {
        $type = $data['type'];

        if (! empty($data['application_id'])) {
            $application = Application::query()
                ->with(['jobVacancy', 'interviewSchedules'])
                ->where('apply_id', $data['application_id'])
                ->where('seeker_id', $seeker->seeker_id)
                ->first();

            if (! $application || ! $application->jobVacancy) {
                $this->deny('That application was not found.');
            }

            $rule = $type === FeedbackAspects::RECRUITMENT
                ? $this->eligibility->recruitment($application)
                : $this->eligibility->employmentFromApplication($application);

            if (! $rule['allowed']) {
                $this->deny($rule['reason']);
            }

            $aspects = $type === FeedbackAspects::RECRUITMENT
                ? $this->scopedAspects($application)
                : FeedbackAspects::forReview($type);

            return [$application->jobVacancy->employer_id, $aspects, ['application_id' => $application->apply_id]];
        }

        if (! empty($data['placement_record_id'])) {
            if ($type !== FeedbackAspects::EMPLOYMENT) {
                $this->deny('Placement-report hires can only get an Employment review.');
            }

            $record = $this->eligibility->linkedPlacements($seeker)->firstWhere('id', (int) $data['placement_record_id']);
            if (! $record) {
                $this->deny('That hire was not found.');
            }

            $rule = $this->eligibility->employmentFromPlacement($record);
            if (! $rule['allowed']) {
                $this->deny($rule['reason']);
            }

            return [$record->employer_id, FeedbackAspects::forReview($type), ['placement_record_id' => $record->id]];
        }

        $this->deny('Choose the application or job this review is about.');
    }

    /** @return array<string, string> the hiring aspects this application has reached, key => label */
    private function scopedAspects(Application $application): array
    {
        return array_intersect_key(FeedbackAspects::RECRUITMENT_ASPECTS, array_flip(ReviewScope::keys($application)));
    }

    /** A hiring review that couldn't rate every aspect yet. */
    private function isLimited(string $type, array $ratings): bool
    {
        return $type === FeedbackAspects::RECRUITMENT
            && count($ratings) < count(FeedbackAspects::RECRUITMENT_ASPECTS);
    }

    /**
     * Every aspect the seeker can rate needs 1-5 stars. Stars for aspects they
     * haven't reached (an older app may send all four) are dropped, not stored.
     *
     * @param  array<string, string>  $aspects
     */
    private function validatedRatings(array $aspects, array $ratings): array
    {
        $clean = [];
        $errors = [];

        foreach ($aspects as $key => $label) {
            $value = $ratings[$key] ?? null;
            if (! is_numeric($value) || (int) $value != $value || $value < 1 || $value > 5) {
                $errors["ratings.{$key}"] = "Rate {$label} from 1 to 5 stars.";

                continue;
            }
            $clean[$key] = (int) $value;
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }

    private function cleanComment(?string $comment): ?string
    {
        $comment = trim((string) $comment);

        return $comment === '' ? null : $comment;
    }

    private function flagForPeso(EmployerReview $review, array $reasons): void
    {
        if ($reasons === []) {
            return;
        }

        EmployerReviewFlag::create([
            'review_id' => $review->id,
            'reporter_type' => EmployerReviewFlag::BY_SYSTEM,
            'reason' => in_array('contact_details', $reasons, true) ? 'personal_information' : (in_array('profanity', $reasons, true) ? 'harassment' : 'other'),
            'details' => 'Automatic check: '.ContentScreen::describe($reasons).'.',
        ]);
    }

    private function deny(string $message): never
    {
        throw ValidationException::withMessages(['type' => $message]);
    }
}
