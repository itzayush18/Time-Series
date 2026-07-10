from tortoise import BaseDBAsyncClient


async def upgrade(db: BaseDBAsyncClient) -> str:
    return """
        CREATE TABLE IF NOT EXISTS "datasets" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(255) NOT NULL UNIQUE,
    "domain" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "time_series_count" INT NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_datasets_name_513ab8" ON "datasets" ("name");
CREATE TABLE IF NOT EXISTS "metrics" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(100) NOT NULL UNIQUE,
    "higher_is_better" BOOL NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_metrics_name_b95e1c" ON "metrics" ("name");
CREATE TABLE IF NOT EXISTS "models" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(255) NOT NULL UNIQUE,
    "description" TEXT,
    "paper_url" VARCHAR(512),
    "github_url" VARCHAR(512),
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_models_name_219416" ON "models" ("name");
CREATE TABLE IF NOT EXISTS "tasks" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(100) NOT NULL UNIQUE,
    "description" TEXT
);
CREATE INDEX IF NOT EXISTS "idx_tasks_name_1ac525" ON "tasks" ("name");
CREATE TABLE IF NOT EXISTS "results" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "value" DOUBLE PRECISION NOT NULL,
    "prediction_horizon" INT,
    "lookback_window" INT,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "dataset_id" INT NOT NULL REFERENCES "datasets" ("id") ON DELETE CASCADE,
    "metric_id" INT NOT NULL REFERENCES "metrics" ("id") ON DELETE CASCADE,
    "model_id" INT NOT NULL REFERENCES "models" ("id") ON DELETE CASCADE,
    "task_id" INT NOT NULL REFERENCES "tasks" ("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "aerich" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "version" VARCHAR(255) NOT NULL,
    "app" VARCHAR(100) NOT NULL,
    "content" JSONB NOT NULL
);"""


async def downgrade(db: BaseDBAsyncClient) -> str:
    return """
        """
