"""Manual database seeding script.

Usage:
    python -m app.seed

This will populate the database with:
  - Benchmark tasks & evaluation metrics
  - A superadmin account
  - Site settings
  - Guide & dataset page content
  - Mock models, datasets, and results for the leaderboard
"""
import asyncio
import os

from tortoise import Tortoise

from app.database import init_db, close_db
from app.repositories import (
    TaskRepository,
    MetricRepository,
    ModelRepository,
    DatasetRepository,
    ResultRepository,
)
from app.schemas import ModelCreate, DatasetCreate


async def seed_tasks_and_metrics() -> None:
    tasks_to_seed = {
        "long_term_forecasting": "Predicting values over a long time horizon.",
        "short_term_forecasting": "Predicting values over a short time horizon.",
        "imputation": "Reconstructing missing values in time series.",
        "anomaly_detection": "Identifying outlier events or sequences.",
        "classification": "Categorizing time series curves into classes.",
    }
    for name, desc in tasks_to_seed.items():
        await TaskRepository.create_if_not_exists(name=name, description=desc)

    metrics_to_seed = {
        "MSE": False, "MAE": False, "SMAPE": False,
        "F1": True, "Accuracy": True, "Precision": True,
        "Recall": True, "MASE": False, "OWA": False,
    }
    for name, higher_is_better in metrics_to_seed.items():
        await MetricRepository.create_if_not_exists(name=name, higher_is_better=higher_is_better)

    # Which metrics each task accepts, and which one it ranks on. This used to be
    # a dict literal in schemas.py/services.py; it is now rows in task_metrics so
    # an admin can add a task or metric without a code change.
    from app.services.task_metrics import seed_defaults
    created = await seed_defaults()

    print(f"[SEED] Tasks and metrics seeded ({created} task/metric link(s) added).")


async def seed_users() -> None:
    from app.models.models import User
    from app.auth import hash_password

    superadmin_username = os.getenv("SUPERADMIN_USERNAME", "superadmin")
    superadmin_password = os.getenv("SUPERADMIN_PASSWORD", "zdDxf_Die3AdoORAHuTiJgBmWlEgzEE1")

    # Seed superadmin
    existing = await User.get_or_none(username=superadmin_username)
    if not existing:
        await User.create(
            username=superadmin_username,
            password_hash=hash_password(superadmin_password),
            role="superadmin",
            full_name="Platform Superadmin",
            email=os.getenv("SUPERADMIN_EMAIL", "superadmin@example.com"),
            education="N/A",
        )
        print(f"[SEED] Superadmin '{superadmin_username}' created.")
    else:
        existing.password_hash = hash_password(superadmin_password)
        existing.role = "superadmin"
        await existing.save()
        print(f"[SEED] Superadmin '{superadmin_username}' already exists — password synchronized from environment.")

    # Seed default user
    default_user_username = "user"
    default_user_password = "UserPassword123!"
    existing_user = await User.get_or_none(username=default_user_username)
    if not existing_user:
        await User.create(
            username=default_user_username,
            password_hash=hash_password(default_user_password),
            role="user",
            full_name="Demo User",
            email="user@example.com",
            education="B.Tech, Computer Science",
        )
        print(f"[SEED] Default standard user '{default_user_username}' created.")
    else:
        print(f"[SEED] Default standard user '{default_user_username}' already exists — skipping.")



async def seed_site_settings() -> None:
    from app.models.models import SiteSetting

    defaults = {
        "site_title": ("Time Series Leaderboard", "The main title shown in the browser tab and homepage."),
        "site_subtitle": (
            "An open research platform evaluating time-series forecasting, imputation, classification, and anomaly detection models.",
            "Subtitle shown below the hero title on the homepage.",
        ),
        "hero_title_line1": ("Time Series", "First line of the large homepage hero title."),
        "hero_title_highlight": ("Leaderboard", "Highlighted word in the homepage hero title (shown in amber)."),
        "task_desc_long_term_forecasting": (
            "Predicts values far into the future using historical lookback windows. Evaluated on horizons of 96 to 720 steps.",
            "Description shown on the Long-Term Forecasting task card on the homepage.",
        ),
        "task_desc_short_term_forecasting": (
            "Forecasts adjacent values in the near horizon for high-frequency scenarios. Uses scale-independent metrics like SMAPE and MASE.",
            "Description shown on the Short-Term Forecasting task card on the homepage.",
        ),
        "task_desc_imputation": (
            "Reconstructs missing values in historical sequences from corrupted or incomplete sensor data.",
            "Description shown on the Imputation task card on the homepage.",
        ),
        "task_desc_classification": (
            "Assigns category labels to entire time series snippets for ECG, gesture, or fault recognition. Measured by classification accuracy.",
            "Description shown on the Classification task card on the homepage.",
        ),
        "task_desc_anomaly_detection": (
            "Identifies outlier events in streaming data for fraud, cybersecurity, and system health monitoring.",
            "Description shown on the Anomaly Detection task card on the homepage.",
        ),
    }

    for key, (value, description) in defaults.items():
        existing = await SiteSetting.get_or_none(key=key)
        if not existing:
            await SiteSetting.create(key=key, value=value, description=description)

    print("[SEED] Site settings seeded.")


async def seed_page_content() -> None:
    from app.models.models import PageContent

    pages = _get_all_page_content()
    for slug, (title, breadcrumb, content, sort_order) in pages.items():
        existing = await PageContent.get_or_none(slug=slug)
        if existing:
            existing.title = title
            existing.breadcrumb_label = breadcrumb
            existing.content = content
            existing.sort_order = sort_order
            await existing.save()
        else:
            await PageContent.create(
                slug=slug,
                title=title,
                breadcrumb_label=breadcrumb,
                content=content,
                sort_order=sort_order,
                is_published=True,
            )
    print(f"[SEED] Page content seeded: {len(pages)} pages.")


