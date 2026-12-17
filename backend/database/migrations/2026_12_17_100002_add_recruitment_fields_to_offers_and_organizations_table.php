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
        Schema::table('offers', function (Blueprint $table) {
            $table->string('internship_category', 50)->nullable()->after('internship_type');
            $table->string('education_level', 30)->nullable()->after('internship_category');
            $table->date('start_date')->nullable()->after('duration_months');
            $table->boolean('is_paid')->nullable()->after('start_date');
            $table->json('screening_questions')->nullable()->after('is_paid');
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->string('industry')->nullable()->after('description');
            $table->string('company_size', 30)->nullable()->after('industry');
            $table->unsignedSmallInteger('founded_year')->nullable()->after('company_size');
            $table->string('region')->nullable()->after('address');
        });

        Schema::create('organization_follows', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['user_id', 'organization_id']);
        });

        Schema::create('saved_searches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->json('filters');
            $table->boolean('alerts_enabled')->default(true);
            $table->timestamp('last_notified_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'alerts_enabled']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('saved_searches');
        Schema::dropIfExists('organization_follows');

        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn(['industry', 'company_size', 'founded_year', 'region']);
        });

        Schema::table('offers', function (Blueprint $table) {
            $table->dropColumn([
                'internship_category',
                'education_level',
                'start_date',
                'is_paid',
                'screening_questions',
            ]);
        });
    }
};
