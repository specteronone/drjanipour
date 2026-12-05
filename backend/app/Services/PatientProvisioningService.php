<?php

namespace App\Services;

use App\Models\Patient;
use App\Models\PatientDocument;
use App\Models\PatientEducation;
use App\Models\PatientMedicalHistory;

class PatientProvisioningService
{
    public static function preOpTemplates(): array
    {
        return [
            ['code' => 'no_smoking_vape', 'title' => 'پرهیز از سیگار، ویپ و قلیان طبق بازه اعلام‌شده توسط پزشک', 'description' => 'حداقل ۲ هفته قبل تا ۲ هفته بعد از عمل ممنوع است.'],
            ['code' => 'no_alcohol', 'title' => 'پرهیز از الکل طبق دستور پزشک', 'description' => 'حداقل ۴۸ تا ۷۲ ساعت پیش از جراحی مصرف نشود.'],
            ['code' => 'herbs_supplements', 'title' => 'توجه به مصرف سیر، زنجبیل، دارچین، زردچوبه و مکمل‌ها طبق دستور پزشک', 'description' => 'در صورت مصرف مکمل‌های رقیق‌کننده، با نظر پزشک قطع شود.'],
            ['code' => 'blood_thinners_rule', 'title' => 'داروهای رقیق‌کننده خون و داروهای تجویزی را خودسرانه قطع یا تغییر ندهد', 'description' => 'قطع یا تغییر آسپرین و پلاویکس فقط با تأیید جراح و پزشک تجویزکننده انجام شود.'],
            ['code' => 'bring_ct_scan', 'title' => 'روز عمل، سی‌تی‌اسکن را همراه داشته باشد', 'description' => 'نسخه فیزیکی یا لینک قابل باز شدن سی‌تی‌اسکن در روز عمل الزامی است.'],
            ['code' => 'bring_studio_photo', 'title' => 'روز عمل، عکس آتلیه را همراه داشته باشد', 'description' => 'فایل و چاپ عکس‌های استاندارد آتلیه باید در پرونده موجود باشد.'],
            ['code' => 'male_prep', 'title' => 'آقایان: در صورت تأیید دستورالعمل مرکز، ریش و سبیل، ساق پای راست و موهای سینه اصلاح شود', 'description' => 'ویژه بیماران آقا پیش از مراجعه به بیمارستان.'],
            ['code' => 'female_prep', 'title' => 'خانم‌ها: موهای سر کاملاً جمع و مرتب (ترجیحاً بافته) باشد', 'description' => 'بدون لاک ناخن، کاشت مژه یا زیورآلات فلزی.'],
        ];
    }

    public static function postOpTemplates(): array
    {
        return [
            ['code' => 'post_48h_ice_head', 'title' => 'کمپرس سرد در ۴۸ ساعت اول و بالا نگه داشتن سر هنگام خواب', 'description' => 'استفاده از دو بالش زیر سر و قرار دادن کمپرس سرد روی گونه و اطراف چشم.'],
            ['code' => 'post_saline_wash', 'title' => 'شستشوی منظم بینی با سرم شستشو و استفاده صحیح از پمادها', 'description' => 'طبق برنامه ساعت‌بندی‌شده بدون وارد کردن فشار به تیغه بینی.'],
            ['code' => 'post_diet_activity', 'title' => 'رژیم غذایی نرم و پرهیز از نمک، ادویه تند و فعالیت سنگین', 'description' => 'اجتناب از خم شدن، بلند کردن اجسام سنگین و ورزش تا زمان مجاز پزشک.'],
            ['code' => 'post_splint_followup', 'title' => 'مراجعه به‌موقع برای کشیدن تامپون، برداشتن گچ و بخیه‌ها', 'description' => 'خیس نکردن گچ بینی تا روز مراجعه به مطب.'],
            ['code' => 'post_glasses_sun_tape', 'title' => 'مراقبت از عینک، قرار نگرفتن در آفتاب مستقیم و آموزش چسب زدن', 'description' => 'عدم استفاده از عینک طبی/آفتابی روی پل بینی تا ۶ هفته.'],
            ['code' => 'post_red_flags', 'title' => 'آگاهی از علائم هشدار نیازمند تماس فوری با مطب', 'description' => 'تب بالای ۳۸ درجه، خونریزی غیرقابل کنترل، تنگی نفس یا تورم غیرطبیعی یک‌طرفه.'],
        ];
    }

    public function initializeClinicalRecords(Patient $patient): void
    {
        PatientMedicalHistory::firstOrCreate(['patient_id' => $patient->id]);
        PatientDocument::firstOrCreate(['patient_id' => $patient->id]);

        $order = 1;
        foreach (self::preOpTemplates() as $item) {
            PatientEducation::firstOrCreate(
                ['patient_id' => $patient->id, 'phase' => 'pre_op', 'code' => $item['code']],
                [
                    'title' => $item['title'],
                    'description' => $item['description'],
                    'sort_order' => $order++,
                ]
            );
        }

        $order = 1;
        foreach (self::postOpTemplates() as $item) {
            PatientEducation::firstOrCreate(
                ['patient_id' => $patient->id, 'phase' => 'post_op', 'code' => $item['code']],
                [
                    'title' => $item['title'],
                    'description' => $item['description'],
                    'sort_order' => $order++,
                ]
            );
        }
    }
}
