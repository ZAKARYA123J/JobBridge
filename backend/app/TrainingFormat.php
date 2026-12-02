<?php

namespace App;

enum TrainingFormat: string
{
    case Online = 'ONLINE';
    case Presential = 'PRESENTIAL';
    case Hybrid = 'HYBRID';

    public function label(): string
    {
        return match ($this) {
            self::Online => 'Online',
            self::Presential => 'In person',
            self::Hybrid => 'Hybrid',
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
