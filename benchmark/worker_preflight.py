"""Image/CUDA/import checks only; no datasets, submitted code or training."""
import json
import sys
from pathlib import Path

from protocol import TSL_DIR, digest, sha256_source


def verify_image():
    root = Path(__file__).resolve().parent
    recipes = json.loads((root / "evaluation_recipes.json").read_text())
    protocol = json.loads((root / "protocol.json").read_text())
    for recipe in recipes:
        if recipe["protocol"] != protocol:
            raise ValueError("Image protocol and recipe catalogue differ")
        if recipe["id"] != digest({k: v for k, v in recipe.items() if k != "id"}):
            raise ValueError("Recipe identity mismatch")
        if sha256_source(TSL_DIR / recipe["experiment"]["script"]) != recipe["experiment"]["script_sha256"]:
            raise ValueError("Image contains a modified reference recipe")
    manifest = json.loads((root / "evaluation_sources.json").read_text())
    actual = {p.relative_to(TSL_DIR).as_posix() for folder in ("models", "layers", "exp", "data_provider", "utils", "scripts")
              for p in (TSL_DIR / folder).rglob("*") if p.is_file() and p.suffix in {".py", ".sh"}} | {"run.py"}
    if actual != set(manifest) or any(sha256_source(TSL_DIR / name) != checksum for name, checksum in manifest.items()):
        raise ValueError("Image TSL runtime sources differ from the reviewed clean checkout")
    return recipes


def main():
    recipes = verify_image()
    if "--source-only" in sys.argv:
        print("Pinned image sources and recipes verified")
        return
    import torch
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA is unavailable in the container; check GPU driver and NVIDIA Container Toolkit")
    torch.empty(1, device="cuda:0")
    sys.path.insert(0, str(TSL_DIR))
    from tsl_entrypoint import check_imports
    check_imports(["TimesNet"], [r["experiment"]["task_tsl"] for r in recipes])
    print("EVALUATION_PREFLIGHT=" + json.dumps({"recipe_digest": digest(recipes),
          "gpu": torch.cuda.get_device_name(0), "cuda": torch.version.cuda}))


if __name__ == "__main__":
    main()
