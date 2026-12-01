<?php

namespace App\Services\Feedback;

use App\Models\Application;
use App\Models\InterviewSchedule;
use App\Support\FeedbackAspects;
use Carbon\CarbonInterface;

/**
 * What a job seeker can fairly rate about a company's hiring process, based on
 * what actually happened between them. Someone who only tapped "Apply" has
 * seen the job posting, nothing else, so that is all they rate. Each step
 * further (a reply, a shortlist, an interview) opens the aspects it shows.
 *
 *   Stage                          Job posting  Communication  Process  Professionalism
 *   Applied, no reply yet               ✓
 *   No reply after 14 days              ✓            ✓
 *   Not selected (no interview)         ✓            ✓
 *   Shortlisted / interview invite      ✓            ✓            ✓
 *   Interviewed, or hired               ✓            ✓            ✓            ✓
 *   Withdrew: whatever was reached before withdrawing
 *
 * Every review still feeds the same company summary: each aspect averages
 * only the people who could rate it.
 */
final class ReviewScope
{
    /** Days without any reply after which the silence itself says something about communication. */
    public const NO_RESPONSE_DAYS = 14;

    private const POSTING = ['posting_accuracy'];

    private const RESPONDED = ['posting_accuracy', 'communication'];

    private const IN_PROCESS = ['posting_accuracy', 'communication', 'process'];

    private const ALL = ['posting_accuracy', 'communication', 'process', 'professionalism'];

    private const STAGES = [
        'applied' => ['label' => 'Applied, waiting for a reply', 'aspects' => self::POSTING],
        'no_response' => ['label' => 'No reply after '.self::NO_RESPONSE_DAYS.' days', 'aspects' => self::RESPONDED],
        'not_selected' => ['label' => 'Not selected', 'aspects' => self::RESPONDED],
        'withdrawn' => ['label' => 'You withdrew', 'aspects' => self::POSTING],
        'shortlisted' => ['label' => 'Shortlisted', 'aspects' => self::IN_PROCESS],
        'interview_scheduled' => ['label' => 'Invited to an interview', 'aspects' => self::IN_PROCESS],
        'interviewed' => ['label' => 'Interviewed', 'aspects' => self::ALL],
        'hired' => ['label' => 'Hired', 'aspects' => self::ALL],
    ];

    /**
     * @return array{stage: string, stage_label: string, aspects: list<array{key: string, label: string}>, locked: list<array{key: string, label: string, reason: string}>}
     */
    public static function for(Application $application, ?CarbonInterface $now = null): array
    {
        $now ??= now();
        $stage = self::stage($application, $now);
        $allowed = self::STAGES[$stage]['aspects'];

        $aspects = [];
        $locked = [];
        foreach (FeedbackAspects::RECRUITMENT_ASPECTS as $key => $label) {
            if (in_array($key, $allowed, true)) {
                $aspects[] = ['key' => $key, 'label' => $label];
            } else {
                $locked[] = ['key' => $key, 'label' => $label, 'reason' => self::lockedReason($key, $stage)];
            }
        }

        return [
            'stage' => $stage,
            'stage_label' => self::STAGES[$stage]['label'],
            'aspects' => $aspects,
            'locked' => $locked,
        ];
    }

    /** @return list<string> the aspect keys this application may rate */
    public static function keys(Application $application, ?CarbonInterface $now = null): array
    {
        return array_column(self::for($application, $now)['aspects'], 'key');
    }

    public static function stage(Application $application, CarbonInterface $now): string
    {
        $interviews = $application->relationLoaded('interviewSchedules')
            ? $application->interviewSchedules
            : $application->interviewSchedules()->get();

        $phases = $interviews->map(fn (InterviewSchedule $interview) => $interview->phase($now));
        $interviewed = $phases->contains(fn ($phase) => in_array($phase, ['ended', 'in_progress'], true));
        // A cancelled invite still meant the employer replied and moved them forward.
        $invited = $interviews->isNotEmpty();

        return match (true) {
            $application->status === 'hired' => 'hired',
            $interviewed => 'interviewed',
            $invited, $application->status === 'interview' => 'interview_scheduled',
            $application->status === 'shortlisted' => 'shortlisted',
            $application->status === 'rejected' => 'not_selected',
            self::waitedWithoutReply($application, $now) => 'no_response',
            $application->status === 'withdrawn' => 'withdrawn',
            default => 'applied',
        };
    }

    /**
     * Pending or only viewed by the employer for 14+ days. For a withdrawn
     * application, it counts if they had already waited that long when they withdrew.
     */
    private static function waitedWithoutReply(Application $application, CarbonInterface $now): bool
    {
        if (! in_array($application->status, ['pending', 'reviewed', 'withdrawn'], true) || ! $application->created_at) {
            return false;
        }

        $until = $application->status === 'withdrawn'
            ? ($application->status_changed_at ?? $application->updated_at ?? $now)
            : $now;

        return $application->created_at->copy()->addDays(self::NO_RESPONSE_DAYS)->lte($until);
    }

    private static function lockedReason(string $key, string $stage): string
    {
        // Final outcomes: nothing more will open, so say why rather than "unlocks…".
        if ($stage === 'withdrawn') {
            return 'You withdrew before the employer replied.';
        }
        if ($stage === 'not_selected') {
            return $key === 'professionalism'
                ? 'Only applicants who were interviewed can rate this.'
                : 'Only applicants who were shortlisted or invited to an interview can rate this.';
        }

        return match ($key) {
            'communication' => 'Opens once the employer replies, or after '.self::NO_RESPONSE_DAYS.' days with no reply.',
            'process' => 'Opens if you are shortlisted or invited to an interview.',
            default => 'Opens after your interview.',
        };
    }
}
