"""Export reviewed TimesNet evaluation settings as data, never API model code."""
import json
from pathlib import Path

from protocol import ALL_TASKS, build_plan, digest, load_protocol, required_files


def main():
    protocol = load_protocol()
    plan, blocked = build_plan(ALL_TASKS, ["TimesNet"])
    if any("TimesNet" in item["script"] for item in blocked):
        raise ValueError(f"Review unsupported reference recipes before exporting: {blocked}")
    print(json.dumps({"unsupported_upstream_scripts": blocked}, indent=2))
    root = Path("/recipe-data").resolve()
    recipes = []
    for exp in plan:
        recipe = {"protocol": protocol, "experiment": exp,
                  "files": [p.relative_to(root).as_posix() for p in required_files(exp, root)]}
        recipe["id"] = digest(recipe)
        recipes.append(recipe)
    target = Path(__file__).resolve().parents[1] / "backend/app/evaluation_recipes.json"
    target.write_text(json.dumps(recipes, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(recipes)} recipes across {len({e['task_tsl'] for e in plan})} tasks")


if __name__ == "__main__":
    main()
