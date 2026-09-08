from tortoise import BaseDBAsyncClient

RUN_IN_TRANSACTION = True


async def upgrade(db: BaseDBAsyncClient) -> str:
    return """
        ALTER TABLE "stored_files" DROP CONSTRAINT IF EXISTS "fk_stored_f_datasets_71c4bdb1";
        ALTER TABLE "stored_files" DROP COLUMN "dataset_id";
        CREATE TABLE "dataset_files" (
    "datasets_id" INT NOT NULL REFERENCES "datasets" ("id") ON DELETE CASCADE,
    "storedfile_id" UUID NOT NULL REFERENCES "stored_files" ("uuid") ON DELETE CASCADE
);"""


async def downgrade(db: BaseDBAsyncClient) -> str:
    return """
        DROP TABLE IF EXISTS "dataset_files";
        ALTER TABLE "stored_files" ADD "dataset_id" INT;
        ALTER TABLE "stored_files" ADD CONSTRAINT "fk_stored_f_datasets_71c4bdb1" FOREIGN KEY ("dataset_id") REFERENCES "datasets" ("id") ON DELETE SET NULL;"""


MODELS_STATE = (
    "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"
    "0f408eP/xkgU8w=="
)
