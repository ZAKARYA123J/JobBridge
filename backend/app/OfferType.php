<?php

namespace App;

enum OfferType: string
{
    case Job = 'JOB';
    case Training = 'TRAINING';

    public function label(): string
    {
        return match ($this) {
            self::Job => 'Job',
            self::Training => 'Training',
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
