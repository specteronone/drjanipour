<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClinicTemplateController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\PatientClinicalController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SecretaryTaskController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
        Route::put('/preferences', [AuthController::class, 'updatePreferences']);
    });
});

// Signed private patient medical document delivery (short-lived relative cryptographic signature)
Route::get('/patients/{patient}/documents/files/{filename}', [PatientClinicalController::class, 'serveDocumentFile'])
    ->where('filename', '[A-Za-z0-9._-]+')
    ->middleware('signed:relative')
    ->name('patient.document.file');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->middleware('section:dashboard');

    Route::middleware('section:patients,visits,surgeries')->group(function () {
        Route::apiResource('patients', PatientController::class);

        Route::prefix('patients/{patient}')->group(function () {
            Route::post('/consultations', [PatientClinicalController::class, 'storeConsultation']);
            Route::put('/consultations/{consultation}', [PatientClinicalController::class, 'updateConsultation']);
            Route::delete('/consultations/{consultation}', [PatientClinicalController::class, 'destroyConsultation']);
            Route::put('/medical-history', [PatientClinicalController::class, 'updateMedicalHistory']);
            Route::put('/documents', [PatientClinicalController::class, 'updateDocuments']);
            Route::post('/documents/upload', [PatientClinicalController::class, 'uploadDocumentFile']);
            Route::patch('/educations/{education}', [PatientClinicalController::class, 'toggleEducation']);
            Route::post('/pre-op-call', [PatientClinicalController::class, 'storePreOpCallChecklist']);
        });
    });

    Route::apiResource('tasks', SecretaryTaskController::class)
        ->except(['show'])
        ->middleware('section:dashboard,patients,visits,surgeries');

    Route::get('/templates', [ClinicTemplateController::class, 'index']);
    Route::apiResource('templates', ClinicTemplateController::class)
        ->only(['store', 'update', 'destroy'])
        ->middleware('section:settings');

    Route::apiResource('roles', RoleController::class)->except(['show']);
    Route::apiResource('users', UserController::class)->except(['show']);
});
