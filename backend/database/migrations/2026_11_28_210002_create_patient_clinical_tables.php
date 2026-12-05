<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patient_consultations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->date('visit_date');
            $table->unsignedSmallInteger('visit_number')->default(1);
            $table->text('chief_complaint')->nullable();
            $table->text('doctor_notes')->nullable();
            $table->enum('decision_status', ['undecided', 'decided', 'needs_more_consult', 'cancelled'])->default('undecided');
            $table->date('next_visit_date')->nullable();
            $table->timestamps();
        });

        Schema::create('patient_medical_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->unique()->constrained('patients')->cascadeOnDelete();
            $table->boolean('has_thyroid')->default(false);
            $table->string('thyroid_type')->nullable();
            $table->string('thyroid_medication')->nullable();
            $table->string('thyroid_last_lab')->nullable();
            $table->boolean('has_other_disease')->default(false);
            $table->text('other_disease_details')->nullable();
            $table->boolean('takes_medication')->default(false);
            $table->text('medication_details')->nullable();
            $table->boolean('has_allergy')->default(false);
            $table->text('allergy_details')->nullable();
            $table->boolean('takes_hormonal_ocp')->default(false);
            $table->string('hormonal_ocp_last_use')->nullable();
            $table->boolean('takes_blood_thinners')->default(false);
            $table->string('blood_thinner_name')->nullable();
            $table->string('blood_thinner_last_use')->nullable();
            $table->text('patient_notes')->nullable();
            $table->string('educator_name')->nullable();
            $table->boolean('patient_signed')->default(false);
            $table->dateTime('signed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('patient_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->unique()->constrained('patients')->cascadeOnDelete();
            $table->boolean('ct_scan_done')->default(false);
            $table->string('ct_scan_type')->nullable();
            $table->date('ct_scan_date')->nullable();
            $table->unsignedSmallInteger('ct_scan_count')->nullable();
            $table->text('ct_scan_url')->nullable();
            $table->boolean('ct_scan_link_verified')->default(false);

            $table->boolean('studio_photo_done')->default(false);
            $table->date('studio_photo_date')->nullable();
            $table->boolean('studio_photo_received_directly')->default(false);
            $table->date('studio_photo_received_date')->nullable();
            $table->text('studio_photo_url')->nullable();
            $table->string('studio_photo_file_path')->nullable();

            $table->boolean('lab_done')->default(false);
            $table->date('lab_date')->nullable();
            $table->text('lab_items')->nullable();
            $table->enum('lab_status', ['pending', 'normal', 'abnormal', 'needs_doctor_review'])->default('pending');
            $table->text('lab_url')->nullable();
            $table->string('lab_file_path')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patient_documents');
        Schema::dropIfExists('patient_medical_histories');
        Schema::dropIfExists('patient_consultations');
    }
};
