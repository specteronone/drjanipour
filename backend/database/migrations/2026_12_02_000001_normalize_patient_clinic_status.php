<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('patients')->where('clinic_status', 'pre_visit')->update(['clinic_status' => 'visit']);
        DB::table('patients')->where('clinic_status', 'pre_op')->update(['clinic_status' => 'surgery']);
        DB::table('patients')->where('clinic_status', 'post_op')->update(['clinic_status' => 'completed']);

        if (DB::getDriverName() === 'mysql') {
            DB::statement(
                "ALTER TABLE patients MODIFY COLUMN clinic_status ENUM('visit','surgery','completed') NOT NULL DEFAULT 'visit'"
            );
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement(
                "ALTER TABLE patients MODIFY COLUMN clinic_status ENUM('pre_visit','visit','pre_op','surgery','post_op','completed') NOT NULL DEFAULT 'visit'"
            );
        }
    }
};
