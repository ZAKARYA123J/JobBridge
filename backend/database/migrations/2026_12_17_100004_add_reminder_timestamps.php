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
            $table->timestamp('deadline_reminder_sent_at')->nullable()->after('expires_at');
        });

        Schema::table('interviews', function (Blueprint $table) {
            $table->timestamp('reminder_sent_at')->nullable()->after('responded_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('interviews', function (Blueprint $table) {
            $table->dropColumn('reminder_sent_at');
        });

        Schema::table('offers', function (Blueprint $table) {
            $table->dropColumn('deadline_reminder_sent_at');
        });
    }
};
