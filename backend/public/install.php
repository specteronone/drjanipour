<?php
/**
 * نصب‌کننده آسان سامانه کلینیک دکتر جانی‌پور
 * پس از اتمام نصب، به‌صورت خودکار قفل می‌شود.
 */

declare(strict_types=1);

$basePath = dirname(__DIR__);
$lockFile = $basePath . '/storage/app/installed.lock';
$envFile = $basePath . '/.env';

function h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

function envQuote(string $value): string
{
    if ($value === '' || preg_match('/^[A-Za-z0-9_.\-:\/]+$/', $value)) {
        return $value;
    }

    return '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], $value) . '"';
}

$alreadyInstalled = file_exists($lockFile);
$scheme = (! empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$defaultUrl = $scheme . '://' . $host;

$checks = [
    'نسخه PHP >= 8.2 (' . PHP_VERSION . ')' => version_compare(PHP_VERSION, '8.2.0', '>='),
    'افزونه PDO MySQL' => extension_loaded('pdo_mysql'),
    'افزونه OpenSSL' => extension_loaded('openssl'),
    'افزونه Mbstring' => extension_loaded('mbstring'),
    'افزونه Fileinfo' => extension_loaded('fileinfo'),
    'دسترسی نوشتن در ریشه پروژه (.env)' => is_writable($basePath),
    'دسترسی نوشتن در پوشه storage' => is_writable($basePath . '/storage'),
    'دسترسی نوشتن در bootstrap/cache' => is_writable($basePath . '/bootstrap/cache'),
    'وجود پوشه vendor' => file_exists($basePath . '/vendor/autoload.php'),
];
$allChecksOk = ! in_array(false, $checks, true);

$errors = [];
$success = false;
$installedLogs = [];

$form = [
    'app_url' => trim((string) ($_POST['app_url'] ?? $defaultUrl)),
    'db_host' => trim((string) ($_POST['db_host'] ?? '127.0.0.1')),
    'db_port' => trim((string) ($_POST['db_port'] ?? '3306')),
    'db_database' => trim((string) ($_POST['db_database'] ?? '')),
    'db_username' => trim((string) ($_POST['db_username'] ?? '')),
    'db_password' => (string) ($_POST['db_password'] ?? ''),
    'doctor_name' => trim((string) ($_POST['doctor_name'] ?? 'دکتر جانی‌پور')),
    'doctor_username' => trim((string) ($_POST['doctor_username'] ?? 'doctor')),
    'doctor_password' => (string) ($_POST['doctor_password'] ?? 'Clinic@1405'),
    'seed_sample' => isset($_POST['seed_sample']),
];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ! $alreadyInstalled) {
    if (! $allChecksOk) {
        $errors[] = 'لطفاً ابتدا پیش‌نیازهای سرور که قرمز هستند را برطرف کنید.';
    }
    if ($form['db_database'] === '' || $form['db_username'] === '') {
        $errors[] = 'نام دیتابیس و نام کاربری دیتابیس الزامی است.';
    }
    if ($form['doctor_username'] === '' || strlen($form['doctor_password']) < 6) {
        $errors[] = 'نام کاربری پزشک و رمز عبور (حداقل ۶ کاراکتر) الزامی است.';
    }

    if (empty($errors)) {
        try {
            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
                $form['db_host'],
                $form['db_port'],
                $form['db_database']
            );
            $pdo = new PDO($dsn, $form['db_username'], $form['db_password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            unset($pdo);
            $installedLogs[] = 'اتصال به دیتابیس MySQL با موفقیت برقرار شد.';
        } catch (Throwable $e) {
            $errors[] = 'خطا در اتصال به دیتابیس: ' . $e->getMessage();
        }
    }

    if (empty($errors)) {
        try {
            $appKey = 'base64:' . base64_encode(random_bytes(32));
            $appUrl = rtrim($form['app_url'], '/');

            $envContent = implode("\n", [
                'APP_NAME="DrJanipour Clinic"',
                'APP_ENV=production',
                'APP_KEY=' . $appKey,
                'APP_DEBUG=false',
                'APP_URL=' . envQuote($appUrl),
                '',
                'APP_LOCALE=fa',
                'APP_FALLBACK_LOCALE=en',
                'BCRYPT_ROUNDS=12',
                '',
                'LOG_CHANNEL=stack',
                'LOG_STACK=single',
                'LOG_LEVEL=error',
                '',
                'DB_CONNECTION=mysql',
                'DB_HOST=' . envQuote($form['db_host']),
                'DB_PORT=' . envQuote($form['db_port']),
                'DB_DATABASE=' . envQuote($form['db_database']),
                'DB_USERNAME=' . envQuote($form['db_username']),
                'DB_PASSWORD=' . envQuote($form['db_password']),
                '',
                'SESSION_DRIVER=database',
                'SESSION_LIFETIME=120',
                'FILESYSTEM_DISK=local',
                'QUEUE_CONNECTION=database',
                'CACHE_STORE=database',
                '',
            ]);

            if (file_put_contents($envFile, $envContent) === false) {
                throw new RuntimeException('امکان نوشتن فایل .env وجود ندارد.');
            }
            $installedLogs[] = 'فایل تنظیمات (.env) و کلید امنیتی برنامه ایجاد شد.';

            require $basePath . '/vendor/autoload.php';
            /** @var \Illuminate\Foundation\Application $app */
            $app = require $basePath . '/bootstrap/app.php';
            $kernel = $app->make(\Illuminate\Contracts\Console\Kernel::class);
            $kernel->bootstrap();

            \Illuminate\Support\Facades\Artisan::call('config:clear');
            \Illuminate\Support\Facades\Artisan::call('migrate', ['--force' => true]);
            $installedLogs[] = 'جداول دیتابیس با موفقیت ساخته شدند.';

            if ($form['seed_sample']) {
                \Illuminate\Support\Facades\Artisan::call('db:seed', ['--force' => true]);
                $installedLogs[] = 'داده‌های نمونه اولیه در دیتابیس ثبت شدند.';
            }

            // Ensure initial Doctor account exists with user's chosen credentials
            $doctorRole = \App\Models\ClinicRole::where('slug', 'doctor')->first();
            $docName = $form['doctor_name'] ?: 'دکتر جانی‌پور';
            $parts = preg_split('/\s+/u', $docName, 2);
            \App\Models\User::updateOrCreate(
                ['username' => strtolower($form['doctor_username'])],
                [
                    'name' => $docName,
                    'first_name' => $parts[0] ?? $docName,
                    'last_name' => $parts[1] ?? '',
                    'email' => strtolower($form['doctor_username']) . '@drjanipour.local',
                    'password' => \Illuminate\Support\Facades\Hash::make($form['doctor_password']),
                    'role' => 'doctor',
                    'role_id' => $doctorRole?->id,
                    'title' => 'جراح و متخصص زیبایی بینی',
                ]
            );
            $installedLogs[] = 'حساب کاربری پزشک (' . $form['doctor_username'] . ') آماده ورود شد.';

            // Create storage symlink
            $publicStorage = __DIR__ . '/storage';
            $targetStorage = $basePath . '/storage/app/public';
            if (! file_exists($publicStorage)) {
                try {
                    \Illuminate\Support\Facades\Artisan::call('storage:link');
                } catch (Throwable) {
                    @symlink($targetStorage, $publicStorage);
                }
            }
            $installedLogs[] = 'لینک پوشه فایل‌ها (storage) تنظیم شد.';

            \Illuminate\Support\Facades\Artisan::call('config:cache');
            \Illuminate\Support\Facades\Artisan::call('route:cache');
            $installedLogs[] = 'کش بهینه‌سازی سرعت فعال شد.';

            if (! is_dir(dirname($lockFile))) {
                mkdir(dirname($lockFile), 0775, true);
            }
            file_put_contents($lockFile, 'installed_at=' . date('c') . "\n");
            @unlink(__FILE__);

            $success = true;
            $alreadyInstalled = true;
        } catch (Throwable $e) {
            $errors[] = 'خطا در هنگام نصب: ' . $e->getMessage();
        }
    }
}
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>نصب آسان | سامانه کلینیک دکتر جانی‌پور</title>
  <style>
    :root {
      color-scheme: dark;
      --blue: #0a84ff;
      --blue-hover: #2997ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: Tahoma, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0e1015 radial-gradient(900px 500px at 85% -10%, rgba(10,132,255,.18), transparent 60%);
      color: #f5f5f7;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 640px;
      background: rgba(28, 30, 38, 0.86);
      backdrop-filter: blur(28px);
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 28px;
      padding: 28px;
      box-shadow: 0 24px 60px -18px rgba(0,0,0,0.65);
    }
    h1 { margin: 0 0 6px; font-size: 20px; font-weight: 800; }
    p.sub { margin: 0 0 20px; font-size: 12px; color: #98989d; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
    label { display: block; font-size: 11px; color: #d1d1d6; margin-bottom: 5px; font-weight: 600; }
    input[type="text"], input[type="password"], input[type="url"] {
      width: 100%;
      height: 42px;
      border-radius: 14px;
      border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.06);
      color: #f5f5f7;
      padding: 0 12px;
      font-size: 13px;
      outline: none;
    }
    input:focus { border-color: var(--blue); box-shadow: 0 0 0 3px rgba(10,132,255,0.22); }
    .ltr { direction: ltr; text-align: left; }
    .section { margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.1); }
    .section-title { font-size: 13px; font-weight: 700; color: #64b5ff; margin-bottom: 10px; }
    .checks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; margin-bottom: 16px; }
    @media (max-width: 560px) { .checks { grid-template-columns: 1fr; } }
    .check-item { font-size: 11px; display: flex; align-items: center; gap: 6px; color: #d1d1d6; }
    .ok { color: #30d158; font-weight: 700; }
    .bad { color: #ff453a; font-weight: 700; }
    .alert {
      border-radius: 16px;
      padding: 12px 14px;
      font-size: 12px;
      margin-bottom: 16px;
      line-height: 1.7;
    }
    .alert-err { background: rgba(255,69,58,0.15); border: 1px solid rgba(255,69,58,0.4); color: #ff8a80; }
    .alert-ok { background: rgba(48,209,88,0.14); border: 1px solid rgba(48,209,88,0.38); color: #86efac; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 46px;
      border: 0;
      border-radius: 9999px;
      background: linear-gradient(180deg, var(--blue-hover), var(--blue));
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      text-decoration: none;
      margin-top: 18px;
    }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .checkbox-row { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #d1d1d6; margin-top: 12px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>نصب آسان سامانه کلینیک دکتر جانی‌پور</h1>
    <p class="sub">اطلاعات دیتابیس ساخته‌شده در هاست را وارد کنید تا تمام مراحل راه‌اندازی به‌صورت خودکار انجام شود.</p>

    <?php if ($success): ?>
      <div class="alert alert-ok">
        <strong>نصب با موفقیت کامل شد!</strong>
        <ul style="margin: 8px 0 0; padding-right: 18px;">
          <?php foreach ($installedLogs as $log): ?>
            <li><?= h($log) ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
      <a class="btn" href="/">ورود به سامانه کلینیک</a>
    <?php elseif ($alreadyInstalled): ?>
      <div class="alert alert-err">
        این سامانه قبلاً نصب و قفل شده است. برای امنیت، امکان اجرای مجدد نصب‌کننده وجود ندارد.
      </div>
      <a class="btn" href="/">بازگشت به صفحه اصلی</a>
    <?php else: ?>
      <?php if (! empty($errors)): ?>
        <div class="alert alert-err">
          <?php foreach ($errors as $err): ?>
            <div>• <?= h($err) ?></div>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>

      <div class="section-title">بررسی پیش‌نیازهای هاست</div>
      <div class="checks">
        <?php foreach ($checks as $label => $passed): ?>
          <div class="check-item">
            <span class="<?= $passed ? 'ok' : 'bad' ?>"><?= $passed ? '✓' : '✕' ?></span>
            <span><?= h($label) ?></span>
          </div>
        <?php endforeach; ?>
      </div>

      <form method="post">
        <div class="section-title">۱. اطلاعات دیتابیس MySQL</div>
        <div class="grid">
          <div>
            <label>آدرس سایت (URL)</label>
            <input class="ltr" type="url" name="app_url" required value="<?= h($form['app_url']) ?>" />
          </div>
          <div>
            <label>هاست دیتابیس</label>
            <input class="ltr" type="text" name="db_host" required value="<?= h($form['db_host']) ?>" />
          </div>
          <div>
            <label>نام دیتابیس *</label>
            <input class="ltr" type="text" name="db_database" required placeholder="clinic_db" value="<?= h($form['db_database']) ?>" />
          </div>
          <div>
            <label>نام کاربری دیتابیس *</label>
            <input class="ltr" type="text" name="db_username" required placeholder="clinic_user" value="<?= h($form['db_username']) ?>" />
          </div>
          <div>
            <label>رمز عبور دیتابیس</label>
            <input class="ltr" type="password" name="db_password" value="<?= h($form['db_password']) ?>" />
          </div>
          <div>
            <label>پورت دیتابیس</label>
            <input class="ltr" type="text" name="db_port" required value="<?= h($form['db_port']) ?>" />
          </div>
        </div>

        <div class="section">
          <div class="section-title">۲. حساب کاربری پزشک (مدیر کل)</div>
          <div class="grid">
            <div>
              <label>نام نمایشی پزشک</label>
              <input type="text" name="doctor_name" required value="<?= h($form['doctor_name']) ?>" />
            </div>
            <div>
              <label>نام کاربری ورود *</label>
              <input class="ltr" type="text" name="doctor_username" required value="<?= h($form['doctor_username']) ?>" />
            </div>
            <div>
              <label>رمز عبور ورود (حداقل ۶ کاراکتر) *</label>
              <input class="ltr" type="text" name="doctor_password" required minlength="6" value="<?= h($form['doctor_password']) ?>" />
            </div>
          </div>

          <label class="checkbox-row">
            <input type="checkbox" name="seed_sample" value="1" <?= $form['seed_sample'] ? 'checked' : '' ?> />
            <span>نصب بیماران نمونه اولیه (فقط برای تست؛ برای استفاده واقعی تیک نزنید)</span>
          </label>
        </div>

        <button class="btn" type="submit" <?= $allChecksOk ? '' : 'disabled' ?>>
          نصب و راه‌اندازی خودکار
        </button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
