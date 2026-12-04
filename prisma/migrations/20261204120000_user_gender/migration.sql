CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'DIVERSE');

ALTER TABLE "User" ADD COLUMN "gender" "Gender";
