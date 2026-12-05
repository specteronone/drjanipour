<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClinicTemplate extends Model
{
    public const TYPES = ['checklist', 'medical_history'];

    protected $fillable = [
        'type',
        'code',
        'title',
        'hint',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public static function defaultDefinitions(): array
    {
        return [
            'medical_history' => [
                ['code' => 'has_thyroid', 'title' => 'سابقه تیروئید', 'hint' => 'نوع بیماری، دارو و آخرین آزمایش'],
                ['code' => 'has_other_disease', 'title' => 'بیماری خاص (قلبی، دیابت، فشارخون و ...)', 'hint' => 'نام بیماری و توضیحات'],
                ['code' => 'takes_medication', 'title' => 'مصرف داروی منظم یا موردی', 'hint' => 'نام دارو، دوز و علت'],
                ['code' => 'has_allergy', 'title' => 'حساسیت دارویی', 'hint' => 'نام ماده و نوع واکنش'],
                ['code' => 'takes_hormonal_ocp', 'title' => 'داروهای هورمونی / استروژن / OCP', 'hint' => 'آخرین زمان مصرف'],
                ['code' => 'takes_blood_thinners', 'title' => 'آسپرین، امگا ۳، ویتامین E یا پلاویکس', 'hint' => 'نام دارو و آخرین زمان مصرف'],
            ],
            'checklist' => [
                ['code' => 'q1_ct_done', 'title' => 'انجام سی‌تی‌اسکن موردنیاز', 'hint' => 'نوع / تاریخ / تعداد'],
                ['code' => 'q2_ct_link_sent', 'title' => 'ارسال و باز شدن لینک سی‌تی‌اسکن', 'hint' => 'وضعیت لینک'],
                ['code' => 'q3_lab_done', 'title' => 'انجام و ارسال آزمایش خون', 'hint' => 'تاریخ / موارد'],
                ['code' => 'q4_lab_normal', 'title' => 'نرمال بودن نتیجه آزمایش‌ها', 'hint' => 'توضیح موارد غیرنرمال'],
                ['code' => 'q5_studio_done', 'title' => 'گرفتن عکس آتلیه', 'hint' => 'تاریخ مراجعه'],
                ['code' => 'q6_studio_file_received', 'title' => 'دریافت فایل مستقیم از آتلیه', 'hint' => 'تاریخ دریافت / پیگیری'],
                ['code' => 'q7_history_rechecked', 'title' => 'بررسی مجدد سوابق، داروها و حساسیت‌ها', 'hint' => 'تغییر دارو یا اقدام'],
                ['code' => 'q8_hospital_file_created', 'title' => 'تشکیل پرونده بیمارستان (۷ تا ۱۰ روز قبل)', 'hint' => 'نام بیمارستان / تاریخ'],
                ['code' => 'q9_anesthesia_visited', 'title' => 'ویزیت متخصص بیهوشی', 'hint' => 'نتیجه و توصیه‌ها'],
                ['code' => 'q10_other_specialist_done', 'title' => 'ویزیت پزشک دیگر (قلب، داخلی و ...)', 'hint' => 'تخصص / نتیجه'],
            ],
        ];
    }

    /**
     * Seed initial clinic templates if a given type has no rows yet.
     */
    public static function ensureSeeded(): void
    {
        foreach (self::defaultDefinitions() as $type => $items) {
            if (self::where('type', $type)->exists()) {
                continue;
            }
            $order = 1;
            foreach ($items as $item) {
                self::create([
                    'type' => $type,
                    'code' => $item['code'],
                    'title' => $item['title'],
                    'hint' => $item['hint'],
                    'sort_order' => $order++,
                    'is_active' => true,
                ]);
            }
        }
    }
}
