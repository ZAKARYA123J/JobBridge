<?php

namespace App\Models;

use App\ApplicationStatus;
use Database\Factories\ApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Application extends Model
{
    /** @use HasFactory<ApplicationFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = [
        'offer_id',
        'user_id',
        'cv_path',
        'cv_version',
        'cv_filename',
        'cover_letter',
        'answers',
        'rating',
        'withdrawn_at',
        'video_path',
        'video_url',
        'video_version',
        'video_filename',
        'status',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'status' => ApplicationStatus::class,
        'answers' => 'array',
        'rating' => 'integer',
        'withdrawn_at' => 'datetime',
    ];

    /** @var array<string, string> */
    protected $attributes = [
        'status' => 'PENDING',
    ];

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(ApplicationStatusHistory::class)->orderBy('created_at')->orderBy('id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(ApplicationNote::class)->orderByDesc('created_at');
    }

    public function interviews(): HasMany
    {
        return $this->hasMany(Interview::class)->orderBy('scheduled_at');
    }

    #[Scope]
    protected function withVisibleOffer(Builder $query): Builder
    {
        return $query->whereHas('offer', fn (Builder $builder): Builder => $builder->visible());
    }
}
