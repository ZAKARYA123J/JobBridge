<?php

namespace App;

enum InterviewStatus: string
{
    case Scheduled = 'SCHEDULED';
    case Accepted = 'ACCEPTED';
    case Declined = 'DECLINED';
    case RescheduleRequested = 'RESCHEDULE_REQUESTED';
    case Cancelled = 'CANCELLED';
    case Completed = 'COMPLETED';

    public function label(): string
    {
        return match ($this) {
            self::Scheduled => 'Scheduled',
            self::Accepted => 'Accepted',
            self::Declined => 'Declined',
            self::RescheduleRequested => 'Reschedule requested',
            self::Cancelled => 'Cancelled',
            self::Completed => 'Completed',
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
