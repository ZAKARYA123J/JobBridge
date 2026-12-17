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
        Schema::table('applications', function (Blueprint $table) {
            $table->json('answers')->nullable()->after('cover_letter');
            $table->unsignedTinyInteger('rating')->nullable()->after('answers');
            $table->timestamp('withdrawn_at')->nullable()->after('rating');
        });

        $this->updateApplicationStatusEnum([
            'PENDING',
            'REVIEWED',
            'SHORTLISTED',
            'INTERVIEW_SCHEDULED',
            'OFFER_SENT',
            'ACCEPTED',
            'REJECTED',
            'WITHDRAWN',
        ]);

        Schema::create('application_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 50)->nullable();
            $table->string('to_status', 50);
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('application_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recruiter_id')->constrained('users')->cascadeOnDelete();
            $table->text('note');
            $table->timestamps();
        });

        Schema::create('interviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('scheduled_at');
            $table->unsignedSmallInteger('duration_minutes')->default(45);
            $table->string('type', 30)->default('ONLINE');
            $table->string('status', 30)->default('SCHEDULED');
            $table->string('location')->nullable();
            $table->string('meeting_link', 2048)->nullable();
            $table->text('instructions')->nullable();
            $table->text('reschedule_message')->nullable();
            $table->text('response_message')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'scheduled_at']);
            $table->index(['status', 'scheduled_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('interviews');
        Schema::dropIfExists('application_notes');
        Schema::dropIfExists('application_status_histories');

        $this->updateApplicationStatusEnum(['PENDING', 'REVIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']);

        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn(['answers', 'rating', 'withdrawn_at']);
        });
    }

    /**
     * Update the applications status constraint while preserving existing rows.
     *
     * @param  array<int, string>  $values
     */
    private function updateApplicationStatusEnum(array $values): void
    {
        $driver = DB::getDriverName();

        if ($driver === 'sqlite') {
            $createSql = DB::selectOne("select sql from sqlite_master where type = 'table' and name = 'applications'")?->sql;

            if (! is_string($createSql)) {
                throw new RuntimeException('Unable to read the applications table definition.');
            }

            $allowedValues = collect($values)->map(fn (string $value): string => "'{$value}'")->implode(', ');
            $statusCheckPattern = '/check\s*\(\s*["`]?status["`]?\s+in\s*\([^)]*\)\s*\)/i';
            $tempTableSql = preg_replace(
                $statusCheckPattern,
                "check (\"status\" in ({$allowedValues}))",
                $createSql,
                1,
                $replaced,
            );

            if (! is_string($tempTableSql) || $replaced !== 1) {
                throw new RuntimeException('Unable to update the applications status enum.');
            }

            $tempTableSql = preg_replace(
                '/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?["`]?applications["`]?/i',
                'CREATE TABLE "__temp__applications"',
                $tempTableSql,
                1,
                $renamed,
            );

            if (! is_string($tempTableSql) || $renamed !== 1) {
                throw new RuntimeException('Unable to rename the temporary applications table.');
            }

            $columns = collect(DB::select("select name from pragma_table_xinfo('applications') where hidden = 0"))
                ->map(fn (object $column): string => '"'.$column->name.'"')
                ->implode(', ');

            $indexes = DB::select("select sql from sqlite_master where type = 'index' and tbl_name = 'applications' and sql is not null");
            $triggers = DB::select("select sql from sqlite_master where type = 'trigger' and tbl_name = 'applications' and sql is not null");

            DB::statement('PRAGMA foreign_keys = OFF');

            try {
                DB::transaction(function () use ($tempTableSql, $columns, $indexes, $triggers): void {
                    DB::statement($tempTableSql);
                    DB::statement("insert into \"__temp__applications\" ({$columns}) select {$columns} from \"applications\"");
                    DB::statement('drop table "applications"');
                    DB::statement('alter table "__temp__applications" rename to "applications"');

                    foreach ($indexes as $index) {
                        DB::statement($index->sql);
                    }

                    foreach ($triggers as $trigger) {
                        DB::statement($trigger->sql);
                    }
                });
            } finally {
                DB::statement('PRAGMA foreign_keys = ON');
            }

            return;
        }

        if ($driver === 'mysql' || $driver === 'mariadb') {
            $allowedValues = collect($values)->map(fn (string $value): string => "'{$value}'")->implode(', ');
            DB::statement("ALTER TABLE applications MODIFY status ENUM({$allowedValues}) NOT NULL DEFAULT 'PENDING'");
        }
    }
};
