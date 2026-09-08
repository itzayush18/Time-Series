from tortoise import BaseDBAsyncClient

RUN_IN_TRANSACTION = True


async def upgrade(db: BaseDBAsyncClient) -> str:
    return """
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
    "publication_year" INT,
    "paper_title" VARCHAR(512),
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_models_name_219416" ON "models" ("name");
CREATE TABLE IF NOT EXISTS "page_content" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "slug" VARCHAR(255) NOT NULL UNIQUE,
    "title" VARCHAR(512) NOT NULL,
    "content" TEXT NOT NULL,
    "breadcrumb_label" VARCHAR(255),
    "sort_order" INT NOT NULL  DEFAULT 0,
    "is_published" BOOL NOT NULL  DEFAULT True,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_page_conten_slug_1c9b7f" ON "page_content" ("slug");
COMMENT ON TABLE "page_content" IS 'Stores rich-text (HTML) content for guide pages and dataset pages.';
CREATE TABLE IF NOT EXISTS "research_papers" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "title" VARCHAR(512) NOT NULL,
    "url" VARCHAR(512) NOT NULL,
    "code" VARCHAR(512),
    "venue" VARCHAR(255),
    "category" VARCHAR(255) NOT NULL  DEFAULT 'Time Series Forecasting',
    "starred" BOOL NOT NULL  DEFAULT False,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE "research_papers" IS 'Stores research paper entries editable by admins and listed on the public site.';
CREATE TABLE IF NOT EXISTS "site_settings" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "key" VARCHAR(100) NOT NULL UNIQUE,
    "value" TEXT NOT NULL,
    "description" VARCHAR(512),
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_site_settin_key_09c65a" ON "site_settings" ("key");
COMMENT ON TABLE "site_settings" IS 'Key-value store for site-wide settings editable by admins.';
CREATE TABLE IF NOT EXISTS "stored_files" (
    "uuid" UUID NOT NULL  PRIMARY KEY,
    "original_filename" VARCHAR(255) NOT NULL,
    "storage_path" VARCHAR(512) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_size_bytes" BIGINT NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "status" VARCHAR(50) NOT NULL  DEFAULT 'temp',
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "idx_stored_file_checksu_45bc07" ON "stored_files" ("checksum_sha256");
CREATE TABLE IF NOT EXISTS "tasks" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(100) NOT NULL UNIQUE,
    "description" TEXT,
    "content" TEXT
);
CREATE INDEX IF NOT EXISTS "idx_tasks_name_1ac525" ON "tasks" ("name");
CREATE TABLE IF NOT EXISTS "task_metrics" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "is_primary" BOOL NOT NULL  DEFAULT False,
    "sort_order" INT NOT NULL  DEFAULT 0,
    "metric_id" INT NOT NULL REFERENCES "metrics" ("id") ON DELETE CASCADE,
    "task_id" INT NOT NULL REFERENCES "tasks" ("id") ON DELETE CASCADE,
    CONSTRAINT "uid_task_metric_task_id_fd4539" UNIQUE ("task_id", "metric_id")
);
COMMENT ON TABLE "task_metrics" IS 'Which metrics a task accepts, and which one drives its ranking.';
CREATE TABLE IF NOT EXISTS "users" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "username" VARCHAR(100) NOT NULL UNIQUE,
    "password_hash" VARCHAR(512) NOT NULL,
    "role" VARCHAR(50) NOT NULL  DEFAULT 'user',
    "is_active" BOOL NOT NULL  DEFAULT True,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "idx_users_usernam_266d85" ON "users" ("username");
COMMENT ON TABLE "users" IS 'All users including regular users, admins, and superadmins.';
CREATE TABLE IF NOT EXISTS "datasets" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "uuid" UUID NOT NULL UNIQUE,
    "name" VARCHAR(255) NOT NULL,
    "domain" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "time_series_count" INT NOT NULL  DEFAULT 0,
    "frequency" VARCHAR(50) NOT NULL  DEFAULT 'Hourly',
    "variables_count" INT NOT NULL  DEFAULT 1,
    "content" TEXT,
    "license" VARCHAR(100),
    "citation" TEXT,
    "doi" VARCHAR(255),
    "homepage" VARCHAR(512),
    "paper_url" VARCHAR(512),
    "authors" JSONB,
    "publication_year" INT,
    "tags" JSONB,
    "supported_tasks" JSONB,
    "approval_status" VARCHAR(50) NOT NULL  DEFAULT 'approved',
    "is_published" BOOL NOT NULL  DEFAULT True,
    "reviewed_at" TIMESTAMPTZ,
    "admin_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "file_id" UUID REFERENCES "stored_files" ("uuid") ON DELETE SET NULL,
    "reviewed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL,
    "submitted_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "idx_datasets_uuid_ec34f4" ON "datasets" ("uuid");
CREATE INDEX IF NOT EXISTS "idx_datasets_name_513ab8" ON "datasets" ("name");
CREATE INDEX IF NOT EXISTS "idx_datasets_doi_4099fb" ON "datasets" ("doi");
CREATE TABLE IF NOT EXISTS "dataset_audit_logs" (
    "uuid" UUID NOT NULL  PRIMARY KEY,
    "action" VARCHAR(50) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "dataset_id" INT NOT NULL REFERENCES "datasets" ("id") ON DELETE CASCADE,
    "performed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS "model_submissions" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "uuid" UUID NOT NULL UNIQUE,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "paper_url" VARCHAR(512),
    "github_url" VARCHAR(512),
    "paper_title" VARCHAR(512),
    "authors" JSONB,
    "publication_year" INT,
    "tags" JSONB,
    "supported_tasks" JSONB,
    "content" TEXT,
    "approval_status" VARCHAR(50) NOT NULL  DEFAULT 'pending',
    "is_published" BOOL NOT NULL  DEFAULT False,
    "reviewed_at" TIMESTAMPTZ,
    "admin_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "file_id" UUID REFERENCES "stored_files" ("uuid") ON DELETE SET NULL,
    "reviewed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL,
    "submitted_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS "idx_model_submi_uuid_3641d0" ON "model_submissions" ("uuid");
CREATE INDEX IF NOT EXISTS "idx_model_submi_name_0a7709" ON "model_submissions" ("name");
COMMENT ON TABLE "model_submissions" IS 'User-submitted model proposals awaiting admin review.';
CREATE TABLE IF NOT EXISTS "model_submission_audit_logs" (
    "uuid" UUID NOT NULL  PRIMARY KEY,
    "action" VARCHAR(50) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL  DEFAULT CURRENT_TIMESTAMP,
    "model_submission_id" INT NOT NULL REFERENCES "model_submissions" ("id") ON DELETE CASCADE,
    "performed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL
);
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


MODELS_STATE = (
    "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"
    "ibgRdQkDBa/TLx8/+P+IUW"
)
