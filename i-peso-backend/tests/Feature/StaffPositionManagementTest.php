<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\AdminRole;
use App\Models\Administrator;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesStaffTables;
use Tests\TestCase;

class StaffPositionManagementTest extends TestCase
{
    use CreatesStaffTables, DatabaseTransactions;

    /** @var array<string, AdminRole> */
    private array $roles = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->createStaffTables();
        Schema::dropIfExists('staff_positions');
        (require database_path('migrations/2026_11_30_000001_create_staff_positions_table.php'))->up();

        foreach ([
            'administrator' => ['System Administrator', []],
            'records-viewer' => ['Records Viewer', ['configuration' => 'view']],
            'administrative-aide' => ['Administrative Aide', ['constituent_crm' => 'manage', 'employment_hub' => 'manage']],
            'ojt-intern' => ['OJT Intern', ['constituent_crm' => 'view']],
        ] as $slug => [$name, $permissions]) {
            $this->roles[$slug] = AdminRole::create(['name' => $name, 'slug' => $slug, 'permissions' => $permissions, 'is_system' => true]);
        }
    }

    public function test_the_office_positions_are_listed_with_how_many_staff_hold_each(): void
    {
        $admin = $this->systemAdmin();
        $this->account('aide@peso.test', 'administrative_aide', 'administrative-aide');
        Sanctum::actingAs($admin);

        $positions = collect($this->getJson('/api/admin/positions')->assertOk()->json('data'))->keyBy('value');

        $this->assertSame(['peso_office_manager', 'special_law_enforcement_officer', 'administrative_aide', 'ojt_intern', 'gip_beneficiary'], $positions->keys()->all());
        $this->assertSame(1, $positions['administrative_aide']['staff_count']);
        $this->assertTrue($positions['peso_office_manager']['is_system']);
    }

    public function test_an_administrator_adds_a_position_and_staff_can_be_given_it(): void
    {
        Sanctum::actingAs($this->systemAdmin());

        $this->postJson('/api/admin/positions', [
            'label' => 'Job Placement Officer',
            'title' => 'Job Placement Officer I',
            'default_role' => 'administrative-aide',
            'reports_to' => 'peso_office_manager',
        ])
            ->assertCreated()
            ->assertJsonPath('position.value', 'job_placement_officer')
            ->assertJsonPath('position.is_system', false);

        $this->assertStringContainsString('Job Placement Officer', ActivityLog::where('action', 'created_position')->value('description'));

        // The new position appears in the Add staff member form and can be picked.
        $this->getJson('/api/admin/staff')->assertOk()->assertJsonFragment(['value' => 'job_placement_officer', 'label' => 'Job Placement Officer']);
        $this->postJson('/api/admin/staff', $this->newStaff(['position' => 'job_placement_officer']))
            ->assertCreated()
            ->assertJsonPath('staff.position_label', 'Job Placement Officer')
            ->assertJsonPath('staff.role.slug', 'administrative-aide');

        $chart = collect($this->getJson('/api/admin/staff/org-chart')->assertOk()->json('positions'))->keyBy('value');
        $this->assertCount(1, $chart['job_placement_officer']['members']);
    }

    public function test_a_position_can_be_renamed_and_staff_show_the_new_name(): void
    {
        $admin = $this->systemAdmin();
        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/positions', ['label' => 'Job Placement Officer', 'default_role' => 'administrative-aide'])->assertCreated();
        $this->account('jpo@peso.test', 'job_placement_officer', 'administrative-aide');

        $this->putJson('/api/admin/positions/job_placement_officer', ['label' => 'Employment Officer', 'title' => 'Employment Officer II', 'default_role' => 'ojt-intern'])
            ->assertOk()
            ->assertJsonPath('position.label', 'Employment Officer')
            ->assertJsonPath('position.value', 'job_placement_officer');

        $staff = collect($this->getJson('/api/admin/staff')->json('data'))->firstWhere('email', 'jpo@peso.test');
        $this->assertSame('Employment Officer', $staff['position_label']);
    }

    public function test_only_an_unused_added_position_can_be_removed(): void
    {
        Sanctum::actingAs($this->systemAdmin());
        $this->postJson('/api/admin/positions', ['label' => 'Job Placement Officer', 'default_role' => 'administrative-aide'])->assertCreated();
        $this->postJson('/api/admin/positions', ['label' => 'Labor Inspector', 'default_role' => 'administrative-aide'])->assertCreated();
        $this->account('jpo@peso.test', 'job_placement_officer', 'administrative-aide');

        $this->deleteJson('/api/admin/positions/job_placement_officer')
            ->assertStatus(422)
            ->assertJsonPath('message', '1 staff member holds this position. Move them to another position first.');
        $this->deleteJson('/api/admin/positions/administrative_aide')
            ->assertStatus(422)
            ->assertJsonPath('message', 'This position comes with i-PESO and cannot be removed.');

        $this->deleteJson('/api/admin/positions/labor_inspector')->assertOk();
        $this->assertNotContains('labor_inspector', collect($this->getJson('/api/admin/positions')->json('data'))->pluck('value'));
    }

    public function test_position_details_are_checked(): void
    {
        Sanctum::actingAs($this->systemAdmin());

        $this->postJson('/api/admin/positions', ['label' => 'Administrative Aide', 'default_role' => 'administrative-aide'])
            ->assertStatus(422)->assertJsonValidationErrors('label');
        // Only the Office Manager is a system administrator.
        $this->postJson('/api/admin/positions', ['label' => 'Deputy', 'default_role' => 'administrator'])
            ->assertStatus(422)->assertJsonValidationErrors('default_role');
        $this->postJson('/api/admin/positions', ['label' => 'Deputy', 'default_role' => 'no-such-role'])
            ->assertStatus(422)->assertJsonValidationErrors('default_role');
        $this->postJson('/api/admin/positions', ['label' => 'Deputy', 'default_role' => 'administrative-aide', 'reports_to' => 'nobody'])
            ->assertStatus(422)->assertJsonValidationErrors('reports_to');
        // The Office Manager stays the system administrator.
        $this->putJson('/api/admin/positions/peso_office_manager', ['label' => 'PESO Office Manager', 'default_role' => 'administrative-aide'])
            ->assertStatus(422)->assertJsonValidationErrors('default_role');
    }

    public function test_view_only_staff_can_see_positions_but_not_change_them(): void
    {
        Sanctum::actingAs($this->account('viewer@peso.test', 'administrative_aide', 'records-viewer'));

        $this->getJson('/api/admin/positions')->assertOk();
        $this->postJson('/api/admin/positions', ['label' => 'Deputy', 'default_role' => 'administrative-aide'])->assertForbidden();
    }

    private function systemAdmin(): Administrator
    {
        return $this->account('manager@peso.test', 'peso_office_manager', 'administrator');
    }

    private function account(string $email, string $position, string $roleSlug): Administrator
    {
        return Administrator::create([
            'first_name' => 'Test', 'last_name' => 'Account', 'email' => $email, 'mobile_number' => '09171234567',
            'password' => 'password123', 'position' => $position, 'role' => $roleSlug,
            'admin_role_id' => $this->roles[$roleSlug]->id, 'status' => 'active', 'email_verified_at' => now(),
        ]);
    }

    private function newStaff(array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'Maria', 'last_name' => 'Santos', 'email' => 'maria.santos@peso.test',
            'mobile_number' => '09181234567', 'position' => 'administrative_aide',
        ], $overrides);
    }
}
