<?php

use App\Support\StaffPositions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Staff positions move from code to the database so the system administrator can add,
 * rename and remove them (Position Management). The five positions on the office's
 * organizational chart are seeded as built-in ("system") positions: they can be edited
 * but never removed, because parts of i-PESO rely on them (the Office Manager is the
 * system administrator; OJT interns and GIP beneficiaries have a limited login).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('staff_positions')) {
            Schema::create('staff_positions', function (Blueprint $table) {
                $table->id();
                $table->string('value', 60)->unique();
                $table->string('label', 100)->unique();
                $table->string('title', 255);
                $table->string('default_role', 60)->nullable();
                $table->string('reports_to', 60)->nullable();
                $table->unsignedInteger('sort_order')->default(0);
                $table->boolean('is_system')->default(false);
                $table->timestamps();
            });
        }

        $order = 0;
        foreach (StaffPositions::BUILT_IN as $value => $position) {
            $order++;
            if (DB::table('staff_positions')->where('value', $value)->exists()) {
                continue;
            }
            DB::table('staff_positions')->insert([
                'value' => $value,
                'label' => $position['label'],
                'title' => $position['title'],
                'default_role' => $position['default_role'],
                'reports_to' => $position['reports_to'],
                'sort_order' => $order,
                'is_system' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_positions');
    }
};
