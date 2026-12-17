<?php

use App\InterviewStatus;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\User;
use App\Notifications\DatabaseNotifier;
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

Artisan::command('recruitment:send-reminders', function () {
    $interviews = Interview::query()
        ->whereNull('reminder_sent_at')
        ->whereIn('status', [InterviewStatus::Scheduled->value, InterviewStatus::Accepted->value])
        ->whereBetween('scheduled_at', [now(), now()->addDay()])
        ->with(['application.user', 'application.offer'])
        ->get();

    foreach ($interviews as $interview) {
        if (! $interview->application?->user || ! $interview->application?->offer) {
            continue;
        }

        DatabaseNotifier::send(
            $interview->application->user,
            'Interview reminder',
            'Your interview for '.$interview->application->offer->title.' is scheduled on '.$interview->scheduled_at->format('M j, Y H:i').'.',
            '/interviews',
            'interview',
            ['interview_id' => $interview->id, 'application_id' => $interview->application_id],
        );
        $interview->update(['reminder_sent_at' => now()]);
    }

    $offers = Offer::query()
        ->visible()
        ->where('status', OfferStatus::Published)
        ->whereNull('deadline_reminder_sent_at')
        ->whereNotNull('expires_at')
        ->whereBetween('expires_at', [now(), now()->addDays(3)])
        ->with(['applications.user', 'savedByUsers'])
        ->get();

    foreach ($offers as $offer) {
        $recipients = collect()
            ->merge($offer->applications->pluck('user'))
            ->merge($offer->savedByUsers)
            ->filter()
            ->unique('id');

        foreach ($recipients as $recipient) {
            if (! $recipient instanceof User) {
                continue;
            }

            DatabaseNotifier::send(
                $recipient,
                'Offer deadline approaching',
                $offer->title.' closes on '.$offer->expires_at->format('M j, Y').'.',
                '/offers/'.$offer->id,
                'deadline',
                ['offer_id' => $offer->id],
            );
        }

        $offer->update(['deadline_reminder_sent_at' => now()]);
    }

    $this->info("Sent {$interviews->count()} interview reminder(s) and {$offers->count()} deadline reminder(s).");
})->purpose('Send interview and offer deadline reminders');

Schedule::command('offers:close-expired')->hourly();
Schedule::command('recruitment:send-reminders')->hourly();
