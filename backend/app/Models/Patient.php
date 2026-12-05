<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Patient extends Model
{
    use HasFactory, SoftDeletes;

    public const STAGES = [
        'consultation',
        'surgery_scheduled',
        'education',
        'ct_scan',
        'studio_photo',
        'hospital_file',
        'ten_day_check',
        'surgery_done',
    ];

    public const CLINIC_STATUSES = [
        'visit',
        'surgery',
        'completed',
    ];

    public const SURGERY_TYPES = [
        'primary_simple',
        'primary_cartilage',
        'revision',
    ];

    protected $fillable = [
        'file_number',
        'first_name',
        'last_name',
        'birth_date',
        'national_code',
        'city',
        'phone',
        'emergency_phone',
        'gender',
        'first_visit_date',
        'surgery_date',
        'surgery_time',
        'hospital_name',
        'surgery_type',
        'surgery_cost',
        'current_stage',
        'clinic_status',
        'surgery_decision',
        'final_readiness_status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date:Y-m-d',
            'first_visit_date' => 'date:Y-m-d',
            'surgery_date' => 'date:Y-m-d',
            'surgery_cost' => 'integer',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function consultations(): HasMany
    {
        return $this->hasMany(PatientConsultation::class)->orderByDesc('visit_date')->orderByDesc('visit_number');
    }

    public function medicalHistory(): HasOne
    {
        return $this->hasOne(PatientMedicalHistory::class);
    }

    public function documents(): HasOne
    {
        return $this->hasOne(PatientDocument::class);
    }

    public function educations(): HasMany
    {
        return $this->hasMany(PatientEducation::class)->orderBy('sort_order');
    }

    public function preOpCallChecklists(): HasMany
    {
        return $this->hasMany(PreOpCallChecklist::class)->orderByDesc('call_date')->orderByDesc('id');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(SecretaryTask::class)->orderedForClinic();
    }
}
