#!/usr/bin/env python3
"""
benchmark/download_datasets.py
===============================
Downloads and extracts all benchmark datasets from Tsinghua Open Data
into benchmark/tsl/dataset/.

Run on the GPU machine before run_benchmark.py:

    python download_datasets.py

Sources:
  - ETT, Weather, Exchange, Traffic, ILI, M4, anomaly, classification:
    https://drive.google.com/drive/folders/13Cg1KYOlzM5C7K8gK8NfC-F3EYxkM3D2

Note: Google Drive downloads require gdown. This script uses gdown for
automated download. If it fails (quota exceeded), download manually from:
https://github.com/thuml/Time-Series-Library?tab=readme-ov-file#get-started
"""

import subprocess
import sys
from pathlib import Path

# Dataset directory inside TSL submodule
TSL_DIR = Path(__file__).parent / "tsl"
DATASET_DIR = TSL_DIR / "dataset"
DATASET_DIR.mkdir(parents=True, exist_ok=True)


def install_gdown():
    subprocess.run([sys.executable, "-m", "pip", "install", "gdown", "-q"], check=True)


# Google Drive file IDs from Time-Series-Library README
# Format: (gdrive_file_id, extracted_folder_name, description)
DOWNLOADS = [
    # ETT + Weather + Exchange + Traffic + ILI (all-in-one zip)
    ("1l51QsKvQPcqILT3yIgejUbDQLuVLEVcs", "all_datasets.zip",
     "ETT/Weather/Exchange/Traffic/ILI - all-in-one from TSL"),

    # M4 (separate)
    # ("1Ju5VoHnMTbPFVV9iL3DSUY3c5fHBYe_a", "m4.zip", "M4 competition"),
]

# If the above single zip doesn't work, individual folder IDs:
INDIVIDUAL = [
    # These are the canonical TSL dataset folder IDs
    # Run:  gdown --folder <id> -O dataset/<name>
]


def download(file_id: str, dest: Path):
    try:
        import gdown
    except ImportError:
        install_gdown()
        import gdown
    url = f"https://drive.google.com/uc?id={file_id}"
    print(f"Downloading {dest.name} from Google Drive …")
    gdown.download(url, str(dest), quiet=False)


def extract(archive: Path, dest_dir: Path):
    import zipfile, tarfile
    print(f"Extracting {archive.name} …")
    if archive.suffix == ".zip":
        with zipfile.ZipFile(archive) as z:
            z.extractall(dest_dir)
    elif archive.suffix in (".tar", ".gz", ".bz2"):
        with tarfile.open(archive) as t:
            t.extractall(dest_dir)
    archive.unlink()
    print(f"  → extracted to {dest_dir}")


def main():
    print(f"Dataset directory: {DATASET_DIR}\n")
    print("NOTE: If Google Drive quota is exceeded, download manually:")
    print("  https://github.com/thuml/Time-Series-Library#get-started")
    print("  and place folders inside benchmark/tsl/dataset/\n")

    for file_id, fname, desc in DOWNLOADS:
        dest = DATASET_DIR / fname
        if dest.exists():
            print(f"[SKIP] {fname} already exists")
            continue
        print(f"\n--- {desc} ---")
        try:
            download(file_id, dest)
            if dest.suffix in (".zip", ".tar", ".gz"):
                extract(dest, DATASET_DIR)
        except Exception as e:
            print(f"[WARN] Download failed: {e}")
            print("Please download manually.")

    print("\nDataset structure expected:")
    print("  benchmark/tsl/dataset/")
    print("    ETT-small/     # ETTh1.csv ETTh2.csv ETTm1.csv ETTm2.csv")
    print("    weather/       # weather.csv")
    print("    traffic/       # traffic.csv")
    print("    exchange_rate/ # exchange_rate.csv")
    print("    illness/       # national_illness.csv")
    print("    m4/            # (M4 files)")
    print("    SMD/           # (anomaly detection)")
    print("    MSL/")
    print("    SMAP/")
    print("    SWaT/")
    print("    PSM/")
    print("    EthanolConcentration/  # (classification UEA)")
    print("    FaceDetection/")
    print("    Handwriting/")
    print("    Heartbeat/")
    print("    JapaneseVowels/")
    print("    PEMS-SF/")
    print("    SelfRegulationSCP1/")
    print("    SelfRegulationSCP2/")
    print("    SpokenArabicDigits/")
    print("    UWaveGestureLibrary/")


if __name__ == "__main__":
    main()
