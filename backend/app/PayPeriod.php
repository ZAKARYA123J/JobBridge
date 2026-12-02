<?php

namespace App;

enum PayPeriod: string
{
    case Hour = 'HOUR';
    case Day = 'DAY';
    case Month = 'MONTH';
    case Year = 'YEAR';

    public function label(): string
    {
        return match ($this) {
            self::Hour => 'per hour',
            self::Day => 'per day',
            self::Month => 'per month',
            self::Year => 'per year',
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
