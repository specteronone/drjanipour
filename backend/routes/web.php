<?php

use Illuminate\Support\Facades\Route;

$serveSpa = function () {
    $candidates = [
        public_path('app.html'),
        resource_path('views/spa.html'),
        base_path('public_html/app.html'),
    ];

    foreach ($candidates as $path) {
        if (file_exists($path)) {
            return response()->file($path, [
                'Content-Type' => 'text/html; charset=UTF-8',
                'Cache-Control' => 'no-store, no-cache, must-revalidate, max-age=0',
                'Pragma' => 'no-cache',
            ]);
        }
    }

    return view('welcome');
};

Route::get('/', $serveSpa);
Route::fallback($serveSpa);
