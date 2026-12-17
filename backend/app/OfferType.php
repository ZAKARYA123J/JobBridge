<?php

namespace App;

enum OfferType: string
{
    case Job = 'JOB';
    case Internship = 'INTERNSHIP';

    /** Kept so legacy training offers can still be read without casting errors. */
    case Training = 'TRAINING';

    public function label(): string
    {
        return match ($this) {
            self::Job => 'Job',
            self::Internship => 'Internship',
            self::Training => 'Training',
        };
    }

    /**
     * @return array<int, self>
     */
    public static function selectableCases(): array
    {
        return [self::Job, self::Internship];
    }

    /**
     * @return array<int, string>
     */
    public static function selectableValues(): array
    {
        return array_map(
            fn (self $case): string => $case->value,
            self::selectableCases(),
        );
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $case): array => ['value' => $case->value, 'label' => $case->label()],
            self::selectableCases(),
        );
    }
}
