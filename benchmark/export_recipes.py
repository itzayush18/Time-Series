"""Export reviewed TimesNet evaluation settings as data, never API model code."""
import json
from pathlib import Path

from protocol import ALL_TASKS, TSL_DIR, build_plan, digest, load_protocol, required_files, sha256_source


def main():
    protocol = load_protocol()
    plan, blocked = build_plan(ALL_TASKS, ["TimesNet"])
    if any("TimesNet" in item["script"] for item in blocked):
        raise ValueError(f"Review unsupported reference recipes before exporting: {blocked}")
    print(json.dumps({"unsupported_upstream_scripts": blocked}, indent=2))
    root = Path("/recipe-data").resolve()
    recipes = []
    for exp in plan:
        exp["script_sha256"] = sha256_source(TSL_DIR / exp["script"])
        recipe = {"protocol": protocol, "experiment": exp,
                  "source_hash_format": "lf-normalized-sha256",
                  "files": [p.relative_to(root).as_posix() for p in required_files(exp, root)]}
        recipe["id"] = digest(recipe)
        recipes.append(recipe)
    target = Path(__file__).resolve().parents[1] / "backend/app/evaluation_recipes.json"
    target.write_text(json.dumps(recipes, indent=2) + "\n", encoding="utf-8")
    sources = {p.relative_to(TSL_DIR).as_posix(): sha256_source(p)
               for folder in ("models", "layers", "exp", "data_provider", "utils", "scripts")
               for p in (TSL_DIR / folder).rglob("*") if p.is_file() and p.suffix in {".py", ".sh"}}
    sources["run.py"] = sha256_source(TSL_DIR / "run.py")
    target.with_name("evaluation_sources.json").write_text(json.dumps(sources, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(recipes)} recipes across {len({e['task_tsl'] for e in plan})} tasks")


if __name__ == "__main__":
    main()
