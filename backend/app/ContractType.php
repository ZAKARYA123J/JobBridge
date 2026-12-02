<?php

namespace App;

enum ContractType: string
{
    case Cdi = 'CDI';
    case Cdd = 'CDD';
    case Internship = 'INTERNSHIP';
    case Freelance = 'FREELANCE';
    case Anapec = 'ANAPEC';
    case Alternance = 'ALTERNANCE';
    case Other = 'OTHER';

    public function label(): string
    {
        return match ($this) {
            self::Cdi => 'Permanent (CDI)',
            self::Cdd => 'Fixed term (CDD)',
            self::Internship => 'Internship',
            self::Freelance => 'Freelance',
            self::Anapec => 'ANAPEC',
            self::Alternance => 'Work-study',
            self::Other => 'Other',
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
