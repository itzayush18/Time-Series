FROM python:3.12-slim

# Set environment variables
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    POETRY_VERSION=1.8.3 \
    POETRY_HOME="/opt/poetry" \
    POETRY_VIRTUALENVS_CREATE=false \
    POETRY_NO_INTERACTION=1

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Poetry
RUN curl -sSL https://install.python-poetry.org | python3 -
ENV PATH="$POETRY_HOME/bin:$PATH"

WORKDIR /app

# Copy dependency files
COPY pyproject.toml poetry.lock* /app/

# Install python dependencies
# Note: --no-root is used to avoid installing the local package since README is in parent dir
RUN poetry install --no-root --no-directory

# Copy the rest of the application files
COPY . /app/

EXPOSE 8000

# Apply database migrations, then start the API. Migrations are idempotent, so
# this is a no-op on every restart after the first. If a migration fails the
# container exits non-zero rather than serving a half-migrated database.
CMD ["sh", "-c", "poetry run python -m app.migrate && exec poetry run uvicorn app.main:app --host 0.0.0.0 --port 8000"]
