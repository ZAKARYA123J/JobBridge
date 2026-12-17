<?php

namespace App;

enum InterviewType: string
{
    case Online = 'ONLINE';
    case Phone = 'PHONE';
    case OnSite = 'ON_SITE';

    public function label(): string
    {
        return match ($this) {
            self::Online => 'Online',
            self::Phone => 'Phone',
            self::OnSite => 'On-site',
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
