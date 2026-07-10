from tortoise import BaseDBAsyncClient

RUN_IN_TRANSACTION = True


async def upgrade(db: BaseDBAsyncClient) -> str:
    return """
        CREATE TABLE IF NOT EXISTS "datasets" (
    "id" SERIAL NOT NULL PRIMARY KEY,
    "name" VARCHAR(255) NOT NULL UNIQUE,
    "domain" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "time_series_count" INT NOT NULL,
    "frequency" VARCHAR(50) NOT NULL  DEFAULT 'Hourly',
    "variables_count" INT NOT NULL  DEFAULT 1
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
    "publication_year" INT,
    "paper_title" VARCHAR(512),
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


MODELS_STATE = (
    "eJztm1tz2jgUgP8Kw1Mzk+0ENmk7+8YtG7YEOoR0O+10PMIWoEGWqCwnYTv575VkG9tCJj"
    "jLJmbtJ+DoHF0+pHOR4WfdpQ7E3tsu4MCDvP5H7WedABeKN3rTaa0OVqu4QQo4mGKl6wRK"
    "SgimHmfAlp3NAPagEDnQsxlacUSJkBIfYymktlBEZB6LfIJ++NDidA75AjLR8O27ECPiwA"
    "foRR9XS2uGIHZSs0WOHFvJLb5eKVmf8EulKEebWjbFvkti5dWaLyjZaCOiFjmHBDLAoeye"
    "M19OX84uXGm0omCmsUowxYSNA2fAxzyx3D0Z2JRIfmI2nlrgXI7yW7Nx/v78w+/vzj8IFT"
    "WTjeT9Y7C8eO2BoSIwnNQfVbv4ggINhTHmpl63yHUWgJnRRfoaPDFlHV6E6lXpueDBwpDM"
    "+UIiu7jYwepza9y5ao3fCK0TBS2G5FBXdJkHU2xxGFCRICYVn61ioUqMvsVrAh8yTqRm9i"
    "xo4d55QWY7EE16XyZyzq7n/cBSMIygXbe+nKiWddgyGA3/jNSp8JyBSx12BqO2BpcjF1oe"
    "ZAh6gp0fOKw9fZ7R9mkXWJDNeRAvGIOcMSimTux1njOdMnq5Y12/oj7DatCDHO2Lsz1O9s"
    "WZfrDvAENyGfl3nsHy5fZd43U3ncxXZstE5JWCKbCX94A5VqolRs2gJybvbSNuh4aXH8cQ"
    "gwxnGeZtY9VJMY/zY7RFImnovRUu2qRZvLab3KarSwABczVrObYcKQRyDcWk7LohxQ1bdm"
    "a4rtKpEtwqwS1wgts428e3Cy3duS/QXGxHC3nWFHIOmcH1UIohIGZmJnON31TYF9oZmYi1"
    "R6NBKolr9/Us7fa63RNIVUYnlBCHlfMvovOXL0bfrxp2u/6NqPL8lecvpuev6vUi1usrsB"
    "JhUVRvebZhyuhIwGoVZqO5T4nZaOqbcY74wp/mBZa2KhexlT/FyFbZgLWGwJC4ZUYKk+mz"
    "6vJXgHfg66DgyHHEca6AoZmVa+fZDMpVWcBwFdQVLfK+0YwtbalRc0LTt9GbYiaxIk0Hzo"
    "jgdfgV7oos/evezaR1/SkVXrqtSU+2NFOhJZK+eXeSji6bTmp/9ydXNfmx9nU07CmC1ONz"
    "pkaM9SZf63JOwOfUIvTeAk4iB4mkEZiqUilOpRICMZQqMarsWiXxnVTFSvFCTnaxcgewbw"
    "g+l5iCzGv10ELjN5MmhT5QJkLd0W170Kt9Gvc6/Zv+aJh2i6oxfcUy7rUGehhn0EG2SmgW"
    "lKF/TCVNdjpkNC5pQoQpXUp3Zt2LOYs4sT9Gg2VJGVYJ0v8oQUpdmQQ/drJyhbq0UVmfuw"
    "dP0fKRS9mUFpxM9XJyS5iUFZs4c8t81BIWZYK2VQBqW8+QmVIG0Zx8hGsFsi+mBIhtSkj1"
    "Jy3FI5hV6AkxA/ebKid1pMQCxQcYJKOd1k2n1e3VTXHiAOgSv8E9XnjpCPg0PnkSD8BuEn"
    "ZzvOASLulpau7mtyz/9rhuOjpecqnUwcwu+6Lrv7zkUZvScMUTbdbsCx65GarrnaO73inT"
    "s+hn/wqpehZ94GfR1bV+Ya71W1BEooXJ54ctO70+iHUqt39Ebv8OMs/ozbI9f8KkZH8dkt"
    "s/B6hQ/TghPTtGil45NP394q+b0TDjOjk20WDdErGIb/Kxx2kNI49/Lya6HaTkqneHSj0q"
    "nqbvg2UHOUPl4cPE4y9M4DMU"
)
