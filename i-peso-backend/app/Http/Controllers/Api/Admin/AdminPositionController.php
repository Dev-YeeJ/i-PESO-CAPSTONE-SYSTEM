<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Administrator;
use App\Models\AdminRole;
use App\Services\ActivityLogger;
use App\Support\StaffPositions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Position Management: the office's staff positions (what a person *is* on the org
 * chart). Viewing needs Configuration access; adding, editing and removing is for the
 * system administrator. Built-in positions can be edited but never removed, and a
 * position someone still holds can't be removed either.
 */
class AdminPositionController extends Controller
{
    public function index(): JsonResponse
    {
        $counts = Administrator::query()
            ->whereNotNull('position')
            ->selectRaw('position, count(*) as total')
            ->groupBy('position')
            ->pluck('total', 'position');

        return response()->json([
            'data' => collect(StaffPositions::options())
                ->map(fn (array $position) => $position + ['staff_count' => (int) ($counts[$position['value']] ?? 0)])
                ->values(),
            'roles' => AdminRole::query()->orderBy('name')->get(['slug', 'name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $value = $this->uniqueValue($data['label']);

        DB::table('staff_positions')->insert([
            'value' => $value,
            'label' => $data['label'],
            'title' => $data['title'] ?: $data['label'],
            'default_role' => $data['default_role'],
            'reports_to' => $data['reports_to'] ?? StaffPositions::OFFICE_MANAGER,
            'sort_order' => (int) DB::table('staff_positions')->max('sort_order') + 1,
            'is_system' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        StaffPositions::flush();

        ActivityLogger::log('created_position', sprintf('Added the position "%s".', $data['label']));

        return response()->json(['message' => 'Position added.', 'position' => $this->show($value)], 201);
    }

    public function update(Request $request, string $position): JsonResponse
    {
        $row = DB::table('staff_positions')->where('value', $position)->first();
        abort_unless($row, 404, 'Position not found.');

        $data = $this->validated($request, $row);
        DB::table('staff_positions')->where('id', $row->id)->update([
            'label' => $data['label'],
            'title' => $data['title'] ?: $data['label'],
            'default_role' => $data['default_role'],
            'reports_to' => $position === StaffPositions::OFFICE_MANAGER ? null : ($data['reports_to'] ?? $row->reports_to),
            'updated_at' => now(),
        ]);
        StaffPositions::flush();

        ActivityLogger::log('updated_position', $row->label === $data['label']
            ? sprintf('Edited the position "%s".', $data['label'])
            : sprintf('Renamed the position "%s" to "%s".', $row->label, $data['label']));

        return response()->json(['message' => 'Position updated.', 'position' => $this->show($position)]);
    }

    public function destroy(string $position): JsonResponse
    {
        $row = DB::table('staff_positions')->where('value', $position)->first();
        abort_unless($row, 404, 'Position not found.');
        abort_if($row->is_system, 422, 'This position comes with i-PESO and cannot be removed.');

        // Inactive accounts still hold their position, so they count too.
        $holders = Administrator::query()->where('position', $position)->count();
        abort_if($holders > 0, 422, $holders === 1
            ? '1 staff member holds this position. Move them to another position first.'
            : "{$holders} staff members hold this position. Move them to another position first.");

        DB::table('staff_positions')->where('id', $row->id)->delete();
        DB::table('staff_positions')->where('reports_to', $position)->update(['reports_to' => StaffPositions::OFFICE_MANAGER]);
        StaffPositions::flush();

        ActivityLogger::log('deleted_position', sprintf('Removed the position "%s".', $row->label));

        return response()->json(['message' => 'Position removed.']);
    }

    /** @return array{label: string, title: ?string, default_role: string, reports_to: ?string} */
    private function validated(Request $request, ?object $existing = null): array
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:100', Rule::unique('staff_positions', 'label')->ignore($existing?->id)],
            'title' => ['nullable', 'string', 'max:255'],
            'default_role' => ['required', 'string', Rule::exists('admin_roles', 'slug')],
            'reports_to' => ['nullable', 'string', Rule::in(array_values(array_diff(StaffPositions::keys(), [$existing?->value])))],
        ], [
            'label.unique' => 'There is already a position with this name.',
            'default_role.exists' => 'Choose an access role from the list.',
            'reports_to.in' => 'Choose a position from the list.',
        ]);

        // Only the Office Manager is the system administrator, and it always is.
        $isOfficeManager = $existing?->value === StaffPositions::OFFICE_MANAGER;
        if ($isOfficeManager && $data['default_role'] !== 'administrator') {
            throw ValidationException::withMessages(['default_role' => 'The PESO Office Manager is always the system administrator.']);
        }
        if (! $isOfficeManager && $data['default_role'] === 'administrator') {
            throw ValidationException::withMessages(['default_role' => 'Only the PESO Office Manager can be the system administrator.']);
        }

        return $data + ['title' => null, 'reports_to' => null];
    }

    private function uniqueValue(string $label): string
    {
        $base = Str::limit(Str::snake(Str::of(Str::ascii($label))->replaceMatches('/[^A-Za-z0-9 ]+/', ' ')->squish()->lower()->toString()), 50, '') ?: 'position';
        $value = $base;
        for ($suffix = 2; DB::table('staff_positions')->where('value', $value)->exists(); $suffix++) {
            $value = "{$base}_{$suffix}";
        }

        return $value;
    }

    private function show(string $value): array
    {
        $position = StaffPositions::all()[$value];

        return ['value' => $value] + $position + [
            'staff_count' => Administrator::query()->where('position', $value)->count(),
        ];
    }
}
