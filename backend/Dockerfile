FROM python:3.12-slim

# Install uv
COPY --from=ghcr.io/astral-sh/uv:0.12.21 /uv /uvx /bin/

# Set environment variables
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy dependency files
COPY pyproject.toml uv.lock /app/

# Install python dependencies
# The application is run from the source tree and does not need to be installed as a package.
RUN uv sync --frozen --no-install-project

# Copy the rest of the application files
COPY . /app/

EXPOSE 8000

# Migrations are NOT run on boot. Missing tables are created by
# generate_schemas() on startup, and the current deploy path is a SQL dump
# restore (see DEPLOY.md), so there is nothing for aerich to do yet.
# When you do change a model: `uv run aerich migrate` then `uv run aerich upgrade`.
CMD ["sh", "-c", "exec uv run uvicorn app.main:app --host 0.0.0.0 --port 8000"]
