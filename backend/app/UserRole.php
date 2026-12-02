<?php

namespace App;

enum UserRole: string
{
    case Admin = 'ADMIN';
    case Candidate = 'CANDIDATE';
    case Recruiter = 'RECRUITER';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrator',
            self::Candidate => 'Candidate',
            self::Recruiter => 'Recruiter',
        };
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $case): array => ['value' => $case->value, 'label' => $case->label()],
            self::cases(),
        );
    }
}
