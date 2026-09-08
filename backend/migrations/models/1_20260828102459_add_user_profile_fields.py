from tortoise import BaseDBAsyncClient

RUN_IN_TRANSACTION = True


async def upgrade(db: BaseDBAsyncClient) -> str:
    return """
        ALTER TABLE "users" ADD "github_url" VARCHAR(512);
        ALTER TABLE "users" ADD "linkedin_url" VARCHAR(512);
        ALTER TABLE "users" ADD "email" VARCHAR(254)  UNIQUE;
        ALTER TABLE "users" ADD "full_name" VARCHAR(255);
        ALTER TABLE "users" ADD "phone" VARCHAR(50);
        ALTER TABLE "users" ADD "education" VARCHAR(255);"""


async def downgrade(db: BaseDBAsyncClient) -> str:
    return """
        DROP INDEX IF EXISTS "uid_users_email_133a6f";
        ALTER TABLE "users" DROP COLUMN "github_url";
        ALTER TABLE "users" DROP COLUMN "linkedin_url";
        ALTER TABLE "users" DROP COLUMN "email";
        ALTER TABLE "users" DROP COLUMN "full_name";
        ALTER TABLE "users" DROP COLUMN "phone";
        ALTER TABLE "users" DROP COLUMN "education";"""


MODELS_STATE = (
    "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"
    "f/ASeh0cw="
)
