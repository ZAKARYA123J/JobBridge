<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $this->rebuildTypeEnum(['JOB', 'INTERNSHIP', 'TRAINING']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('offers')->where('type', 'INTERNSHIP')->update(['type' => 'JOB']);

        $this->rebuildTypeEnum(['JOB', 'TRAINING']);
    }

    /**
     * @param  array<int, string>  $values
     */
    private function rebuildTypeEnum(array $values): void
    {
        $createSql = DB::selectOne("select sql from sqlite_master where type = 'table' and name = 'offers'")?->sql;

        if (! is_string($createSql)) {
            throw new RuntimeException('Unable to read the offers table definition.');
        }

        $allowedValues = collect($values)->map(fn (string $value): string => "'{$value}'")->implode(', ');
        $typeCheckPattern = '/check\s*\(\s*["`]?type["`]?\s+in\s*\([^)]*\)\s*\)/i';
        $tempTableSql = preg_replace(
            $typeCheckPattern,
            "check (\"type\" in ({$allowedValues}))",
            $createSql,
            1,
            $replaced,
        );

        if (! is_string($tempTableSql) || $replaced !== 1) {
            throw new RuntimeException('Unable to update the offers type enum.');
        }

        $tempTableSql = preg_replace(
            '/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?["`]?offers["`]?/i',
            'CREATE TABLE "__temp__offers"',
            $tempTableSql,
            1,
            $renamed,
        );

        if (! is_string($tempTableSql) || $renamed !== 1) {
            throw new RuntimeException('Unable to rename the temporary offers table.');
        }

        $columns = collect(DB::select("select name from pragma_table_xinfo('offers') where hidden = 0"))
            ->map(fn (object $column): string => '"'.$column->name.'"')
            ->implode(', ');

        $indexes = DB::select("select sql from sqlite_master where type = 'index' and tbl_name = 'offers' and sql is not null");
        $triggers = DB::select("select sql from sqlite_master where type = 'trigger' and tbl_name = 'offers' and sql is not null");

        DB::statement('PRAGMA foreign_keys = OFF');

        try {
            DB::transaction(function () use ($tempTableSql, $columns, $indexes, $triggers): void {
                DB::statement($tempTableSql);
                DB::statement("insert into \"__temp__offers\" ({$columns}) select {$columns} from \"offers\"");
                DB::statement('drop table "offers"');
                DB::statement('alter table "__temp__offers" rename to "offers"');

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
    }
};
