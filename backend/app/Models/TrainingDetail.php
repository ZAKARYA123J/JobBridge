<?php

namespace App\Models;

use App\TrainingFormat;
use App\TrainingLevel;
use Database\Factories\TrainingDetailFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrainingDetail extends Model
{
    /** @use HasFactory<TrainingDetailFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = [
        'offer_id',
        'provider',
        'format',
        'level',
        'duration_hours',
        'price',
        'is_free',
        'certificate',
        'start_date',
        'end_date',
        'enrollment_url',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'format' => TrainingFormat::class,
        'level' => TrainingLevel::class,
        'price' => 'decimal:2',
        'is_free' => 'boolean',
        'certificate' => 'boolean',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }
}
