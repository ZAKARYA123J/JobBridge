<?php

namespace App\Models;

use Database\Factories\SavedOfferFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedOffer extends Model
{
    /** @use HasFactory<SavedOfferFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = ['user_id', 'offer_id'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }
}
