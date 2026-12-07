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
    Route::post('/login', [AuthController::class, 'login']);
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
        Route::put('/preferences', [AuthController::class, 'updatePreferences']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);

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

    Route::apiResource('tasks', SecretaryTaskController::class)->except(['show']);
    Route::apiResource('templates', ClinicTemplateController::class)->except(['show']);
    Route::apiResource('roles', RoleController::class)->except(['show']);
    Route::apiResource('users', UserController::class)->except(['show']);
});
