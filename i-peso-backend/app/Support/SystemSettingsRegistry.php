<?php

namespace App\Support;

/**
 * Every setting on Configuration → System Settings: its group, label, help
 * text, type, allowed range and default.
 *
 * `config` names the Laravel config value the setting overrides at boot
 * (see SystemSettings::applyToConfig), so code that already reads that
 * config — the placement report deadline, the reminder commands, chatbot
 * gap logging — follows the setting with no further change.
 *
 * Deliberately NOT here: API keys and passwords (they stay in .env), and
 * rules the office decided on fairness grounds (the 3-review threshold,
 * the 14-day feedback reveal).
 */
final class SystemSettingsRegistry
{
    public const GROUPS = [
        'maintenance' => 'Maintenance',
        'registration' => 'Registration',
        'assistant' => 'Assistant',
        'sms' => 'SMS',
        'employer_rules' => 'Employer rules',
    ];

    /** SMS types staff can switch off, keyed by the message purposes they cover. */
    public const SMS_TYPES = [
        'application_status' => ['label' => 'Application status updates', 'help' => 'Sent to job seekers when an employer moves their application.', 'purposes' => ['application_status']],
        'interview' => ['label' => 'Interview messages', 'help' => 'Scheduled, rescheduled, cancelled, and the reminder before the interview.', 'purposes' => ['interview_scheduled', 'interview_rescheduled', 'interview_cancelled', 'interview_reminder']],
        'employer_verification' => ['label' => 'Employer verification results', 'help' => 'Sent to employers when PESO approves or returns their account.', 'purposes' => ['employer_verification']],
        'job_fair' => ['label' => 'Job fair messages', 'help' => 'Invitations, requirement reminders and participation updates for employers.', 'purposes' => ['job_fair_*']],
    ];

