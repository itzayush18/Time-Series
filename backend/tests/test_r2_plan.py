"""plan() decides which local file belongs to which dataset row. A silent
mis-map here uploads the corpus under the wrong names, so pin the three cases
that are not one-to-one: a folder feeding several rows, a row whose name differs
from its folder, and the m4 files shared by every M4-* row."""
from pathlib import Path

from app.r2_sync import DATASET_FILES, M4_SHARED, plan


def _touch(root: Path, *relative: str) -> None:
    for name in relative:
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"x")


def test_plan_maps_folders_files_and_shared_m4(tmp_path: Path) -> None:
    _touch(
        tmp_path,
        "ETT-small/ETTh1.csv",
        "ETT-small/ETTh2.csv",
        "illness/national_illness.csv",
        "MSL/MSL_train.npy",
        "MSL/MSL_test.npy",
        "MSL/.DS_Store",
        "m4/Yearly-train.csv",
        "m4/Yearly-test.csv",
        *M4_SHARED,
    )

    mapped, empty = plan(tmp_path)

    # One folder feeds four rows; files must not leak between them.
    assert [key for _, key in mapped["ETTh1"]] == ["datasets/ETT-small/ETTh1.csv"]
    # A row whose name does not match its folder still resolves.
    assert [key for _, key in mapped["ILI"]] == ["datasets/illness/national_illness.csv"]
    # A folder pattern takes every file in it except .DS_Store.
    assert sorted(key for _, key in mapped["MSL"]) == [
        "datasets/MSL/MSL_test.npy",
        "datasets/MSL/MSL_train.npy",
    ]
    # The shared corpus is attached to the M4 row alongside its own train/test pair.
    yearly = {key for _, key in mapped["M4-Yearly"]}
    assert "datasets/m4/M4-info.csv" in yearly
    assert len(yearly) == 2 + len(M4_SHARED)
    # Shared files are one object even though several rows claim them.
    objects = {key for files in mapped.values() for _, key in files}
    assert sum(len(files) for files in mapped.values()) > len(objects)
    # Every configured row lands in exactly one bucket, so nothing is dropped.
    assert "PEMS03" in empty
    assert set(mapped) | set(empty) == set(DATASET_FILES)
