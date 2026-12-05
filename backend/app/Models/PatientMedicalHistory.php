<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientMedicalHistory extends Model
{
    protected $fillable = [
        'patient_id',
        'has_thyroid',
        'thyroid_type',
        'thyroid_medication',
        'thyroid_last_lab',
        'has_other_disease',
        'other_disease_details',
        'takes_medication',
        'medication_details',
        'has_allergy',
        'allergy_details',
        'takes_hormonal_ocp',
        'hormonal_ocp_last_use',
        'takes_blood_thinners',
        'blood_thinner_name',
        'blood_thinner_last_use',
        'items',
        'patient_notes',
        'educator_name',
        'patient_signed',
        'signed_at',
    ];

    protected function casts(): array
    {
        return [
            'has_thyroid' => 'boolean',
            'has_other_disease' => 'boolean',
            'takes_medication' => 'boolean',
            'has_allergy' => 'boolean',
            'takes_hormonal_ocp' => 'boolean',
            'takes_blood_thinners' => 'boolean',
            'items' => 'array',
            'patient_signed' => 'boolean',
            'signed_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