    /** @return array<string, array<string, mixed>> */
    public static function definitions(): array
    {
        $smsTypes = [];
        foreach (self::SMS_TYPES as $type => $meta) {
            $smsTypes["sms.types.{$type}"] = [
                'group' => 'sms', 'type' => 'bool', 'default' => true,
                'label' => $meta['label'], 'help' => $meta['help'],
            ];
        }

        return [
            // ── Maintenance, registration and the assistant ──
            'maintenance.enabled' => [
                'group' => 'maintenance', 'type' => 'bool', 'default' => false,
                'label' => 'Maintenance mode',
                'help' => 'Job seekers, employers and visitors see the message below instead of the portal and app. PESO staff can still sign in and work.',
            ],
            'maintenance.message' => [
                'group' => 'maintenance', 'type' => 'text', 'max' => 300,
                'default' => 'i-PESO is being updated right now. Please try again in a little while — your account and applications are safe.',
                'label' => 'Maintenance message',
                'help' => 'Shown on every page while maintenance mode is on.',
            ],
            'registration.seekers_open' => [
                'group' => 'registration', 'type' => 'bool', 'default' => true,
                'label' => 'Job seeker registration open',
                'help' => 'Turn off to pause new job seeker accounts. Existing accounts are not affected.',
            ],
            'registration.employers_open' => [
                'group' => 'registration', 'type' => 'bool', 'default' => true,
                'label' => 'Employer registration open',
                'help' => 'Turn off to pause new employer accounts, e.g. while verifications are backed up.',
            ],
            'registration.closed_message' => [
                'group' => 'registration', 'type' => 'text', 'max' => 300,
                'default' => 'New registrations are paused for now. Please check back soon, or visit the PESO office for help.',
                'label' => 'Paused registration message',
                'help' => 'Shown to people who try to register while registration is paused.',
            ],
            'chatbot.enabled' => [
                'group' => 'assistant', 'type' => 'bool', 'default' => true,
                'label' => 'Assistant (chatbot)',
                'help' => 'Turn off to hide the chat assistant on the website and stop it answering.',
            ],

            // ── SMS ──
            'sms.enabled' => [
                'group' => 'sms', 'type' => 'bool', 'default' => true,
                'label' => 'Send SMS',
                'help' => 'Master switch. When off, no text message is sent; bell, push and email notifications still go out.',
            ],
            ...$smsTypes,
            'sms.monthly_cap' => [
                'group' => 'sms', 'type' => 'int', 'min' => 0, 'max' => 100000, 'default' => 0,
                'label' => 'Monthly SMS limit',
                'help' => 'Stop sending once this many messages went out this month (each one uses a UniSMS credit). 0 = no limit.',
            ],

            // ── Employer rules ──
            'placement.deadline_day' => [
                'group' => 'employer_rules', 'type' => 'int', 'min' => 1, 'max' => 28, 'default' => 10, 'config' => 'placement_reports.deadline_day',
                'label' => 'Monthly placement report deadline',
                'help' => 'Employers submit each month’s placement report by this day of the next month. For example, 10 means the March report is due on April 10. Use a day from 1 to 28 so it exists in every month.',
            ],
            'placement.reminder_offsets' => [
                'group' => 'employer_rules', 'type' => 'int_list', 'min' => -30, 'max' => 28, 'max_items' => 5, 'default' => [3, 0, -7], 'config' => 'placement_reports.reminder_offsets',
                'label' => 'Placement report reminder schedule',
                'help' => 'When i-PESO reminds employers who haven’t submitted their placement report yet. Add each reminder as a number of days: 3 = three days before the deadline, 0 = on the deadline, -7 = seven days after it (overdue). Employers who already submitted are not reminded.',
            ],
            'permits.reminder_days' => [
                'group' => 'employer_rules', 'type' => 'int_list', 'min' => 0, 'max' => 90, 'max_items' => 6, 'default' => [30, 14, 7, 1, 0], 'config' => 'permits.reminder_days',
                'label' => 'Mayor’s Permit renewal reminders',
                'help' => 'When i-PESO reminds an employer that their Mayor’s Permit is about to expire, so they renew it in time. Add each reminder as days before the expiry date: 30 = thirty days before, 0 = on the expiry date.',
            ],
        ];
    }

    public static function exists(string $key): bool
    {
        return array_key_exists($key, self::definitions());
    }

    public static function defaults(): array
    {
        return array_map(fn (array $definition) => $definition['default'], self::definitions());
    }

    /** Validation rules for one setting's value. */
    public static function rules(string $key): array
    {
        $definition = self::definitions()[$key];

        return match ($definition['type']) {
            'bool' => ['required', 'boolean'],
            'int' => ['required', 'integer', 'min:'.$definition['min'], 'max:'.$definition['max']],
            'text' => ['required', 'string', 'min:10', 'max:'.$definition['max']],
            'int_list' => ['present', 'array', 'max:'.$definition['max_items']],
        };
    }

    public static function itemRules(string $key): array
    {
        $definition = self::definitions()[$key];

        return ['integer', 'min:'.$definition['min'], 'max:'.$definition['max']];
    }

    /** Cast an incoming value to the setting's type (lists de-duplicated and sorted, high to low). */
    public static function cast(string $key, mixed $value): mixed
    {
        return match (self::definitions()[$key]['type']) {
            'bool' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'int' => (int) $value,
            'text' => trim((string) $value),
            'int_list' => collect($value)->map(fn ($v) => (int) $v)->unique()->sortDesc()->values()->all(),
        };
    }

    /** The SMS type a message purpose belongs to, or null for purposes that can't be switched off. */
    public static function smsTypeFor(string $purpose): ?string
    {
        foreach (self::SMS_TYPES as $type => $meta) {
            foreach ($meta['purposes'] as $pattern) {
                if ($pattern === $purpose || (str_ends_with($pattern, '*') && str_starts_with($purpose, rtrim($pattern, '*')))) {
                    return $type;
                }
            }
        }

        return null;
    }
}
