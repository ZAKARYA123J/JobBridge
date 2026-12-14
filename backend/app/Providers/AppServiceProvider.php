<?php

namespace App\Providers;

use App\Models\Application;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\Organization;
use App\Policies\ApplicationPolicy;
use App\Policies\ConversationPolicy;
use App\Policies\OfferPolicy;
use App\Policies\OrganizationPolicy;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /** @var array<class-string, class-string> */
    protected array $policies = [
        Offer::class => OfferPolicy::class,
        Application::class => ApplicationPolicy::class,
        Organization::class => OrganizationPolicy::class,
        Conversation::class => ConversationPolicy::class,
    ];

    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        foreach ($this->policies as $model => $policy) {
            Gate::policy($model, $policy);
        }

        ResetPassword::createUrlUsing(function (object $notifiable, string $token): string {
            return config('app.frontend_url')."/password-reset/$token?email=".urlencode($notifiable->getEmailForPasswordReset());
        });

        VerifyEmail::createUrlUsing(function (object $notifiable): string {
            $signedApiUrl = URL::temporarySignedRoute(
                'api.verification.verify',
                now()->addMinutes(config('auth.verification.expire', 60)),
                [
                    'id' => $notifiable->getKey(),
                    'hash' => sha1($notifiable->getEmailForVerification()),
                ]
            );

            $query = parse_url($signedApiUrl, PHP_URL_QUERY);

            return config('app.frontend_url').'/verify-email?'
                .http_build_query([
                    'id' => $notifiable->getKey(),
                    'hash' => sha1($notifiable->getEmailForVerification()),
                ])
                .($query ? '&'.$query : '');
        });
    }
}
