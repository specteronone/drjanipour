<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasIndex('patients', 'patients_first_visit_date_index')) {
            Schema::table('patients', function (Blueprint $table) {
                $table->index('first_visit_date');
            });
        }

        if (! Schema::hasIndex('patient_consultations', 'patient_consultations_visit_date_index')) {
            Schema::table('patient_consultations', function (Blueprint $table) {
                $table->index('visit_date');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasIndex('patients', 'patients_first_visit_date_index')) {
            Schema::table('patients', function (Blueprint $table) {
                $table->dropIndex(['first_visit_date']);
            });
        }

        if (Schema::hasIndex('patient_consultations', 'patient_consultations_visit_date_index')) {
            Schema::table('patient_consultations', function (Blueprint $table) {
                $table->dropIndex(['visit_date']);
            });
        }
    }
};