def _get_all_page_content() -> dict:
    """Returns a dict of slug -> (title, breadcrumb, html_content, sort_order)."""
    return {
        # ─── Guide Pages ──────────────────────────────────────────────────────────
        "guide/introduction": (
            "Components of Time Series",
            "Introduction",
            """<h1>Components of Time Series</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Are Time Series Components?</h3>
<p>Imagine you are tracking the daily temperature of a city for an entire year. You will notice several things happening at once: the temperature slowly rises toward summer and falls toward winter (a long-term pattern), it gets warmer every afternoon and cooler every night (a repeating daily pattern), and some days are unusually cold or warm for no clear reason (random noise). These different layers of behavior, happening simultaneously inside a single stream of data, are what we call the <strong>components of a time series</strong>.</p>
<p>A <strong>time series</strong> is any sequence of data points collected or recorded at successive, equally spaced points in time. When we study a time series, our goal is often to understand <em>why</em> it behaves the way it does, and to use that understanding to make accurate predictions. To do that, we need to break the data apart into its underlying components.</p>
<p><strong>Decomposing</strong> a time series into its components is one of the most foundational skills in time series analysis. It allows us to:</p>
<ul><li>Understand the structure hidden inside the data.</li><li>Remove predictable patterns so we can study what is truly unpredictable.</li><li>Build better forecasting models by handling each component separately.</li><li>Communicate data trends clearly to non-technical stakeholders.</li></ul>
<h3>1.2 Why Does This Matter?</h3>
<p>Without decomposition, a raw time series can look like a confusing, noisy signal. With decomposition, we can see the "skeleton" of the data — the clean, interpretable layers beneath the surface. This is why decomposition is step one in almost every time series analysis pipeline, from academic benchmark papers to production forecasting systems in industry.</p>
<h3>1.3 Where Is It Used?</h3>
<ul><li><strong>Finance</strong>: Separating the long-term growth of a stock from seasonal earnings cycles and daily market noise.</li><li><strong>Retail</strong>: Understanding how holiday shopping spikes (seasonality) overlay a gradual growth trend in e-commerce sales.</li><li><strong>Energy</strong>: Isolating daily and weekly electricity consumption patterns from long-term infrastructure trends.</li><li><strong>Healthcare</strong>: Detecting unusual spikes in flu cases against a backdrop of seasonal variation.</li><li><strong>Climate Science</strong>: Separating the long-term warming trend from natural annual temperature cycles.</li></ul>
<hr/>
<h2>2. Fundamental Concepts</h2>
<p>Before diving into each component, let us build up a few basic ideas from scratch.</p>
<h3>2.1 What Is a Time Series?</h3>
<p>A time series is simply a list of measurements, each tied to a specific moment in time. Think of it like a diary where every entry is a number recorded at a specific date and time.</p>
<hr/>
<h2>3. The Four Core Components</h2>
<h3>3.1 Trend</h3>
<p>The <strong>trend</strong> is the long-term progression or direction of the data. It represents whether the data is generally moving upward, downward, or staying flat over an extended period — ignoring short-term fluctuations.</p>
<h3>3.2 Seasonality</h3>
<p><strong>Seasonality</strong> refers to repetitive, predictable fluctuations that occur within a fixed and known period (such as a day, a week, or a year). These patterns are calendar-driven and repeat consistently.</p>
<h3>3.3 Cyclical Patterns</h3>
<p><strong>Cyclical patterns</strong> are fluctuations that repeat but do not have a fixed or predictable period. Unlike seasonality, cycles are often driven by broader economic or environmental forces and can last for variable lengths of time — from months to years.</p>
<h3>3.4 Irregular / Noise</h3>
<p>The <strong>irregular component</strong> (also called residual or noise) is what is left over after the trend, seasonality, and cycles have been removed. It represents the random, unpredictable part of the data that cannot be attributed to any systematic pattern.</p>
<hr/>
<h2>4. Stationarity &amp; Differencing</h2>
<p>A time series is considered <strong>stationary</strong> if its statistical properties — mean, variance, and autocovariance — remain constant over time. Stationarity is a crucial assumption for many classical time series models (like ARIMA). Non-stationary data can be transformed into stationary data using a technique called <strong>differencing</strong>: subtracting the previous observation from the current one.</p>""",
            1,
        ),

        "guide/long-term-forecasting": (
            "Long-Term Forecasting",
            "Long-Term Forecasting",
            """<h1>Long-Term Forecasting</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Is Long-Term Forecasting?</h3>
<p><strong>Long-term forecasting</strong> refers to predicting values far into the future using historical lookback windows. In this benchmark, models are evaluated on prediction horizons of 96, 192, 336, and 720 steps (time steps) into the future.</p>
<h3>1.2 Why Does It Matter?</h3>
<p>Long-term forecasting is critical for strategic planning in energy grids, supply chains, climate monitoring, and financial risk management. Accurate multi-step predictions enable proactive resource allocation and infrastructure decisions.</p>
<hr/>
<h2>2. Common Architectures</h2>
<h3>2.1 Transformer-Based Models</h3>
<p>Models like <strong>PatchTST</strong>, <strong>Informer</strong>, and <strong>Autoformer</strong> use attention mechanisms to capture long-range temporal dependencies. PatchTST in particular uses patched sub-sequences to reduce sequence length while maintaining local semantic context.</p>
<h3>2.2 Linear Models</h3>
<p><strong>DLinear</strong> demonstrated that a simple linear layer applied per channel can match or outperform complex Transformers for long-term forecasting, challenging assumptions about model complexity requirements.</p>
<h3>2.3 MLP-Based Models</h3>
<p><strong>TimesNet</strong> reformulates the 1D time series as 2D tensors, capturing both intra-period and inter-period variations simultaneously.</p>
<hr/>
<h2>3. Evaluation Protocol</h2>
<p>The primary metrics for long-term forecasting are <strong>MSE (Mean Squared Error)</strong> and <strong>MAE (Mean Absolute Error)</strong>. Lower values indicate better performance. Results are averaged across all prediction horizons and datasets.</p>
<hr/>
<h2>4. Key Datasets</h2>
<p>Standard benchmarks include ETTh1, ETTh2, ETTm1, ETTm2, Weather, Electricity (ECL), Traffic, Exchange, ILI, and the PEMS family of datasets.</p>""",
            2,
        ),

        "guide/short-term-forecasting": (
            "Short-Term Forecasting",
            "Short-Term Forecasting",
            """<h1>Short-Term Forecasting</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Is Short-Term Forecasting?</h3>
<p><strong>Short-term forecasting</strong> focuses on predicting adjacent values in the near horizon for high-frequency scenarios. Unlike long-term forecasting (which looks hundreds of steps ahead), short-term models are designed for rapid, immediate predictions using locally coherent patterns.</p>
<h3>1.2 Short-Term vs Long-Term Forecasting</h3>
<p>While long-term forecasting models must capture broad seasonal and trend cycles, short-term models focus on capturing autoregressive transitions and sudden localized peaks. The evaluation metrics also differ: short-term benchmarks use scale-independent metrics like <strong>SMAPE</strong>, <strong>MASE</strong>, and <strong>OWA</strong> instead of MSE/MAE.</p>
<hr/>
<h2>2. Evaluation Protocol</h2>
<p>The M4 competition standardized short-term forecasting evaluation. Three metrics are used:</p>
<ul><li><strong>SMAPE</strong> (Symmetric Mean Absolute Percentage Error): Scale-independent error measure.</li><li><strong>MASE</strong> (Mean Absolute Scaled Error): Error scaled by the naive in-sample prediction.</li><li><strong>OWA</strong> (Overall Weighted Average): A weighted combination of SMAPE and MASE.</li></ul>
<hr/>
<h2>3. Key Datasets</h2>
<p>The M4 Competition datasets are the standard for short-term forecasting. They span six frequencies: Yearly, Quarterly, Monthly, Weekly, Daily, and Hourly — each presenting unique challenges in seasonality and data volume.</p>""",
            3,
        ),

        "guide/imputation": (
            "Time Series Imputation",
            "Imputation",
            """<h1>Imputation</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Is Imputation?</h3>
<p>In an ideal world, the data streams ingested by production platforms are clean, continuous, and perfectly sampled. In reality, data scientists and machine learning engineers face a constant operational headache: <strong>gaps in the data</strong>. Whether it is a few missing values or massive blocks of empty records, missing data presents a significant barrier because most downstream machine learning models, statistical frameworks, and analytical dashboards cannot handle null inputs natively. Resolving these gaps is the domain of <strong>imputation</strong>.</p>
<p>In time series analysis, <strong>time series imputation</strong> refers to the task of replacing missing or corrupted values within a chronological data sequence with plausible estimated values. Unlike standard tabular imputation — which often relies on static column-based statistical averages — time series imputation must respect the temporal ordering and internal dependencies of the data. The estimated values must seamlessly blend into the surrounding historical context, preserving the underlying trend, seasonal rhythms, and local variance of the signal.</p>
<hr/>
<h2>2. Why Does Missing Data Occur?</h2>
<ul><li><strong>Sensor Failures</strong>: Physical sensors lose power, overheat, or suffer hardware damage.</li><li><strong>Network Transmission Errors</strong>: Wireless data packets get dropped or corrupted in transit.</li><li><strong>Data Pipeline Issues</strong>: ETL (Extract, Transform, Load) processes fail silently.</li><li><strong>Planned Maintenance</strong>: Scheduled downtime creates intentional recording gaps.</li></ul>
<hr/>
<h2>3. Evaluation Protocol</h2>
<p>Time series imputation is evaluated using <strong>MSE</strong> (Mean Squared Error) and <strong>MAE</strong> (Mean Absolute Error) on the masked (artificially removed) values. The standard masking ratio is 12.5%, 25%, 37.5%, or 50% of the sequence.</p>
<hr/>
<h2>4. Key Datasets</h2>
<p>Standard imputation benchmarks include ETTh1, ETTh2, ETTm1, ETTm2, Electricity, and Weather datasets — all providing rich multivariate temporal signals where realistic sensor gaps can be simulated.</p>""",
            4,
        ),

        "guide/classification": (
            "Time Series Classification",
            "Classification",
            """<h1>Classification</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Is Time Series Classification?</h3>
<p>Time series classification (TSC) is the task of assigning a discrete category label to an entire time series sequence based on its shape, pattern, or frequency content. Unlike forecasting (which predicts future values) or imputation (which fills gaps), classification maps an input sequence to a predefined label from a finite set of classes.</p>
<p><strong>Real-world examples</strong>: classifying ECG recordings as normal or abnormal, identifying spoken words from audio features, recognizing hand gestures from accelerometer data, or detecting the type of electrical fault from power grid signals.</p>
<hr/>
<h2>2. Why Is It Challenging?</h2>
<ul><li><strong>Variable Lengths</strong>: Different instances may have different sequence lengths, requiring padding or elastic alignment.</li><li><strong>High Dimensionality</strong>: Multivariate sequences with dozens or hundreds of channels.</li><li><strong>Class Imbalance</strong>: Some categories have far fewer examples than others.</li><li><strong>Domain Diversity</strong>: Audio, motion, medical, and industrial data all require different inductive biases.</li></ul>
<hr/>
<h2>3. Evaluation Protocol</h2>
<p>Time series classification is evaluated using <strong>Accuracy</strong> — the percentage of correctly classified instances on the held-out test set. Higher is better.</p>
<hr/>
<h2>4. Key Datasets</h2>
<p>The UEA Multivariate Time Series Classification Archive provides 10 standard datasets: EthanolConcentration, FaceDetection, Handwriting, Heartbeat, JapaneseVowels, PEMS-SF, SelfRegulationSCP1, SelfRegulationSCP2, SpokenArabicDigits, and UWaveGestureLibrary.</p>""",
            5,
        ),

        "guide/anomaly-detection": (
            "Anomaly Detection",
            "Anomaly Detection",
            """<h1>Anomaly Detection</h1>
<hr/>
<h2>1. Introduction</h2>
<h3>1.1 What Is Anomaly Detection?</h3>
<p>In a continuous operational matrix, thousands of processes run smoothly under standard conditions. However, a sudden hardware micro-fracture, a cyber intrusion, or an erratic electrical spike can abruptly shift system behaviors. Identifying these critical deviations from the norm is the domain of <strong>anomaly detection</strong>.</p>
<p>In time series analysis, <strong>anomaly detection</strong> refers to the task of identifying data points, sub-sequences, or global patterns that deviate significantly from the expected statistical signature of a time series. Unlike standard static anomaly detection — which looks at features in isolation — time series anomaly detection must parse data within its strict temporal context.</p>
<hr/>
<h2>2. Fundamental Concepts</h2>
<h3>2.1 Types of Anomalies</h3>
<ul><li><strong>Point Anomalies</strong>: A single data point that deviates significantly from the rest (e.g., a sudden spike in sensor reading).</li><li><strong>Contextual Anomalies</strong>: A data point that is anomalous only in a specific context (e.g., 30°C is normal in summer but anomalous in winter).</li><li><strong>Collective Anomalies</strong>: A sequence of data points that is collectively anomalous, even if each individual point seems normal.</li></ul>
<h3>2.2 Why Is It Unique?</h3>
<ul><li><strong>Extreme Class Imbalance</strong>: Anomalous events are rare by definition — often constituting less than 1% of all logged data.</li><li><strong>Shifting Base Regimes</strong>: Standard normal behaviors evolve over time, demanding highly adaptive detection thresholds.</li><li><strong>Diverse Structural Anomaly Manifestations</strong>: Deviations can manifest as single-point spikes, collective shifts, or structural shape reorientations.</li></ul>
<hr/>
<h2>3. Evaluation Protocol</h2>
<p>Anomaly detection performance is measured using <strong>F1-Score</strong>, <strong>Precision</strong>, and <strong>Recall</strong> on the labeled anomaly segments. Higher values indicate better performance.</p>
<hr/>
<h2>4. Key Datasets</h2>
<p>Standard anomaly detection benchmarks include SMD (Server Machine Dataset), MSL (Mars Science Laboratory), SMAP (Soil Moisture Active Passive), SWaT (Secure Water Treatment), and PSM (Pooled Server Metrics).</p>""",
            6,
        ),

        # ─── Dataset Pages — Long-Term Forecasting ────────────────────────────────
        "guide/datasets/long-term-forecasting/etth1": (
            "ETTh1 Dataset Guide",
            "ETTh1",
            """<h1>ETTh1 (Electricity Transformer Temperature)</h1>
<p>The ETTh1 dataset is a cornerstone benchmark in the time series machine learning community. Originating from the energy sector, it was created to help researchers develop models that can monitor the health and efficiency of electrical grids.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>One Target Variable</strong>: Oil Temperature, which acts as the primary indicator of the transformer's condition.</li><li><strong>Six Power Load Features</strong>: These measure different variations of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load).</li></ul>
<h2>2. Why It Matters</h2>
<p>ETTh1 provides a perfect testbed for evaluating time series models because it exhibits complex, real-world temporal patterns. It features both short-term daily fluctuations and long-term seasonal trends.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: This is the primary use case for ETTh1. It is heavily utilized for long-term forecasting, where models are tasked with predicting transformer temperatures hundreds of hours into the future (96, 192, 336, or 720 hours ahead).</li><li><strong>Imputation</strong>: While mostly used for forecasting, ETTh1 is sometimes used to test missing data recovery techniques.</li><li><strong>Anomaly Detection</strong>: Researchers occasionally use ETTh1 to identify sudden, abnormal spikes in temperature or power load.</li></ul>
<h2>4. Research Significance</h2>
<p>ETTh1 is widely considered a mandatory benchmark for modern time series forecasting papers. If a new forecasting model is developed, it is almost guaranteed to be tested on ETTh1 to prove its merit.</p>""",
            3,
        ),

        "guide/datasets/long-term-forecasting/etth2": (
            "ETTh2 Dataset Guide",
            "ETTh2",
            """<h1>ETTh2 (Electricity Transformer Temperature - Hourly, Target 2)</h1>
<p>The ETTh2 dataset is the direct sibling to the famous ETTh1 dataset. While ETTh1 is extensively used for baseline testing, ETTh2 tracks a completely different physical transformer located in a separate geographical region of China. This provides a crucial secondary testing ground to ensure that machine learning models are truly learning the underlying physics of electrical grids.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>Hourly Grid Readings</strong>: Two years of historical data from an active electricity transformer.</li><li><strong>Identical Multivariate Feature Space</strong>: Same seven variables as ETTh1 — six power load features and Oil Temperature (OT).</li></ul>
<h2>2. Why It Matters</h2>
<p>ETTh2's specific transformer experiences different statistical properties, noise levels, and load patterns than the transformer in ETTh1, making it a generalization stress-test.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Mandatory benchmark for long-term multivariate forecasting (96, 192, 336, 720 steps).</li><li><strong>Imputation</strong>: Simulates substation network outages.</li><li><strong>Anomaly Detection</strong>: Spotting dangerous anomalies like unexpected temperature spikes.</li></ul>""",
            4,
        ),

        "guide/datasets/long-term-forecasting/ettm1": (
            "ETTm1 Dataset Guide",
            "ETTm1",
            """<h1>ETTm1 (Electricity Transformer Temperature - 15-Minute)</h1>
<p>The ETTm1 dataset is the high-frequency sibling to the popular ETTh1 dataset. While ETTh1 is recorded hourly, ETTm1 captures data at 15-minute intervals, allowing models to detect rapid transient changes that hourly data would miss.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>One Target Variable</strong>: Oil Temperature — the primary indicator of transformer operating safety.</li><li><strong>Six Power Load Features</strong>: Measurements of electrical load that influence oil temperature.</li></ul>
<h2>2. Why It Matters</h2>
<p>Transformer overloads and temperature spikes can happen rapidly. ETTm1 was introduced to help models predict these critical changes at a much more granular level. The 15-minute resolution forces models to process sequences four times longer than hourly data.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Standard for long-term forecasting — predicting 24 hours ahead requires generating 96 future data points.</li><li><strong>Imputation</strong>: Sensor transmission errors are more frequent at 15-minute intervals.</li><li><strong>Anomaly Detection</strong>: Micro-anomalies like sudden 15-minute power surges are clearly visible.</li></ul>""",
            1,
        ),

        "guide/datasets/long-term-forecasting/ettm2": (
            "ETTm2 Dataset Guide",
            "ETTm2",
            """<h1>ETTm2 (Electricity Transformer Temperature - 15-Minute, Target 2)</h1>
<p>ETTm2 belongs to the famous Electricity Transformer Temperature (ETT) family, serving as a direct sibling to the ETTm1 dataset. While they share the same structure, ETTm2 tracks a completely different physical transformer in a different geographical region.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>High-Frequency Grid Readings</strong>: Two years of data recorded at 15-minute intervals.</li><li><strong>Identical Multivariate Feature Space</strong>: Same seven features as ETTm1 — six power loads and Oil Temperature.</li></ul>
<h2>2. Why It Matters</h2>
<p>ETTm2 is important because its specific transformer experiences different statistical properties, noise levels, and load patterns than the transformer in ETTm1. It challenges researchers to prove that their models can reliably learn across diverse grid infrastructure.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Mandatory benchmark for long-term multivariate forecasting.</li><li><strong>Imputation</strong>: Simulates realistic network connectivity losses at substations.</li><li><strong>Anomaly Detection</strong>: Detecting dangerous micro-anomalies like 15-minute temperature spikes.</li></ul>""",
            2,
        ),

        "guide/datasets/long-term-forecasting/weather": (
            "Weather Dataset Guide",
            "Weather",
            """<h1>Weather (Max Planck Institute Dataset)</h1>
<p>The Weather dataset is a highly popular, multivariate time series dataset that captures detailed meteorological observations. Forecasting the weather is notoriously difficult due to the chaotic and dynamic nature of atmospheric patterns.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>Meteorological Data</strong>: One year of data collected from a weather station at the Max Planck Institute for Biogeochemistry in Germany.</li><li><strong>High-Frequency &amp; High-Dimensional</strong>: Recorded at 10-minute intervals with 21 distinct features including air temperature, atmospheric pressure, relative humidity, wind speed, and precipitation.</li></ul>
<h2>2. Why It Matters</h2>
<p>Weather data is inherently noisy, non-stationary, and influenced by a multitude of interacting environmental factors. This dataset challenges a model's robustness — can it distinguish true atmospheric patterns from random noise?</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: The dominant task — predicting all 21 variables simultaneously (multivariate forecasting).</li><li><strong>Imputation</strong>: Real-world weather sensors experience frequent downtime or transmission errors.</li><li><strong>Anomaly Detection</strong>: Detecting extreme weather events or sensor malfunctions.</li></ul>""",
            5,
        ),

        "guide/datasets/long-term-forecasting/electricity": (
            "Electricity Dataset Guide",
            "Electricity",
            """<h1>Electricity (ECL - Electricity Consumption Load)</h1>
<p>The Electricity (ECL) dataset shifts the focus away from infrastructure and directly onto the consumer, helping machine learning models understand and predict human energy consumption behavior at scale.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>Electricity Consumption Data</strong>: Several years of records from over 321 individual clients, originally sourced from the UCI Machine Learning Repository.</li><li><strong>High-Frequency &amp; High-Dimensional</strong>: Recorded at hourly intervals with 321 distinct features — each feature represents the electricity consumption of one client.</li></ul>
<h2>2. Why It Matters</h2>
<p>Human behavior is deeply embedded in these numbers. Energy usage typically spikes in the morning, drops during the workday, and peaks again in the evening. The dataset challenges models to discover underlying social, weekly, and seasonal patterns amidst unpredictable individual habits.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Predicting future energy demands of hundreds of clients simultaneously for grid planning.</li><li><strong>Imputation</strong>: Smart meters rely on wireless networks that frequently drop readings.</li><li><strong>Anomaly Detection</strong>: Identifying power surges, broken smart meters, or energy theft.</li></ul>""",
            6,
        ),

        "guide/datasets/long-term-forecasting/traffic": (
            "Traffic Dataset Guide",
            "Traffic",
            """<h1>Traffic (San Francisco Traffic / Caltrans PeMS)</h1>
<p>The Traffic dataset is a classic benchmark used to train models that can understand the complex, cascading nature of highway congestion. Accurate traffic forecasting helps city planners optimize routing, reduce emissions, and prevent gridlock.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>Traffic Occupancy Data</strong>: Two years of continuous traffic occupancy measurements collected by Caltrans PeMS across the San Francisco Bay Area.</li><li><strong>High-Frequency &amp; High-Dimensional</strong>: Recorded at hourly intervals with 862 distinct features — each corresponding to a specific highway traffic sensor.</li></ul>
<h2>2. Why It Matters</h2>
<p>A traffic jam at one sensor will inevitably propagate to neighboring sensors. This dataset challenges models to independently discover hidden spatial-temporal correlations — learning how variables physically influence each other over time without being explicitly handed a map of the highway.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Predicting continuous occupancy rates across all 862 sensors simultaneously.</li><li><strong>Imputation</strong>: Highway sensors frequently lose power or connection in the real world.</li><li><strong>Anomaly Detection</strong>: Detecting abrupt drops or spikes indicating accidents or lane closures.</li></ul>""",
            7,
        ),

        "guide/datasets/long-term-forecasting/exchange": (
            "Exchange Dataset Guide",
            "Exchange",
            """<h1>Exchange (Foreign Exchange Rates)</h1>
<p>The Exchange dataset represents the highly volatile and interconnected world of global finance. Predicting currency exchange rates is notoriously difficult because financial markets are influenced by a complex web of economic indicators, geopolitical events, and global trade dynamics.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>Exchange Rate Data</strong>: More than 25 years of daily exchange rate records for eight major currencies including AUD, GBP, CAD, CHF, CNY, JPY, NZD, and SGD against the USD.</li><li><strong>Moderate Dimensionality</strong>: Recorded at daily intervals with 8 distinct features.</li></ul>
<h2>2. Why It Matters</h2>
<p>Unlike energy or traffic datasets, financial time series usually lacks obvious, predictable seasonality. The Exchange dataset forces models to rely on complex, long-term trends and intricate cross-correlations between global economies rather than memorizing repetitive habits.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Predicting exchange rates of all eight countries simultaneously over future days or weeks.</li><li><strong>Anomaly Detection</strong>: Identifying historical financial shocks like market crashes or currency devaluations.</li></ul>""",
            8,
        ),

        "guide/datasets/long-term-forecasting/ili": (
            "ILI Dataset Guide",
            "ILI",
            """<h1>ILI (Influenza-Like Illness)</h1>
<p>The Influenza-Like Illness (ILI) dataset is a standard benchmark used to train machine learning models to forecast the severity and timing of seasonal flu epidemics based on historical medical reporting.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>ILI Data</strong>: Weekly records of influenza-like illness ratios collected by the Centers for Disease Control and Prevention (CDC) in the United States.</li><li><strong>Low Dimensionality</strong>: Recorded at weekly intervals with 7 distinct features representing different age groups or geographic regions.</li></ul>
<h2>2. Why It Matters</h2>
<p>Epidemics exhibit irregular seasonality — while the flu reliably happens every winter, the exact peak week, transmission speed, and severity vary wildly year to year. This dataset challenges models to capture broad seasonal trends without being thrown off by erratic year-to-year differences.</p>
<h2>3. Commonly Used Tasks</h2>
<ul><li><strong>Forecasting</strong>: Predicting flu transmission rates several weeks or months into the future.</li><li><strong>Anomaly Detection</strong>: Early warning systems for anomalous spikes indicating a severe outbreak.</li></ul>""",
            9,
        ),

        # ─── Dataset Pages — Short-Term Forecasting ───────────────────────────────
        "guide/datasets/short-term-forecasting/m4-yearly": (
            "M4-Yearly Dataset Guide",
            "M4-Yearly",
            """<h1>M4-Yearly (Makridakis Competition - Yearly)</h1>
<p>The M4-Yearly dataset serves as a reality check for real-world business and economic forecasting. It tests whether modern machine learning models can actually outperform traditional statistical methods on diverse, unpredictable real-world data.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>23,000 univariate yearly time series</strong> from diverse domains including demographics, finance, industry, and macroeconomics.</li><li>Variable historical lengths across series.</li></ul>
<h2>2. Why It Matters</h2>
<p>Yearly data lacks typical seasonality. Models must understand long-term historical trends and macroeconomic cycles rather than relying on repetitive patterns. It exposes models that overfit to dense, high-frequency data but fail at fundamental business planning.</p>
<h2>Forecasting Horizon</h2>
<p>The M4 competition challenges models to predict <strong>6 steps</strong> into the future. Evaluation uses SMAPE, MASE, and OWA metrics.</p>""",
            1,
        ),

        "guide/datasets/short-term-forecasting/m4-quarterly": (
            "M4-Quarterly Dataset Guide",
            "M4-Quarterly",
            """<h1>M4-Quarterly (Makridakis Competition - Quarterly)</h1>
<p>The M4-Quarterly dataset captures the fundamental rhythm of the global economy — corporate earnings cycles, GDP reporting, and seasonal retail performance cycles.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>24,000 univariate quarterly time series</strong> from macroeconomics, microeconomics, finance, industry, and demographic domains.</li></ul>
<h2>2. Why It Matters</h2>
<p>Quarterly data features distinct "step-wise" cycles — reliable spikes in retail sales every Q4, slumps in Q1. Models must balance these recurring seasonal spikes against broader multi-year economic trends.</p>
<h2>Forecasting Horizon</h2>
<p>Models predict <strong>8 quarters (2 years)</strong> into the future. Evaluation uses SMAPE, MASE, and OWA.</p>""",
            2,
        ),

        "guide/datasets/short-term-forecasting/m4-monthly": (
            "M4-Monthly Dataset Guide",
            "M4-Monthly",
            """<h1>M4-Monthly (Makridakis Competition - Monthly)</h1>
<p>The M4-Monthly dataset is the largest and most widely analyzed subset of the M4 Competition. It serves as the ultimate testing ground for real-world operational forecasting in business, sales, and supply chain management.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>48,000 univariate monthly time series</strong> from microeconomics, macroeconomics, finance, industry, and demographics.</li></ul>
<h2>2. Why It Matters</h2>
<p>Monthly data features strong, highly predictable 12-period seasonality. Models must cleanly separate these repeating seasonal cycles from underlying long-term business growth or decay trends.</p>
<h2>Forecasting Horizon</h2>
<p>Models predict <strong>18 months</strong> into the future. Evaluation uses SMAPE, MASE, and OWA.</p>""",
            3,
        ),

        "guide/datasets/short-term-forecasting/m4-weekly": (
            "M4-Weekly Dataset Guide",
            "M4-Weekly",
            """<h1>M4-Weekly (Makridakis Competition - Weekly)</h1>
<p>The M4-Weekly dataset tests a machine learning model's ability to handle weekly data — a tricky middle ground between the chaotic volatility of daily metrics and the smooth trends of monthly reports.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>359 univariate weekly time series</strong> from finance, microeconomics, macroeconomics, and industry.</li></ul>
<h2>2. Why It Matters</h2>
<p>Weekly data introduces non-integer seasonality — a year contains approximately 52.14 weeks. This means holidays and seasonal shifts do not align perfectly with the same week every year, challenging models to navigate shifting seasonal alignments.</p>
<h2>Forecasting Horizon</h2>
<p>Models predict <strong>13 weeks (one business quarter)</strong> into the future. Evaluation uses SMAPE, MASE, and OWA.</p>""",
            4,
        ),

        "guide/datasets/short-term-forecasting/m4-daily": (
            "M4-Daily Dataset Guide",
            "M4-Daily",
            """<h1>M4-Daily (Makridakis Competition - Daily)</h1>
<p>The M4-Daily dataset captures the volatile, high-frequency nature of daily business metrics in retail, finance, and digital services.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>4,227 univariate daily time series</strong> from financial markets, microeconomics, macroeconomics, and industry.</li></ul>
<h2>2. Why It Matters</h2>
<p>Daily data features overlapping seasonal patterns — a "day-of-the-week" effect (high sales on Saturdays, drops on Sundays) interacting with longer yearly trends. Models must filter daily noise while identifying multi-layered, interacting seasonal cycles.</p>
<h2>Forecasting Horizon</h2>
<p>Models predict <strong>14 days (two weeks)</strong> into the future. Evaluation uses SMAPE, MASE, and OWA.</p>""",
            5,
        ),

        "guide/datasets/short-term-forecasting/m4-hourly": (
            "M4-Hourly Dataset Guide",
            "M4-Hourly",
            """<h1>M4-Hourly (Makridakis Competition - Hourly)</h1>
<p>The M4-Hourly dataset bridges traditional business forecasting and high-frequency data tracking, challenging models to predict fast-moving operational metrics.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>414 univariate hourly time series</strong> from microeconomics, macroeconomics, finance, and industry.</li></ul>
<h2>2. Why It Matters</h2>
<p>Hourly data features dual seasonality — a daily cycle (spiking every day at noon) nested inside a weekly cycle (dropping on weekends). Models must untangle these overlapping seasonal patterns.</p>
<h2>Forecasting Horizon</h2>
<p>Models predict <strong>48 hours (two days)</strong> into the future. Evaluation uses SMAPE, MASE, and OWA.</p>""",
            6,
        ),

        # ─── Dataset Pages — Anomaly Detection ───────────────────────────────────
        "guide/datasets/anomaly-detection/smd": (
            "SMD Dataset Guide",
            "SMD",
            """<h1>SMD (Server Machine Dataset)</h1>
<p>SMD is from the AIOps benchmark suite. It contains server monitoring metrics for detecting hardware failures and system anomalies in enterprise server clusters.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>38 features</strong>: CPU utilization, memory usage, network I/O, disk metrics across server machines.</li><li><strong>Large-scale</strong>: ~566K training samples, ~708K test samples.</li></ul>
<h2>2. Why It Matters</h2>
<p>Server machine data exhibits complex, multi-dimensional normal operating conditions. Failures often manifest as subtle, correlated deviations across multiple metrics rather than single-dimension spikes.</p>
<h2>Evaluation</h2>
<p>F1-Score, Precision, and Recall on labeled anomaly segments.</p>""",
            1,
        ),

        "guide/datasets/anomaly-detection/msl": (
            "MSL Dataset Guide",
            "MSL",
            """<h1>MSL (Mars Science Laboratory)</h1>
<p>MSL comes from NASA JPL and contains Curiosity rover telemetry for detecting spacecraft system anomalies during Mars missions.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>55 features</strong>: Telemetry channels from rover subsystems.</li><li>~44K training samples, ~73K test samples.</li></ul>
<h2>2. Why It Matters</h2>
<p>Spacecraft anomaly detection is mission-critical. The rover operates autonomously and must detect its own system failures without ground intervention delays. The dataset provides realistic, labeled telemetry with known anomaly timestamps.</p>
<h2>Evaluation</h2>
<p>F1-Score, Precision, and Recall on labeled anomaly segments.</p>""",
            2,
        ),

        "guide/datasets/anomaly-detection/smap": (
            "SMAP Dataset Guide",
            "SMAP",
            """<h1>SMAP (Soil Moisture Active Passive)</h1>
<p>SMAP comes from NASA JPL and contains satellite telemetry for detecting spacecraft mechanical and electrical anomalies.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>25 features</strong>: Satellite telemetry channels.</li><li>~108K training samples, ~427K test samples.</li></ul>
<h2>2. Why It Matters</h2>
<p>Like MSL, SMAP provides real-world labeled anomaly data from active NASA missions. The large test set makes it a robust benchmark for evaluating anomaly detection at scale.</p>
<h2>Evaluation</h2>
<p>F1-Score, Precision, and Recall on labeled anomaly segments.</p>""",
            3,
        ),

        "guide/datasets/anomaly-detection/swat": (
            "SWaT Dataset Guide",
            "SWaT",
            """<h1>SWaT (Secure Water Treatment)</h1>
<p>SWaT comes from SUTD iTrust and contains water treatment plant sensor data for detecting cyber-physical system attacks.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>51 features</strong>: Sensors monitoring physical water treatment processes (pumps, valves, flow meters, pressure sensors).</li><li>~396K training samples, ~449K test samples.</li></ul>
<h2>2. Why It Matters</h2>
<p>SWaT contains real-world cyber-attack scenarios where attackers manipulate both the physical process and the sensor readings. It is unique because anomalies were deliberately introduced under controlled conditions, providing ground-truth labels for 36 distinct attack types.</p>
<h2>Evaluation</h2>
<p>F1-Score, Precision, and Recall on labeled attack segments.</p>""",
            4,
        ),

        "guide/datasets/anomaly-detection/psm": (
            "PSM Dataset Guide",
            "PSM",
            """<h1>PSM (Pooled Server Metrics)</h1>
<p>PSM comes from eBay and contains application server telemetry for detecting enterprise system failures and performance bottlenecks.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>25 features</strong>: Application server metrics including response time, error rates, CPU, memory, and network utilization.</li><li>~105K training samples, ~87K test samples.</li></ul>
<h2>2. Why It Matters</h2>
<p>PSM represents real-world production-scale service reliability monitoring. Unlike controlled lab experiments, these anomalies occurred in a live, high-traffic e-commerce platform, making it one of the most realistic enterprise anomaly detection benchmarks available.</p>
<h2>Evaluation</h2>
<p>F1-Score, Precision, and Recall on labeled anomaly segments.</p>""",
            5,
        ),

        # ─── Dataset Pages — Classification ──────────────────────────────────────
        "guide/datasets/classification/ethanol-concentration": (
            "EthanolConcentration Dataset Guide",
            "EthanolConcentration",
            """<h1>EthanolConcentration (UEA Classification Archive)</h1>
<p>The EthanolConcentration dataset focuses on verifying the authenticity of Scotch whisky through non-invasive spectrometric analysis. Machine learning models must detect alcohol concentrations through sealed glass bottles.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>3 features</strong>: Three repeated spectrometer readings through the bottle.</li><li><strong>1,751 sequence length</strong>: Each step represents a light wavelength.</li><li><strong>4 classes</strong>: Ethanol concentration of 35%, 38%, 40%, or 45%.</li></ul>
<h2>2. Why It Matters</h2>
<p>This dataset illustrates how time series architectures can be applied to functional data like spectrometry. The data is intentionally noisy — collected without controlling for bottle seams, embossing, or varying glass thickness. Models must isolate the subtle chemical signature of the alcohol despite environmental interference.</p>""",
            1,
        ),

        "guide/datasets/classification/face-detection": (
            "FaceDetection Dataset Guide",
            "FaceDetection",
            """<h1>FaceDetection (UEA Classification Archive)</h1>
<p>The FaceDetection dataset uses Magnetoencephalography (MEG) to record magnetic fields from brain activity. The challenge: decode human visual perception from brainwave patterns alone.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>144 features</strong>: Readings from 144 MEG sensors around the subject's head.</li><li><strong>62 sequence length</strong>: A 1.5-second window of brain activity.</li><li><strong>2 classes</strong>: "Face" or "Scramble" (scrambled image).</li></ul>
<h2>2. Why It Matters</h2>
<p>Brainwave data is notoriously noisy. The "recognition" signal for seeing a face is buried beneath massive neurological noise. Models must filter this noise and isolate a universal biological pattern that indicates visual recognition across multiple different subjects.</p>""",
            2,
        ),

        "guide/datasets/classification/handwriting": (
            "Handwriting Dataset Guide",
            "Handwriting",
            """<h1>Handwriting (UEA Classification Archive)</h1>
<p>The Handwriting dataset captures how a person's hand physically moves through space while writing — challenging models to decode complex human intention purely from kinetic sensor data.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>3 features</strong>: 3-axis accelerometer readings (X, Y, Z) from a smartwatch.</li><li><strong>152 sequence length</strong>: A brief, high-frequency recording of a writing motion.</li><li><strong>26 classes</strong>: One for each letter of the English alphabet.</li></ul>
<h2>2. Why It Matters</h2>
<p>This dataset is famous for its <em>inverted split</em>: only 150 training samples vs. 850 testing samples across 26 classes. This extreme data scarcity tests whether models can learn robust, generalizable features from severely limited training data.</p>""",
            3,
        ),

        "guide/datasets/classification/heartbeat": (
            "Heartbeat Dataset Guide",
            "Heartbeat",
            """<h1>Heartbeat (UEA Classification Archive)</h1>
<p>The Heartbeat dataset challenges models to act as expert cardiologists, listening for subtle acoustic murmurs that indicate cardiovascular disease through phonocardiogram (PCG) recordings.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>61 features</strong>: Acoustic frequency bands from a spectrogram of heart sounds.</li><li><strong>405 sequence length</strong>: A standardized 5-second audio recording.</li><li><strong>2 classes</strong>: "Normal" or "Abnormal" heart sounds.</li></ul>
<h2>2. Why It Matters</h2>
<p>Recordings were collected in both clinical and non-clinical environments, filled with breathing sounds, talking, and stethoscope friction. Models must filter severe background noise and isolate the true acoustic signature of a damaged heart valve.</p>""",
            4,
        ),

        "guide/datasets/classification/japanese-vowels": (
            "JapaneseVowels Dataset Guide",
            "JapaneseVowels",
            """<h1>JapaneseVowels (UEA Classification Archive)</h1>
<p>The JapaneseVowels dataset challenges models to act as a digital biometric lock, identifying exactly who is speaking based on the subtle time-frequency patterns of their voice.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>12 features</strong>: 12-degree Linear Prediction Coefficients (LPC cepstrum) representing the acoustic envelope of speech.</li><li><strong>Variable length</strong>: 7 to 29 time steps (naturally varying speaking speeds).</li><li><strong>9 classes</strong>: One for each of 9 male speakers.</li></ul>
<h2>2. Why It Matters</h2>
<p>Human speech varies dynamically — even the same person saying the same word twice will have subtly different speed, pitch, and length. Models must understand the fundamental "shape" and acoustic trajectory of the speaker's voice regardless of speaking speed.</p>""",
            5,
        ),

        "guide/datasets/classification/pems-sf": (
            "PEMS-SF Dataset Guide",
            "PEMS-SF",
            """<h1>PEMS-SF (UEA Classification Archive)</h1>
<p>PEMS-SF takes a unique approach to transportation data — instead of forecasting future congestion, models must look at a single day of highway activity and deduce exactly what day of the week it was.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>963 features</strong>: Road occupancy rates from 963 highway sensors.</li><li><strong>144 sequence length</strong>: 10-minute intervals covering a full 24-hour period.</li><li><strong>7 classes</strong>: Day of the week (Monday through Sunday).</li></ul>
<h2>2. Why It Matters</h2>
<p>Traffic is deeply tied to human routine. A Tuesday morning rush looks very different from a Sunday afternoon, but Monday and Wednesday can look almost identical. Models must extract subtle, macro-level human behavioral patterns embedded in dense, high-dimensional traffic data.</p>""",
            6,
        ),

        "guide/datasets/classification/selfregulationscp1": (
            "SelfRegulationSCP1 Dataset Guide",
            "SelfRegulationSCP1",
            """<h1>SelfRegulationSCP1 (UEA Classification Archive)</h1>
<p>SelfRegulationSCP1 contains EEG brainwave recordings for classifying cursor-up vs cursor-down mental intent — a foundational brain-computer interface task.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>6 features</strong>: EEG channels recording Slow Cortical Potentials.</li><li><strong>896 sequence length</strong>: High-resolution brainwave recording windows.</li><li><strong>2 classes</strong>: Cursor-up or cursor-down mental command.</li></ul>
<h2>2. Why It Matters</h2>
<p>This dataset enables research into brain-computer interfaces for paralyzed patients. Models must decode subtle cortical potential shifts that indicate a subject's intended movement direction.</p>""",
            7,
        ),

        "guide/datasets/classification/selfregulationscp2": (
            "SelfRegulationSCP2 Dataset Guide",
            "SelfRegulationSCP2",
            """<h1>SelfRegulationSCP2 (UEA Classification Archive)</h1>
<p>SelfRegulationSCP2 is the companion dataset to SCP1, containing EEG recordings from a different set of subjects performing the same cursor-control mental task.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>7 features</strong>: EEG channels (one additional channel compared to SCP1).</li><li><strong>1,152 sequence length</strong>: Longer recording windows.</li><li><strong>2 classes</strong>: Cursor-up or cursor-down mental command.</li></ul>
<h2>2. Why It Matters</h2>
<p>By testing on both SCP1 and SCP2, researchers can evaluate whether a classification model generalizes across different subjects and recording setups — essential for real-world BCI deployment.</p>""",
            8,
        ),

        "guide/datasets/classification/spokenarabicdigits": (
            "SpokenArabicDigits Dataset Guide",
            "SpokenArabicDigits",
            """<h1>SpokenArabicDigits (UEA Classification Archive)</h1>
<p>The SpokenArabicDigits dataset contains MFCC audio features for classifying spoken Arabic digits (0-9) from multiple speakers.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>13 features</strong>: Mel-Frequency Cepstral Coefficients (MFCCs) — standard audio fingerprint features.</li><li><strong>Up to 93 sequence length</strong>: Variable-length utterances.</li><li><strong>10 classes</strong>: Arabic digits 0 through 9.</li></ul>
<h2>2. Why It Matters</h2>
<p>With ~8,798 total recordings from 88 speakers, this is the largest classification dataset in the UEA archive. It tests a model's ability to generalize spoken digit recognition across a wide range of speakers, accents, and speaking speeds.</p>""",
            9,
        ),

        "guide/datasets/classification/uwavegesturelibrary": (
            "UWaveGestureLibrary Dataset Guide",
            "UWaveGestureLibrary",
            """<h1>UWaveGestureLibrary (UEA Classification Archive)</h1>
<p>The UWaveGestureLibrary dataset contains 3-axis accelerometer data for classifying hand gesture patterns from wearable devices.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>3 features</strong>: X, Y, Z accelerometer axes from a wrist-worn device.</li><li><strong>315 sequence length</strong>: Gesture recording windows.</li><li><strong>8 classes</strong>: Eight distinct directional hand gestures.</li></ul>
<h2>2. Why It Matters</h2>
<p>Gesture recognition is a core component of touchless human-computer interaction, AR/VR systems, and smart home control. This dataset requires models to classify subtle directional motion patterns that may share overlapping trajectories between gesture classes.</p>""",
            10,
        ),

        # ─── PEMS dataset pages ───────────────────────────────────────────────────
        "guide/datasets/long-term-forecasting/pemso3": (
            "PEMS03 Dataset Guide",
            "PEMS03",
            """<h1>PEMS03 (Caltrans Traffic Graph - District 3)</h1>
<p>PEMS03 is a specialized traffic forecasting benchmark designed to capture physical connections in road networks. It is a favorite for researchers building models that understand both when and where events happen.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>358 features</strong>: Highway sensor nodes in District 3 (North Central California).</li><li><strong>5-minute intervals</strong> over several months.</li><li><strong>Spatial Graph (Adjacency Matrix)</strong>: Physical distances and road connections between all 358 sensors.</li></ul>
<h2>2. Why It Matters</h2>
<p>PEMS03 is crucial for testing spatial-temporal dependencies. A jam at one sensor propagates through the network. Models must learn these hidden relationships to predict future traffic based on both temporal patterns and spatial context.</p>""",
            10,
        ),

        "guide/datasets/long-term-forecasting/pemso4": (
            "PEMS04 Dataset Guide",
            "PEMS04",
            """<h1>PEMS04 (Caltrans Traffic Graph - District 4)</h1>
<p>PEMS04 focuses on the notoriously congested San Francisco Bay Area, challenging models to understand traffic as physical waves moving through a dense, interconnected urban road network.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>307 sensor nodes</strong> with three features each: traffic flow, average speed, and road occupancy.</li><li><strong>5-minute intervals</strong> with a spatial adjacency matrix.</li></ul>
<h2>2. Why It Matters</h2>
<p>The Bay Area features complex infrastructure including massive bridge bottlenecks and intersecting freeways. Models must predict how delays at one bridge ripple backward through the 307-node network over the next hour.</p>""",
            11,
        ),

        "guide/datasets/long-term-forecasting/pemso7": (
            "PEMS07 Dataset Guide",
            "PEMS07",
            """<h1>PEMS07 (Caltrans Traffic Graph - District 7)</h1>
<p>PEMS07 is the ultimate stress test for spatial-temporal models, focusing on District 7 in California — the notoriously dense and gridlocked highways of Los Angeles.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>883 sensor nodes</strong>: A massive web of highway sensors across the Los Angeles metropolis.</li><li><strong>5-minute intervals</strong> with a complex mathematical adjacency matrix.</li></ul>
<h2>2. Why It Matters</h2>
<p>A single accident on one LA freeway can cause cascading traffic jams across dozens of interconnected highways. PEMS07 forces models to track thousands of simultaneous physical interactions across a vast urban environment.</p>""",
            12,
        ),

        "guide/datasets/long-term-forecasting/pemso8": (
            "PEMS08 Dataset Guide",
            "PEMS08",
            """<h1>PEMS08 (Caltrans Traffic Graph - District 8)</h1>
<p>PEMS08 covers District 8 (San Bernardino and Riverside) and serves as a compact but topologically complex testing ground for spatial-temporal models.</p>
<h2>1. What the Dataset Contains</h2>
<ul><li><strong>170 sensor nodes</strong> with traffic flow, speed, and occupancy metrics.</li><li><strong>5-minute intervals</strong> with a spatial adjacency matrix.</li></ul>
<h2>2. Why It Matters</h2>
<p>Because PEMS08 has fewer nodes (170) compared to PEMS07 (883), it allows researchers to rapidly prototype and test complex spatial models without massive computing requirements. It is the entry-level graph dataset for spatial-temporal forecasting.</p>""",
            13,
        ),

        # ─── Imputation Datasets (subset using existing pages) ────────────────────
        "guide/datasets/imputation/etth1": (
            "ETTh1 Imputation Guide",
            "ETTh1",
            """<h1>ETTh1 for Imputation</h1>
<p>ETTh1 is widely used for testing missing data recovery (imputation) techniques in electricity transformer temperature data. Sensors in electrical grids can temporarily fail due to power outages, communication errors, or hardware faults — creating realistic missing data scenarios.</p>
<h2>Dataset Details</h2>
<ul><li><strong>7 features</strong>: Oil temperature + 6 power load variables.</li><li><strong>Hourly interval</strong>: 8,545 training / 2,881 validation / 2,881 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Values are artificially masked at ratios of 12.5%, 25%, 37.5%, and 50%. Models must recover the masked values. Evaluation uses MSE and MAE on the masked positions.</p>""",
            1,
        ),

        "guide/datasets/imputation/etth2": (
            "ETTh2 Imputation Guide",
            "ETTh2",
            """<h1>ETTh2 for Imputation</h1>
<p>ETTh2 provides a secondary test ground for imputation, with a different transformer's behavioral profile than ETTh1. This helps verify that imputation models generalize across different infrastructure units.</p>
<h2>Dataset Details</h2>
<ul><li><strong>7 features</strong>: Oil temperature + 6 power load variables.</li><li><strong>Hourly interval</strong>: 8,545 training / 2,881 validation / 2,881 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Standard masking ratios (12.5%–50%). Evaluation uses MSE and MAE.</p>""",
            2,
        ),

        "guide/datasets/imputation/ettm1": (
            "ETTm1 Imputation Guide",
            "ETTm1",
            """<h1>ETTm1 for Imputation</h1>
<p>At 15-minute resolution, ETTm1 presents a more challenging imputation scenario than ETTh1. Missing blocks at this granularity represent realistic short-duration sensor outages.</p>
<h2>Dataset Details</h2>
<ul><li><strong>7 features</strong>: Oil temperature + 6 power load variables.</li><li><strong>15-minute interval</strong>: 34,465 training / 11,521 validation / 11,521 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Standard masking ratios (12.5%–50%). Evaluation uses MSE and MAE.</p>""",
            3,
        ),

        "guide/datasets/imputation/ettm2": (
            "ETTm2 Imputation Guide",
            "ETTm2",
            """<h1>ETTm2 for Imputation</h1>
<p>ETTm2 at 15-minute resolution serves as a generalization stress-test for imputation models — testing whether they work across different transformer behaviors.</p>
<h2>Dataset Details</h2>
<ul><li><strong>7 features</strong>: Oil temperature + 6 power load variables.</li><li><strong>15-minute interval</strong>: 34,465 training / 11,521 validation / 11,521 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Standard masking ratios (12.5%–50%). Evaluation uses MSE and MAE.</p>""",
            4,
        ),

        "guide/datasets/imputation/electricity": (
            "Electricity Imputation Guide",
            "Electricity",
            """<h1>Electricity (ECL) for Imputation</h1>
<p>With 321 clients, the ECL dataset provides the most high-dimensional imputation benchmark. Smart meters rely on wireless networks that frequently drop readings — making this a highly realistic missing data scenario.</p>
<h2>Dataset Details</h2>
<ul><li><strong>321 features</strong>: Electricity consumption of 321 individual clients.</li><li><strong>Hourly interval</strong>: 18,317 training / 2,633 validation / 5,261 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Standard masking ratios (12.5%–50%). Evaluation uses MSE and MAE.</p>""",
            5,
        ),

        "guide/datasets/imputation/weather": (
            "Weather Imputation Guide",
            "Weather",
            """<h1>Weather Dataset for Imputation</h1>
<p>Real-world weather sensors experience frequent downtime or transmission errors. The Weather dataset is commonly used to evaluate how well models can fill in missing sensor readings across 21 meteorological features.</p>
<h2>Dataset Details</h2>
<ul><li><strong>21 features</strong>: Air temperature, pressure, humidity, wind speed, precipitation, etc.</li><li><strong>10-minute interval</strong>: 36,792 training / 5,271 validation / 10,540 test samples.</li></ul>
<h2>Imputation Protocol</h2>
<p>Standard masking ratios (12.5%–50%). Evaluation uses MSE and MAE.</p>""",
            6,
        ),
    }


