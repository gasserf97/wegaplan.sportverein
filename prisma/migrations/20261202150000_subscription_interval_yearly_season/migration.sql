-- Enum value in its own migration so it is committed before use.
ALTER TYPE "SubscriptionInterval" ADD VALUE IF NOT EXISTS 'YEARLY_SEASON';
