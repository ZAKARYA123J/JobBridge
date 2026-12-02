<?php

namespace App\Models;

use Database\Factories\SectorFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Sector extends Model
{
    /** @use HasFactory<SectorFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = ['name_fr', 'name_ar', 'slug'];

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public static function generateSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'sector';
        $slug = $base;
        $counter = 2;

        while (static::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter++;
        }

        return $slug;
    }
}
