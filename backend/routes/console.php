<?php

use App\Models\Offer;
use App\OfferStatus;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('offers:close-expired', function () {
    $count = Offer::query()
        ->where('status', OfferStatus::Published)
        ->whereNotNull('expires_at')
        ->where('expires_at', '<', now())
        ->update(['status' => OfferStatus::Closed]);

    $this->info("Closed {$count} expired offer(s).");
})->purpose('Close published offers past their expiration date');

Schedule::command('offers:close-expired')->hourly();
