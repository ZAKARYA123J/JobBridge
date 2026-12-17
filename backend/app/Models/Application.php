<?php

namespace App\Models;

use App\ApplicationStatus;
use Database\Factories\ApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
        'video_path',
        'video_url',
        'video_version',
        'video_filename',
        'status',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'status' => ApplicationStatus::class,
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

    #[Scope]
    protected function withVisibleOffer(Builder $query): Builder
    {
        return $query->whereHas('offer', fn (Builder $builder): Builder => $builder->visible());
    }
}
