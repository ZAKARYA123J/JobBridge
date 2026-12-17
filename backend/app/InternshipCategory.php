<?php

namespace App;

enum InternshipCategory: string
{
    case Observation = 'OBSERVATION';
    case Initiation = 'INITIATION';
    case Application = 'APPLICATION';
    case Pfe = 'PFE';
    case PreEmployment = 'PRE_EMPLOYMENT';

    public function label(): string
    {
        return match ($this) {
            self::Observation => "Stage d'observation",
            self::Initiation => "Stage d'initiation",
            self::Application => "Stage d'application",
            self::Pfe => 'Stage PFE',
            self::PreEmployment => 'Stage pré-embauche',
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
