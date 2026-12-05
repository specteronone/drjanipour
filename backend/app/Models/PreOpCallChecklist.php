<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PreOpCallChecklist extends Model
{
    protected $fillable = [
        'patient_id',
        'call_date',
        'caller_name',
        'q1_ct_done',
        'q1_ct_notes',
        'q2_ct_link_sent',
        'q2_ct_link_notes',
        'q3_lab_done',
        'q3_lab_notes',
        'q4_lab_normal',
        'q4_lab_result_status',
        'q4_lab_notes',
        'q5_studio_done',
        'q5_studio_notes',
        'q6_studio_file_received',
        'q6_studio_file_notes',
        'q7_history_rechecked',
        'q7_history_notes',
        'q8_hospital_file_created',
        'q8_hospital_notes',
        'q9_anesthesia_visited',
        'q9_anesthesia_notes',
        'q10_other_specialist_needed',
        'q10_other_specialist_done',
        'q10_other_specialist_notes',
        'items',
        'follow_up_notes',
        'next_call_date',
        'final_status',
    ];

    protected function casts(): array
    {
        return [
            'call_date' => 'date:Y-m-d',
            'next_call_date' => 'date:Y-m-d',
            'q1_ct_done' => 'boolean',
            'q2_ct_link_sent' => 'boolean',
            'q3_lab_done' => 'boolean',
            'q4_lab_normal' => 'boolean',
            'q5_studio_done' => 'boolean',
            'q6_studio_file_received' => 'boolean',
            'q7_history_rechecked' => 'boolean',
            'q8_hospital_file_created' => 'boolean',
            'q9_anesthesia_visited' => 'boolean',
            'q10_other_specialist_needed' => 'boolean',
            'q10_other_specialist_done' => 'boolean',
            'items' => 'array',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }
}
