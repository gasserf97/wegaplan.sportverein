-- Falls FREE_ASSIGN auf manchen DBs noch fehlt (Deploy abgebrochen).
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'FREE_ASSIGN';
