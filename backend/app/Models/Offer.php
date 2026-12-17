<?php

namespace App\Models;

use App\ContractType;
use App\ExperienceLevel;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\WorkMode;
use Database\Factories\OfferFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Offer extends Model
{
    /** @use HasFactory<OfferFactory> */
    use HasFactory, SoftDeletes;

    /** @var array<int, string> */
    protected $fillable = [
        'organization_id',
        'type',
        'title',
        'slug',
        'summary',
        'description',
        'contract_type',
        'internship_type',
        'work_mode',
        'experience',
        'pay_min',
        'pay_max',
        'pay_period',
        'duration_months',
        'city_id',
        'sector_id',
        'external_source',
        'source_url',
        'career_page',
        'is_demo',
        'status',
        'published_at',
        'expires_at',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'type' => OfferType::class,
        'contract_type' => ContractType::class,
        'work_mode' => WorkMode::class,
        'experience' => ExperienceLevel::class,
        'pay_period' => PayPeriod::class,
        'status' => OfferStatus::class,
        'pay_min' => 'decimal:2',
        'pay_max' => 'decimal:2',
        'career_page' => 'boolean',
        'is_demo' => 'boolean',
        'published_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    /** @var array<string, string> */
    protected $attributes = [
        'status' => 'DRAFT',
    ];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function sector(): BelongsTo
    {
        return $this->belongsTo(Sector::class);
    }

    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'offer_skill');
    }

    public function trainingDetail(): HasOne
    {
        return $this->hasOne(TrainingDetail::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function savedByUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'saved_offers');
    }

    #[Scope]
    protected function published(Builder $query): Builder
    {
        return $query->where('status', OfferStatus::Published);
    }

    #[Scope]
    protected function notExpired(Builder $query): Builder
    {
        return $query->where(function (Builder $builder): void {
            $builder->whereNull('expires_at')->orWhere('expires_at', '>=', now());
        });
    }

    /** Legacy training offers are retained in storage but hidden from the UI. */
    #[Scope]
    protected function visible(Builder $query): Builder
    {
        return $query->where('type', '!=', OfferType::Training);
    }

    public static function generateSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'offer';
        $slug = $base;
        $counter = 2;

        while (static::withTrashed()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter++;
        }

        return $slug;
    }

    public function hasApplicationFrom(int $userId): bool
    {
        return $this->applications()->where('user_id', $userId)->exists();
    }
}
