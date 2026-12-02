<?php

namespace App\Providers;

use App\Models\Application;
use App\Models\Offer;
use App\Models\Organization;
use App\Policies\ApplicationPolicy;
use App\Policies\OfferPolicy;
use App\Policies\OrganizationPolicy;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /** @var array<class-string, class-string> */
    protected array $policies = [
        Offer::class => OfferPolicy::class,
        Application::class => ApplicationPolicy::class,
        Organization::class => OrganizationPolicy::class,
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
            return config('app.frontend_url')."/password-reset/$token?email={$notifiable->getEmailForPasswordReset()}";
        });
    }
}
