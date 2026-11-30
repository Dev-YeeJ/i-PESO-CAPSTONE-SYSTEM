<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Once;

/**
 * PESO Urdaneta's positions, from the office's organizational chart.
 *
 * A position is what a person *is* in the office (their box on the chart);
 * their access role is what they can *open* in the system. Picking a
 * position pre-selects its default role, which the system administrator can
 * still change.
 *
 * Positions live in the `staff_positions` table (Position Management): the system
 * administrator can add, rename and remove them. The five below are the built-in ones
 * the table is seeded with, and the list used before that table exists.
 */
final class StaffPositions
{
    /** The head of the office, and the system administrator: manages every account. */
    public const OFFICE_MANAGER = 'peso_office_manager';

    public const LAW_ENFORCEMENT_OFFICER = 'special_law_enforcement_officer';

    public const ADMINISTRATIVE_AIDE = 'administrative_aide';

    public const OJT_INTERN = 'ojt_intern';

    /** DOLE Government Internship Program beneficiary placed at PESO (graduates, usually 3–6 months). */
    public const GIP_BENEFICIARY = 'gip_beneficiary';

    /**
     * Positions placed for a fixed period, and the placement details each must have.
     * None are asked for any more: the Add staff member form no longer collects school,
     * course or placement dates. An account that already has an end date on file still
     * closes itself after it (ojt:end-internships).
     */
    public const FIXED_TERM = [
        self::OJT_INTERN => [],
        self::GIP_BENEFICIARY => [],
    ];

    /** The office's organizational chart: seeded into staff_positions, never removable. */
    public const BUILT_IN = [
        self::OFFICE_MANAGER => [
            'label' => 'PESO Office Manager',
            'title' => 'City Government Assistant Department Head / Public Employment Service Office Manager',
            'default_role' => 'administrator',
            'reports_to' => null,
        ],
        self::LAW_ENFORCEMENT_OFFICER => [
            'label' => 'Special Law Enforcement Officer',
            'title' => 'Special Law Enforcement Officer',
            'default_role' => 'law-enforcement-officer',
            'reports_to' => self::OFFICE_MANAGER,
        ],
        self::ADMINISTRATIVE_AIDE => [
            'label' => 'Administrative Aide',
            'title' => 'Administrative Aide',
            'default_role' => 'administrative-aide',
            'reports_to' => self::OFFICE_MANAGER,
        ],
        self::OJT_INTERN => [
            'label' => 'OJT / Intern',
            'title' => 'On-the-Job Trainee / Intern',
            'default_role' => 'ojt-intern',
            'reports_to' => self::OFFICE_MANAGER,
        ],
        self::GIP_BENEFICIARY => [
            'label' => 'GIP Beneficiary',
            'title' => 'Government Internship Program (GIP) Beneficiary',
            'default_role' => 'gip-beneficiary',
            'reports_to' => self::OFFICE_MANAGER,
        ],
    ];

    public static function isFixedTerm(?string $position): bool
    {
        return $position !== null && array_key_exists($position, self::FIXED_TERM);
    }

    /** The placement fields a position must have filled in ([] for regular staff). */
    public static function placementFields(?string $position): array
    {
        return self::FIXED_TERM[$position] ?? [];
    }

    /**
     * Every position, in chart order: value => [label, title, default_role, reports_to, is_system].
     * Read once per request; call flush() after changing positions.
     */
    public static function all(): array
    {
        return once(function () {
            if (Schema::hasTable('staff_positions')) {
                $rows = DB::table('staff_positions')->orderBy('sort_order')->orderBy('id')->get();
                if ($rows->isNotEmpty()) {
                    return $rows->mapWithKeys(fn ($row) => [$row->value => [
                        'label' => $row->label,
                        'title' => $row->title,
                        'default_role' => $row->default_role,
                        'reports_to' => $row->reports_to,
                        'is_system' => (bool) $row->is_system,
                    ]])->all();
                }
            }

            return array_map(fn (array $position) => $position + ['is_system' => true], self::BUILT_IN);
        });
    }

    public static function flush(): void
    {
        Once::flush();
    }

    public static function keys(): array
    {
        return array_keys(self::all());
    }

    public static function label(?string $position): ?string
    {
        return $position ? (self::all()[$position]['label'] ?? null) : null;
    }

    public static function defaultRoleSlug(string $position): ?string
    {
        return self::all()[$position]['default_role'] ?? null;
    }

    /** Catalog for dropdowns and the org chart, in chart order. */
    public static function options(): array
    {
        $positions = self::all();

        return array_map(
            fn (string $key, array $position) => ['value' => $key] + $position,
            array_keys($positions),
            $positions
        );
    }
}
