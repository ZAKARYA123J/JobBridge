<?php

namespace App;

enum ExperienceLevel: string
{
    case None = 'NONE';
    case Junior = 'JUNIOR';
    case Mid = 'MID';
    case Senior = 'SENIOR';
    case Expert = 'EXPERT';

    public function label(): string
    {
        return match ($this) {
            self::None => 'No experience',
            self::Junior => 'Junior (0-2 years)',
            self::Mid => 'Mid-level (2-5 years)',
            self::Senior => 'Senior (5+ years)',
            self::Expert => 'Expert',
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