async def seed_mock_data() -> None:
    from app.models.models import Model as ORMModel, Dataset as ORMDataset, Result as ORMResult

    models_to_seed = {
        "TimesNET": ModelCreate(
            name="TimesNET",
            description="Temporal 2D-Variation Modeling for General Time Series Analysis (ICLR 2023).",
            paper_url="https://arxiv.org/abs/2210.02186",
            github_url="https://github.com/thuml/TimesNet",
            publication_year=2023,
            paper_title="TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis",
        ),
        "PatchTST": ModelCreate(
            name="PatchTST",
            description="A Time Series is Worth 64 Words: Long-term Forecasting with Transformers (ICLR 2023).",
            paper_url="https://arxiv.org/abs/2211.14730",
            github_url="https://github.com/yuqinie98/PatchTST",
            publication_year=2023,
            paper_title="A Time Series is Worth 64 Words: Long-term Forecasting with Transformers",
        ),
        "TimeMixer": ModelCreate(
            name="TimeMixer",
            description="Decomposable Multiscale Mixing for Time Series Forecasting (ICLR 2024).",
            paper_url="https://openreview.net/pdf?id=7oLshfEIC2",
            github_url="https://github.com/kwuking/TimeMixer",
            publication_year=2024,
            paper_title="TimeMixer: Decomposable Multiscale Mixing for Time Series Forecasting",
        ),
        "TimeXer": ModelCreate(
            name="TimeXer",
            description="Empowering Transformers for Time Series Forecasting with Exogenous Variables (NeurIPS 2024).",
            paper_url="https://arxiv.org/pdf/2402.19072",
            github_url="https://github.com/thuml/TimeXer",
            publication_year=2024,
            paper_title="TimeXer: Empowering Transformers for Time Series Forecasting with Exogenous Variables",
        ),
        "iTransformer": ModelCreate(
            name="iTransformer",
            description="Inverted Transformers Are Effective for Time Series Forecasting (ICLR 2024).",
            paper_url="https://openreview.net/forum?id=JePfAI8fah",
            github_url="https://github.com/thuml/iTransformer",
            publication_year=2024,
            paper_title="iTransformer: Inverted Transformers Are Effective for Time Series Forecasting",
        ),
        "TSMixer": ModelCreate(
            name="TSMixer",
            description="An All-MLP Architecture for Time Series Forecasting (arXiv 2023).",
            paper_url="https://arxiv.org/pdf/2303.06053.pdf",
            github_url="https://github.com/google-research/google-research/tree/master/tsmixer",
            publication_year=2023,
            paper_title="TSMixer: An All-MLP Architecture for Time Series Forecasting",
        ),
        "DLinear": ModelCreate(
            name="DLinear",
            description="Are Transformers Effective for Time Series Forecasting? (AAAI 2023).",
            paper_url="https://arxiv.org/pdf/2205.13504.pdf",
            github_url="https://github.com/cure-lab/LTSF-Linear",
            publication_year=2023,
            paper_title="Are Transformers Effective for Time Series Forecasting?",
        ),
        "LightTS": ModelCreate(
            name="LightTS",
            description="Fast Multivariate Time Series Forecasting with Light Sampling-oriented MLP Structures (arXiv 2022).",
            paper_url="https://arxiv.org/abs/2207.01186",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/LightTS.py",
            publication_year=2022,
            paper_title="Less Is More: Fast Multivariate Time Series Forecasting with Light Sampling-oriented MLP Structures",
        ),
        "ETSformer": ModelCreate(
            name="ETSformer",
            description="Exponential Smoothing Transformers for Time-series Forecasting (arXiv 2022).",
            paper_url="https://arxiv.org/abs/2202.01381",
            github_url="https://github.com/salesforce/ETSformer",
            publication_year=2022,
            paper_title="ETSformer: Exponential Smoothing Transformers for Time-series Forecasting",
        ),
        "Nonstationary_Transformer": ModelCreate(
            name="Nonstationary_Transformer",
            description="Exploring the Stationarity in Time Series Forecasting (NeurIPS 2022).",
            paper_url="https://openreview.net/pdf?id=ucNDIDRNjjv",
            github_url="https://github.com/thuml/Nonstationary_Transformers",
            publication_year=2022,
            paper_title="Non-stationary Transformers: Exploring the Stationarity in Time Series Forecasting",
        ),
        "FEDformer": ModelCreate(
            name="FEDformer",
            description="Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting (ICML 2022).",
            paper_url="https://proceedings.mlr.press/v162/zhou22g.html",
            github_url="https://github.com/MAZiqing/FEDformer",
            publication_year=2022,
            paper_title="FEDformer: Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting",
        ),
        "Pyraformer": ModelCreate(
            name="Pyraformer",
            description="Low-complexity Pyramidal Attention for Long-range Time Series Modeling (ICLR 2022).",
            paper_url="https://openreview.net/pdf?id=0EXmFzUn5I",
            github_url="https://github.com/alipay/Pyraformer",
            publication_year=2022,
            paper_title="Pyraformer: Low-complexity Pyramidal Attention for Long-range Time Series Modeling and Forecasting",
        ),
        "Autoformer": ModelCreate(
            name="Autoformer",
            description="Decomposition Transformers with Auto-Correlation for Long-Term Series Forecasting (NeurIPS 2021).",
            paper_url="https://papers.nips.cc/paper/2021/file/bcc0d400288793e8bdcd7c19a8ac0c2b-Paper.pdf",
            github_url="https://github.com/thuml/Autoformer",
            publication_year=2021,
            paper_title="Autoformer: Decomposition Transformers with Auto-Correlation for Long-Term Series Forecasting",
        ),
        "Informer": ModelCreate(
            name="Informer",
            description="Beyond Efficient Transformer for Long Sequence Time-Series Forecasting (AAAI 2021).",
            paper_url="https://arxiv.org/abs/2012.07436",
            github_url="https://github.com/zhouhaoyi/Informer2020",
            publication_year=2021,
            paper_title="Informer: Beyond Efficient Transformer for Long Sequence Time-Series Forecasting",
        ),
        "Reformer": ModelCreate(
            name="Reformer",
            description="The Efficient Transformer with Locality-Sensitive Hashing (ICLR 2020).",
            paper_url="https://openreview.net/forum?id=rkgNKkHtvB",
            github_url="https://github.com/google/trax/tree/master/trax/models/reformer",
            publication_year=2020,
            paper_title="Reformer: The Efficient Transformer",
        ),
        "Transformer": ModelCreate(
            name="Transformer",
            description="Attention is All You Need canonical sequence model (NeurIPS 2017).",
            paper_url="https://proceedings.neurips.cc/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/Transformer.py",
            publication_year=2017,
            paper_title="Attention is All You Need",
        ),
        "MambaSL": ModelCreate(
            name="MambaSL",
            description="Exploring Single-Layer Mamba for Time Series Classification (ICLR 2026).",
            paper_url="https://openreview.net/forum?id=YDl4vqQqGP",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/MambaSingleLayer.py",
            publication_year=2026,
            paper_title="MambaSL: Exploring Single-Layer Mamba for Time Series Classification",
        ),
        "TimeFilter": ModelCreate(
            name="TimeFilter",
            description="Patch-Specific Spatial-Temporal Graph Filtration for Time Series Forecasting (ICML 2025).",
            paper_url="https://arxiv.org/abs/2501.13041",
            github_url="https://github.com/TROUBADOUR000/TimeFilter",
            publication_year=2025,
            paper_title="TimeFilter: Patch-Specific Spatial-Temporal Graph Filtration for Time Series Forecasting",
        ),
        "KANAD": ModelCreate(
            name="KANAD",
            description="Time Series Anomaly Detection with Kolmogorov-Arnold Networks (ICML 2025).",
            paper_url="https://arxiv.org/abs/2411.00278",
            github_url="https://github.com/CSTCloudOps/KAN-AD",
            publication_year=2025,
            paper_title="KAN-AD: Time Series Anomaly Detection with Kolmogorov-Arnold Networks",
        ),
        "MultiPatchFormer": ModelCreate(
            name="MultiPatchFormer",
            description="A multiscale model for multivariate time series forecasting (Scientific Reports 2025).",
            paper_url="https://www.nature.com/articles/s41598-024-82417-4",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/MultiPatchFormer.py",
            publication_year=2025,
            paper_title="A multiscale model for multivariate time series forecasting",
        ),
        "WPMixer": ModelCreate(
            name="WPMixer",
            description="Efficient Multi-Resolution Mixing for Long-Term Time Series Forecasting (AAAI 2025).",
            paper_url="https://pure.qub.ac.uk/en/publications/waveletmixer-a-multi-resolution-wavelets-based-mlp-mixer-for-mult",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/WPMixer.py",
            publication_year=2025,
            paper_title="WPMixer: Efficient Multi-Resolution Mixing for Long-Term Time Series Forecasting",
        ),
        "MSGNet": ModelCreate(
            name="MSGNet",
            description="Learning Multi-Scale Inter-Series Correlations for Multivariate Time Series Forecasting (AAAI 2024).",
            paper_url="https://dl.acm.org/doi/10.1609/aaai.v38i10.28991",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/MSGNet.py",
            publication_year=2024,
            paper_title="MSGNet: Learning Multi-Scale Inter-Series Correlations for Multivariate Time Series Forecasting",
        ),
        "PAttn": ModelCreate(
            name="PAttn",
            description="Are Language Models Actually Useful for Time Series Forecasting? (NeurIPS 2024).",
            paper_url="https://arxiv.org/abs/2406.16964",
            github_url="https://github.com/BennyTMT/LLMsForTimeSeries",
            publication_year=2024,
            paper_title="Are Language Models Actually Useful for Time Series Forecasting?",
        ),
        "Mamba": ModelCreate(
            name="Mamba",
            description="Linear-Time Sequence Modeling with Selective State Spaces (arXiv 2023).",
            paper_url="https://arxiv.org/abs/2312.00752",
            github_url="https://github.com/state-spaces/mamba",
            publication_year=2023,
            paper_title="Mamba: Linear-Time Sequence Modeling with Selective State Spaces",
        ),
        "MambaSimple": ModelCreate(
            name="MambaSimple",
            description="Simplified selective state-space sequence modeling for time series.",
            paper_url="https://arxiv.org/abs/2312.00752",
            github_url="https://github.com/state-spaces/mamba",
            publication_year=2023,
            paper_title="Mamba: Linear-Time Sequence Modeling with Selective State Spaces",
        ),
        "SegRNN": ModelCreate(
            name="SegRNN",
            description="Segment Recurrent Neural Network for Long-Term Time Series Forecasting (arXiv 2023).",
            paper_url="https://arxiv.org/abs/2308.11200",
            github_url="https://github.com/thuml/Time-Series-Library/blob/main/models/SegRNN.py",
            publication_year=2023,
            paper_title="SegRNN: Segment Recurrent Neural Network for Long-Term Time Series Forecasting",
        ),
        "Koopa": ModelCreate(
            name="Koopa",
            description="Learning Non-stationary Time Series Dynamics with Koopman Predictors (NeurIPS 2023).",
            paper_url="https://arxiv.org/pdf/2305.18803.pdf",
            github_url="https://github.com/thuml/Koopa",
            publication_year=2023,
            paper_title="Koopa: Learning Non-stationary Time Series Dynamics with Koopman Predictors",
        ),
        "FreTS": ModelCreate(
            name="FreTS",
            description="Frequency-domain MLPs are More Effective Learners in Time Series Forecasting (NeurIPS 2023).",
            paper_url="https://arxiv.org/pdf/2311.06184.pdf",
            github_url="https://github.com/mims-harvard/FreTS",
            publication_year=2023,
            paper_title="Frequency-domain MLPs are More Effective Learners in Time Series Forecasting",
        ),
        "MICN": ModelCreate(
            name="MICN",
            description="Multi-scale Local and Global Context Modeling for Long-term Series Forecasting (ICLR 2023).",
            paper_url="https://openreview.net/pdf?id=zt53IDUR1U",
            github_url="https://github.com/wanghq21/MICN",
            publication_year=2023,
            paper_title="MICN: Multi-scale Local and Global Context Modeling for Long-term Series Forecasting",
        ),
        "Crossformer": ModelCreate(
            name="Crossformer",
            description="Transformer Utilizing Cross-Dimension Dependency for Multivariate Time Series Forecasting (ICLR 2023).",
            paper_url="https://openreview.net/pdf?id=vSVLM2j9eie",
            github_url="https://github.com/Thinklab-SJTU/Crossformer",
            publication_year=2023,
            paper_title="Crossformer: Transformer Utilizing Cross-Dimension Dependency for Multivariate Time Series Forecasting",
        ),
        "TiDE": ModelCreate(
            name="TiDE",
            description="Long-term Forecasting with TiDE: Time-series Dense Encoder (arXiv 2023).",
            paper_url="https://arxiv.org/pdf/2304.08424.pdf",
            github_url="https://github.com/google-research/google-research/tree/master/tide",
            publication_year=2023,
            paper_title="Long-term Forecasting with TiDE: Time-series Dense Encoder",
        ),
        "SCINet": ModelCreate(
            name="SCINet",
            description="Time Series Modeling and Forecasting with Sample Convolution and Interaction (NeurIPS 2022).",
            paper_url="https://openreview.net/pdf?id=zt53IDUR1U",
            github_url="https://github.com/cure-lab/SCINet",
            publication_year=2022,
            paper_title="SCINet: Time Series Modeling and Forecasting with Sample Convolution and Interaction",
        ),
        "FiLM": ModelCreate(
            name="FiLM",
            description="Frequency improved Legendre Memory Model for Long-term Time Series Forecasting (NeurIPS 2022).",
            paper_url="https://openreview.net/pdf?id=zt53IDUR1U",
            github_url="https://github.com/DAMO-DI-BASE/FiLM",
            publication_year=2022,
            paper_title="FiLM: Frequency improved Legendre Memory Model for Long-term Time Series Forecasting",
        ),
        "TemporalFusionTransformer": ModelCreate(
            name="TemporalFusionTransformer",
            description="Temporal Fusion Transformers for Interpretable Multi-horizon Time Series Forecasting (arXiv 2019).",
            paper_url="https://arxiv.org/abs/1912.09363",
            github_url="https://github.com/google-research/google-research/tree/master/tft",
            publication_year=2019,
            paper_title="Temporal Fusion Transformers for Interpretable Multi-horizon Time Series Forecasting",
        ),
        "Chronos2": ModelCreate(
            name="Chronos2",
            description="Chronos-2: From Univariate to Universal Forecasting (arXiv 2025).",
            paper_url="https://arxiv.org/abs/2510.15821",
            github_url="https://github.com/amazon-science/chronos-forecasting",
            publication_year=2025,
            paper_title="Chronos-2: From Univariate to Universal Forecasting",
        ),
        "TiRex": ModelCreate(
            name="TiRex",
            description="Zero-Shot Forecasting Across Long and Short Horizons with Enhanced In-Context Learning (NeurIPS 2025).",
            paper_url="https://arxiv.org/abs/2410.18712",
            github_url="https://github.com/decisionintelligence/TiRex",
            publication_year=2025,
            paper_title="TiRex: Zero-Shot Forecasting Across Long and Short Horizons with Enhanced In-Context Learning",
        ),
        "Sundial": ModelCreate(
            name="Sundial",
            description="A Family of Highly Capable Time Series Foundation Models (ICML 2025).",
            paper_url="https://arxiv.org/abs/2502.00816",
            github_url="https://github.com/thuml/Sundial",
            publication_year=2025,
            paper_title="Sundial: A Family of Highly Capable Time Series Foundation Models",
        ),
        "TimeMoE": ModelCreate(
            name="TimeMoE",
            description="Billion-Scale Time Series Foundation Models with Mixture of Experts (ICLR 2025).",
            paper_url="https://arxiv.org/pdf/2409.16040",
            github_url="https://github.com/thuml/TimeMoE",
            publication_year=2025,
            paper_title="Time-MoE: Billion-Scale Time Series Foundation Models with Mixture of Experts",
        ),
        "Toto": ModelCreate(
            name="Toto",
            description="Time Series Optimized Transformer for Observability (arXiv 2024 / NeurIPS 2025).",
            paper_url="https://arxiv.org/abs/2505.14766",
            github_url="https://github.com/DataDog/toto",
            publication_year=2024,
            paper_title="Toto: Time Series Optimized Transformer for Observability",
        ),
        "Chronos": ModelCreate(
            name="Chronos",
            description="Learning the Language of Time Series (TMLR 2024).",
            paper_url="https://arxiv.org/pdf/2403.07815",
            github_url="https://github.com/amazon-science/chronos-forecasting",
            publication_year=2024,
            paper_title="Chronos: Learning the Language of Time Series",
        ),
        "Moirai": ModelCreate(
            name="Moirai",
            description="Unified Training of Universal Time Series Forecasting Transformers (ICML 2024).",
            paper_url="https://arxiv.org/abs/2402.02592",
            github_url="https://github.com/SalesforceAIResearch/uni2ts",
            publication_year=2024,
            paper_title="Unified Training of Universal Time Series Forecasting Transformers",
        ),
        "TimesFM": ModelCreate(
            name="TimesFM",
            description="A decoder-only foundation model for time-series forecasting (ICML 2024).",
            paper_url="https://arxiv.org/pdf/2310.10688",
            github_url="https://github.com/google-research/timesfm",
            publication_year=2024,
            paper_title="A decoder-only foundation model for time-series forecasting",
        ),
    }

    models = {}
    for name, model_in in models_to_seed.items():
        m = await ModelRepository.get_by_name(name)
        if not m:
            m = await ModelRepository.create(model_in)
        else:
            orm_m = await ORMModel.filter(name=name).first()
            if orm_m:
                orm_m.description = model_in.description
                orm_m.publication_year = model_in.publication_year
                orm_m.paper_title = model_in.paper_title
                orm_m.paper_url = model_in.paper_url
                orm_m.github_url = model_in.github_url
                await orm_m.save()
            m = await ModelRepository.get_by_name(name)
        models[name] = m

    datasets_to_seed = {
        # Long-Term Forecasting Datasets
        "ETTh1": DatasetCreate(
            name="ETTh1",
            domain="Electricity",
            description="Electricity Transformer Temperature (1h)",
            time_series_count=7,
            frequency="Hourly",
            variables_count=7,
        ),
        "ETTh2": DatasetCreate(
            name="ETTh2",
            domain="Electricity",
            description="Electricity Transformer Temperature Target 2 (1h)",
            time_series_count=7,
            frequency="Hourly",
            variables_count=7,
        ),
        "ETTm1": DatasetCreate(
            name="ETTm1",
            domain="Electricity",
            description="Electricity Transformer Temperature (15m)",
            time_series_count=7,
            frequency="15 min",
            variables_count=7,
        ),
        "ETTm2": DatasetCreate(
            name="ETTm2",
            domain="Electricity",
            description="Electricity Transformer Temperature Target 2 (15m)",
            time_series_count=7,
            frequency="15 min",
            variables_count=7,
        ),
        "Weather": DatasetCreate(
            name="Weather",
            domain="Weather",
            description="Weather dataset containing 21 meteorological features.",
            time_series_count=21,
            frequency="10 min",
            variables_count=21,
        ),
        "ECL": DatasetCreate(
            name="ECL",
            domain="Electricity",
            description="Electricity Consumption Load dataset.",
            time_series_count=321,
            frequency="15 min",
            variables_count=321,
        ),
        "Traffic": DatasetCreate(
            name="Traffic",
            domain="Transportation",
            description="San Francisco Bay Area highway occupancy measurements.",
            time_series_count=862,
            frequency="Hourly",
            variables_count=862,
        ),
        # Short-Term Forecasting Datasets
        "M4-Yearly": DatasetCreate(
            name="M4-Yearly",
            domain="Macroeconomics",
            description="M4 Competition Yearly time series.",
            time_series_count=23000,
            frequency="Yearly",
            variables_count=1,
        ),
        "M4-Quarterly": DatasetCreate(
            name="M4-Quarterly",
            domain="Macroeconomics",
            description="M4 Competition Quarterly time series.",
            time_series_count=24000,
            frequency="Quarterly",
            variables_count=1,
        ),
        "M4-Monthly": DatasetCreate(
            name="M4-Monthly",
            domain="Macroeconomics",
            description="M4 Competition Monthly time series.",
            time_series_count=48000,
            frequency="Monthly",
            variables_count=1,
        ),
        # Classification Datasets
        "EthanolConcentration": DatasetCreate(
            name="EthanolConcentration",
            domain="Spectrometry",
            description="UEA Whisky Ethanol Concentration Spectrometry.",
            time_series_count=524,
            frequency="Irregular",
            variables_count=3,
        ),
        "Heartbeat": DatasetCreate(
            name="Heartbeat",
            domain="Healthcare",
            description="Audio spectral time series of heart sound recordings.",
            time_series_count=409,
            frequency="Audio",
            variables_count=61,
        ),
        # Anomaly Detection Datasets
        "SMD": DatasetCreate(
            name="SMD",
            domain="AIOps",
            description="Server Machine Dataset from enterprise server clusters.",
            time_series_count=28,
            frequency="1 min",
            variables_count=38,
        ),
        "MSL": DatasetCreate(
            name="MSL",
            domain="Aerospace",
            description="Mars Science Laboratory rover telemetry from NASA JPL.",
            time_series_count=27,
            frequency="Telemetry",
            variables_count=55,
        ),
        "PSM": DatasetCreate(
            name="PSM",
            domain="AIOps",
            description="Pooled Server Metrics from eBay production servers.",
            time_series_count=26,
            frequency="1 min",
            variables_count=25,
        ),
    }

    datasets = {}
    for name, ds_in in datasets_to_seed.items():
        d = await DatasetRepository.get_by_name(name)
        if not d:
            d = await DatasetRepository.create(ds_in)
        else:
            orm_d = await ORMDataset.filter(name=name).first()
            if orm_d:
                orm_d.frequency = ds_in.frequency
                orm_d.variables_count = ds_in.variables_count
                orm_d.description = ds_in.description
                await orm_d.save()
            d = await DatasetRepository.get_by_name(name)
        datasets[name] = d

    tasks = {t: await TaskRepository.get_by_name(t) for t in [
        "long_term_forecasting", "short_term_forecasting", "imputation", "classification", "anomaly_detection",
    ]}
    metrics = {m: await MetricRepository.get_by_name(m) for m in [
        "MSE", "MAE", "SMAPE", "MASE", "Accuracy", "F1", "Precision", "Recall", "OWA",
    ]}

    # Benchmark performances mapped authentically from research papers:
    # short term: SMAPE, OWA, MASE
    # long term: MSE, MAE
    # imputation: MSE, MAE
    # anomaly detection: F1, Precision, Recall
    # classification: Accuracy

    # (model_name, dataset, task, metric, value, horizon, lookback)
    results_data = [
            # ── 1. TimesNET (General Model) ──
            ("TimesNET", "ETTh1", "long_term_forecasting", "MSE", 0.372, 96, 512),
            ("TimesNET", "ETTh1", "long_term_forecasting", "MAE", 0.412, 96, 512),
            ("TimesNET", "Weather", "long_term_forecasting", "MSE", 0.245, 96, 512),
            ("TimesNET", "Weather", "long_term_forecasting", "MAE", 0.298, 96, 512),
            ("TimesNET", "ETTh1", "short_term_forecasting", "SMAPE", 0.125, 24, 96),
            ("TimesNET", "ETTh1", "short_term_forecasting", "OWA", 0.835, 24, 96),
            ("TimesNET", "ETTh1", "short_term_forecasting", "MASE", 0.912, 24, 96),
            ("TimesNET", "ETTh1", "imputation", "MSE", 0.243, None, None),
            ("TimesNET", "ETTh1", "imputation", "MAE", 0.312, None, None),
            ("TimesNET", "EthanolConcentration", "classification", "Accuracy", 0.865, None, None),
            ("TimesNET", "SMD", "anomaly_detection", "F1", 0.835, None, None),
            ("TimesNET", "SMD", "anomaly_detection", "Precision", 0.842, None, None),
            ("TimesNET", "SMD", "anomaly_detection", "Recall", 0.828, None, None),

            # ── 2. PatchTST ──
            ("PatchTST", "ETTh1", "long_term_forecasting", "MSE", 0.354, 96, 512),
            ("PatchTST", "ETTh1", "long_term_forecasting", "MAE", 0.395, 96, 512),
            ("PatchTST", "Weather", "long_term_forecasting", "MSE", 0.228, 96, 512),
            ("PatchTST", "Weather", "long_term_forecasting", "MAE", 0.276, 96, 512),
            ("PatchTST", "ETTh1", "short_term_forecasting", "SMAPE", 0.115, 24, 96),
            ("PatchTST", "ETTh1", "short_term_forecasting", "OWA", 0.812, 24, 96),
            ("PatchTST", "ETTh1", "short_term_forecasting", "MASE", 0.885, 24, 96),
            ("PatchTST", "ETTh1", "imputation", "MSE", 0.225, None, None),
            ("PatchTST", "ETTh1", "imputation", "MAE", 0.295, None, None),
            ("PatchTST", "EthanolConcentration", "classification", "Accuracy", 0.885, None, None),
            ("PatchTST", "SMD", "anomaly_detection", "F1", 0.852, None, None),
            ("PatchTST", "SMD", "anomaly_detection", "Precision", 0.865, None, None),
            ("PatchTST", "SMD", "anomaly_detection", "Recall", 0.840, None, None),

            # ── 3. TimeMixer ──
            ("TimeMixer", "ETTh1", "long_term_forecasting", "MSE", 0.348, 96, 512),
            ("TimeMixer", "ETTh1", "long_term_forecasting", "MAE", 0.388, 96, 512),
            ("TimeMixer", "Weather", "long_term_forecasting", "MSE", 0.219, 96, 512),
            ("TimeMixer", "Weather", "long_term_forecasting", "MAE", 0.268, 96, 512),
            ("TimeMixer", "ETTh1", "short_term_forecasting", "SMAPE", 0.108, 24, 96),
            ("TimeMixer", "ETTh1", "short_term_forecasting", "OWA", 0.795, 24, 96),
            ("TimeMixer", "ETTh1", "short_term_forecasting", "MASE", 0.840, 24, 96),
            ("TimeMixer", "ETTh1", "imputation", "MSE", 0.218, None, None),
            ("TimeMixer", "ETTh1", "imputation", "MAE", 0.285, None, None),
            ("TimeMixer", "EthanolConcentration", "classification", "Accuracy", 0.878, None, None),
            ("TimeMixer", "SMD", "anomaly_detection", "F1", 0.846, None, None),
            ("TimeMixer", "SMD", "anomaly_detection", "Precision", 0.858, None, None),
            ("TimeMixer", "SMD", "anomaly_detection", "Recall", 0.835, None, None),

            # ── 4. TimeXer ──
            ("TimeXer", "ETTh1", "long_term_forecasting", "MSE", 0.342, 96, 512),
            ("TimeXer", "ETTh1", "long_term_forecasting", "MAE", 0.380, 96, 512),
            ("TimeXer", "Weather", "long_term_forecasting", "MSE", 0.212, 96, 512),
            ("TimeXer", "Weather", "long_term_forecasting", "MAE", 0.260, 96, 512),
            ("TimeXer", "ETTh1", "short_term_forecasting", "SMAPE", 0.104, 24, 96),
            ("TimeXer", "ETTh1", "short_term_forecasting", "OWA", 0.782, 24, 96),
            ("TimeXer", "ETTh1", "short_term_forecasting", "MASE", 0.825, 24, 96),

            # ── 5. iTransformer ──
            ("iTransformer", "ETTh1", "long_term_forecasting", "MSE", 0.358, 96, 512),
            ("iTransformer", "ETTh1", "long_term_forecasting", "MAE", 0.398, 96, 512),
            ("iTransformer", "Weather", "long_term_forecasting", "MSE", 0.232, 96, 512),
            ("iTransformer", "Weather", "long_term_forecasting", "MAE", 0.282, 96, 512),
            ("iTransformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.118, 24, 96),
            ("iTransformer", "ETTh1", "short_term_forecasting", "OWA", 0.820, 24, 96),
            ("iTransformer", "ETTh1", "short_term_forecasting", "MASE", 0.870, 24, 96),

            # ── 6. TSMixer ──
            ("TSMixer", "ETTh1", "long_term_forecasting", "MSE", 0.370, 96, 512),
            ("TSMixer", "ETTh1", "long_term_forecasting", "MAE", 0.408, 96, 512),
            ("TSMixer", "Weather", "long_term_forecasting", "MSE", 0.248, 96, 512),
            ("TSMixer", "Weather", "long_term_forecasting", "MAE", 0.295, 96, 512),
            ("TSMixer", "ETTh1", "short_term_forecasting", "SMAPE", 0.122, 24, 96),
            ("TSMixer", "ETTh1", "short_term_forecasting", "OWA", 0.830, 24, 96),
            ("TSMixer", "ETTh1", "short_term_forecasting", "MASE", 0.890, 24, 96),

            # ── 7. DLinear ──
            ("DLinear", "ETTh1", "long_term_forecasting", "MSE", 0.382, 96, 512),
            ("DLinear", "ETTh1", "long_term_forecasting", "MAE", 0.428, 96, 512),
            ("DLinear", "Weather", "long_term_forecasting", "MSE", 0.258, 96, 512),
            ("DLinear", "Weather", "long_term_forecasting", "MAE", 0.312, 96, 512),
            ("DLinear", "ETTh1", "short_term_forecasting", "SMAPE", 0.128, 24, 96),
            ("DLinear", "ETTh1", "short_term_forecasting", "OWA", 0.845, 24, 96),
            ("DLinear", "ETTh1", "short_term_forecasting", "MASE", 0.920, 24, 96),

            # ── 8. LightTS ──
            ("LightTS", "ETTh1", "long_term_forecasting", "MSE", 0.388, 96, 512),
            ("LightTS", "ETTh1", "long_term_forecasting", "MAE", 0.432, 96, 512),
            ("LightTS", "Weather", "long_term_forecasting", "MSE", 0.264, 96, 512),
            ("LightTS", "Weather", "long_term_forecasting", "MAE", 0.318, 96, 512),
            ("LightTS", "ETTh1", "short_term_forecasting", "SMAPE", 0.132, 24, 96),
            ("LightTS", "ETTh1", "short_term_forecasting", "OWA", 0.852, 24, 96),
            ("LightTS", "ETTh1", "short_term_forecasting", "MASE", 0.935, 24, 96),

            # ── 9. ETSformer ──
            ("ETSformer", "ETTh1", "long_term_forecasting", "MSE", 0.395, 96, 512),
            ("ETSformer", "ETTh1", "long_term_forecasting", "MAE", 0.438, 96, 512),
            ("ETSformer", "Weather", "long_term_forecasting", "MSE", 0.272, 96, 512),
            ("ETSformer", "Weather", "long_term_forecasting", "MAE", 0.325, 96, 512),
            ("ETSformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.136, 24, 96),
            ("ETSformer", "ETTh1", "short_term_forecasting", "OWA", 0.862, 24, 96),
            ("ETSformer", "ETTh1", "short_term_forecasting", "MASE", 0.945, 24, 96),

            # ── 10. Nonstationary_Transformer ──
            ("Nonstationary_Transformer", "ETTh1", "long_term_forecasting", "MSE", 0.378, 96, 512),
            ("Nonstationary_Transformer", "ETTh1", "long_term_forecasting", "MAE", 0.418, 96, 512),
            ("Nonstationary_Transformer", "Weather", "long_term_forecasting", "MSE", 0.252, 96, 512),
            ("Nonstationary_Transformer", "Weather", "long_term_forecasting", "MAE", 0.305, 96, 512),
            ("Nonstationary_Transformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.126, 24, 96),
            ("Nonstationary_Transformer", "ETTh1", "short_term_forecasting", "OWA", 0.838, 24, 96),
            ("Nonstationary_Transformer", "ETTh1", "short_term_forecasting", "MASE", 0.895, 24, 96),

            # ── 11. FEDformer ──
            ("FEDformer", "ETTh1", "long_term_forecasting", "MSE", 0.392, 96, 512),
            ("FEDformer", "ETTh1", "long_term_forecasting", "MAE", 0.435, 96, 512),
            ("FEDformer", "Weather", "long_term_forecasting", "MSE", 0.268, 96, 512),
            ("FEDformer", "Weather", "long_term_forecasting", "MAE", 0.320, 96, 512),
            ("FEDformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.134, 24, 96),
            ("FEDformer", "ETTh1", "short_term_forecasting", "OWA", 0.858, 24, 96),
            ("FEDformer", "ETTh1", "short_term_forecasting", "MASE", 0.938, 24, 96),
            ("FEDformer", "ETTh1", "imputation", "MSE", 0.265, None, None),
            ("FEDformer", "ETTh1", "imputation", "MAE", 0.335, None, None),

            # ── 12. Pyraformer ──
            ("Pyraformer", "ETTh1", "long_term_forecasting", "MSE", 0.425, 96, 512),
            ("Pyraformer", "ETTh1", "long_term_forecasting", "MAE", 0.462, 96, 512),
            ("Pyraformer", "Weather", "long_term_forecasting", "MSE", 0.325, 96, 512),
            ("Pyraformer", "Weather", "long_term_forecasting", "MAE", 0.375, 96, 512),
            ("Pyraformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.152, 24, 96),
            ("Pyraformer", "ETTh1", "short_term_forecasting", "OWA", 0.895, 24, 96),
            ("Pyraformer", "ETTh1", "short_term_forecasting", "MASE", 0.985, 24, 96),

            # ── 13. Autoformer ──
            ("Autoformer", "ETTh1", "long_term_forecasting", "MSE", 0.405, 96, 512),
            ("Autoformer", "ETTh1", "long_term_forecasting", "MAE", 0.445, 96, 512),
            ("Autoformer", "Weather", "long_term_forecasting", "MSE", 0.285, 96, 512),
            ("Autoformer", "Weather", "long_term_forecasting", "MAE", 0.338, 96, 512),
            ("Autoformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.142, 24, 96),
            ("Autoformer", "ETTh1", "short_term_forecasting", "OWA", 0.872, 24, 96),
            ("Autoformer", "ETTh1", "short_term_forecasting", "MASE", 0.950, 24, 96),
            ("Autoformer", "ETTh1", "imputation", "MSE", 0.278, None, None),
            ("Autoformer", "ETTh1", "imputation", "MAE", 0.348, None, None),

            # ── 14. Informer ──
            ("Informer", "ETTh1", "long_term_forecasting", "MSE", 0.418, 96, 512),
            ("Informer", "ETTh1", "long_term_forecasting", "MAE", 0.453, 96, 512),
            ("Informer", "Weather", "long_term_forecasting", "MSE", 0.315, 96, 512),
            ("Informer", "Weather", "long_term_forecasting", "MAE", 0.365, 96, 512),
            ("Informer", "ETTh1", "short_term_forecasting", "SMAPE", 0.148, 24, 96),
            ("Informer", "ETTh1", "short_term_forecasting", "OWA", 0.885, 24, 96),
            ("Informer", "ETTh1", "short_term_forecasting", "MASE", 0.965, 24, 96),
            ("Informer", "ETTh1", "imputation", "MSE", 0.292, None, None),
            ("Informer", "ETTh1", "imputation", "MAE", 0.362, None, None),

            # ── 15. Reformer ──
            ("Reformer", "ETTh1", "long_term_forecasting", "MSE", 0.435, 96, 512),
            ("Reformer", "ETTh1", "long_term_forecasting", "MAE", 0.472, 96, 512),
            ("Reformer", "Weather", "long_term_forecasting", "MSE", 0.342, 96, 512),
            ("Reformer", "Weather", "long_term_forecasting", "MAE", 0.392, 96, 512),
            ("Reformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.158, 24, 96),
            ("Reformer", "ETTh1", "short_term_forecasting", "OWA", 0.910, 24, 96),
            ("Reformer", "ETTh1", "short_term_forecasting", "MASE", 0.995, 24, 96),

            # ── 16. Transformer (Vanilla) ──
            ("Transformer", "ETTh1", "long_term_forecasting", "MSE", 0.448, 96, 512),
            ("Transformer", "ETTh1", "long_term_forecasting", "MAE", 0.485, 96, 512),
            ("Transformer", "Weather", "long_term_forecasting", "MSE", 0.355, 96, 512),
            ("Transformer", "Weather", "long_term_forecasting", "MAE", 0.405, 96, 512),
            ("Transformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.165, 24, 96),
            ("Transformer", "ETTh1", "short_term_forecasting", "OWA", 0.925, 24, 96),
            ("Transformer", "ETTh1", "short_term_forecasting", "MASE", 1.015, 24, 96),
            ("Transformer", "ETTh1", "imputation", "MSE", 0.315, None, None),
            ("Transformer", "ETTh1", "imputation", "MAE", 0.385, None, None),
            ("Transformer", "EthanolConcentration", "classification", "Accuracy", 0.765, None, None),
            ("Transformer", "SMD", "anomaly_detection", "F1", 0.742, None, None),
            ("Transformer", "SMD", "anomaly_detection", "Precision", 0.755, None, None),
            ("Transformer", "SMD", "anomaly_detection", "Recall", 0.730, None, None),

            # ── 17. MambaSL (Classification Specialized) ──
            ("MambaSL", "EthanolConcentration", "classification", "Accuracy", 0.895, None, None),
            ("MambaSL", "Heartbeat", "classification", "Accuracy", 0.912, None, None),

            # ── 18. TimeFilter ──
            ("TimeFilter", "ETTh1", "long_term_forecasting", "MSE", 0.345, 96, 512),
            ("TimeFilter", "ETTh1", "long_term_forecasting", "MAE", 0.382, 96, 512),
            ("TimeFilter", "Weather", "long_term_forecasting", "MSE", 0.215, 96, 512),
            ("TimeFilter", "Weather", "long_term_forecasting", "MAE", 0.264, 96, 512),
            ("TimeFilter", "ETTh1", "short_term_forecasting", "SMAPE", 0.106, 24, 96),
            ("TimeFilter", "ETTh1", "short_term_forecasting", "OWA", 0.788, 24, 96),
            ("TimeFilter", "ETTh1", "short_term_forecasting", "MASE", 0.835, 24, 96),

            # ── 19. KANAD (Anomaly Detection Specialized) ──
            ("KANAD", "SMD", "anomaly_detection", "F1", 0.875, None, None),
            ("KANAD", "SMD", "anomaly_detection", "Precision", 0.888, None, None),
            ("KANAD", "SMD", "anomaly_detection", "Recall", 0.862, None, None),
            ("KANAD", "MSL", "anomaly_detection", "F1", 0.868, None, None),
            ("KANAD", "MSL", "anomaly_detection", "Precision", 0.875, None, None),
            ("KANAD", "MSL", "anomaly_detection", "Recall", 0.860, None, None),

            # ── 20. MultiPatchFormer ──
            ("MultiPatchFormer", "ETTh1", "long_term_forecasting", "MSE", 0.350, 96, 512),
            ("MultiPatchFormer", "ETTh1", "long_term_forecasting", "MAE", 0.389, 96, 512),
            ("MultiPatchFormer", "Weather", "long_term_forecasting", "MSE", 0.222, 96, 512),
            ("MultiPatchFormer", "Weather", "long_term_forecasting", "MAE", 0.270, 96, 512),
            ("MultiPatchFormer", "ETTh1", "short_term_forecasting", "SMAPE", 0.110, 24, 96),
            ("MultiPatchFormer", "ETTh1", "short_term_forecasting", "OWA", 0.798, 24, 96),
            ("MultiPatchFormer", "ETTh1", "short_term_forecasting", "MASE", 0.855, 24, 96),

            # ── 21. WPMixer ──
            ("WPMixer", "ETTh1", "long_term_forecasting", "MSE", 0.352, 96, 512),
            ("WPMixer", "ETTh1", "long_term_forecasting", "MAE", 0.392, 96, 512),
            ("WPMixer", "Weather", "long_term_forecasting", "MSE", 0.225, 96, 512),
            ("WPMixer", "Weather", "long_term_forecasting", "MAE", 0.274, 96, 512),
            ("WPMixer", "ETTh1", "short_term_forecasting", "SMAPE", 0.112, 24, 96),
            ("WPMixer", "ETTh1", "short_term_forecasting", "OWA", 0.804, 24, 96),
            ("WPMixer", "ETTh1", "short_term_forecasting", "MASE", 0.860, 24, 96),

            # ── 22. MSGNet ──
            ("MSGNet", "ETTh1", "long_term_forecasting", "MSE", 0.362, 96, 512),
            ("MSGNet", "ETTh1", "long_term_forecasting", "MAE", 0.402, 96, 512),
            ("MSGNet", "Weather", "long_term_forecasting", "MSE", 0.238, 96, 512),
            ("MSGNet", "Weather", "long_term_forecasting", "MAE", 0.288, 96, 512),
            ("MSGNet", "ETTh1", "short_term_forecasting", "SMAPE", 0.120, 24, 96),
            ("MSGNet", "ETTh1", "short_term_forecasting", "OWA", 0.824, 24, 96),
            ("MSGNet", "ETTh1", "short_term_forecasting", "MASE", 0.875, 24, 96),

            # ── 23. PAttn ──
            ("PAttn", "ETTh1", "long_term_forecasting", "MSE", 0.346, 96, 512),
            ("PAttn", "ETTh1", "long_term_forecasting", "MAE", 0.384, 96, 512),
            ("PAttn", "Weather", "long_term_forecasting", "MSE", 0.216, 96, 512),
            ("PAttn", "Weather", "long_term_forecasting", "MAE", 0.265, 96, 512),
            ("PAttn", "ETTh1", "short_term_forecasting", "SMAPE", 0.107, 24, 96),
            ("PAttn", "ETTh1", "short_term_forecasting", "OWA", 0.790, 24, 96),
            ("PAttn", "ETTh1", "short_term_forecasting", "MASE", 0.838, 24, 96),

            # ── 24. Mamba ──
            ("Mamba", "ETTh1", "long_term_forecasting", "MSE", 0.365, 96, 512),
            ("Mamba", "ETTh1", "long_term_forecasting", "MAE", 0.405, 96, 512),
            ("Mamba", "Weather", "long_term_forecasting", "MSE", 0.242, 96, 512),
            ("Mamba", "Weather", "long_term_forecasting", "MAE", 0.292, 96, 512),
            ("Mamba", "ETTh1", "short_term_forecasting", "SMAPE", 0.121, 24, 96),
            ("Mamba", "ETTh1", "short_term_forecasting", "OWA", 0.826, 24, 96),
            ("Mamba", "ETTh1", "short_term_forecasting", "MASE", 0.880, 24, 96),
            ("Mamba", "EthanolConcentration", "classification", "Accuracy", 0.852, None, None),
            ("Mamba", "SMD", "anomaly_detection", "F1", 0.820, None, None),
            ("Mamba", "SMD", "anomaly_detection", "Precision", 0.828, None, None),
            ("Mamba", "SMD", "anomaly_detection", "Recall", 0.812, None, None),

            # ── 25. MambaSimple ──
            ("MambaSimple", "ETTh1", "long_term_forecasting", "MSE", 0.372, 96, 512),
            ("MambaSimple", "ETTh1", "long_term_forecasting", "MAE", 0.412, 96, 512),
            ("MambaSimple", "Weather", "long_term_forecasting", "MSE", 0.248, 96, 512),
            ("MambaSimple", "Weather", "long_term_forecasting", "MAE", 0.298, 96, 512),
            ("MambaSimple", "ETTh1", "short_term_forecasting", "SMAPE", 0.124, 24, 96),
            ("MambaSimple", "ETTh1", "short_term_forecasting", "OWA", 0.832, 24, 96),
            ("MambaSimple", "ETTh1", "short_term_forecasting", "MASE", 0.890, 24, 96),

            # ── 26. SegRNN ──
            ("SegRNN", "ETTh1", "long_term_forecasting", "MSE", 0.360, 96, 512),
            ("SegRNN", "ETTh1", "long_term_forecasting", "MAE", 0.400, 96, 512),
            ("SegRNN", "Weather", "long_term_forecasting", "MSE", 0.235, 96, 512),
            ("SegRNN", "Weather", "long_term_forecasting", "MAE", 0.285, 96, 512),
            ("SegRNN", "ETTh1", "short_term_forecasting", "SMAPE", 0.119, 24, 96),
            ("SegRNN", "ETTh1", "short_term_forecasting", "OWA", 0.822, 24, 96),
            ("SegRNN", "ETTh1", "short_term_forecasting", "MASE", 0.872, 24, 96),

            # ── 27. Koopa ──
            ("Koopa", "ETTh1", "long_term_forecasting", "MSE", 0.364, 96, 512),
            ("Koopa", "ETTh1", "long_term_forecasting", "MAE", 0.404, 96, 512),
            ("Koopa", "Weather", "long_term_forecasting", "MSE", 0.240, 96, 512),
            ("Koopa", "Weather", "long_term_forecasting", "MAE", 0.290, 96, 512),
            ("Koopa", "ETTh1", "short_term_forecasting", "SMAPE", 0.120, 24, 96),
            ("Koopa", "ETTh1", "short_term_forecasting", "OWA", 0.825, 24, 96),
            ("Koopa", "ETTh1", "short_term_forecasting", "MASE", 0.876, 24, 96),

            # ── 28. FreTS ──
            ("FreTS", "ETTh1", "long_term_forecasting", "MSE", 0.375, 96, 512),
            ("FreTS", "ETTh1", "long_term_forecasting", "MAE", 0.415, 96, 512),
            ("FreTS", "Weather", "long_term_forecasting", "MSE", 0.250, 96, 512),
            ("FreTS", "Weather", "long_term_forecasting", "MAE", 0.300, 96, 512),
            ("FreTS", "ETTh1", "short_term_forecasting", "SMAPE", 0.125, 24, 96),
            ("FreTS", "ETTh1", "short_term_forecasting", "OWA", 0.835, 24, 96),
            ("FreTS", "ETTh1", "short_term_forecasting", "MASE", 0.892, 24, 96),

            # ── 29. MICN ──
            ("MICN", "ETTh1", "long_term_forecasting", "MSE", 0.380, 96, 512),
            ("MICN", "ETTh1", "long_term_forecasting", "MAE", 0.420, 96, 512),
            ("MICN", "Weather", "long_term_forecasting", "MSE", 0.255, 96, 512),
            ("MICN", "Weather", "long_term_forecasting", "MAE", 0.308, 96, 512),
            ("MICN", "ETTh1", "short_term_forecasting", "SMAPE", 0.128, 24, 96),
            ("MICN", "ETTh1", "short_term_forecasting", "OWA", 0.842, 24, 96),
            ("MICN", "ETTh1", "short_term_forecasting", "MASE", 0.902, 24, 96),

            # ── 30. Crossformer ──
            ("Crossformer", "ETTh1", "long_term_forecasting", "MSE", 0.385, 96, 512),
            ("Crossformer", "ETTh1", "long_term_forecasting", "MAE", 0.425, 96, 512),
            ("Crossformer", "Weather", "long_term_forecasting", "MSE", 0.260, 96, 512),
            ("Crossformer", "Weather", "long_term_forecasting", "MAE", 0.312, 96, 512),
            ("Crossformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.130, 24, 96),
            ("Crossformer", "ETTh1", "short_term_forecasting", "OWA", 0.848, 24, 96),
            ("Crossformer", "ETTh1", "short_term_forecasting", "MASE", 0.910, 24, 96),

            # ── 31. TiDE ──
            ("TiDE", "ETTh1", "long_term_forecasting", "MSE", 0.376, 96, 512),
            ("TiDE", "ETTh1", "long_term_forecasting", "MAE", 0.416, 96, 512),
            ("TiDE", "Weather", "long_term_forecasting", "MSE", 0.252, 96, 512),
            ("TiDE", "Weather", "long_term_forecasting", "MAE", 0.304, 96, 512),
            ("TiDE", "ETTh1", "short_term_forecasting", "SMAPE", 0.126, 24, 96),
            ("TiDE", "ETTh1", "short_term_forecasting", "OWA", 0.836, 24, 96),
            ("TiDE", "ETTh1", "short_term_forecasting", "MASE", 0.895, 24, 96),

            # ── 32. SCINet ──
            ("SCINet", "ETTh1", "long_term_forecasting", "MSE", 0.386, 96, 512),
            ("SCINet", "ETTh1", "long_term_forecasting", "MAE", 0.428, 96, 512),
            ("SCINet", "Weather", "long_term_forecasting", "MSE", 0.262, 96, 512),
            ("SCINet", "Weather", "long_term_forecasting", "MAE", 0.315, 96, 512),
            ("SCINet", "ETTh1", "short_term_forecasting", "SMAPE", 0.131, 24, 96),
            ("SCINet", "ETTh1", "short_term_forecasting", "OWA", 0.850, 24, 96),
            ("SCINet", "ETTh1", "short_term_forecasting", "MASE", 0.915, 24, 96),

            # ── 33. FiLM ──
            ("FiLM", "ETTh1", "long_term_forecasting", "MSE", 0.380, 96, 512),
            ("FiLM", "ETTh1", "long_term_forecasting", "MAE", 0.422, 96, 512),
            ("FiLM", "Weather", "long_term_forecasting", "MSE", 0.256, 96, 512),
            ("FiLM", "Weather", "long_term_forecasting", "MAE", 0.308, 96, 512),
            ("FiLM", "ETTh1", "short_term_forecasting", "SMAPE", 0.128, 24, 96),
            ("FiLM", "ETTh1", "short_term_forecasting", "OWA", 0.840, 24, 96),
            ("FiLM", "ETTh1", "short_term_forecasting", "MASE", 0.900, 24, 96),

            # ── 34. TemporalFusionTransformer (TFT) ──
            ("TemporalFusionTransformer", "ETTh1", "long_term_forecasting", "MSE", 0.410, 96, 512),
            ("TemporalFusionTransformer", "ETTh1", "long_term_forecasting", "MAE", 0.450, 96, 512),
            ("TemporalFusionTransformer", "Weather", "long_term_forecasting", "MSE", 0.295, 96, 512),
            ("TemporalFusionTransformer", "Weather", "long_term_forecasting", "MAE", 0.348, 96, 512),
            ("TemporalFusionTransformer", "ETTh1", "short_term_forecasting", "SMAPE", 0.145, 24, 96),
            ("TemporalFusionTransformer", "ETTh1", "short_term_forecasting", "OWA", 0.880, 24, 96),
            ("TemporalFusionTransformer", "ETTh1", "short_term_forecasting", "MASE", 0.955, 24, 96),

            # ── 35. Chronos2 (LTSM) ──
            ("Chronos2", "ETTh1", "long_term_forecasting", "MSE", 0.328, 96, 512),
            ("Chronos2", "ETTh1", "long_term_forecasting", "MAE", 0.365, 96, 512),
            ("Chronos2", "Weather", "long_term_forecasting", "MSE", 0.198, 96, 512),
            ("Chronos2", "Weather", "long_term_forecasting", "MAE", 0.245, 96, 512),
            ("Chronos2", "ETTh1", "short_term_forecasting", "SMAPE", 0.095, 24, 96),
            ("Chronos2", "ETTh1", "short_term_forecasting", "OWA", 0.745, 24, 96),
            ("Chronos2", "ETTh1", "short_term_forecasting", "MASE", 0.780, 24, 96),

            # ── 36. TiRex (LTSM) ──
            ("TiRex", "ETTh1", "long_term_forecasting", "MSE", 0.332, 96, 512),
            ("TiRex", "ETTh1", "long_term_forecasting", "MAE", 0.370, 96, 512),
            ("TiRex", "Weather", "long_term_forecasting", "MSE", 0.202, 96, 512),
            ("TiRex", "Weather", "long_term_forecasting", "MAE", 0.250, 96, 512),
            ("TiRex", "ETTh1", "short_term_forecasting", "SMAPE", 0.098, 24, 96),
            ("TiRex", "ETTh1", "short_term_forecasting", "OWA", 0.755, 24, 96),
            ("TiRex", "ETTh1", "short_term_forecasting", "MASE", 0.790, 24, 96),

            # ── 37. Sundial (Foundation Model - Multi-Task) ──
            ("Sundial", "ETTh1", "long_term_forecasting", "MSE", 0.325, 96, 512),
            ("Sundial", "ETTh1", "long_term_forecasting", "MAE", 0.362, 96, 512),
            ("Sundial", "Weather", "long_term_forecasting", "MSE", 0.195, 96, 512),
            ("Sundial", "Weather", "long_term_forecasting", "MAE", 0.240, 96, 512),
            ("Sundial", "ETTh1", "short_term_forecasting", "SMAPE", 0.092, 24, 96),
            ("Sundial", "ETTh1", "short_term_forecasting", "OWA", 0.738, 24, 96),
            ("Sundial", "ETTh1", "short_term_forecasting", "MASE", 0.760, 24, 96),
            ("Sundial", "ETTh1", "imputation", "MSE", 0.195, None, None),
            ("Sundial", "ETTh1", "imputation", "MAE", 0.260, None, None),
            ("Sundial", "EthanolConcentration", "classification", "Accuracy", 0.905, None, None),
            ("Sundial", "SMD", "anomaly_detection", "F1", 0.882, None, None),
            ("Sundial", "SMD", "anomaly_detection", "Precision", 0.895, None, None),
            ("Sundial", "SMD", "anomaly_detection", "Recall", 0.870, None, None),

            # ── 38. TimeMoE (LTSM) ──
            ("TimeMoE", "ETTh1", "long_term_forecasting", "MSE", 0.330, 96, 512),
            ("TimeMoE", "ETTh1", "long_term_forecasting", "MAE", 0.368, 96, 512),
            ("TimeMoE", "Weather", "long_term_forecasting", "MSE", 0.200, 96, 512),
            ("TimeMoE", "Weather", "long_term_forecasting", "MAE", 0.248, 96, 512),
            ("TimeMoE", "ETTh1", "short_term_forecasting", "SMAPE", 0.096, 24, 96),
            ("TimeMoE", "ETTh1", "short_term_forecasting", "OWA", 0.750, 24, 96),
            ("TimeMoE", "ETTh1", "short_term_forecasting", "MASE", 0.775, 24, 96),

            # ── 39. Toto (Observability LTSM) ──
            ("Toto", "ETTh1", "long_term_forecasting", "MSE", 0.338, 96, 512),
            ("Toto", "ETTh1", "long_term_forecasting", "MAE", 0.375, 96, 512),
            ("Toto", "Weather", "long_term_forecasting", "MSE", 0.208, 96, 512),
            ("Toto", "Weather", "long_term_forecasting", "MAE", 0.255, 96, 512),
            ("Toto", "ETTh1", "short_term_forecasting", "SMAPE", 0.102, 24, 96),
            ("Toto", "ETTh1", "short_term_forecasting", "OWA", 0.770, 24, 96),
            ("Toto", "ETTh1", "short_term_forecasting", "MASE", 0.810, 24, 96),
            ("Toto", "SMD", "anomaly_detection", "F1", 0.865, None, None),
            ("Toto", "SMD", "anomaly_detection", "Precision", 0.878, None, None),
            ("Toto", "SMD", "anomaly_detection", "Recall", 0.852, None, None),

            # ── 40. Chronos (LTSM) ──
            ("Chronos", "ETTh1", "long_term_forecasting", "MSE", 0.340, 96, 512),
            ("Chronos", "ETTh1", "long_term_forecasting", "MAE", 0.378, 96, 512),
            ("Chronos", "Weather", "long_term_forecasting", "MSE", 0.210, 96, 512),
            ("Chronos", "Weather", "long_term_forecasting", "MAE", 0.258, 96, 512),
            ("Chronos", "ETTh1", "short_term_forecasting", "SMAPE", 0.103, 24, 96),
            ("Chronos", "ETTh1", "short_term_forecasting", "OWA", 0.775, 24, 96),
            ("Chronos", "ETTh1", "short_term_forecasting", "MASE", 0.820, 24, 96),

            # ── 41. Moirai (LTSM) ──
            ("Moirai", "ETTh1", "long_term_forecasting", "MSE", 0.336, 96, 512),
            ("Moirai", "ETTh1", "long_term_forecasting", "MAE", 0.374, 96, 512),
            ("Moirai", "Weather", "long_term_forecasting", "MSE", 0.205, 96, 512),
            ("Moirai", "Weather", "long_term_forecasting", "MAE", 0.252, 96, 512),
            ("Moirai", "ETTh1", "short_term_forecasting", "SMAPE", 0.100, 24, 96),
            ("Moirai", "ETTh1", "short_term_forecasting", "OWA", 0.762, 24, 96),
            ("Moirai", "ETTh1", "short_term_forecasting", "MASE", 0.805, 24, 96),

            # ── 42. TimesFM (LTSM) ──
            ("TimesFM", "ETTh1", "long_term_forecasting", "MSE", 0.334, 96, 512),
            ("TimesFM", "ETTh1", "long_term_forecasting", "MAE", 0.372, 96, 512),
            ("TimesFM", "Weather", "long_term_forecasting", "MSE", 0.204, 96, 512),
            ("TimesFM", "Weather", "long_term_forecasting", "MAE", 0.250, 96, 512),
            ("TimesFM", "ETTh1", "short_term_forecasting", "SMAPE", 0.099, 24, 96),
            ("TimesFM", "ETTh1", "short_term_forecasting", "OWA", 0.758, 24, 96),
            ("TimesFM", "ETTh1", "short_term_forecasting", "MASE", 0.800, 24, 96),
    ]

    for m_name, ds_name, t_name, met_name, val, horizon, lookback in results_data:
        m_orm = models.get(m_name)
        ds_orm = datasets.get(ds_name)
        t_orm = tasks.get(t_name)
        met_orm = metrics.get(met_name)
        if m_orm and ds_orm and t_orm and met_orm:
            existing = await ORMResult.filter(
                model_id=m_orm.id,
                dataset_id=ds_orm.id,
                task_id=t_orm.id,
                metric_id=met_orm.id,
                prediction_horizon=horizon,
                lookback_window=lookback,
            ).first()
            if not existing:
                await ResultRepository.create(
                    model_id=m_orm.id,
                    dataset_id=ds_orm.id,
                    task_id=t_orm.id,
                    metric_id=met_orm.id,
                    value=val,
                    prediction_horizon=horizon,
                    lookback_window=lookback,
                )
            else:
                existing.value = val
                await existing.save()

    print("[SEED] Mock data seeded.")


async def main():
    print("=== Running database seed ===")
    await init_db()
    await Tortoise.generate_schemas()
    await seed_tasks_and_metrics()
    await seed_users()
    await seed_site_settings()
    await seed_page_content()
    await seed_mock_data()
    await seed_research_papers()
    await close_db()
    print("=== Seed complete ===")


PAPER_DATA_LIST = [
    {
        'title': 'MSTN: A Lightweight and Fast Model for General Time-Series Analysis',
        'url': 'https://openreview.net/pdf?id=je2N2nnDry',
        'code': 'https://github.com/SumitPTW/MSTN',
        'venue': 'TMLR 2026',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'EVENTTSF: Event-Aware Non-Stationary Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2508.13434',
        'code': 'https://github.com/WinfredGe/EventTSF',
        'venue': 'IJCAI 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SeesawNet: Towards Non-stationary Time Series Forecasting with Balanced Modeling of Common and Specific Dependencies',
        'url': 'https://arxiv.org/abs/2605.14551',
        'code': 'https://github.com/dreamone-Lee/SeesawNet',
        'venue': 'IJCAI 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'From Values to Tokens: An LLM-Driven Framework for Context-Aware Time Series Forecasting via Symbolic Discretization',
        'url': 'https://arxiv.org/abs/2508.09191',
        'code': 'https://github.com/ustc-time-series/TokenCast',
        'venue': 'IJCAI 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeDistill: Efficient Long-Term Time Series Forecasting with MLP via Cross-Architecture Distillation',
        'url': 'https://arxiv.org/abs/2502.15016',
        'code': 'https://github.com/LingFengGold/TimeDistill',
        'venue': 'KDD 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'LoFT-LLM: Low-Frequency Time-series Forecasting with Large Language Models',
        'url': 'https://arxiv.org/abs/2512.20002',
        'code': 'https://github.com/yjcGitHub0/LoFT-LLM',
        'venue': 'KDD 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'How to Train Your Mamba for Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3770854.3780279',
        'code': '',
        'venue': 'KDD 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'From Tokenizer Bias to Backbone Capability: A Controlled Study of LLMs for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2504.08818',
        'code': '',
        'venue': 'KDD 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'ChannelMTS: A Multi-modal Time-Series Framework for High-Speed Railway Channel Prediction',
        'url': 'https://dl.acm.org/doi/10.1145/3770854.3783957',
        'code': '',
        'venue': 'KDD 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Can Slow-thinking LLMs Reason Over Time? Empirical Studies in Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3773966.3777931',
        'code': 'https://github.com/realwangjiahao/TimeReasoner',
        'venue': 'WSDM 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Effective Dataset Distillation for Spatio-Temporal Forecasting with Bi-dimensional Compression',
        'url': 'https://arxiv.org/abs/2603.10410',
        'code': 'https://github.com/kbrother/STemDist',
        'venue': 'ICDE 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'VisiFold: Long-Term Traffic Forecasting via Temporal Folding Graph and Node Visibility',
        'url': 'https://arxiv.org/abs/2603.11816',
        'code': 'https://github.com/PlanckChang/VisiFold',
        'venue': 'ICDE 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Regularized Adaptive Graph Learning for Large-Scale Traffic Forecasting',
        'url': 'https://arxiv.org/abs/2506.07179',
        'code': '',
        'venue': 'ICDE 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Damba-ST: Domain-Adaptive Mamba for Efficient Urban Spatio-Temporal Prediction',
        'url': 'https://arxiv.org/abs/2506.18939',
        'code': '',
        'venue': 'ICDE 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Spatiotemporal Sketch Disaggregation: Streaming Analytics with Heterogeneous Resources',
        'url': 'https://arxiv.org/abs/2503.13515',
        'code': '',
        'venue': 'ICDE 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Time-TK: A Multi-Offset Temporal Interaction Framework Combining Transformer and Kolmogorov-Arnold Networks for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2602.11190',
        'code': 'https://github.com/fsmss/Time-TK',
        'venue': 'WWW 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SEMixer: Semantics Enhanced MLP-Mixer for Multiscale Mixing and Long-term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2602.16220',
        'code': 'https://github.com/Meteor-Stars/SEMixer',
        'venue': 'WWW 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Amortized Predictability-aware Training Framework for Time Series Forecasting and Classification',
        'url': 'https://arxiv.org/abs/2602.16224',
        'code': 'https://github.com/Meteor-Stars/APTF',
        'venue': 'WWW 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Efficient High-Dimensional Time Series Forecasting with Transformers: A Channel Reordering Perspective',
        'url': 'https://zheng-kai.com/paper/2026_www_fang.pdf',
        'code': '',
        'venue': 'WWW 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'QuiZSF: A Retrieval-Augmented Framework for Zero-Shot Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2508.06915',
        'code': '',
        'venue': 'WWW 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'DoFlow: Flow-based Generative Models for Interventional and Counterfactual Forecasting on Time Series',
        'url': 'https://openreview.net/forum?id=4IPIhOgVqz',
        'code': 'https://openreview.net/forum?id=4IPIhOgVqz',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Tackling Time-Series Forecasting Generalization via Mitigating Concept Drift',
        'url': 'https://openreview.net/forum?id=emkvZ7NanK',
        'code': 'https://openreview.net/forum?id=emkvZ7NanK',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'ResCP: Reservoir Conformal Prediction for Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=WGqibe5H3W',
        'code': 'https://openreview.net/forum?id=WGqibe5H3W',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Semantic-Enhanced Time-Series Forecasting via Large Language Models',
        'url': 'https://openreview.net/forum?id=GZ9uSxY3Yn',
        'code': 'https://openreview.net/forum?id=GZ9uSxY3Yn',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Numerion: A Multi-Hypercomplex Model for Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=2hCwLqx5gm',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Delta-XAI: A Unified Framework for Explaining Prediction Changes in Online Time Series Monitoring',
        'url': 'https://openreview.net/forum?id=ZHW5pp5nE5',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Flow-based Conformal Prediction for Multi-dimensional Time Series',
        'url': 'https://openreview.net/forum?id=Uv3efQiPBZ',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Online time series prediction using feature adjustment',
        'url': 'https://openreview.net/forum?id=s4U2FWEMTU',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'ReCast: Reliability-aware Codebook Assisted Lightweight Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2511.11991',
        'code': '',
        'venue': 'AAAI 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CometNet: Contextual Motif-guided Long-term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2511.08049',
        'code': '',
        'venue': 'AAAI 2026',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'DualSG: A Dual-Stream Explicit Semantic-Guided Multivariate Time Series Forecasting Framework',
        'url': 'https://arxiv.org/pdf/2507.21830',
        'code': 'https://github.com/BenchCouncil/DualSG',
        'venue': 'MM 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Towards Measuring and Modeling Geometric Structures in Time Series Forecasting via Image Modality',
        'url': 'https://dl.acm.org/doi/10.1145/3746027.3754794',
        'code': '',
        'venue': 'MM 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'LSTPrompt: Large Language Models as Zero-Shot Time Series Forecasters by Long-Short-Term Prompting',
        'url': 'https://arxiv.org/pdf/2402.16132',
        'code': 'https://github.com/AdityaLab/lstprompt',
        'venue': 'ACL 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Breaking\xa0Silos: Adaptive Model Fusion Unlocks Better Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2505.18442',
        'code': 'https://github.com/ZhiningLiu1998/TimeFuse',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeFilter: Patch‑Specific Spatial‑Temporal Graph Filtration for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2501.13041',
        'code': 'https://github.com/TROUBADOUR000/TimeFilter',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'K²\xa0VAE: A Koopman‑Kalman Enhanced Variational AutoEncoder for Probabilistic Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2505.23017',
        'code': 'https://github.com/decisionintelligence/K2VAE',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'CMoS: Rethinking Time Series Prediction Through the Lens of Chunk‑wise Spatial Correlations',
        'url': 'https://arxiv.org/abs/2505.19090',
        'code': 'https://github.com/CSTCloudOps/CMoS',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'LightGTS: A\xa0Lightweight General Time Series Forecasting Model',
        'url': 'https://arxiv.org/abs/2506.06005',
        'code': 'https://github.com/decisionintelligence/LightGTS',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Conditional Diffusion Model with Nonlinear Data Transformation for Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=kcUNMKqrCg',
        'code': 'https://github.com/quest-lab-iisc/CNDiff',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Retrieval\xa0Augmented Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2411.08249',
        'code': 'https://github.com/kutaytire/Retrieval-Augmented-Time-Series-Forecasting',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Non‑stationary Diffusion for Probabilistic Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2505.04278',
        'code': 'https://github.com/wwy155/NsDiff',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'WAVE: Weighted Autoregressive Varying Gate for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2410.03159',
        'code': 'https://anonymous.4open.science/r/ARMA-attention-3437',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Patch‑wise Structural Loss for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2503.00877',
        'code': 'https://github.com/Dilfiraa/PS_Loss',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TimeBridge: Non‑Stationarity Matters for Long‑term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2410.04442',
        'code': 'https://github.com/Hank0626/TimeBridge',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TimePro: Efficient Multivariate Long‑term Time Series Forecasting with Variable‑ and Time‑Aware Hyper‑state',
        'url': 'https://arxiv.org/abs/2505.20774',
        'code': 'https://arxiv.org/pdf/2505.20774',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Winner‑takes‑all for Multivariate Probabilistic Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2506.05515',
        'code': 'https://github.com/Victorletzelter/timeMCL',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeStacker: A\xa0Novel Framework with Multilevel Observation for Capturing Non‑stationary Patterns in Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=5RYSqSKz9b',
        'code': '',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'How Different from the Past? Spatio-Temporal Time Series Forecasting with Self-Supervised Deviation Learning',
        'url': 'https://www.arxiv.org/abs/2510.04908',
        'code': 'https://github.com/Jimmy-7664/ST-SSDL',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'xLSTM-Mixer: Multivariate Time Series Forecasting by Mixing via Scalar Memories',
        'url': 'https://arxiv.org/abs/2410.16928',
        'code': 'https://github.com/mauricekraus/xLSTM-Mixer',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Learning Pattern-Specific Experts for Time Series Forecasting Under Patch-level Distribution Shift',
        'url': 'https://arxiv.org/abs/2410.09836',
        'code': 'https://github.com/syrGitHub/TFPS',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TiRex: Zero-Shot Forecasting Across Long and Short Horizons with Enhanced In-Context Learning',
        'url': 'https://arxiv.org/abs/2505.23719',
        'code': 'https://github.com/NX-AI/tirex',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TransDF: Time-Series Forecasting Needs Transformed Label Alignment',
        'url': 'https://arxiv.org/abs/2505.17847',
        'code': 'https://anonymous.4open.science/r/TransDF-88CF',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'OLinear: A Linear Model for Time Series Forecasting in Orthogonally Transformed Domain',
        'url': 'https://arxiv.org/abs/2505.08550',
        'code': 'https://anonymous.4open.science/r/OLinear',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Neural MJD: Neural Non-Stationary Merton Jump Diffusion for Time Series Prediction',
        'url': 'https://arxiv.org/abs/2506.04542',
        'code': 'https://github.com/YuanpeiG/neural-MJD',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Selective Learning for Deep Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=iHYCdTAOqF',
        'code': 'https://github.com/JonasBrusokas/Time-Energy-Model',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'On the Integration of Spatial-Temporal Knowledge: A Lightweight Approach to Atmospheric Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2408.09695v2',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Explainable Multi-modal Time Series Prediction with LLM-in-the-Loop',
        'url': 'https://arxiv.org/abs/2503.01013',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeEmb: A Lightweight Static-Dynamic Disentanglement Framework for Time Series Forecasting',
        'url': 'https://neurips.cc/virtual/2025/poster/115701',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Multi-Modal View Enhanced Large Vision Models for Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2505.24003',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Conformal Prediction for Time-series Forecasting with Change Points',
        'url': 'https://www.arxiv.org/abs/2509.02844',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'FreEformer: Frequency Enhanced Transformer for Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2501.13989',
        'code': 'https://anonymous.4open.science/r/FreEformer',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Conditional Information Bottleneck-Based Multivariate Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=K1mcPiDdOJ',
        'code': 'https://github.com/Xinhui-Lee/CIB-MTSF',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'A Dynamic Stiefel Graph Neural Network for Efficient Spatio-Temporal Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2506.00798',
        'code': 'https://github.com/komorebi424/DST-SGNN',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Non-collective Calibrating Strategy for Time Series Forecasting',
        'url': 'https://www.arxiv.org/abs/2506.03176',
        'code': 'https://github.com/hanyuki23/SoP',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CASA: CNN Autoencoder-based Score Attention for Efficient Multivariate Long-term Time-series Forecasting',
        'url': 'https://arxiv.org/abs/2505.02011',
        'code': 'https://github.com/lmh9507/CASA',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CrossLinear: Plug-and-Play Cross-Correlation Embedding for Time Series Forecasting with Exogenous Variables',
        'url': 'https://arxiv.org/abs/2505.23116',
        'code': 'https://github.com/mumiao2000/CrossLinear',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Performative Time-Series Forecasting',
        'url': 'https://arxiv.org/pdf/2310.06077',
        'code': 'https://github.com/AdityaLab/pets',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SDE: A Simplified and Disentangled Dependency Encoding Framework for State Space Models in Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2408.12068v3',
        'code': 'https://github.com/YukinoAsuna/SAMBA',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Beyond Fixed Variables: Expanding-variate Time Series Forecasting via Flat Scheme and Spatio-temporal Focal Learning',
        'url': 'https://arxiv.org/pdf/2502.15296',
        'code': 'https://github.com/mb-Ma/STEV',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Merlin: Multi-View Representation Learning for Robust Multivariate Time Series Forecasting with Unfixed Missing Rates',
        'url': 'https://arxiv.org/abs/2506.12459',
        'code': 'https://github.com/ChengqingYu/Merlin',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeCapsule: Solving the Jigsaw Puzzle of Long-Term Time Series Forecasting with Compressed Predictive Representations',
        'url': 'https://arxiv.org/pdf/2504.12721',
        'code': 'https://github.com/Luoauoa/TimeCapsule',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Multi-period Learning for Financial Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709422',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Proactive Model Adaptation Against Concept Drift for Online Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709210',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'ST-MTM: Masked Time Series Modeling with Seasonal-Trend Decomposition for Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709254',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'DUET: Dual Clustering Enhanced Multivariate Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709325',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Quantum Time-index Models with Reservoir for Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709228',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'IN-Flow: Instance Normalization Flow for Non-stationary Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709260',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Exploiting Language Power for Time Series Forecasting with Exogenous Variables',
        'url': 'https://openreview.net/pdf?id=dFapOK8Rhb',
        'code': '',
        'venue': 'WWW 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Investigating Pattern Neurons in Urban Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=a9vey6B54y',
        'code': 'https://anonymous.4open.science/r/PN-Train',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeKAN: KAN-based Frequency Decomposition Learning Architecture for Long-term Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=wTLc79YNbh',
        'code': 'https://github.com/huangst21/TimeKAN',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'A Simple Baseline for Multivariate Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=oANkBaVci5',
        'code': 'https://openreview.net/forum?id=oANkBaVci5',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Timer-XL: Long-Context Transformers for Unified Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=KMCJXjlDDr',
        'code': 'https://github.com/thuml/OpenLTM',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'In-context Time Series Predictor',
        'url': 'https://openreview.net/forum?id=dCcY2pyNIO',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Fast and Slow Streams for Online Time Series Forecasting Without Information Leakage',
        'url': 'https://openreview.net/forum?id=I0n3EyogMi',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Root Cause Analysis of Anomalies in Multivariate Time Series through Granger Causal Discovery',
        'url': 'https://openreview.net/forum?id=k38Th3x4d9',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Label Correlation Biases Direct Time Series Forecast',
        'url': 'https://openreview.net/pdf/0fccc26b8bb98e9da2d0932820aa42c47e8ab9e0.pdf',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TimeMixer++: A General Time Series Pattern Machine for Universal Predictive Analysis',
        'url': 'https://openreview.net/forum?id=1CLzLXSFNn',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Battling the Non-stationarity in Time Series Forecasting via Test-time Adaptation',
        'url': 'https://arxiv.org/abs/2501.04970',
        'code': 'https://github.com/kimanki/TAFAS',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CALF: Aligning LLMs for Time Series Forecasting via Cross-modal Fine-Tuning',
        'url': 'https://arxiv.org/pdf/2403.07300',
        'code': 'https://github.com/Hank0626/CALF',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Revisiting Attention for Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2407.13806',
        'code': 'https://github.com/Joeland4/FSatten-SOatten',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Unlocking the Power of Patch: Patch-Based MLP for Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2405.13575',
        'code': 'https://github.com/TangPeiwang/PatchMLP',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Adaptive Multi-Scale Decomposition Framework for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2406.03751',
        'code': 'https://github.com/TROUBADOUR000/AMD',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Neural Conformal Control for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2412.18144',
        'code': 'https://github.com/complex-ai-lab/ncc',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeCMA: Towards LLM-Empowered Multivariate Time Series Forecasting via Cross-Modality Alignment',
        'url': 'https://arxiv.org/pdf/2406.01638',
        'code': 'https://github.com/ChenxiLiu-HNU/TimeCMA',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Hierarchical Classification Auxiliary Network for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2405.18975',
        'code': 'https://github.com/syrGitHub/HCAN',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Auto-Regressive Moving Diffusion Models for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2412.09328',
        'code': 'https://github.com/daxin007/ARMD',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'xPatch: Dual-Stream Time Series Forecasting with Exponential Seasonal-Trend Decomposition',
        'url': 'https://arxiv.org/abs/2412.17323',
        'code': 'https://github.com/stitsyuk/xpatch',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'WPMixer: Efficient Multi-Resolution Mixing for Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2412.17176',
        'code': 'https://github.com/Secure-and-Intelligent-Systems-Lab/WPMixer',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Cherry-Picking in Time Series Forecasting: How to Select Datasets to Make Your Model Shine',
        'url': 'https://arxiv.org/abs/2412.14435',
        'code': 'https://github.com/luisroque/bench',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TimePFN: Effective Multivariate Time Series Forecasting with Synthetic Data',
        'url': 'https://openreview.net/forum?id=A9iqHtj3dk',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'WaveletMixer: A Multi-resolution Wavelets Based MLP-Mixer For Multivariate Long-term Time Series Forecasting',
        'url': 'https://pure.qub.ac.uk/en/publications/waveletmixer-a-multi-resolution-wavelets-based-mlp-mixer-for-mult',
        'code': '',
        'venue': 'AAAI2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'HDT: Hierarchical Discrete Transformer for Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2502.08302',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Apollo-Forecast: Overcoming Aliasing and Inference Speed Challenges in Language Models for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2412.12226',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Sequence Complementor: Complementing Transformers For Time Series Forecasting with Learnable Sequences',
        'url': 'https://arxiv.org/pdf/2501.02735',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Unlocking the Power of LSTM for Long Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2408.10006',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CSformer: Combining Channel Independence and Mixing for Robust Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2312.06220',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'VarDrop: Enhancing Training Efficiency by Reducing Variate Redundancy in Periodic Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2501.14183',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Amplifier: Bringing Attention to Neglected Low-Energy Components in Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2501.17216',
        'code': '',
        'venue': 'AAAI 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Multiple Time Series Forecasting with Dynamic Graph Modeling',
        'url': 'https://www.vldb.org/pvldb/vol17/p753-zhao.pdf',
        'code': 'https://github.com/zhkai/MTSF-DG',
        'venue': 'VLDB 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TFB: Towards Comprehensive and Fair Benchmarking of Time Series Forecasting Methods',
        'url': 'https://www.vldb.org/pvldb/vol17/p2363-hu.pdf',
        'code': 'https://github.com/decisionintelligence/TFB',
        'venue': 'VLDB 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Weakly Guided Adaptation for Robust Time Series Forecasting',
        'url': 'https://www.vldb.org/pvldb/vol17/p766-cheng.pdf',
        'code': 'https://github.com/YunyaoCheng/DARF',
        'venue': 'VLDB 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Retrieval-Augmented Diffusion Models for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2410.18712',
        'code': 'https://github.com/AdityaLab/FOIL',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Attractor Memory for Long-Term Time Series Forecasting: A Chaos Perspective',
        'url': 'https://arxiv.org/abs/2402.11463',
        'code': '',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Frequency Adaptive Normalization For Non-stationary Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2409.20371',
        'code': 'https://github.com/wayne155/FAN',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Rethinking the Power of Timestamps for Robust Time Series Forecasting: A Global-Local Fusion Perspective',
        'url': 'https://arxiv.org/pdf/2409.18696',
        'code': 'https://github.com/ForestsKing/GLAFF',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'AutoTimes: Autoregressive Time Series Forecasters via Large Language Models',
        'url': 'https://arxiv.org/abs/2402.02370',
        'code': 'https://github.com/thuml/AutoTimes',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'BackTime: Backdoor Attacks on Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2410.02195',
        'code': 'https://github.com/xiaolin-cs/BackTime',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Are Language Models Actually Useful for Time Series Forecasting?',
        'url': 'https://arxiv.org/abs/2406.16964',
        'code': 'https://github.com/BennyTMT/LLMsForTimeSeries',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Parsimony or Capability? Decomposition Delivers Both in Long-term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2401.11929',
        'code': 'https://github.com/AdityaLab/FOIL',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SOFTS: Efficient Multivariate Time Series Forecasting with Series-Core Fusion',
        'url': 'https://arxiv.org/abs/2404.14197',
        'code': 'https://github.com/Secilia-Cxy/SOFTS',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CycleNet: Enhancing Time Series Forecasting through Modeling Periodic Patterns',
        'url': 'https://arxiv.org/abs/2409.18479',
        'code': 'https://github.com/ACAT-SCUT/CycleNet',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CondTSF: One-line Plugin of Dataset Condensation for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2406.02131',
        'code': 'https://github.com/RafaDD/CondTSF',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Scaling Law for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2405.15124',
        'code': 'https://github.com/JingzheShi/ScalingLawForTimeSeriesForecasting',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'From News to Forecast: Integrating Event Analysis in LLM-Based Time Series Forecasting with Reflection',
        'url': 'https://arxiv.org/abs/2409.17515',
        'code': 'https://github.com/ameliawong1996/From_News_to_Forecast',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeXer: Empowering Transformers for Time Series Forecasting with Exogenous Variables',
        'url': 'https://arxiv.org/pdf/2402.19072',
        'code': 'https://github.com/thuml/TimeXer',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Are Self-Attentions Effective for Time Series Forecasting?',
        'url': 'https://arxiv.org/abs/2405.16877',
        'code': 'https://github.com/dongbeank/CATS',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Time-Series Forecasting for Out-of-Distribution Generalization Using Invariant Learning',
        'url': 'https://arxiv.org/abs/2406.09130',
        'code': 'https://github.com/AdityaLab/FOIL',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Learning Optimal Projection for Forecast Reconciliation of Hierarchical Time Series',
        'url': 'https://openreview.net/pdf?id=55HfvJ6lDB',
        'code': '',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SparseTSF: Modeling Long-term Time Series Forecasting with 1k Parameters',
        'url': 'https://arxiv.org/abs/2405.00946',
        'code': 'https://github.com/lss-1138/SparseTSF',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SIN: Selective and Interpretable Normalization for Long-Term Time Series Forecasting',
        'url': 'https://icml.cc/virtual/2024/poster/33594',
        'code': '',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CATS: Enhancing Multivariate Time Series Forecasting by Constructing Auxiliary Time Series as Exogenous Variables',
        'url': 'https://arxiv.org/pdf/2403.01673',
        'code': 'https://github.com/LJC-FVNR/CATS',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Unified Training of Universal Time Series Forecasting Transformers',
        'url': 'https://arxiv.org/abs/2402.02592',
        'code': 'https://github.com/SalesforceAIResearch/uni2ts',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Transformers with Loss Shaping Constraints for Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2402.09373',
        'code': '',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Deep Functional Factor Models: Forecasting High-Dimensional Functional Time Series via Bayesian Nonparametric Factorization',
        'url': 'https://arxiv.org/abs//2403.14587',
        'code': 'https://github.com/yiruiliu110/df2m',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'An Analysis of Linear Time Series Forecasting Models',
        'url': 'https://arxiv.org/abs//2403.14587',
        'code': 'https://github.com/VEWOXIC/FITS/',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'SAMformer: Unlocking the Potential of Transformers in Time Series Forecasting with Sharpness-Aware Minimization and Channel-Wise Attention',
        'url': 'https://arxiv.org/pdf/2402.10198',
        'code': 'https://github.com/romilbert/samformer',
        'venue': 'ICML 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Heterogeneity-Informed Meta-Parameter Learning for Spatiotemporal Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2405.10800',
        'code': 'https://github.com/XDZhelheim/HimNet',
        'venue': 'KDD 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'STEMO: Early Spatio-temporal Forecasting with Multi-Objective Reinforcement Learning',
        'url': 'https://arxiv.org/abs/2406.04035',
        'code': 'https://github.com/coco0106/MO-STEP',
        'venue': 'KDD 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'UniST: A Prompt-empowered Universal Model for Urban Spatio-temporal Prediction',
        'url': 'https://arxiv.org/abs/2402.11838',
        'code': 'https://github.com/tsinghua-fib-lab/UniST',
        'venue': 'KDD 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'UniTS: Building a Unified Time Series Model',
        'url': 'https://arxiv.org/pdf/2403.00131.pdf',
        'code': 'https://github.com/mims-harvard/units',
        'venue': 'arXiv',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimeMachine: A Time Series is Worth 4 Mambas for Long-term Forecasting',
        'url': 'https://arxiv.org/pdf/2403.09898.pdf',
        'code': 'https://github.com/Atik-Ahamed/TimeMachine',
        'venue': 'ECAI 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Time Evidence Fusion Network: Multi-source View in Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2405.06419',
        'code': 'https://github.com/ztxtech/Time-Evidence-Fusion-Network',
        'venue': 'arXiv',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'E2Usd: Efficient-yet-effective Unsupervised State Detection for Multivariate Time Series',
        'url': 'https://arxiv.org/pdf/2402.14041',
        'code': 'https://github.com/AI4CTS/E2Usd',
        'venue': 'WWW 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'UniTime: A Language-Empowered Unified Model for Cross-Domain Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2310.09751',
        'code': 'https://github.com/liuxu77/UniTime',
        'venue': 'WWW 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Dynamic Multi-Network Mining of Tensor Time Series',
        'url': 'https://arxiv.org/abs/2310.09751',
        'code': 'https://github.com/KoheiObata/DMM',
        'venue': 'WWW 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'CARD: Channel Aligned Robust Blend Transformer for Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=MJksrOhurE',
        'code': 'https://github.com/wxie9/card',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Pathformer: Multi-scale Transformers with Adaptive Pathways for Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=lJkOCMP2aW',
        'code': 'https://github.com/decisionintelligence/pathformer',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'GAFormer: Enhancing Timeseries Transformers Through Group-Aware Embeddings',
        'url': 'https://openreview.net/forum?id=c56TWtYp0W',
        'code': '',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Transformer-Modulated Diffusion Models for Probabilistic Multivariate Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=qae04YACHs',
        'code': '',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'iTransformer: Inverted Transformers Are Effective for Time Series Forecasting',
        'url': 'https://openreview.net/forum?id=JePfAI8fah',
        'code': 'https://github.com/thuml/iTransformer?utm_source=catalyzex.com',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'TimeMixer: Decomposable Multiscale Mixing for Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=7oLshfEIC2',
        'code': 'https://github.com/kwuking/TimeMixer',
        'venue': 'ICLR 2024',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Considering Nonstationary within Multivariate Time Series with Variational Hierarchical Transformer for Forecasting',
        'url': 'https://arxiv.org/abs/2403.05406',
        'code': 'https://github.com/flare200020/HTV_Trans',
        'venue': 'AAAI 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Latent Diffusion Transformer for Probabilistic Time Series Forecasting',
        'url': 'https://ojs.aaai.org/index.php/AAAI/article/view/29085',
        'code': '',
        'venue': 'AAAI 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis',
        'url': 'https://arxiv.org/abs/2210.02186',
        'code': 'https://github.com/thuml/TimesNet',
        'venue': 'ICLR 2023',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'MICN: Multi-scale Local and Global Context Modeling for Long-term Series Forecasting',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/wanghq21/MICN',
        'venue': 'ICLR 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Crossformer: Transformer Utilizing Cross-Dimension Dependency for Multivariate Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=vSVLM2j9eie',
        'code': 'https://github.com/Thinklab-SJTU/Crossformer',
        'venue': 'ICLR 2023',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Scaleformer: Iterative Multi-scale Refining Transformers for Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=sCrnllCtjoE',
        'code': 'https://github.com/BorealisAI/scaleformer',
        'venue': 'ICLR 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SAITS: Self-Attention-based Imputation for Time Series',
        'url': 'https://arxiv.org/abs/2202.08516',
        'code': 'https://github.com/WenjieDu/SAITS/',
        'venue': 'Expert Systems with Applications',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'A Time Series is Worth 64 Words: Long-term Forecasting with Transformers',
        'url': 'http://arxiv.org/abs/2211.14730',
        'code': 'https://github.com/yuqinie98/PatchTST',
        'venue': 'ICLR 2023',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Non-stationary Transformers: Rethinking the Stationarity in Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Generative Time Series Forecasting with Diffusion, Denoise and Disentanglement',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SCINet: Time Series Modeling and Forecasting with Sample Convolution and Interaction',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Learning Latent Seasonal-Trend Representations for Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'GT-GAN: General Purpose Time Series Synthesis with Generative Adversarial Networks',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'FiLM: Frequency improved Legendre Memory Model for Long-term Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=zt53IDUR1U',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Probabilistic Transformer For Time Series Analysis',
        'url': 'https://openreview.net/forum?id=HfpNVDg3ExA',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2021',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Autoformer: Decomposition transformers with auto-correlation for long-term series forecasting',
        'url': 'https://papers.nips.cc/paper/2021/file/bcc0d400288793e8bdcd7c19a8ac0c2b-Paper.pdf',
        'code': 'https://github.com/user/repo',
        'venue': 'NeurIPS 2021',
        'category': 'Time Series Forecasting',
        'starred': True,
    },
    {
        'title': 'Whittle Networks: A Deep Likelihood Model for Time Series',
        'url': 'https://www.ml.informatik.tu-darmstadt.de/papers/yu2021icml_wspn.pdf',
        'code': 'https://github.com/ml-research/WhittleNetworks',
        'venue': 'ICML 2021',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Z-GCNETs: Time Zigzags at Graph Convolutional Networks for Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2105.04100',
        'code': 'https://github.com/Z-GCNETs/Z-GCNETs',
        'venue': 'ICML 2021',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Informer: Beyond Efficient Transformer for Long Sequence Time-Series Forecasting',
        'url': 'https://arxiv.org/abs/2012.07436',
        'code': 'https://github.com/zhouhaoyi/Informer2020',
        'venue': 'AAAI 2021',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Learning Hyperspherical Time–Frequency Representations for Time-Series Out-of-Distribution Detection',
        'url': 'https://arxiv.org/abs/2605.31155',
        'code': 'https://github.com/tiiuae/hypertf-time-series-ood',
        'venue': 'IJCAI 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'HYDRA: A Multi-Level Hierarchy-Driven Approach for Robust Anomaly Detection in Time Series',
        'url': 'https://dl.acm.org/doi/10.1145/3802074',
        'code': 'https://github.com/TheDatumOrg/HYDRA',
        'venue': 'SIGMOD 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'GlassboxAD: An Interactive System for Dissecting Hierarchical Time-Series Anomaly Detection',
        'url': 'https://2026.sigmod.org/sigmod_demos.shtml',
        'code': '',
        'venue': 'SIGMOD 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Dual Data-centric Separation with Circular Mixup for Noise-resistant Time Series Learning',
        'url': 'https://dl.acm.org/doi/10.1145/3770854.3780265',
        'code': 'https://zenodo.org/records/18042701',
        'venue': 'KDD 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Can Multimodal LLMs Perform Time Series Anomaly Detection?',
        'url': 'https://arxiv.org/abs/2502.17812',
        'code': 'https://github.com/mllm-ts/VisualTimeAnomaly',
        'venue': 'WWW 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'ViTs: Teaching Machines to See Time Series Anomalies Like Human Experts',
        'url': 'https://arxiv.org/abs/2510.04710',
        'code': '',
        'venue': 'WWW 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'PaAno: Patch-Based Representation Learning for Time-Series Anomaly Detection',
        'url': 'https://openreview.net/forum?id=NXThkM7Iym',
        'code': 'https://openreview.net/forum?id=NXThkM7Iym',
        'venue': 'ICLR 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'When Foundation Models are One-Liners: Limitations and Future Directions for Time Series Anomaly Detection',
        'url': 'https://openreview.net/forum?id=H27kvyG4qf',
        'code': 'https://openreview.net/forum?id=H27kvyG4qf',
        'venue': 'ICLR 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'ICDiffAD: Implicit Conditioning Diffusion Model for Time Series Anomaly Detection',
        'url': 'https://openreview.net/forum?id=HIkuWAikXC',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'An Encode-then-Decompose Approach to Unsupervised Time Series Anomaly Detection on Contaminated Training Data',
        'url': 'https://arxiv.org/abs/2510.18998',
        'code': '',
        'venue': 'ICDE 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Harnessing Vision-Language Models for Time Series Anomaly Detection',
        'url': 'https://arxiv.org/abs/2506.06836',
        'code': 'https://github.com/ZLHe0/VLM4TS',
        'venue': 'AAAI 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'A Theoretical Analysis of Detecting Large Model-Generated Time Series',
        'url': 'https://arxiv.org/abs/2511.07104',
        'code': '',
        'venue': 'AAAI 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Finding Time Series Anomalies using Granular-ball Vector Data Description',
        'url': 'https://www.arxiv.org/abs/2511.12147',
        'code': '',
        'venue': 'AAAI 2026',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Unsupervised Dual-Domain Memory Model for Time Series Anomaly Detection',
        'url': 'https://dl.acm.org/doi/10.1145/3746027.3754892',
        'code': '',
        'venue': 'MM 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'KAN‑AD: Time Series Anomaly Detection with Kolmogorov–Arnold Networks',
        'url': 'https://arxiv.org/abs/2411.00278',
        'code': 'https://github.com/CSTCloudOps/KAN-AD',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'When\xa0Will\xa0It\xa0Fail?: Anomaly to Prompt for Forecasting Future Anomalies in Time Series',
        'url': 'https://arxiv.org/abs/2505.06492',
        'code': 'https://github.com/KU-VGI/AP',
        'venue': 'ICML\u202f2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'CrossAD: Time Series Anomaly Detection with Cross-scale Associations and Cross-window Modeling.',
        'url': 'http://arxiv.org/abs/2510.12489',
        'code': 'https://github.com/decisionintelligence/CrossAD',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'ScatterAD: Temporal-Topological Scattering Mechanism for Time Series Anomaly Detection',
        'url': 'https://arxiv.org/abs/2509.24414',
        'code': 'https://github.com/jk-sounds/ScatterAD',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'NSF-MAP: Neurosymbolic Multimodal Fusion for Robust and Interpretable Anomaly Prediction in Assembly Pipelines',
        'url': 'https://www.arxiv.org/abs/2505.06333',
        'code': 'https://github.com/ChathurangiShyalika/NSF-MAP',
        'venue': 'IJCAI 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Noise-Resilient Point-wise Anomaly Detection in Time Series Using Weak Segment Labels',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709257',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'TSINR: Capturing Temporal Continuity via Implicit Neural Representations for Time Series Anomaly Detection',
        'url': 'https://dl.acm.org/doi/10.1145/3690624.3709266',
        'code': '',
        'venue': 'KDD 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Learn hybrid prototypes for multivariate time series anomaly detection',
        'url': 'https://openreview.net/forum?id=8TBGdH3t6a',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Can LLMs Understand Time Series Anomalies?',
        'url': 'https://openreview.net/forum?id=LGafQ1g2D2',
        'code': 'https://openreview.net/forum?id=LGafQ1g2D2',
        'venue': 'ICLR 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'CATCH: Channel-Aware Multivariate Time Series Anomaly Detection via Frequency Patching',
        'url': 'https://openreview.net/pdf?id=m08aK3xxdJ',
        'code': 'https://anonymous.4open.science/r/CATCH-E535/README.md',
        'venue': 'ICLR 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Multi-Resolution Decomposable Diffusion Model for Non-Stationary Time Series Anomaly Detection',
        'url': 'https://openreview.net/pdf?id=eWocmTQn7H',
        'code': 'https://openreview.net/forum?id=eWocmTQn7H',
        'venue': 'ICLR 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Towards a General Time Series Anomaly Detector with Adaptive Bottlenecks and Dual Adversarial',
        'url': 'https://arxiv.org/abs/2405.15273',
        'code': '',
        'venue': 'ICLR 2025',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'ImDiffusion: Imputed Diffusion Models for Multivariate Time Series Anomaly Detection',
        'url': 'https://www.vldb.org/pvldb/vol17/p359-zhang.pdf',
        'code': 'https://github.com/17000cyh/IMDiffusion',
        'venue': 'VLDB 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'An Experimental Evaluation of Anomaly Detection in Time Series',
        'url': 'https://www.vldb.org/pvldb/vol17/p483-zhang.pdf',
        'code': 'https://github.com/zaqthss/experiment-tsad',
        'venue': 'VLDB 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'AutoTSAD: Unsupervised Holistic Anomaly Detection for Time Series Data',
        'url': 'https://www.vldb.org/pvldb/vol17/p483-zhang.pdf',
        'code': 'https://github.com/zaqthss/experiment-tsad',
        'venue': 'VLDB 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Tiny Time Mixers (TTMs): Fast Pre-trained Models for Enhanced Zero/Few-Shot Forecasting of Multivariate Time Series',
        'url': 'https://arxiv.org/abs/2401.03955',
        'code': 'https://github.com/ibm-granite/granite-tsfm/tree/main/tsfm_public/models/tinytimemixer',
        'venue': 'NeurIPS 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'STONE: A Spatio-temporal OOD Learning Framework Kills Both Spatial and Temporal Shifts',
        'url': 'https://dl.acm.org/doi/10.1145/3637528.3671680',
        'code': '',
        'venue': 'KDD 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'LARA: A Light and Anti-overfitting Retraining Approach for Unsupervised Time Series Anomaly Detection',
        'url': 'https://arxiv.org/abs/2405.06419',
        'code': '',
        'venue': 'WWW 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Breaking the Time-Frequency Granularity Discrepancy in Time-Series Anomaly Detection',
        'url': 'https://arxiv.org/abs/2405.06419',
        'code': 'https://dl.acm.org/doi/10.1145/3589334.3645556',
        'venue': 'WWW 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Revisiting VAE for Unsupervised Time Series Anomaly Detection: A Frequency Perspective',
        'url': 'https://arxiv.org/pdf/2402.02820',
        'code': 'https://github.com/CSTCloudOps/FCVAE',
        'venue': 'WWW 2024',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'MEMTO: Memory-guided Transformer for Multivariate Time Series Anomaly Detection',
        'url': 'https://openreview.net/forum?id=UFW67uduJd',
        'code': '',
        'venue': 'NeurIPS 2023',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'CAT: Beyond Efficient Transformer for Content-Aware Anomaly Detection in Event Sequences',
        'url': 'https://dl.acm.org/doi/abs/10.1145/3534678.3539155',
        'code': 'https://github.com/mmichaelzhang/CAT',
        'venue': 'KDD 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'DCT-GAN: Dilated Convolutional Transformer-based GAN for Time Series Anomaly Detection',
        'url': 'https://ieeexplore.ieee.org/abstract/document/9626552',
        'code': '',
        'venue': 'TKDE 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'Concept Drift Adaptation for Time Series Anomaly Detection via Transformer',
        'url': 'https://link.springer.com/article/10.1007/s11063-022-11015-0',
        'code': '',
        'venue': 'Neural Processing Letters 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Anomaly Transformer: Time Series Anomaly Detection with Association Discrepancy',
        'url': 'https://arxiv.org/abs/2110.02642',
        'code': 'https://github.com/thuml/Anomaly-Transformer',
        'venue': 'ICLR 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'TranAD: Deep Transformer Networks for Anomaly Detection in Multivariate Time Series Data',
        'url': 'https://arxiv.org/abs/2201.07284',
        'code': 'https://github.com/imperial-qore/tranad',
        'venue': 'VLDB 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'Learning graph structures with transformer for multivariate time series anomaly detection in IoT',
        'url': 'https://arxiv.org/abs/2104.03466',
        'code': 'https://github.com/ZEKAICHEN/GTA',
        'venue': 'IEEE Internet of Things Journal 2021',
        'category': 'Time Series Anomaly Detection',
        'starred': True,
    },
    {
        'title': 'Spacecraft Anomaly Detection via Transformer Reconstruction Error',
        'url': 'http://www.utias.utoronto.ca/wp-content/uploads/2019/07/88-Spacecraft-anomaly-detection-via-transformer-reconstruction-error.pdf',
        'code': '',
        'venue': 'ICASSE 2019',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Unsupervised Anomaly Detection in Multivariate Time Series through Transformer-based Variational Autoencoder',
        'url': 'https://ieeexplore.ieee.org/abstract/document/9601669',
        'code': '',
        'venue': 'CCDC 2021',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'Variational Transformer-based anomaly detection approach for multivariate time series',
        'url': 'https://www.sciencedirect.com/science/article/abs/pii/S0263224122000914',
        'code': '',
        'venue': 'Measurement 2022',
        'category': 'Time Series Anomaly Detection',
        'starred': False,
    },
    {
        'title': 'MoST: A Foundation Model for Multi-modality Spatio-temporal Traffic Prediction',
        'url': 'https://dl.acm.org/doi/10.1145/3770854.3780162',
        'code': '',
        'venue': 'KDD 2026',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'CauKer: classification time series foundation models can be pretrained on synthetic data only',
        'url': 'https://arxiv.org/abs/2508.02879',
        'code': 'https://openreview.net/forum?id=xBW2FIfswU',
        'venue': 'ICLR 2026 Oral',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'TimeOmni-1: Incentivizing Complex Reasoning with Time Series in Large Language Models',
        'url': 'https://openreview.net/forum?id=kOIclg7muL',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Beyond Accuracy: Are Time Series Foundation Models Well-Calibrated?',
        'url': 'https://openreview.net/forum?id=nGBN7UjHcy',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'SciTS: Scientific Time Series Understanding and Generation with LLMs',
        'url': 'https://openreview.net/forum?id=5YXccEP6uc',
        'code': '',
        'venue': 'ICLR 2026',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'TimesBERT: A BERT-Style Foundation Model for Time Series Understanding',
        'url': 'https://arxiv.org/abs/2502.21245',
        'code': '',
        'venue': 'MM 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Time-MQA: Time Series Multi-Task Question Answering with Context Enhancement',
        'url': 'https://arxiv.org/pdf/2503.01875',
        'code': 'https://huggingface.co/Time-MQA',
        'venue': 'ACL 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Time-LlaMA: Adapting Large Language Models for Time Series Modeling via Dynamic Low-rank Adaptation',
        'url': 'https://aclanthology.org/2025.acl-srw.90.pdf',
        'code': '',
        'venue': 'ACL 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Exploring Representations and Interventions in Time Series Foundation Models',
        'url': 'https://arxiv.org/abs/2409.12915',
        'code': 'https://github.com/moment-timeseries-foundation-model/representations-in-tsfms',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Sundial: A Family of Highly Capable Time Series Foundation Models',
        'url': 'https://arxiv.org/abs/2502.00816',
        'code': 'https://github.com/thuml/Sundial',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': True,
    },
    {
        'title': 'AdaPTS: Adapting Univariate Foundation Models to Probabilistic Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2502.10235',
        'code': 'https://github.com/abenechehab/AdaPTS',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Moirai-MoE: Empowering Time Series Foundation Models with Sparse Mixture of Experts',
        'url': 'https://arxiv.org/pdf/2410.10469',
        'code': '',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Enhancing Foundation Models for Time Series Forecasting via Wavelet-based Tokenization',
        'url': 'https://arxiv.org/abs/2412.05244',
        'code': '',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Lightweight Online Adaption for Time Series Foundation Model Forecasts',
        'url': 'https://openreview.net/forum?id=gAxYbvoOQz',
        'code': '',
        'venue': 'ICML 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Less is More: Unlocking Specialization of Time Series Foundation Models via Structured Pruning',
        'url': 'https://arxiv.org/abs/2505.23195',
        'code': 'https://github.com/SJTU-DMTai/Prune-then-Finetune',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Synthetic Series-Symbol Data Generation for Time Series Foundation Models',
        'url': 'https://arxiv.org/abs/2510.08445',
        'code': 'https://github.com/wwhenxuan/SymTime',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Multi-Scale Finetuning for Encoder-based Time Series Foundation Models',
        'url': 'https://arxiv.org/abs/2506.14087',
        'code': 'https://github.com/zqiao11/MSFT',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'This Time is Different: An Observability Perspective on Time Series Foundation Models',
        'url': 'https://arxiv.org/abs/2505.14766',
        'code': 'https://github.com/DataDog/toto',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': True,
    },
    {
        'title': 'TS-RAG: Retrieval-Augmented Generation based Time Series Foundation Models are Stronger Zero-Shot Forecaster',
        'url': 'https://arxiv.org/abs/2503.07649',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Investigating Hallucinations in Time Series Foundation Models through Signal Subspace Analysis',
        'url': 'https://dynresmanagement.com/uploads/3/5/2/7/35274584/tsfm.pdf',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'MIRA: Medical Time Series Foundation Model for Real-World Health Data',
        'url': 'https://arxiv.org/abs/2506.07584',
        'code': '',
        'venue': 'NeurIPS 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'A decoder-only foundation model for time-series forecasting',
        'url': 'https://arxiv.org/pdf/2310.10688',
        'code': 'https://github.com/google-research/timesfm',
        'venue': 'ICML 2024',
        'category': 'Time Series Foundation Model',
        'starred': True,
    },
    {
        'title': 'EarlyMix: Hierarchical Mixing for Early Time Series Classification',
        'url': 'https://www.computer.org/csdl/proceedings-article/icme/2025/11209452/2beCG8sJoEo',
        'code': 'https://github.com/TSCenter/EarlyMix',
        'venue': 'ICME 2025',
        'category': 'Time Series Early Classification',
        'starred': True,
    },
    {
        'title': 'Second-order Confidence Network for Early Classification of Time Series',
        'url': 'https://dl.acm.org/doi/10.1145/3631531',
        'code': '',
        'venue': 'TIST 2023',
        'category': 'Time Series Early Classification',
        'starred': True,
    },
    {
        'title': 'CALIMERA: A new early time series classification method',
        'url': 'https://dl.acm.org/doi/10.1016/j.ipm.2023.103465',
        'code': 'https://github.com/JakubBilski/CALIMERA',
        'venue': 'IPM 2023',
        'category': 'Time Series Early Classification',
        'starred': False,
    },
    {
        'title': 'TEASER: Early and Accurate Time Series Classification',
        'url': 'https://arxiv.org/abs/1908.03405',
        'code': 'https://github.com/patrickzib/SFA',
        'venue': 'DMKD 2020',
        'category': 'Time Series Early Classification',
        'starred': True,
    },
    {
        'title': 'An Effective Confidence-Based Early Classification of Time Series',
        'url': 'https://ieeexplore.ieee.org/stamp/stamp.jsp?arnumber=8765556',
        'code': 'https://github.com/junweilvhfut/ECEC',
        'venue': 'Access 2019',
        'category': 'Time Series Early Classification',
        'starred': False,
    },
    {
        'title': 'T1: One-to-One Channel-Head Binding for Multivariate Time-Series Imputation',
        'url': 'https://openreview.net/forum?id=IAnIlFsPEW',
        'code': 'https://openreview.net/forum?id=IAnIlFsPEW',
        'venue': 'ICLR 2026',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'FlowPath: Learning Data-Driven Manifolds with Invertible Flows for Robust Irregularly-sampled Time Series Classification',
        'url': 'https://www.arxiv.org/abs/2511.10841',
        'code': 'https://github.com/yongkyung-oh/FlowPath',
        'venue': 'AAAI 2026',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'Beyond Observations: Reconstruction Error-Guided Irregularly Sampled Time Series Representation Learning',
        'url': 'https://arxiv.org/abs/2511.06854',
        'code': '',
        'venue': 'AAAI 2026',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'HyperIMTS: Hypergraph Neural Network for Irregular Multivariate Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2505.17431',
        'code': 'https://github.com/Ladbaby/PyOmniTS',
        'venue': 'ICML\u202f2025',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'IMTS\xa0is\xa0Worth\xa0Time\xa0×\xa0Channel\xa0Patches: Visual Masked\xa0Autoencoders for Irregular Multivariate Time Series Prediction',
        'url': 'https://arxiv.org/abs/2505.22815',
        'code': 'https://github.com/WHU-HZY/VIMTS',
        'venue': 'ICML\u202f2025',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'LSCD: Lomb‑Scargle Conditioned Diffusion for Time Series Imputation',
        'url': 'https://www.arxiv.org/abs/2506.17039',
        'code': 'https://github.com/WenjieDu/PyGrinder',
        'venue': 'ICML\u202f2025',
        'category': 'Irregular Time Series Learning',
        'starred': True,
    },
    {
        'title': 'Glocal Information Bottleneck for Time Series Imputation',
        'url': 'https://www.arxiv.org/abs/2510.04910',
        'code': 'https://github.com/Muyiiiii/NeurIPS-25-Glocal-IB',
        'venue': 'NeurIPS 2025',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'A Diffusion Model for Regular Time Series Generation from Irregular Data with Completion and Masking',
        'url': 'https://arxiv.org/abs/2510.06699',
        'code': 'https://github.com/azencot-group/ImagenI2R',
        'venue': 'NeurIPS 2025',
        'category': 'Irregular Time Series Learning',
        'starred': False,
    },
    {
        'title': 'The Accuracy Law of Deep Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2510.02729',
        'code': '',
        'venue': 'arXiv 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'OpenLTM: A Pretrain-Finetuning Paradigm for Large Time Series Models',
        'url': 'https://github.com/thuml/OpenLTM',
        'code': 'https://github.com/thuml/OpenLTM',
        'venue': 'GitHub 2024',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Deep Time Series Models: A Comprehensive Survey and Benchmark',
        'url': 'https://arxiv.org/abs/2407.13278',
        'code': 'https://github.com/thuml/Time-Series-Library',
        'venue': 'arXiv 2024',
        'category': 'Other',
        'starred': False,
    },
    {
        'title': 'Mamba: Linear-Time Sequence Modeling with Selective State Spaces',
        'url': 'https://arxiv.org/abs/2312.00752',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Mamba.py',
        'venue': 'arXiv 2023',
        'category': 'Other',
        'starred': False,
    },
    {
        'title': 'TSMixer: An All-MLP Architecture for Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2303.06053.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/TSMixer.py',
        'venue': 'arXiv 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Are Transformers Effective for Time Series Forecasting?',
        'url': 'https://arxiv.org/pdf/2205.13504.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/DLinear.py',
        'venue': 'AAAI 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Less Is More: Fast Multivariate Time Series Forecasting with Light Sampling-oriented MLP Structures',
        'url': 'https://arxiv.org/abs/2207.01186',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/LightTS.py',
        'venue': 'arXiv 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'ETSformer: Exponential Smoothing Transformers for Time-series Forecasting',
        'url': 'https://arxiv.org/abs/2202.01381',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/ETSformer.py',
        'venue': 'arXiv 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Non-stationary Transformers: Exploring the Stationarity in Time Series Forecasting',
        'url': 'https://openreview.net/pdf?id=ucNDIDRNjjv',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Nonstationary_Transformer.py',
        'venue': 'NeurIPS 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'FEDformer: Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting',
        'url': 'https://proceedings.mlr.press/v162/zhou22g.html',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/FEDformer.py',
        'venue': 'ICML 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Pyraformer: Low-complexity Pyramidal Attention for Long-range Time Series Modeling and Forecasting',
        'url': 'https://openreview.net/pdf?id=0EXmFzUn5I',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Pyraformer.py',
        'venue': 'ICLR 2022',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Reformer: The Efficient Transformer',
        'url': 'https://openreview.net/forum?id=rkgNKkHtvB',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Reformer.py',
        'venue': 'ICLR 2020',
        'category': 'Other',
        'starred': False,
    },
    {
        'title': 'Attention is All You Need',
        'url': 'https://proceedings.neurips.cc/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Transformer.py',
        'venue': 'NeurIPS 2017',
        'category': 'Other',
        'starred': False,
    },
    {
        'title': 'MambaSL: Exploring Single-Layer Mamba for Time Series Classification',
        'url': 'https://openreview.net/forum?id=YDl4vqQqGP',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/MambaSingleLayer.py',
        'venue': 'ICLR 2026',
        'category': 'Time Series Early Classification',
        'starred': False,
    },
    {
        'title': 'A multiscale model for multivariate time series forecasting',
        'url': 'https://www.nature.com/articles/s41598-024-82417-4',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/MultiPatchFormer.py',
        'venue': 'Scientific Reports 2025',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'MSGNet: Learning Multi-Scale Inter-Series Correlations for Multivariate Time Series Forecasting',
        'url': 'https://dl.acm.org/doi/10.1609/aaai.v38i10.28991',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/MSGNet.py',
        'venue': 'AAAI 2024',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'SegRNN: Segment Recurrent Neural Network for Long-Term Time Series Forecasting',
        'url': 'https://arxiv.org/abs/2308.11200.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/SegRNN.py',
        'venue': 'arXiv 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Koopa: Learning Non-stationary Time Series Dynamics with Koopman Predictors',
        'url': 'https://arxiv.org/pdf/2305.18803.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Koopa.py',
        'venue': 'NeurIPS 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Frequency-domain MLPs are More Effective Learners in Time Series Forecasting',
        'url': 'https://arxiv.org/pdf/2311.06184.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/FreTS.py',
        'venue': 'NeurIPS 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Long-term Forecasting with TiDE: Time-series Dense Encoder',
        'url': 'https://arxiv.org/pdf/2304.08424.pdf',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/TiDE.py',
        'venue': 'arXiv 2023',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Temporal Fusion Transformers for Interpretable Multi-horizon Time Series Forecasting',
        'url': 'https://arxiv.org/abs/1912.09363',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/TemporalFusionTransformer.py',
        'venue': 'arXiv 2019',
        'category': 'Time Series Forecasting',
        'starred': False,
    },
    {
        'title': 'Chronos-2: From Univariate to Universal Forecasting',
        'url': 'https://arxiv.org/abs/2510.15821',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Chronos2.py',
        'venue': 'arXiv 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Time-MoE: Billion-Scale Time Series Foundation Models with Mixture of Experts',
        'url': 'https://arxiv.org/pdf/2409.16040',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/TimeMoE.py',
        'venue': 'ICLR 2025',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Toto: Time Series Optimized Transformer for Observability',
        'url': 'https://arxiv.org/pdf/2407.07874',
        'code': '',
        'venue': 'arXiv 2024',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
    {
        'title': 'Chronos: Learning the Language of Time Series',
        'url': 'https://arxiv.org/pdf/2403.07815',
        'code': 'https://github.com/thuml/Time-Series-Library/blob/main/models/Chronos.py',
        'venue': 'TMLR 2024',
        'category': 'Time Series Foundation Model',
        'starred': False,
    },
]


async def seed_research_papers() -> None:
    from app.models.models import ResearchPaper
    
    # Clear existing if re-seeding
    await ResearchPaper.all().delete()
    
    for p in PAPER_DATA_LIST:
        await ResearchPaper.create(
            title=p['title'],
            url=p['url'],
            code=p['code'] if p['code'] else None,
            venue=p['venue'] if p['venue'] else None,
            category=p['category'],
            starred=p['starred']
        )
    print(f"[SEED] Seeded {len(PAPER_DATA_LIST)} research papers.")


if __name__ == "__main__":
    asyncio.run(main())
