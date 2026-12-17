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
        Schema::table('interviews', function (Blueprint $table) {
            $table->string('video_room_id', 128)->nullable()->after('meeting_link');
            $table->timestamp('video_started_at')->nullable()->after('video_room_id');
            $table->timestamp('video_ended_at')->nullable()->after('video_started_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            $table->dropColumn(['video_room_id', 'video_started_at', 'video_ended_at']);
        });
    }
};
