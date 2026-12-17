<?php

namespace App;

enum ApplicationStatus: string
{
    case Pending = 'PENDING';
    case Reviewed = 'REVIEWED';
    case Shortlisted = 'SHORTLISTED';
    case InterviewScheduled = 'INTERVIEW_SCHEDULED';
    case OfferSent = 'OFFER_SENT';
    case Accepted = 'ACCEPTED';
    case Rejected = 'REJECTED';
    case Withdrawn = 'WITHDRAWN';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pending',
            self::Reviewed => 'Reviewed',
            self::Shortlisted => 'Shortlisted',
            self::InterviewScheduled => 'Interview scheduled',
            self::OfferSent => 'Offer sent',
            self::Accepted => 'Accepted',
            self::Rejected => 'Rejected',
            self::Withdrawn => 'Withdrawn',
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
