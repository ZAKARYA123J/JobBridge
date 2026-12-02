<?php

namespace App;

enum OrganizationRole: string
{
    case Owner = 'OWNER';
    case Recruiter = 'RECRUITER';

    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Owner',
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
