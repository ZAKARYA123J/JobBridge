<?php

namespace App\Models;

use Database\Factories\CityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class City extends Model
{
    /** @use HasFactory<CityFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = ['name_fr', 'name_ar', 'slug'];

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public static function generateSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'city';
        $slug = $base;
        $counter = 2;

        while (static::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter++;
        }

        return $slug;
    }
}
