<?php

namespace App;

enum WorkMode: string
{
    case OnSite = 'ON_SITE';
    case Remote = 'REMOTE';
    case Hybrid = 'HYBRID';

    public function label(): string
    {
        return match ($this) {
            self::OnSite => 'On-site',
            self::Remote => 'Remote',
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
