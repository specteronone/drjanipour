<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patient_educations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->enum('phase', ['pre_op', 'post_op'])->index();
            $table->string('code', 64);
            $table->string('title');
            $table->text('description')->nullable();
            $table->boolean('is_completed')->default(false);
            $table->dateTime('completed_at')->nullable();
            $table->string('completed_by')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
            $table->unique(['patient_id', 'phase', 'code']);
        });

        Schema::create('pre_op_call_checklists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->date('call_date');
            $table->string('caller_name', 120);

            $table->boolean('q1_ct_done')->nullable();
            $table->text('q1_ct_notes')->nullable();
            $table->boolean('q2_ct_link_sent')->nullable();
            $table->text('q2_ct_link_notes')->nullable();
            $table->boolean('q3_lab_done')->nullable();
            $table->text('q3_lab_notes')->nullable();
            $table->boolean('q4_lab_normal')->nullable();
            $table->enum('q4_lab_result_status', ['normal', 'abnormal', 'needs_doctor_review'])->nullable();
            $table->text('q4_lab_notes')->nullable();
            $table->boolean('q5_studio_done')->nullable();
            $table->text('q5_studio_notes')->nullable();
            $table->boolean('q6_studio_file_received')->nullable();
            $table->text('q6_studio_file_notes')->nullable();
            $table->boolean('q7_history_rechecked')->nullable();
            $table->text('q7_history_notes')->nullable();
            $table->boolean('q8_hospital_file_created')->nullable();
            $table->text('q8_hospital_notes')->nullable();
            $table->boolean('q9_anesthesia_visited')->nullable();
            $table->text('q9_anesthesia_notes')->nullable();
            $table->boolean('q10_other_specialist_needed')->nullable();
            $table->boolean('q10_other_specialist_done')->nullable();
            $table->text('q10_other_specialist_notes')->nullable();

            $table->text('follow_up_notes')->nullable();
            $table->date('next_call_date')->nullable();
            $table->enum('final_status', ['complete_ready', 'incomplete_pending', 'refer_to_doctor'])->default('incomplete_pending');
            $table->timestamps();
        });

        Schema::create('secretary_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->nullable()->constrained('patients')->cascadeOnDelete();
            $table->string('title');
            $table->enum('category', [
                'consultation',
                'documents',
                'hospital',
                'education',
                'ten_day_call',
                'post_op',
                'general',
            ])->default('general');
            $table->date('due_date')->nullable()->index();
            $table->enum('priority', ['low', 'medium', 'high', 'urgent'])->default('medium');
            $table->boolean('is_done')->default(false)->index();
            $table->dateTime('done_at')->nullable();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('secretary_tasks');
        Schema::dropIfExists('pre_op_call_checklists');
        Schema::dropIfExists('patient_educations');
    }
};
