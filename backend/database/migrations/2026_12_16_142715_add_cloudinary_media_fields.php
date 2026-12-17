<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('default_cv_version')->nullable()->after('default_cv_path');
            $table->string('default_cv_filename')->nullable()->after('default_cv_version');
            $table->timestamp('profile_completed_at')->nullable()->after('default_cv_filename');
        });

        // Existing accounts predate the onboarding flow and are already complete.
        DB::table('users')->update(['profile_completed_at' => now()]);

        Schema::table('applications', function (Blueprint $table) {
            $table->unsignedBigInteger('cv_version')->nullable()->after('cv_path');
            $table->string('cv_filename')->nullable()->after('cv_version');
            $table->string('video_path')->nullable()->after('cv_filename');
            $table->string('video_url')->nullable()->after('video_path');
            $table->unsignedBigInteger('video_version')->nullable()->after('video_url');
            $table->string('video_filename')->nullable()->after('video_version');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn([
                'cv_version',
                'cv_filename',
                'video_path',
                'video_url',
                'video_version',
                'video_filename',
            ]);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['default_cv_version', 'default_cv_filename', 'profile_completed_at']);
        });
    }
};
