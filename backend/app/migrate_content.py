    """
Migration: Move page_content dataset & task entries into Dataset.content and Task.content columns.

Run from: d:\\Projects\\Time Series\\Time-Series\\backend
Usage:    poetry run python -m app.migrate_content

What it does (idempotently):
  1. ALTER TABLE datasets ADD COLUMN content TEXT (if not exists)
  2. ALTER TABLE tasks    ADD COLUMN content TEXT (if not exists)
  3. For each page_content row with slug starting with 'guide/datasets/'
     → find the matching Dataset by breadcrumb_label and write content
  4. For each page_content row with slug matching a task overview page
     → write content into the matching Task record
  5. Delete all migrated page_content rows
"""
import asyncio
from tortoise import Tortoise
from app.database import init_db, close_db


# Map task guide slugs -> task name in DB
TASK_SLUG_MAP = {
    "guide/long-term-forecasting": "long_term_forecasting",
    "guide/short-term-forecasting": "short_term_forecasting",
    "guide/imputation": "imputation",
    "guide/classification": "classification",
    "guide/anomaly-detection": "anomaly_detection",
}

# Map page breadcrumb_label -> actual Dataset.name in DB (when they differ)
BREADCRUMB_ALIASES = {
    "Electricity": "ECL",
}



async def column_exists(conn, table: str, column: str) -> bool:
    """Check if a column exists in a PostgreSQL table."""
    rows = await conn.execute_query(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name = $1 AND column_name = $2",
        [table, column],
    )
    return len(rows[1]) > 0


async def add_columns_if_missing():
    """Add content column to datasets and tasks tables (PostgreSQL safe)."""
    conn = Tortoise.get_connection("default")

    if not await column_exists(conn, "datasets", "content"):
        await conn.execute_script("ALTER TABLE datasets ADD COLUMN content TEXT;")
        print("[MIGRATE] ALTER TABLE datasets ADD COLUMN content")
    else:
        print("[MIGRATE] datasets.content already exists -- skipping ALTER")

    if not await column_exists(conn, "tasks", "content"):
        await conn.execute_script("ALTER TABLE tasks ADD COLUMN content TEXT;")
        print("[MIGRATE] ALTER TABLE tasks ADD COLUMN content")
    else:
        print("[MIGRATE] tasks.content already exists -- skipping ALTER")



async def migrate_dataset_pages():
    """Copy dataset page_content into Dataset.content."""
    from app.models.models import PageContent, Dataset

    migrated = 0
    skipped = 0
    deleted_slugs = []

    pages = await PageContent.filter(slug__startswith="guide/datasets/").all()
    for page in pages:
        # breadcrumb_label holds the exact dataset name (e.g. "ETTh1", "Weather")
        ds_name = page.breadcrumb_label
        if not ds_name:
            print(f"  [WARN] No breadcrumb_label on slug '{page.slug}' — skipping")
            skipped += 1
            continue

        # Apply alias if needed (e.g. "Electricity" breadcrumb -> ECL dataset)
        ds_name = BREADCRUMB_ALIASES.get(ds_name, ds_name)

        ds = await Dataset.get_or_none(name=ds_name)
        if not ds:
            print(f"  [WARN] No dataset '{ds_name}' found for slug '{page.slug}' — skipping")
            skipped += 1
            continue

        if ds.content:
            print(f"  [SKIP] {ds_name} already has content ({len(ds.content)} chars)")
        else:
            ds.content = page.content
            await ds.save(update_fields=["content"])
            print(f"  [OK]   {ds_name} <- {page.slug} ({len(page.content)} chars)")
            migrated += 1

        deleted_slugs.append(page.slug)

    # Remove migrated page_content rows
    if deleted_slugs:
        await PageContent.filter(slug__in=deleted_slugs).delete()
        print(f"\n[MIGRATE] Deleted {len(deleted_slugs)} dataset page_content rows")

    return migrated, skipped


async def migrate_task_pages():
    """Copy task overview page_content into Task.content."""
    from app.models.models import PageContent, Task

    migrated = 0
    deleted_slugs = []

    for slug, task_name in TASK_SLUG_MAP.items():
        page = await PageContent.get_or_none(slug=slug)
        if not page:
            print(f"  [MISS] No page_content for slug '{slug}'")
            continue

        task = await Task.get_or_none(name=task_name)
        if not task:
            print(f"  [WARN] No task '{task_name}' — skipping")
            continue

        if task.content:
            print(f"  [SKIP] {task_name} already has content")
        else:
            task.content = page.content
            await task.save(update_fields=["content"])
            print(f"  [OK]   {task_name} <- {slug}")
            migrated += 1

        deleted_slugs.append(slug)

    if deleted_slugs:
        await PageContent.filter(slug__in=deleted_slugs).delete()
        print(f"\n[MIGRATE] Deleted {len(deleted_slugs)} task page_content rows")

    return migrated


async def main():
    print("=== Content Migration ===\n")
    await init_db()

    print("-- Step 1: Add columns if missing --")
    await add_columns_if_missing()

    print("\n-- Step 2: Migrate dataset pages --")
    ds_migrated, ds_skipped = await migrate_dataset_pages()

    print("\n-- Step 3: Migrate task pages --")
    task_migrated = await migrate_task_pages()

    print(f"\n=== Done ===")
    print(f"  Datasets: {ds_migrated} migrated, {ds_skipped} skipped")
    print(f"  Tasks:    {task_migrated} migrated")

    await close_db()


if __name__ == "__main__":
    asyncio.run(main())
