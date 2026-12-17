<?php

namespace App\Notifications;

use App\Events\NotificationCreated;
use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class DatabaseNotifier
{
    /**
     * Store and broadcast an in-app notification for the given user.
     *
     * @param  array<string, mixed>  $meta
     */
    public static function send(
        User $user,
        string $title,
        string $body,
        ?string $url = null,
        string $category = 'general',
        array $meta = [],
        bool $sendEmail = true,
    ): DatabaseNotification {
        $notification = $user->notifications()->create([
            'id' => (string) Str::uuid(),
            'type' => 'jobbridge.'.$category,
            'data' => [
                'title' => $title,
                'body' => $body,
                'url' => $url,
                'category' => $category,
                'meta' => $meta,
            ],
        ]);

        try {
            NotificationCreated::dispatch($notification);
        } catch (\Throwable $exception) {
            report($exception);
        }

        if ($sendEmail && filled($user->email)) {
            try {
                $appUrl = rtrim((string) config('app.url'), '/');
                $link = $url ? $appUrl.$url : null;
                Mail::raw(
                    $body.($link ? "\n\nOpen JobBridge: ".$link : ''),
                    fn ($message) => $message->to($user->email)->subject($title.' — JobBridge'),
                );
            } catch (\Throwable $exception) {
                report($exception);
            }
        }

        return $notification;
    }
}
