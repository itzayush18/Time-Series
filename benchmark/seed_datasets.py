#!/usr/bin/env python3
"""
benchmark/seed_datasets.py
===========================
Ensures all benchmark datasets exist in your leaderboard DB.
Run this once before upload_results.py.

    python seed_datasets.py --api_url http://localhost:8000
"""
import argparse, json, os
from pathlib import Path

BENCHMARK_DIR = Path(__file__).parent.resolve()
REPO_ROOT = BENCHMARK_DIR.parent

for env_path in [
    REPO_ROOT / "backend.env",
    REPO_ROOT / "backend" / ".env",
    REPO_ROOT / ".env",
]:
    if env_path.exists():
        try:
            from dotenv import load_dotenv
            load_dotenv(env_path)
            break
        except ImportError:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ.setdefault(k.strip(), v.strip())
            break

try:
    import httpx
except ImportError:
    import subprocess, sys
    subprocess.run([sys.executable, "-m", "pip", "install", "httpx"], check=True)
    import httpx

DATASETS = [
    # Long-term forecasting
    {"name": "ETTh1",        "domain": "Energy",      "description": "ETT (Electricity Transformer Temperature) hourly dataset 1. 17,420 hours of data from July 2016 to July 2018.", "frequency": "Hourly",   "variables_count": 7,   "supported_tasks": ["long_term_forecasting", "imputation"]},
    {"name": "ETTh2",        "domain": "Energy",      "description": "ETT hourly dataset 2. Same period as ETTh1, different transformer station.", "frequency": "Hourly",   "variables_count": 7,   "supported_tasks": ["long_term_forecasting", "imputation"]},
    {"name": "ETTm1",        "domain": "Energy",      "description": "ETT 15-minute dataset 1. 4× the resolution of ETTh1.", "frequency": "15min",    "variables_count": 7,   "supported_tasks": ["long_term_forecasting", "imputation"]},
    {"name": "ETTm2",        "domain": "Energy",      "description": "ETT 15-minute dataset 2.", "frequency": "15min",    "variables_count": 7,   "supported_tasks": ["long_term_forecasting", "imputation"]},
    {"name": "Weather",      "domain": "Environment", "description": "21 meteorological indicators recorded every 10 minutes for 2020 in Germany.", "frequency": "10min",    "variables_count": 21,  "supported_tasks": ["long_term_forecasting", "imputation"]},
    {"name": "Exchange-Rate","domain": "Finance",     "description": "Daily exchange rates of 8 countries from 1990 to 2016.", "frequency": "Daily",    "variables_count": 8,   "supported_tasks": ["long_term_forecasting"]},
    {"name": "Traffic",      "domain": "Transport",   "description": "Hourly road occupancy rates from 862 sensors on SF Bay Area freeways, 2015-2016.", "frequency": "Hourly",   "variables_count": 862, "supported_tasks": ["long_term_forecasting"]},
    {"name": "ILI",          "domain": "Health",      "description": "Weekly influenza-like illness (ILI) patient ratio data from the CDC, 2002-2021.", "frequency": "Weekly",   "variables_count": 7,   "supported_tasks": ["long_term_forecasting"]},
    # Short-term forecasting (M4)
    {"name": "M4-Yearly",    "domain": "Economics",   "description": "M4 competition yearly subset. 23,000 univariate series.", "frequency": "Yearly",   "variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    {"name": "M4-Quarterly", "domain": "Economics",   "description": "M4 competition quarterly subset. 24,000 univariate series.", "frequency": "Quarterly","variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    {"name": "M4-Monthly",   "domain": "Economics",   "description": "M4 competition monthly subset. 48,000 univariate series.", "frequency": "Monthly",  "variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    {"name": "M4-Weekly",    "domain": "Economics",   "description": "M4 competition weekly subset. 359 univariate series.", "frequency": "Weekly",   "variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    {"name": "M4-Daily",     "domain": "Economics",   "description": "M4 competition daily subset. 4,227 univariate series.", "frequency": "Daily",    "variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    {"name": "M4-Hourly",    "domain": "Economics",   "description": "M4 competition hourly subset. 414 univariate series.", "frequency": "Hourly",   "variables_count": 1,   "supported_tasks": ["short_term_forecasting"]},
    # Anomaly detection
    {"name": "SMD",          "domain": "IT Systems",  "description": "Server Machine Dataset. 28 days of data from 28 server machines with 38 metrics each.", "frequency": "Minutely", "variables_count": 38,  "supported_tasks": ["anomaly_detection"]},
    {"name": "MSL",          "domain": "Aerospace",   "description": "Mars Science Laboratory rover dataset from NASA. 55 channels.", "frequency": "Secondly", "variables_count": 55,  "supported_tasks": ["anomaly_detection"]},
    {"name": "SMAP",         "domain": "Aerospace",   "description": "Soil Moisture Active Passive satellite dataset from NASA. 25 channels.", "frequency": "Secondly", "variables_count": 25,  "supported_tasks": ["anomaly_detection"]},
    {"name": "SWaT",         "domain": "Industrial",  "description": "Secure Water Treatment testbed dataset. 51 sensors, 11 days of data.", "frequency": "Secondly", "variables_count": 51,  "supported_tasks": ["anomaly_detection"]},
    {"name": "PSM",          "domain": "IT Systems",  "description": "Pooled Server Metrics dataset from eBay. 26 days, 25 metrics.", "frequency": "Minutely", "variables_count": 25,  "supported_tasks": ["anomaly_detection"]},
    # Classification (UEA)
    {"name": "EthanolConcentration", "domain": "Chemistry",    "description": "UEA archive: ethanol concentration classification from near-infrared spectra.", "frequency": "N/A", "variables_count": 3,  "supported_tasks": ["classification"]},
    {"name": "FaceDetection",        "domain": "EEG",          "description": "UEA archive: face presence/absence detection from MEG recordings.", "frequency": "N/A", "variables_count": 144,"supported_tasks": ["classification"]},
    {"name": "Handwriting",          "domain": "Motion",       "description": "UEA archive: character recognition from handwriting trajectory.", "frequency": "N/A", "variables_count": 3,  "supported_tasks": ["classification"]},
    {"name": "Heartbeat",            "domain": "Medical",      "description": "UEA archive: heart sound classification (normal vs abnormal).", "frequency": "N/A", "variables_count": 61, "supported_tasks": ["classification"]},
    {"name": "JapaneseVowels",       "domain": "Audio",        "description": "UEA archive: spoken Japanese vowel recognition.", "frequency": "N/A", "variables_count": 12, "supported_tasks": ["classification"]},
    {"name": "PEMS-SF",              "domain": "Transport",    "description": "UEA archive: traffic occupancy rate classification, 7 days of week.", "frequency": "N/A", "variables_count": 267,"supported_tasks": ["classification"]},
    {"name": "SelfRegulationSCP1",   "domain": "EEG/BCI",     "description": "UEA archive: EEG brain-computer interface self-regulation of slow cortical potentials 1.", "frequency": "N/A", "variables_count": 6,  "supported_tasks": ["classification"]},
    {"name": "SelfRegulationSCP2",   "domain": "EEG/BCI",     "description": "UEA archive: EEG brain-computer interface self-regulation of slow cortical potentials 2.", "frequency": "N/A", "variables_count": 7,  "supported_tasks": ["classification"]},
    {"name": "SpokenArabicDigits",   "domain": "Audio",        "description": "UEA archive: spoken Arabic digit recognition from MFCCs.", "frequency": "N/A", "variables_count": 13, "supported_tasks": ["classification"]},
    {"name": "UWaveGestureLibrary",  "domain": "Motion",       "description": "UEA archive: accelerometer-based gesture recognition, 8 gestures.", "frequency": "N/A", "variables_count": 3,  "supported_tasks": ["classification"]},
]

def login(api_url, username, password):
    r = httpx.post(f"{api_url}/auth/login",
                   json={"username": username, "password": password, "admin_login": True},
                   timeout=30)
    r.raise_for_status()
    return r.json()["access_token"]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--api_url",  default=os.getenv("API_URL", "http://localhost:8000"))
    parser.add_argument("--username", default=os.getenv("SUPERADMIN_USERNAME", "superadmin"))
    parser.add_argument("--password", default=os.getenv("SUPERADMIN_PASSWORD", "zdDxf_Die3AdoORAHuTiJgBmWlEgzEE1"))
    parser.add_argument("--token",    default=None)
    parser.add_argument("--dry_run",  action="store_true")
    args = parser.parse_args()

    api_url = args.api_url.rstrip("/")
    token = args.token or login(api_url, args.username, args.password)
    headers = {"Authorization": f"Bearer {token}"}

    with httpx.Client(headers=headers, timeout=30, follow_redirects=True) as client:
        existing_r = client.get(f"{api_url}/datasets")
        existing = {d["name"] for d in existing_r.json()} if existing_r.is_success else set()
        print(f"Found {len(existing)} existing datasets in DB.\n")

        created = skipped = 0
        for ds in DATASETS:
            if ds["name"] in existing:
                print(f"  [SKIP] {ds['name']}")
                skipped += 1
                continue
            if args.dry_run:
                print(f"  [DRY]  Would create: {ds['name']}")
                created += 1
                continue
            r = client.post(f"{api_url}/datasets", json=ds, timeout=30)
            if r.is_success:
                print(f"  [+]    Created: {ds['name']}")
                created += 1
            else:
                print(f"  [ERR]  {ds['name']}: {r.status_code} {r.text[:100]}")

    print(f"\nDone. created={created}, skipped={skipped}")

if __name__ == "__main__":
    main()
