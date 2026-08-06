"""
Script to register all benchmark datasets into the database via the API.
Run from: d:\Projects\Time Series\Time-Series\backend
Usage: python -m app.seed_datasets
"""
import asyncio

from app.database import init_db, close_db
from app.models.models import Dataset


DATASETS = [
    # ── Long-Term Forecasting & Imputation ─────────────────────────────────────
    # ── PEMS Traffic Graph Datasets ─────────────────────────────────────────────
    {
        "name": "PEMS03",
        "domain": "Transportation",
        "description": "Caltrans PeMS District 3 (North Central California) — 358 highway sensor nodes at 5-minute intervals with spatial adjacency matrix.",
        "time_series_count": 358,
        "frequency": "5min",
        "variables_count": 358,
    },
    {
        "name": "PEMS04",
        "domain": "Transportation",
        "description": "Caltrans PeMS District 4 (San Francisco Bay Area) — 307 sensor nodes with traffic flow, speed, and occupancy at 5-minute intervals.",
        "time_series_count": 307,
        "frequency": "5min",
        "variables_count": 307,
    },
    {
        "name": "PEMS07",
        "domain": "Transportation",
        "description": "Caltrans PeMS District 7 (Los Angeles) — 883 highway sensor nodes at 5-minute intervals. Largest PEMS spatial-temporal benchmark.",
        "time_series_count": 883,
        "frequency": "5min",
        "variables_count": 883,
    },
    {
        "name": "PEMS08",
        "domain": "Transportation",
        "description": "Caltrans PeMS District 8 (San Bernardino / Riverside) — 170 sensor nodes with traffic flow, speed, and occupancy at 5-minute intervals.",
        "time_series_count": 170,
        "frequency": "5min",
        "variables_count": 170,
    },
    {
        "name": "ETTh1",
        "domain": "Electricity",
        "description": "Electricity Transformer Temperature (1h) — hourly readings from one transformer over 2 years. 7 variables (6 power load features + oil temperature).",
        "time_series_count": 7,
        "frequency": "Hourly",
        "variables_count": 7,
    },
    {
        "name": "ETTh2",
        "domain": "Electricity",
        "description": "Electricity Transformer Temperature (1h, Target 2) — same structure as ETTh1 but from a different transformer in a different region of China.",
        "time_series_count": 7,
        "frequency": "Hourly",
        "variables_count": 7,
    },
    {
        "name": "ETTm1",
        "domain": "Electricity",
        "description": "Electricity Transformer Temperature (15-min) — high-frequency sibling of ETTh1 recorded at 15-minute intervals. 7 variables.",
        "time_series_count": 7,
        "frequency": "15min",
        "variables_count": 7,
    },
    {
        "name": "ETTm2",
        "domain": "Electricity",
        "description": "Electricity Transformer Temperature (15-min, Target 2) — 15-minute recordings from a different transformer than ETTm1. 7 variables.",
        "time_series_count": 7,
        "frequency": "15min",
        "variables_count": 7,
    },
    {
        "name": "Weather",
        "domain": "Weather",
        "description": "Max Planck Institute meteorological dataset — 21 meteorological features recorded at 10-minute intervals for one year.",
        "time_series_count": 21,
        "frequency": "10min",
        "variables_count": 21,
    },
    {
        "name": "ECL",
        "domain": "Electricity",
        "description": "Electricity Consumption Load (ECL) — hourly electricity usage for 321 clients over multiple years. Sourced from UCI ML Repository.",
        "time_series_count": 321,
        "frequency": "Hourly",
        "variables_count": 321,
    },
    {
        "name": "Traffic",
        "domain": "Transportation",
        "description": "San Francisco Bay Area traffic occupancy from Caltrans PeMS — hourly readings across 862 highway sensors over 2 years.",
        "time_series_count": 862,
        "frequency": "Hourly",
        "variables_count": 862,
    },
    {
        "name": "Exchange",
        "domain": "Finance",
        "description": "Daily exchange rates for 8 major currencies (AUD, GBP, CAD, CHF, CNY, JPY, NZD, SGD) against USD over 25+ years.",
        "time_series_count": 8,
        "frequency": "Daily",
        "variables_count": 8,
    },
    {
        "name": "ILI",
        "domain": "Healthcare",
        "description": "Influenza-Like Illness (ILI) weekly ratios from the CDC — 7 features representing different age groups and regions in the US.",
        "time_series_count": 7,
        "frequency": "Weekly",
        "variables_count": 7,
    },
    # ── Short-Term Forecasting (M4 Competition) ─────────────────────────────────
    {
        "name": "M4-Yearly",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 23,000 univariate yearly time series from demographics, finance, industry, and macroeconomics. Horizon: 6 steps.",
        "time_series_count": 23000,
        "frequency": "Yearly",
        "variables_count": 1,
    },
    {
        "name": "M4-Quarterly",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 24,000 univariate quarterly time series from macroeconomics, finance, and industry. Horizon: 8 quarters.",
        "time_series_count": 24000,
        "frequency": "Quarterly",
        "variables_count": 1,
    },
    {
        "name": "M4-Monthly",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 48,000 univariate monthly time series. Largest M4 subset, covering business and supply chain domains. Horizon: 18 months.",
        "time_series_count": 48000,
        "frequency": "Monthly",
        "variables_count": 1,
    },
    {
        "name": "M4-Weekly",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 359 univariate weekly time series from finance and industry. Non-integer seasonality (≈52.14 weeks/year). Horizon: 13 weeks.",
        "time_series_count": 359,
        "frequency": "Weekly",
        "variables_count": 1,
    },
    {
        "name": "M4-Daily",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 4,227 univariate daily time series from financial markets and industry. Day-of-week and yearly seasonality. Horizon: 14 days.",
        "time_series_count": 4227,
        "frequency": "Daily",
        "variables_count": 1,
    },
    {
        "name": "M4-Hourly",
        "domain": "Finance & Economics",
        "description": "M4 Competition — 414 univariate hourly time series from microeconomics and finance. Dual seasonality (daily + weekly). Horizon: 48 hours.",
        "time_series_count": 414,
        "frequency": "Hourly",
        "variables_count": 1,
    },
    # ── Anomaly Detection ───────────────────────────────────────────────────────
    {
        "name": "SMD",
        "domain": "Server Infrastructure",
        "description": "Server Machine Dataset — 28 metrics from 28 server machines in an internet company. Used for multivariate anomaly detection.",
        "time_series_count": 28,
        "frequency": "Minutely",
        "variables_count": 28,
    },
    {
        "name": "MSL",
        "domain": "Aerospace",
        "description": "Mars Science Laboratory (Curiosity rover) — telemetry data with 55 channels. Point and contextual anomaly detection benchmark.",
        "time_series_count": 55,
        "frequency": "Minutely",
        "variables_count": 55,
    },
    {
        "name": "SMAP",
        "domain": "Aerospace",
        "description": "Soil Moisture Active Passive satellite — 25 channels of spacecraft telemetry. Widely used for anomaly detection evaluation.",
        "time_series_count": 25,
        "frequency": "Minutely",
        "variables_count": 25,
    },
    {
        "name": "SWaT",
        "domain": "Industrial Control",
        "description": "Secure Water Treatment (SWaT) — 51 sensor readings from a real water treatment plant. Simulated cyber-physical attacks as anomalies.",
        "time_series_count": 51,
        "frequency": "Secondly",
        "variables_count": 51,
    },
    {
        "name": "PSM",
        "domain": "Server Infrastructure",
        "description": "Pooled Server Metrics (PSM) — internal server metrics from eBay with 25 features. Multi-dimensional anomaly detection benchmark.",
        "time_series_count": 25,
        "frequency": "Minutely",
        "variables_count": 25,
    },
    # ── Classification (UEA Archive) ────────────────────────────────────────────
    {
        "name": "EthanolConcentration",
        "domain": "Chemistry",
        "description": "UEA — spectroscopy measurements to classify ethanol concentration levels. 3 classes, 3 channels.",
        "time_series_count": 261,
        "frequency": "N/A",
        "variables_count": 3,
    },
    {
        "name": "FaceDetection",
        "domain": "Computer Vision (EEG)",
        "description": "UEA — EEG signals recorded while subjects viewed faces vs. scrambled faces. Binary classification with 144 channels.",
        "time_series_count": 8700,
        "frequency": "N/A",
        "variables_count": 144,
    },
    {
        "name": "Handwriting",
        "domain": "Motion Recognition",
        "description": "UEA — 3-axis pen tip acceleration data for 26 lowercase English letters. 26-class classification.",
        "time_series_count": 1000,
        "frequency": "N/A",
        "variables_count": 3,
    },
    {
        "name": "Heartbeat",
        "domain": "Healthcare",
        "description": "UEA — multivariate cardiac sound recordings classified as normal or abnormal. Binary classification, 61 channels.",
        "time_series_count": 409,
        "frequency": "N/A",
        "variables_count": 61,
    },
    {
        "name": "JapaneseVowels",
        "domain": "Speech Recognition",
        "description": "UEA — 12 Japanese speakers uttering two consecutive vowels. 12-class speaker identification, 12 channels.",
        "time_series_count": 640,
        "frequency": "N/A",
        "variables_count": 12,
    },
    {
        "name": "PEMS-SF",
        "domain": "Transportation",
        "description": "UEA — daily traffic occupancy on freeways in the San Francisco Bay Area. 7-class day-of-week classification, 267 sensors.",
        "time_series_count": 267,
        "frequency": "Daily",
        "variables_count": 267,
    },
    {
        "name": "SelfRegulationSCP1",
        "domain": "Healthcare (BCI)",
        "description": "UEA — EEG-based brain-computer interface data for self-regulation of slow cortical potentials. Binary classification, 6 channels.",
        "time_series_count": 561,
        "frequency": "N/A",
        "variables_count": 6,
    },
    {
        "name": "SelfRegulationSCP2",
        "domain": "Healthcare (BCI)",
        "description": "UEA — second SCP self-regulation BCI dataset with subjects who did not successfully complete SCP1 training. Binary classification.",
        "time_series_count": 380,
        "frequency": "N/A",
        "variables_count": 7,
    },
    {
        "name": "SpokenArabicDigits",
        "domain": "Speech Recognition",
        "description": "UEA — MFCCs from 10 Arabic-speaking subjects pronouncing digits 0–9. 10-class digit recognition, 13 channels.",
        "time_series_count": 6599,
        "frequency": "N/A",
        "variables_count": 13,
    },
    {
        "name": "UWaveGestureLibrary",
        "domain": "Motion Recognition",
        "description": "UEA — 3-axis accelerometer gesture data for 8 predefined motion patterns. 8-class gesture recognition.",
        "time_series_count": 4478,
        "frequency": "N/A",
        "variables_count": 3,
    },
]


async def main():
    await init_db()
    try:
        seeded = 0
        skipped = 0
        for ds in DATASETS:
            existing = await Dataset.get_or_none(name=ds["name"])
            if existing:
                print(f"  [SKIP]  {ds['name']} — already exists")
                skipped += 1
            else:
                await Dataset.create(**ds)
                print(f"  [OK]    {ds['name']}")
                seeded += 1

        print(f"\nDone -- {seeded} datasets registered, {skipped} skipped.")
        total = await Dataset.all().count()
        print(f"   Total datasets in DB: {total}")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
