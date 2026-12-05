<?php

namespace Database\Seeders;

use App\Models\Patient;
use App\Models\PatientConsultation;
use App\Models\PreOpCallChecklist;
use App\Models\SecretaryTask;
use App\Models\User;
use App\Services\PatientProvisioningService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $doctor = User::updateOrCreate(
            ['email' => 'doctor@drjanipour.ir'],
            [
                'name' => 'دکتر جانی‌پور',
                'username' => 'doctor',
                'password' => Hash::make('Clinic@1405'),
                'role' => 'doctor',
                'title' => 'جراح و متخصص زیبایی بینی',
            ]
        );

        $staff = User::updateOrCreate(
            ['email' => 'secretary@drjanipour.ir'],
            [
                'name' => 'خانم رضایی (منشی مطب)',
                'username' => 'secretary',
                'password' => Hash::make('Staff@1405'),
                'role' => 'staff',
                'title' => 'هماهنگ‌کننده جراحی و پذیرش',
            ]
        );

        $provisioner = new PatientProvisioningService();

        // Patient 1: Ready / in 10-day check
        $p1 = Patient::updateOrCreate(
            ['file_number' => 'RJ-1405-101'],
            [
                'first_name' => 'سارا',
                'last_name' => 'محمدی',
                'birth_date' => '1997-05-14',
                'national_code' => '0019283746',
                'city' => 'تهران',
                'phone' => '09123456789',
                'emergency_phone' => '09129876543',
                'gender' => 'female',
                'first_visit_date' => now()->subDays(28)->toDateString(),
                'surgery_date' => now()->addDays(6)->toDateString(),
                'surgery_time' => '08:30',
                'hospital_name' => 'بیمارستان جم',
                'current_stage' => 'ten_day_check',
                'clinic_status' => 'surgery',
                'surgery_decision' => 'decided',
                'final_readiness_status' => 'complete_ready',
                'created_by' => $staff->id,
            ]
        );
        $provisioner->initializeClinicalRecords($p1);
        $p1->medicalHistory()->update([
            'has_thyroid' => false,
            'has_other_disease' => false,
            'takes_medication' => false,
            'has_allergy' => true,
            'allergy_details' => 'حساسیت خفیف به پنی‌سیلین (کهیر)',
            'takes_hormonal_ocp' => false,
            'takes_blood_thinners' => false,
            'patient_notes' => 'تمایل به فرم طبیعی و اصلاح انحراف تیغه بینی',
            'educator_name' => 'خانم رضایی',
            'patient_signed' => true,
            'signed_at' => now()->subDays(18),
        ]);
        $p1->documents()->update([
            'ct_scan_done' => true,
            'ct_scan_type' => 'سی‌تی اسکن سینوس و بینی (PNS)',
            'ct_scan_date' => now()->subDays(15)->toDateString(),
            'ct_scan_count' => 1,
            'ct_scan_url' => 'https://pacs.clinic-imaging.ir/study/88412',
            'ct_scan_link_verified' => true,
            'studio_photo_done' => true,
            'studio_photo_date' => now()->subDays(14)->toDateString(),
            'studio_photo_received_directly' => true,
            'studio_photo_received_date' => now()->subDays(13)->toDateString(),
            'studio_photo_url' => 'https://studio.atelier-med.ir/files/sara-m-101',
            'lab_done' => true,
            'lab_date' => now()->subDays(9)->toDateString(),
            'lab_items' => 'CBC, PT, PTT, INR, FBS, Urea, Cr, HBsAg, HIV',
            'lab_status' => 'normal',
        ]);
        $p1->educations()->where('phase', 'pre_op')->update([
            'is_completed' => true,
            'completed_at' => now()->subDays(18),
            'completed_by' => 'خانم رضایی',
        ]);
        PatientConsultation::firstOrCreate(
            ['patient_id' => $p1->id, 'visit_number' => 1],
            [
                'recorded_by' => $doctor->id,
                'visit_date' => now()->subDays(28)->toDateString(),
                'chief_complaint' => 'انحراف تیغه بینی و قوز خفیف استخوانی',
                'doctor_notes' => 'کاندید مناسب رینوپلاستی طبیعی، درخواست سی‌تی‌اسکن و مشاوره تکمیلی.',
                'decision_status' => 'needs_more_consult',
                'next_visit_date' => now()->subDays(20)->toDateString(),
            ]
        );
        PatientConsultation::firstOrCreate(
            ['patient_id' => $p1->id, 'visit_number' => 2],
            [
                'recorded_by' => $doctor->id,
                'visit_date' => now()->subDays(20)->toDateString(),
                'chief_complaint' => 'تصمیم قطعی برای جراحی و تعیین تاریخ',
                'doctor_notes' => 'برنامه عمل در بیمارستان جم تنظیم شد.',
                'decision_status' => 'decided',
            ]
        );
        PreOpCallChecklist::firstOrCreate(
            ['patient_id' => $p1->id, 'call_date' => now()->subDays(2)->toDateString()],
            [
                'caller_name' => 'خانم رضایی',
                'q1_ct_done' => true,
                'q1_ct_notes' => 'سی‌تی سینوس انجام شده',
                'q2_ct_link_sent' => true,
                'q2_ct_link_notes' => 'لینک باز و بررسی شد',
                'q3_lab_done' => true,
                'q3_lab_notes' => 'آزمایشگاه مسعود انجام شد',
                'q4_lab_normal' => true,
                'q4_lab_result_status' => 'normal',
                'q4_lab_notes' => 'تمام فاکتورها نرمال',
                'q5_studio_done' => true,
                'q5_studio_notes' => 'آتلیه ونک',
                'q6_studio_file_received' => true,
                'q6_studio_file_notes' => 'فایل مستقیم دریافت شد',
                'q7_history_rechecked' => true,
                'q7_history_notes' => 'حساسیت به پنی‌سیلین در پرونده بیمارستان ثبت شد',
                'q8_hospital_file_created' => true,
                'q8_hospital_notes' => 'بیمارستان جم - پرونده تکمیل',
                'q9_anesthesia_visited' => true,
                'q9_anesthesia_notes' => 'تأیید متخصص بیهوشی بدون محدودیت',
                'q10_other_specialist_needed' => false,
                'q10_other_specialist_done' => null,
                'final_status' => 'complete_ready',
            ]
        );

        // Patient 2: Needs doctor review (refer_to_doctor) - 8 days to surgery
        $p2 = Patient::updateOrCreate(
            ['file_number' => 'RJ-1405-102'],
            [
                'first_name' => 'امیرحسین',
                'last_name' => 'کاظمی',
                'birth_date' => '1992-11-03',
                'national_code' => '0023456789',
                'city' => 'کرج',
                'phone' => '09191122334',
                'emergency_phone' => '09124455667',
                'gender' => 'male',
                'first_visit_date' => now()->subDays(22)->toDateString(),
                'surgery_date' => now()->addDays(8)->toDateString(),
                'surgery_time' => '10:00',
                'hospital_name' => 'بیمارستان بهمن',
                'current_stage' => 'hospital_file',
                'clinic_status' => 'surgery',
                'surgery_decision' => 'decided',
                'final_readiness_status' => 'refer_to_doctor',
                'created_by' => $staff->id,
            ]
        );
        $provisioner->initializeClinicalRecords($p2);
        $p2->medicalHistory()->update([
            'has_thyroid' => true,
            'thyroid_type' => 'کم‌کاری تیروئید',
            'thyroid_medication' => 'لووتیروکسین ۵۰ میکروگرم روزانه',
            'thyroid_last_lab' => 'TSH = 3.8 (ماه گذشته)',
            'takes_blood_thinners' => true,
            'blood_thinner_name' => 'امگا ۳',
            'blood_thinner_last_use' => '۱۰ روز پیش قطع شد',
            'educator_name' => 'خانم رضایی',
            'patient_signed' => true,
            'signed_at' => now()->subDays(12),
        ]);
        $p2->documents()->update([
            'ct_scan_done' => true,
            'ct_scan_type' => 'سی‌تی سه‌بعدی بینی',
            'ct_scan_date' => now()->subDays(10)->toDateString(),
            'ct_scan_count' => 1,
            'ct_scan_url' => 'https://pacs.clinic-imaging.ir/study/88509',
            'ct_scan_link_verified' => true,
            'studio_photo_done' => true,
            'studio_photo_date' => now()->subDays(9)->toDateString(),
            'studio_photo_received_directly' => false,
            'lab_done' => true,
            'lab_date' => now()->subDays(3)->toDateString(),
            'lab_items' => 'CBC, TSH, T4, PT, PTT, ECG',
            'lab_status' => 'needs_doctor_review',
        ]);
        SecretaryTask::firstOrCreate(
            ['patient_id' => $p2->id, 'title' => 'پیگیری دریافت فایل عکس مستقیم از آتلیه'],
            [
                'category' => 'documents',
                'due_date' => now()->addDays(1)->toDateString(),
                'priority' => 'high',
                'is_done' => false,
                'assigned_to' => $staff->id,
                'notes' => 'آتلیه هنوز فایل خام را به ایمیل مطب ارسال نکرده است.',
            ]
        );
        SecretaryTask::firstOrCreate(
            ['patient_id' => $p2->id, 'title' => 'بررسی جواب آزمایش تیروئید و نوار قلب توسط دکتر جانی‌پور'],
            [
                'category' => 'ten_day_call',
                'due_date' => now()->toDateString(),
                'priority' => 'urgent',
                'is_done' => false,
                'assigned_to' => $doctor->id,
            ]
        );

        // Patient 3: Consultation stage (multiple visits)
        $p3 = Patient::updateOrCreate(
            ['file_number' => 'RJ-1405-103'],
            [
                'first_name' => 'نیلوفر',
                'last_name' => 'احمدی',
                'birth_date' => '2000-08-21',
                'national_code' => '0045678912',
                'city' => 'تهران',
                'phone' => '09357788990',
                'emergency_phone' => '09127788990',
                'gender' => 'female',
                'first_visit_date' => now()->subDays(10)->toDateString(),
                'current_stage' => 'consultation',
                'clinic_status' => 'visit',
                'surgery_decision' => 'undecided',
                'final_readiness_status' => 'pending',
                'created_by' => $staff->id,
            ]
        );
        $provisioner->initializeClinicalRecords($p3);
        PatientConsultation::firstOrCreate(
            ['patient_id' => $p3->id, 'visit_number' => 1],
            [
                'recorded_by' => $doctor->id,
                'visit_date' => now()->subDays(10)->toDateString(),
                'chief_complaint' => 'افتادگی نوک بینی و پهن بودن پره‌ها',
                'doctor_notes' => 'توضیحات کامل درباره فرم نیمه‌فانتزی ارائه شد؛ بیمار برای تصمیم‌گیری زمان خواست.',
                'decision_status' => 'needs_more_consult',
                'next_visit_date' => now()->addDays(3)->toDateString(),
            ]
        );
        SecretaryTask::firstOrCreate(
            ['patient_id' => $p3->id, 'title' => 'تماس یادآوری برای ویزیت مشاوره دوم'],
            [
                'category' => 'consultation',
                'due_date' => now()->addDays(2)->toDateString(),
                'priority' => 'medium',
                'is_done' => false,
                'assigned_to' => $staff->id,
            ]
        );

        // Patient 4: Surgery Done (Post-Op Education)
        $p4 = Patient::updateOrCreate(
            ['file_number' => 'RJ-1405-098'],
            [
                'first_name' => 'مهسا',
                'last_name' => 'کریمی',
                'birth_date' => '1995-02-11',
                'national_code' => '0033445566',
                'city' => 'اصفهان',
                'phone' => '09131112233',
                'emergency_phone' => '09139998877',
                'gender' => 'female',
                'first_visit_date' => now()->subDays(45)->toDateString(),
                'surgery_date' => now()->subDays(4)->toDateString(),
                'surgery_time' => '09:00',
                'hospital_name' => 'بیمارستان جم',
                'current_stage' => 'surgery_done',
                'clinic_status' => 'completed',
                'surgery_decision' => 'decided',
                'final_readiness_status' => 'complete_ready',
                'created_by' => $staff->id,
            ]
        );
        $provisioner->initializeClinicalRecords($p4);
        $p4->documents()->update([
            'ct_scan_done' => true,
            'ct_scan_type' => 'سی‌تی اسکن سینوس و بینی',
            'ct_scan_date' => now()->subDays(25)->toDateString(),
            'ct_scan_count' => 1,
            'ct_scan_url' => 'https://pacs.clinic-imaging.ir/study/88100',
            'ct_scan_link_verified' => true,
            'studio_photo_done' => true,
            'studio_photo_date' => now()->subDays(22)->toDateString(),
            'studio_photo_received_directly' => true,
            'studio_photo_received_date' => now()->subDays(21)->toDateString(),
            'lab_done' => true,
            'lab_date' => now()->subDays(14)->toDateString(),
            'lab_items' => 'CBC, PT, PTT, INR, FBS',
            'lab_status' => 'normal',
        ]);
        $p4->educations()->where('phase', 'pre_op')->update(['is_completed' => true, 'completed_at' => now()->subDays(20), 'completed_by' => 'خانم رضایی']);
        $p4->educations()->where('phase', 'post_op')->take(3)->update(['is_completed' => true, 'completed_at' => now()->subDays(3), 'completed_by' => 'خانم رضایی']);
        SecretaryTask::firstOrCreate(
            ['patient_id' => $p4->id, 'title' => 'هماهنگی نوبت برداشتن گچ و آموزش چسب بینی'],
            [
                'category' => 'post_op',
                'due_date' => now()->addDays(3)->toDateString(),
                'priority' => 'medium',
                'is_done' => false,
                'assigned_to' => $staff->id,
            ]
        );
    }
}
