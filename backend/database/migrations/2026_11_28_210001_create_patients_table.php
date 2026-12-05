<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patients', function (Blueprint $table) {
            $table->id();
            $table->string('file_number', 32)->unique();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->date('birth_date')->nullable();
            $table->string('national_code', 10)->nullable()->unique();
            $table->string('city', 100)->nullable();
            $table->string('phone', 20);
            $table->string('emergency_phone', 20)->nullable();
            $table->enum('gender', ['female', 'male'])->default('female');
            $table->date('first_visit_date')->nullable();
            $table->date('surgery_date')->nullable()->index();
            $table->string('surgery_time', 20)->nullable();
            $table->string('hospital_name', 150)->nullable();
            $table->enum('current_stage', [
                'consultation',
                'surgery_scheduled',
                'education',
                'ct_scan',
                'studio_photo',
                'hospital_file',
                'ten_day_check',
                'surgery_done',
            ])->default('consultation')->index();
            $table->enum('surgery_decision', ['undecided', 'decided', 'cancelled'])->default('undecided');
            $table->enum('final_readiness_status', [
                'pending',
                'complete_ready',
                'incomplete_pending',
                'refer_to_doctor',
            ])->default('pending')->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patients');
    }
};
