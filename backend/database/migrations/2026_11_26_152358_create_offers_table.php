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
      Schema::create('offers', function (Blueprint $table) {
    $table->id();

    // Organization
    $table->foreignId('organization_id')
        ->constrained()
        ->cascadeOnDelete();

    // Offer classification
    $table->enum('type', [
        'JOB',
        'TRAINING'
    ]);

    $table->string('title');
    $table->string('slug')->unique();

    $table->text('summary')->nullable();
    $table->longText('description')->nullable();

    // Job information
    $table->enum('contract_type', [
        'CDI',
        'CDD',
        'INTERNSHIP',
        'FREELANCE',
        'ANAPEC',
        'ALTERNANCE',
        'OTHER'
    ])->nullable();

    $table->string('internship_type')->nullable();

    $table->enum('work_mode', [
        'ON_SITE',
        'REMOTE',
        'HYBRID'
    ])->nullable();

    $table->enum('experience', [
        'NONE',
        'JUNIOR',
        'MID',
        'SENIOR',
        'EXPERT'
    ])->nullable();

    // Salary
    $table->decimal('pay_min', 10, 2)->nullable();
    $table->decimal('pay_max', 10, 2)->nullable();

    $table->enum('pay_period', [
        'HOUR',
        'DAY',
        'MONTH',
        'YEAR'
    ])->nullable();

    $table->unsignedSmallInteger('duration_months')->nullable();

    // Location
    $table->foreignId('city_id')
        ->nullable()
        ->constrained()
        ->nullOnDelete();

    $table->foreignId('sector_id')
        ->nullable()
        ->constrained()
        ->nullOnDelete();

    // External source
    $table->string('external_source')->nullable();
    $table->string('source_url', 2048)->nullable();

    $table->boolean('career_page')->default(false);
    $table->boolean('is_demo')->default(false);

    // Publication
    $table->enum('status', [
        'DRAFT',
        'PUBLISHED',
        'CLOSED',
        'ARCHIVED'
    ])->default('DRAFT');

    $table->timestamp('published_at')->nullable();
    $table->timestamp('expires_at')->nullable();

    $table->timestamps();
    $table->softDeletes();

    $table->index(['type', 'status']);
    $table->index(['city_id', 'sector_id']);
    $table->index('published_at');
});
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('offers');
    }
};
