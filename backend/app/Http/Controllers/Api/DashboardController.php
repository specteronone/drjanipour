<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\PatientConsultation;
use App\Models\SecretaryTask;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $totalPatients = Patient::count();

        $stageCountsRaw = Patient::select('current_stage', DB::raw('count(*) as total'))
            ->groupBy('current_stage')
            ->pluck('total', 'current_stage');

        $stages = [];
        foreach (Patient::STAGES as $stage) {
            $stages[$stage] = (int) ($stageCountsRaw[$stage] ?? 0);
        }

        $statusCountsRaw = Patient::select('clinic_status', DB::raw('count(*) as total'))
            ->groupBy('clinic_status')
            ->pluck('total', 'clinic_status');

        $visitCount = (int) ($statusCountsRaw['visit'] ?? 0);
        $surgeryCount = (int) ($statusCountsRaw['surgery'] ?? 0);
        $completedCount = (int) ($statusCountsRaw['completed'] ?? 0);

        $today = now()->toDateString();
        $in14Days = now()->addDays(14)->toDateString();
        $in10Days = now()->addDays(10)->toDateString();

        $todayConsultations = PatientConsultation::with('patient:id,first_name,last_name,file_number,phone,clinic_status')
            ->whereDate('visit_date', $today)
            ->whereHas('patient')
            ->orderByDesc('id')
            ->get()
            ->map(fn (PatientConsultation $c) => [
                'key' => "c-{$c->id}",
                'visit_number' => $c->visit_number,
                'chief_complaint' => $c->chief_complaint,
                'decision_status' => $c->decision_status,
                'patient' => $c->patient,
            ])
            ->values();

        $consultationPatientIds = $todayConsultations->pluck('patient.id')->all();

        $todayFirstVisits = Patient::select(['id', 'first_name', 'last_name', 'file_number', 'phone', 'clinic_status'])
            ->whereDate('first_visit_date', $today)
            ->whereNotIn('id', $consultationPatientIds)
            ->get()
            ->map(fn (Patient $p) => [
                'key' => "fv-{$p->id}",
                'visit_number' => 1,
                'chief_complaint' => 'نوبت ویزیت اولیه',
                'decision_status' => null,
                'patient' => $p,
            ]);

        $todayVisits = $todayConsultations->concat($todayFirstVisits)->values();

        $upcomingSurgeries = Patient::select([
            'id',
            'file_number',
            'first_name',
            'last_name',
            'phone',
            'national_code',
            'surgery_date',
            'surgery_time',
            'hospital_name',
            'surgery_type',
            'surgery_cost',
            'clinic_status',
            'final_readiness_status',
        ])
            ->whereNotNull('surgery_date')
            ->whereBetween('surgery_date', [$today, $in14Days])
            ->where('clinic_status', '!=', 'completed')
            ->orderBy('surgery_date')
            ->get();

        $tenDayAlerts = Patient::select([
            'id',
            'file_number',
            'first_name',
            'last_name',
            'phone',
            'national_code',
            'surgery_date',
            'clinic_status',
            'final_readiness_status',
        ])
            ->whereNotNull('surgery_date')
            ->whereBetween('surgery_date', [$today, $in10Days])
            ->where('clinic_status', '!=', 'completed')
            ->where('final_readiness_status', '!=', 'complete_ready')
            ->orderBy('surgery_date')
            ->get();

        $doctorReviews = Patient::select([
            'id',
            'file_number',
            'first_name',
            'last_name',
            'phone',
            'surgery_date',
            'final_readiness_status',
        ])
            ->with(['documents:id,patient_id,lab_status'])
            ->where(function ($q) {
                $q->where('final_readiness_status', 'refer_to_doctor')
                    ->orWhereHas('documents', fn ($dq) => $dq->where('lab_status', 'needs_doctor_review'));
            })
            ->orderBy('surgery_date')
            ->get();

        $pendingTasks = SecretaryTask::with(['patient:id,first_name,last_name,file_number,surgery_date', 'assignee:id,name'])
            ->where('is_done', false)
            ->orderByRaw("CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END")
            ->orderBy('due_date')
            ->limit(15)
            ->get();

        $pendingTasksCount = $pendingTasks->count() < 15
            ? $pendingTasks->count()
            : SecretaryTask::where('is_done', false)->count();

        return response()->json([
            'summary' => [
                'total_patients' => $totalPatients,
                'visit_count' => $visitCount,
                'surgery_count' => $surgeryCount,
                'completed_count' => $completedCount,
                'today_visits_count' => $todayVisits->count(),
                'upcoming_surgeries_count' => $upcomingSurgeries->count(),
                'ten_day_alerts_count' => $tenDayAlerts->count(),
                'doctor_reviews_count' => $doctorReviews->count(),
                'pending_tasks_count' => $pendingTasksCount,
            ],
            'stages' => $stages,
            'today_visits' => $todayVisits,
            'upcoming_surgeries' => $upcomingSurgeries,
            'ten_day_alerts' => $tenDayAlerts,
            'doctor_reviews' => $doctorReviews,
            'pending_tasks' => $pendingTasks,
        ]);
    }
}
