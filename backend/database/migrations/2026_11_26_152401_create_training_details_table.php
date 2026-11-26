<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
   Schema::create('training_details', function (Blueprint $table) {
    $table->id();

    $table->foreignId('offer_id')
        ->unique()
        ->constrained()
        ->cascadeOnDelete();

    $table->string('provider')->nullable();

    $table->enum('format', [
        'ONLINE',
        'PRESENTIAL',
        'HYBRID'
    ])->nullable();

    $table->enum('level', [
        'BEGINNER',
        'INTERMEDIATE',
        'ADVANCED'
    ])->nullable();

    $table->unsignedInteger('duration_hours')->nullable();

    $table->decimal('price', 10, 2)->nullable();

    $table->boolean('is_free')->default(false);

    $table->boolean('certificate')->default(false);

    $table->date('start_date')->nullable();
    $table->date('end_date')->nullable();

    $table->string('enrollment_url', 2048)->nullable();

    $table->timestamps();
});
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('training_details');
    }
};
