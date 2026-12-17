<?php

namespace App;

enum EducationLevel: string
{
    case Bac2 = 'BAC2';
    case Bac3 = 'BAC3';
    case Bac5 = 'BAC5';

    public function label(): string
    {
        return match ($this) {
            self::Bac2 => 'Bac+2',
            self::Bac3 => 'Bac+3',
            self::Bac5 => 'Bac+5',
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
