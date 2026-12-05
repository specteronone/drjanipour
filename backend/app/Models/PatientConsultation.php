<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PatientConsultation extends Model
{
    protected $fillable = [
        'patient_id',
        'recorded_by',
        'visit_date',
        'visit_number',
        'chief_complaint',
        'doctor_notes',
        'decision_status',
        'next_visit_date',
    ];

    protected function casts(): array
    {
        return [
            'visit_date' => 'date:Y-m-d',
            'next_visit_date' => 'date:Y-m-d',
            'visit_number' => 'integer',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
