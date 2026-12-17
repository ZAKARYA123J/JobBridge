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
        Schema::table('users', function (Blueprint $table) {
            $table->string('institution')->nullable()->after('bio');
            $table->string('field_of_study')->nullable()->after('institution');
            $table->string('degree')->nullable()->after('field_of_study');
            $table->string('current_academic_year', 30)->nullable()->after('degree');
            $table->unsignedSmallInteger('graduation_year')->nullable()->after('current_academic_year');
            $table->string('desired_internship_type', 50)->nullable()->after('graduation_year');
            $table->date('internship_availability_date')->nullable()->after('desired_internship_type');
            $table->unsignedSmallInteger('internship_duration_months')->nullable()->after('internship_availability_date');
            $table->json('technical_skills')->nullable()->after('internship_duration_months');
            $table->json('soft_skills')->nullable()->after('technical_skills');
            $table->json('languages')->nullable()->after('soft_skills');
            $table->json('academic_projects')->nullable()->after('languages');
            $table->json('experiences')->nullable()->after('academic_projects');
            $table->string('github_url')->nullable()->after('experiences');
            $table->string('linkedin_url')->nullable()->after('github_url');
            $table->string('portfolio_url')->nullable()->after('linkedin_url');
        });

        Schema::create('candidate_cvs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('file_path');
            $table->unsignedBigInteger('file_version')->nullable();
            $table->string('filename')->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'is_default']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('candidate_cvs');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'institution',
                'field_of_study',
                'degree',
                'current_academic_year',
                'graduation_year',
                'desired_internship_type',
                'internship_availability_date',
                'internship_duration_months',
                'technical_skills',
                'soft_skills',
                'languages',
                'academic_projects',
                'experiences',
                'github_url',
                'linkedin_url',
                'portfolio_url',
            ]);
        });
    }
};
