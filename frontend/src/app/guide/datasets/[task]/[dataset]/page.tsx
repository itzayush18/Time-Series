'use client';

import React from 'react';
import { Compass, ChevronRight, Info, Database } from 'lucide-react';
import { useParams } from 'next/navigation';





interface DatasetDetails {
  title: string;
  introduction: string;
  contains: string[];
  importance: string;
  tasks: { name: string; desc: string }[];
  research: string;
  characteristics: string;
}


const datasetBenchmarks = [
  { task: 'Forecasting (Long-term)', dataset: 'ETTm1, ETTm2', features: 7, horizons: '{96, 192, 336, 720}', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'ETTh1, ETTh2', features: 7, horizons: '{96, 192, 336, 720}', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Electricity', features: 321, horizons: '{96, 192, 336, 720}', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Traffic', features: 862, horizons: '{96, 192, 336, 720}', size: '(12185, 1757, 3509)', info: 'Transportation (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Weather', features: 21, horizons: '{96, 192, 336, 720}', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'Exchange', features: 8, horizons: '{96, 192, 336, 720}', size: '(5120, 665, 1422)', info: 'Exchange Rate (Daily)' },
  { task: 'Forecasting (Long-term)', dataset: 'ILI', features: 7, horizons: '{24, 36, 48, 60}', size: '(617, 74, 170)', info: 'Illness (Weekly)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS03', features: 358, horizons: '{12, 24, 48, 96}', size: '(15724, 5241, 5243)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS04', features: 307, horizons: '{12, 24, 48, 96}', size: '(10195, 3398, 3399)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS07', features: 883, horizons: '{12, 24, 48, 96}', size: '(16934, 5644, 5646)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS08', features: 170, horizons: '{12, 24, 48, 96}', size: '(10713, 3571, 3572)', info: 'Transportation (5 mins)' },

  { task: 'Forecasting (Short-term)', dataset: 'M4-Yearly', features: 1, horizons: '6', size: '(23000, 0, 23000)', info: 'Demographic' },
  { task: 'Forecasting (Short-term)', dataset: 'M4-Quarterly', features: 1, horizons: '8', size: '(24000, 0, 24000)', info: 'Finance' },
  { task: 'Forecasting (Short-term)', dataset: 'M4-Monthly', features: 1, horizons: '18', size: '(48000, 0, 48000)', info: 'Industry' },
  { task: 'Forecasting (Short-term)', dataset: 'M4-Weakly', features: 1, horizons: '13', size: '(359, 0, 359)', info: 'Macro' },
  { task: 'Forecasting (Short-term)', dataset: 'M4-Daily', features: 1, horizons: '14', size: '(4227, 0, 4227)', info: 'Micro' },
  { task: 'Forecasting (Short-term)', dataset: 'M4-Hourly', features: 1, horizons: '48', size: '(414, 0, 414)', info: 'Other' },

  { task: 'Imputation', dataset: 'ETTm1, ETTm2', features: 7, horizons: '96', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Imputation', dataset: 'ETTh1, ETTh2', features: 7, horizons: '96', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Imputation', dataset: 'Electricity', features: 321, horizons: '96', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Imputation', dataset: 'Weather', features: 21, horizons: '96', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },

  { task: 'Classification (UEA)', dataset: 'EthanolConcentration', features: 3, horizons: '1751', size: '(261, 0, 263)', info: 'Alcohol Industry' },
  { task: 'Classification (UEA)', dataset: 'FaceDetection', features: 144, horizons: '62', size: '(5890, 0, 3524)', info: 'Face (250Hz)' },
  { task: 'Classification (UEA)', dataset: 'Handwriting', features: 3, horizons: '152', size: '(150, 0, 850)', info: 'Handwriting' },
  { task: 'Classification (UEA)', dataset: 'Heartbeat', features: 61, horizons: '405', size: '(204, 0, 205)', info: 'Heart Beat' },
  { task: 'Classification (UEA)', dataset: 'JapaneseVowels', features: 12, horizons: '29', size: '(270, 0, 370)', info: 'Voice' },
  { task: 'Classification (UEA)', dataset: 'PEMS-SF', features: 963, horizons: '144', size: '(267, 0, 173)', info: 'Transportation (Daily)' },
  { task: 'Classification (UEA)', dataset: 'SelfRegulationSCP1', features: 6, horizons: '896', size: '(268, 0, 293)', info: 'Health (256Hz)' },
  { task: 'Classification (UEA)', dataset: 'SelfRegulationSCP2', features: 7, horizons: '1152', size: '(200, 0, 180)', info: 'Health (256Hz)' },
  { task: 'Classification (UEA)', dataset: 'SpokenArabicDigits', features: 13, horizons: '93', size: '(6599, 0, 2199)', info: 'Voice (11025Hz)' },
  { task: 'Classification (UEA)', dataset: 'UWaveGestureLibrary', features: 3, horizons: '315', size: '(120, 0, 320)', info: 'Gesture' },

  { task: 'Anomaly Detection', dataset: 'SMD', features: 38, horizons: '100', size: '(566724, 141681, 708420)', info: 'Server Machine' },
  { task: 'Anomaly Detection', dataset: 'MSL', features: 55, horizons: '100', size: '(44653, 11664, 73729)', info: 'Spacecraft' },
  { task: 'Anomaly Detection', dataset: 'SMAP', features: 25, horizons: '100', size: '(108146, 27037, 427617)', info: 'Spacecraft' },
  { task: 'Anomaly Detection', dataset: 'SWaT', features: 51, horizons: '100', size: '(396000, 99000, 449919)', info: 'Infrastructure' },
  { task: 'Anomaly Detection', dataset: 'PSM', features: 25, horizons: '100', size: '(105984, 26497, 87841)', info: 'Server Machine' },
]


 

const datasetDescriptions: Record<string, string> = {
  'ettm1': 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  'ettm2': 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  'etth1': 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  'etth2': 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  'weather': 'A local climate database from the Max Planck Institute containing 21 meteorological features (e.g. temperature, humidity, pressure) recorded at 10-minute intervals.',
  'electricity': 'A high-dimensional dataset containing hourly electricity consumption (ECL) records of 321 customers, reflecting long-term power grid patterns.',
  'traffic': 'A high-dimensional road occupancy rate dataset measured by 862 sensors in the San Francisco Bay Area, recorded hourly.',
  'exchange': 'Daily exchange rates of 8 major global currencies relative to the USD, spanning multiple years.',
  'ili': 'Influenza-like illness ratios collected weekly by the CDC, representing a challenging healthcare forecasting task with low sample sizes.',
  'pemso3': 'PEMS03 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 358 sensors.',
  'pemso4': 'PEMS04 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 307 sensors.',
  'pemso7': 'PEMS07 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 883 sensors.',
  'pemso8': 'PEMS08 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 170 sensors.',

  'm4-yearly': 'M4-Yearly dataset from the M4 Competition, containing 23,000 yearly time series from demographic domains for short-term forecasting.',
  'm4-quarterly': 'M4-Quarterly dataset from the M4 Competition, containing 24,000 quarterly time series from finance domains for short-term forecasting.',
  'm4-monthly': 'M4-Monthly dataset from the M4 Competition, containing 48,000 monthly time series from industry domains for short-term forecasting.',
  'm4-weekly': 'M4-Weekly dataset from the M4 Competition, containing 359 weekly time series from macro-economic domains for short-term forecasting.',
  'm4-daily': 'M4-Daily dataset from the M4 Competition, containing 4,227 daily time series from micro-economic domains for short-term forecasting.',
  'm4-hourly': 'M4-Hourly dataset from the M4 Competition, containing 414 hourly time series from other domains for short-term forecasting.',

  'ethanol-concentration': 'EthanolConcentration dataset from the UEA Classification Archive. It contains spectrographic readings of whisky bottles for alcohol concentration classification.',
  'face-detection': 'FaceDetection dataset from the UEA Classification Archive. It contains MEG brainwave recordings for classifying whether a subject was shown a face or a scrambled image.',
  'handwriting': 'Handwriting dataset from the UEA Classification Archive. It contains smartwatch accelerometer data for classifying handwritten letters from wrist motion.',
  'heartbeat': 'Heartbeat dataset from the UEA Classification Archive. It contains phonocardiogram spectrogram recordings for classifying normal vs abnormal heart sounds.',
  'japanese-vowels': 'JapaneseVowels dataset from the UEA Classification Archive. It contains LPC acoustic features for classifying which of 9 male speakers is uttering a vowel sound.',
  'pems-sf': 'PEMS-SF dataset from the UEA Classification Archive. It contains daily traffic occupancy readings from 963 sensors for classifying the day of the week.',
  'selfregulationscp1': 'SelfRegulationSCP1 dataset from the UEA Classification Archive. It contains EEG brainwave recordings for classifying cursor-up vs cursor-down mental intent.',
  'selfregulationscp2': 'SelfRegulationSCP2 dataset from the UEA Classification Archive. It contains EEG brainwave recordings from a different subject for classifying cursor-up vs cursor-down mental intent.',
  'spokenarabicdigits': 'SpokenArabicDigits dataset from the UEA Classification Archive. It contains MFCC audio features for classifying spoken Arabic digits (0-9).',
  'uwavegesturelibrary': 'UWaveGestureLibrary dataset from the UEA Classification Archive. It contains 3-axis accelerometer data for classifying hand gesture patterns.',

  'smd': 'SMD (Server Machine Dataset) from the AIOps benchmark suite. It contains server monitoring metrics for detecting hardware failures and system anomalies.',
  'msl': 'MSL (Mars Science Laboratory) dataset from NASA JPL. It contains Curiosity rover telemetry for detecting spacecraft system anomalies.',
  'smap': 'SMAP (Soil Moisture Active Passive) dataset from NASA JPL. It contains satellite telemetry for detecting spacecraft mechanical and electrical anomalies.',
  'swat': 'SWaT (Secure Water Treatment) dataset from SUTD iTrust. It contains water treatment plant sensor data for detecting cyber-physical system attacks.',
  'psm': 'PSM (Pooled Server Metrics) dataset from eBay. It contains application server telemetry for detecting enterprise system failures and performance bottlenecks.',
};



const detailedDatasetContent: Record<string, DatasetDetails> = {
  ettm1: {
    title: 'ETTm1 (Electricity Transformer Temperature - 15-Minute)',
    introduction: "The ETTm1 dataset is the high-frequency sibling to the popular ETTh1 dataset. Originating from the same energy sector infrastructure, it was created to monitor the health and efficiency of electricity grids. While hourly data provides a good high-level overview, transformer overloads and temperature spikes can happen rapidly. ETTm1 was introduced to help models predict these critical changes at a much more granular level.",
    contains: [
      "One Target Variable: Oil Temperature, the primary indicator of the transformer's operating safety.",
      "Six Power Load Features: Measurements of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load) that dictate the power dynamics and influence the oil temperature."
    ],
    importance: "ETTm1 is crucial because it introduces a higher resolution of temporal data. Granular, 15-minute intervals capture rapid, transient changes in power load and temperature that are completely hidden when data is averaged out into hourly chunks. It challenges machine learning models to differentiate between micro-level volatility (short-term noise) and actual emerging trends.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the primary use case. ETTm1 is a standard for long-term forecasting, but with a twist: predicting a few days into the future requires the model to process significantly longer sequences. For example, predicting just 24 hours ahead requires generating 96 future data points.' },
      { name: 'Classification', desc: 'As with other continuous energy datasets, classification is not commonly associated with ETTm1, as there are no distinct category labels.' },
      { name: 'Imputation', desc: 'Heavily used for missing data recovery. At the 15-minute level, sensor transmission errors or network delays are more frequent, making this a highly realistic dataset for testing imputation algorithms.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant for this dataset. Micro-anomalies—such as a sudden, 15-minute power surge—are clearly visible here, making ETTm1 excellent for testing rapid anomaly detection models.' }
    ],
    research: "In time series research, ETTm1 is almost always benchmarked alongside ETTh1. Researchers use this dataset specifically to prove that their new model architectures can scale efficiently. Processing 15-minute data requires handling sequences that are four times longer than hourly data. Therefore, ETTm1 is the go-to benchmark to show that a model can handle high-frequency data without running out of memory or suffering from degraded performance.",
    characteristics: "The defining advantage of ETTm1 is its combination of high granularity and long historical context. It forces forecasting models to stretch their attention spans, requiring them to remember distant historical patterns (like weekly seasonality) while simultaneously processing very long, dense inputs of 15-minute step changes."
  },
  ettm2: {
    title: 'ETTm2 (Electricity Transformer Temperature - 15-Minute, Target 2)',
    introduction: "In electrical grid management, no two substations operate in the exact same environment. The ETTm2 dataset belongs to the famous Electricity Transformer Temperature (ETT) family, serving as a direct sibling to the ETTm1 dataset. While they share the same structure, ETTm2 tracks a completely different physical transformer located in a different geographical region of China. This provides a crucial secondary testing ground to ensure forecasting models are truly adaptable and haven't just memorized the specific behavioral habits of one isolated machine.",
    contains: [
      "High-Frequency Grid Readings: It contains two years of data collected from an active electricity transformer, meticulously recorded at 15-minute intervals.",
      "Identical Multivariate Feature Space: The data consists of the exact same seven continuous features as ETTm1, split into six power load features (representing various physical electrical load dynamics) and one target variable: Oil Temperature (OT), which serves as the core metric for machine safety."
    ],
    importance: "In machine learning, it is common for a model to achieve incredible accuracy on one specific dataset but fail completely when applied to a slightly different real-world scenario. ETTm2 is important because its specific transformer experiences different underlying statistical properties, noise levels, and load patterns than the transformer in ETTm1. It challenges researchers to prove that their models can reliably learn the fundamental physics of transformer thermodynamics across diverse grid infrastructure, not just in perfectly controlled, single-machine environments.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is a mandatory benchmark for long-term multivariate forecasting. Because the data updates every 15 minutes, predicting just a few days into the future requires the model to generate massive sequences (e.g., predicting 96, 192, 336, or 720 steps ahead).' },
      { name: 'Classification', desc: 'As with the other continuous energy datasets, classification is not commonly associated with ETTm2, as there are no discrete category labels to predict.' },
      { name: 'Imputation', desc: 'Often used for missing data recovery, simulating realistic scenarios where a specific substation temporarily loses network connectivity and drops sensor readings.' }, 
      { name: 'Anomaly Detection', desc: 'Highly relevant. Models use ETTm2 to practice spotting dangerous micro-anomalies, such as a sudden 15-minute temperature spike or power surge that could indicate an imminent equipment failure.' }
    ],
    research: "In modern time series forecasting research, a model is rarely tested on ETTm1 alone; it is practically always benchmarked on a suite that includes ETTh1, ETTh2, ETTm1, and ETTm2 simultaneously. Because processing 15-minute data requires a model to stretch its memory backward to capture long-term historical trends (like weekly seasons) while generating long future sequences, ETTm2 serves as a rigorous benchmark. It proves that a new architecture—such as a modern Transformer—is computationally efficient, robust to long horizons, and highly generalizable across different power grid nodes.",
    characteristics: "The defining advantage of ETTm2 is its role as a generalization stress-test for high-frequency (15-minute) long-term forecasting. While it features the exact same variables and time scale as ETTm1, the different physical location introduces new, unpredictable behavioral shifts. It prevents models from \"overfitting\" and ensures they are actually ready for real-world deployment across massive, varied power grids."
  },

  etth1: {
    title: 'ETTh1 (Electricity Transformer Temperature)',
    introduction: "The ETTh1 dataset is a cornerstone benchmark in the time series machine learning community. Originating from the energy sector, it was created to help researchers develop models that can monitor the health and efficiency of electrical grids. Because transformers are critical infrastructure, predicting their operating temperature is vital for preventing overloads and avoiding power outages.",
    contains: [
      "One Target Variable: Oil Temperature, which acts as the primary indicator of the transformer's condition.",
      "Six Power Load Features: These measure different variations of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load), representing the power dynamics that impact the transformer's temperature."
    ],
    importance: "ETTh1 provides a perfect testbed for evaluating time series models because it exhibits complex, real-world temporal patterns. It features both short-term daily fluctuations and long-term seasonal trends. By testing models on this dataset, researchers can determine how well an architecture captures a mix of immediate volatility and broader, long-term cycles.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the primary use case for ETTh1. It is heavily utilized for long-term forecasting, where models are tasked with predicting transformer temperatures hundreds of hours into the future (e.g., predicting 96, 192, 336, or 720 hours ahead).' },
      { name: 'Classification', desc: 'Classification is not commonly associated with this dataset, as the data consists of continuous numerical values without distinct category labels.' },
      { name: 'Imputation', desc: 'While mostly used for forecasting, ETTh1 is sometimes used to test missing data recovery (imputation) techniques, simulating scenarios where grid sensors temporarily fail.' },
      { name: 'Anomaly Detection', desc: 'This is a secondary but highly relevant task. Researchers occasionally use ETTh1 to identify sudden, abnormal spikes in temperature or power load that could indicate equipment malfunction.' }
    ],
    research: "ETTh1 is widely considered a mandatory benchmark for modern time series forecasting papers. Researchers frequently use it to evaluate new architectures—especially deep learning models and Transformers—to prove their efficiency in processing long sequences of historical data. If a new forecasting model is developed, it is almost guaranteed to be tested on ETTh1 to prove its merit.",
    characteristics: "The main advantage of ETTh1 is its clear, interpretable multi-variate structure. Models are forced to learn cross-channel dependencies—meaning they must figure out how changes in the six power load features directly influence the target oil temperature. It is large enough to train complex neural networks but small enough to iterate on quickly."
  },
  etth2: {
    title: 'ETTh2 (Electricity Transformer Temperature - Hourly, Target 2)',
    introduction: "In electrical grid management, a forecasting model is only as good as its ability to adapt to new environments. The ETTh2 dataset is the direct sibling to the famous ETTh1 dataset. While ETTh1 is extensively used for baseline testing, ETTh2 tracks a completely different physical transformer located in a separate geographical region of China. This provides a crucial secondary testing ground to ensure that machine learning models are truly learning the underlying physics of electrical grids, rather than just memorizing the specific behavioral habits of one isolated machine.",
    contains: [
      "Hourly Grid Readings: This dataset consists of two years of historical data collected from an active electricity transformer, recorded at a standard 1-hour interval.",
      "Identical Multivariate Feature Space: The data features the exact same seven continuous variables as ETTh1, including six power load features (representing various physical electrical load dynamics) and one target variable: Oil Temperature (OT), which serves as the core metric for machine safety."
    ],
    importance: "In machine learning, it is common for a model to achieve incredible accuracy on one specific dataset (like ETTh1) but fail completely when applied to a slightly different real-world scenario. ETTh2 is important because its specific transformer experiences different underlying statistical properties, baseline noise, and daily load patterns. It challenges researchers to prove that their models can reliably generalize across diverse grid infrastructure, operating successfully in new environments without requiring constant retraining or hand-tuning.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is a mandatory benchmark for long-term multivariate forecasting. Models are tasked with processing the historical hourly data to predict transformer temperatures hundreds of hours into the future (typically predicting 96, 192, 336, or 720 hours ahead).' },
      { name: 'Classification', desc: 'As with the other continuous energy datasets, classification is not commonly associated with ETTh2, as there are no discrete category labels to predict.' },
      { name: 'Imputation', desc: 'Often used for missing data recovery, simulating realistic scenarios where a specific substation temporarily loses network connectivity and drops its hourly sensor readings.' }, 
      { name: 'Anomaly Detection', desc: 'Highly relevant. Models use ETTh2 to practice spotting dangerous anomalies, such as an unexpected hourly temperature spike or sudden power surge that could indicate imminent equipment failure.' }
    ],
    research: "In modern time series forecasting research, a model is rarely tested on ETTh1 alone; it is practically always benchmarked on a suite that includes ETTh1, ETTh2, ETTm1, and ETTm2 simultaneously. Because processing hourly data focuses heavily on macroscopic temporal patterns (like daily peaks and weekly working cycles), ETTh2 serves as a rigorous benchmark. It proves that a newly proposed architecture—such as a modern Transformer or SSM—is robust to long horizons and highly generalizable across different power grid nodes.",
    characteristics: "The defining advantage of ETTh2 is its role as a generalization stress-test for hourly long-term forecasting. While it features the exact same variables and time scale as ETTh1, the different physical location introduces new, unpredictable behavioral shifts. It prevents models from \"overfitting\" to a single environment and ensures they are actually ready for real-world deployment across massive, varied power systems."
  },
  weather: {
    title: 'Weather (Max Planck Institute Dataset)',
    introduction: "The Weather dataset is a highly popular, multivariate time series dataset that captures detailed meteorological observations. Forecasting the weather is notoriously difficult due to the chaotic and dynamic nature of atmospheric patterns. This dataset provides a rigorous challenge for machine learning models trying to make sense of complex environmental data.",
    contains: [
      "Meteorological Data: This dataset contains exactly one year of meteorological data collected from a weather station at the Max Planck Institute for Biogeochemistry in Germany.",
      "High-Frequency & High-Dimensional: Unlike hourly datasets, this data is recorded at a high-frequency 10-minute interval. It contains 21 distinct features, including air temperature, atmospheric pressure, relative humidity, wind speed, and precipitation."
    ],
    importance: "Weather data is inherently noisy, non-stationary, and influenced by a multitude of interacting environmental factors. This dataset is crucial for testing a model's robustness. It helps researchers understand if a model can distinguish true underlying atmospheric patterns from random environmental noise without simply memorizing the training data.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the dominant task. The Weather dataset is standard for long-term multivariate forecasting, where models attempt to predict the future states of all 21 variables simultaneously rather than just a single target.' },
      { name: 'Classification', desc: 'Similar to ETTh1, classification is not commonly associated with this dataset because the meteorological indicators are continuous variables, not discrete classes.' },
      { name: 'Imputation', desc: 'A very frequent secondary use case. Because real-world weather sensors often experience downtime or transmission errors, researchers actively use this dataset to evaluate how well models can fill in the gaps of missing sensor readings.' },
      { name: 'Anomaly Detection', desc: 'Occasionally used to detect extreme, out-of-the-ordinary weather events or sudden sensor malfunctions in a dense data stream.' }
    ],
    research: "The Weather dataset is usually benchmarked alongside ETTh1 to test a model's ability to generalize. While ETTh1 tests energy data, the Weather dataset tests meteorological data. Researchers rely on it to benchmark the computational efficiency of their models, as processing 21 variables at a 10-minute frequency over a long historical window requires highly optimized machine learning architectures.",
    characteristics: "The standout characteristic of the Weather dataset is its high dimensionality (21 features) combined with its high frequency (10-minute intervals). This density forces models to handle complex, overlapping correlations between many variables at once. It is a highly respected dataset for proving that a time series model scales well to larger, more complex real-world systems."
  },
  electricity: {
    title: 'Electricity (ECL - Electricity Consumption Load)',
    introduction: "For electrical grids to function properly, supply must perfectly match demand. If utility companies generate too much energy, it goes to waste; if they generate too little, cities face blackouts. The Electricity (ECL) dataset shifts the focus away from infrastructure and directly onto the consumer, helping machine learning models understand and predict human energy consumption behavior at scale.",
    contains: [ "Electricity Consumption Data: This dataset contains several years of electricity consumption records collected from over 300 individual clients (321 households or businesses), originally sourced from the UCI Machine Learning Repository.",
      "High-Frequency & High-Dimensional: Unlike simple univariate energy datasets, this is a high-dimensional multivariate dataset recorded primarily at hourly intervals (with a commonly used 15-minute variant also available). It contains 321 distinct features, where each feature represents the continuous electricity consumption (measured in kilowatts) of an individual client over time."
    ],
    importance: "While datasets like ETTh1 monitor the grid's equipment, the Electricity dataset monitors the consumers. It is fundamentally important because human behavior is deeply embedded in the numbers. Energy usage typically spikes in the morning, drops during the workday, and peaks again in the evening. However, because every client has a unique schedule, the data is inherently noisy and volatile. It challenges models to discover underlying social, weekly, and seasonal patterns amidst unpredictable individual habits. ",
    tasks: [
      { name: 'Forecasting', desc: 'This is the primary use case. ECL is heavily utilized for multivariate forecasting, where models attempt to predict the future energy demands of hundreds of clients simultaneously to assist utility companies in grid planning.' },
      { name: 'Classification', desc: 'As with other continuous tracking datasets, classification is not commonly associated with ECL, as the data consists of numerical usage metrics rather than discrete categories.' },
      { name: 'Imputation', desc: ' A very frequent secondary use case. Smart meters rely on wireless networks, and real-world data transmission frequently drops. ECL is commonly used to test algorithms that successfully fill in these missing consumption gaps for accurate billing and monitoring.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant for identifying unusual power surges, detecting broken smart meters, or even spotting energy theft (such as unauthorized grid connections).' }
    ],
    research: "ECL is a staple in time series machine learning benchmarks. Researchers specifically use it to test an architecture's capacity to handle massive dimensionality. While the Weather dataset requires processing 21 variables, ECL pushes models to process over 300 independent variables simultaneously. It is the perfect benchmark to prove that a newly proposed model—such as a modern Transformer—can efficiently scale to large datasets without suffering from memory bottlenecks.",
    characteristics: "The defining characteristic of ECL is its massive cross-sectional dimensionality (over 300 clients). It forces forecasting models to balance macro-level patterns (like a city-wide drop in consumption on a holiday) with micro-level randomness (a single household staying up late). This makes it one of the best datasets for testing how well a model adapts to the complexities of real-world, large-scale human behavior."
  },
  traffic: {
    title: 'Traffic (San Francisco Traffic / Caltrans PeMS)',
    introduction: "In urban environments, efficient transportation relies on predicting congestion before it happens. Accurate traffic forecasting helps city planners optimize routing, reduce emissions, and prevent gridlock. The Traffic dataset is a classic benchmark in the machine learning community used to train models that can understand the complex, cascading nature of highway congestion.",
    contains: [
      "Traffic Occupancy Data: This dataset contains two years of continuous traffic occupancy measurements collected by the California Department of Transportation (Caltrans) through its Performance Measurement System (PeMS) across the San Francisco Bay Area freeway network.",
      "High-Frequency & High-Dimensional: The data is recorded at hourly intervals and forms a large-scale multivariate time series. It contains 862 distinct features, where each feature corresponds to a specific highway traffic sensor. The recorded values range from 0 to 1, representing the proportion of road occupancy (i.e., the percentage of the roadway occupied by vehicles) at each timestamp."
    ],
    importance: "The Traffic dataset is unique because of its underlying physical reality. Unlike financial or weather data, traffic sensors are connected by a literal road network. A traffic jam at one sensor will inevitably propagate to neighboring sensors down the highway in subsequent hours. This dataset challenges models to independently discover and map these hidden spatial-temporal correlations—learning how variables physically influence each other over time without being explicitly handed a map of the highway.",
    tasks: [
      { name: 'Forecasting', desc: 'The primary use case. It is a staple for long-term multivariate forecasting, where models must predict the continuous occupancy rates across all 862 sensors simultaneously, often hours or days into the future.' },
      { name: 'Classification', desc: 'As with the previous datasets, classification is not commonly associated with the Traffic dataset because the data consists of continuous occupancy percentages rather than discrete categories.' }, 
      { name: 'Imputation', desc: 'A very common secondary task. Highway sensors frequently lose power or connection in the real world. Researchers use this dataset to test algorithms that can intelligently fill in missing data points based on the readings of nearby sensors.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant. Models are frequently tested on their ability to detect abrupt, abnormal drops or spikes in road occupancy that indicate accidents, lane closures, or severe weather disruptions.' }
    ],
    research: "The Traffic dataset is heavily utilized in time series research to benchmark the memory limits and computational efficiency of new architectures. With 862 variables, it is significantly wider than the Electricity dataset (which has 321). In landmark papers introducing modern models like the Informer or Autoformer, the Traffic dataset is almost always included to prove that the proposed model can scale to massive dimensions without breaking down or running out of memory.",
    characteristics: "The defining characteristic of the Traffic dataset is its combination of extreme dimensionality (862 features) and strong spatial propagation patterns. It is the gold standard for testing whether a forecasting model can efficiently handle hundreds of highly correlated variables that physically interact with one another in a dense, real-world network."
  },
  exchange: {
    title: 'Exchange (Foreign Exchange Rates)',
    introduction: "The Exchange dataset is a fundamental benchmark in the time series community, representing the highly volatile and interconnected world of global finance. Predicting currency exchange rates is notoriously difficult because financial markets are influenced by a complex web of economic indicators, geopolitical events, and global trade dynamics. This dataset provides a chaotic, noise-heavy environment to test whether a machine learning model can find hidden predictive signals in financial data.",
    contains: [
      "Exchange Rate Data: This dataset contains more than 25 years of daily exchange rate records (typically from 1990 to 2016) for eight major international currencies, capturing long-term trends and fluctuations in global foreign exchange markets.",
      "Moderate Dimensionality: The data is recorded at a daily interval and forms a multivariate time series with 8 distinct features. Each feature represents the exchange rate of a specific currency—Australia, United Kingdom (British Pound), Canada, Switzerland, China, Japan, New Zealand, and Singapore—typically measured against the US Dollar (USD)."
    ],
    importance: "Unlike energy (ETTh1, Electricity) or traffic datasets, financial time series data usually lacks obvious, predictable seasonality. A transformer's temperature will reliably drop every night, and traffic will reliably spike every rush hour, but currency markets do not repeat themselves in clean, predictable daily cycles. The Exchange dataset forces machine learning models to rely on complex, long-term trends and the intricate cross-correlations between different global economies rather than simply memorizing repetitive habits.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is frequently used for multivariate long-term forecasting, where models attempt to predict the exchange rates of all eight countries simultaneously over future days or weeks.' },
      { name: 'Classification', desc: ' Classification is not commonly associated with this dataset, as the values represent continuous currency prices rather than discrete categorical labels.' },
      { name: 'Imputation', desc: 'While it can be used for missing data recovery, it is less common here than in sensor-based datasets (like Weather or Traffic). Daily financial closing prices are meticulously recorded by financial institutions and are rarely "lost" due to transmission failures.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant for identifying historical financial shocks, such as sudden market crashes, rapid currency devaluations, or unexpected policy changes by central banks.' }
    ],      
    research: "The Exchange dataset is a mandatory benchmark for assessing a model's performance on non-periodic data. When researchers propose new time series architectures (such as LSTNet, Informer, or Autoformer), they use the Exchange dataset to prove their model doesn't just cheat by memorizing obvious recurring seasons. It effectively demonstrates a model's ability to extract subtle, long-term trend components and cross-variable dependencies (for example, how a shift in the Australian Dollar might correlate with the New Zealand Dollar) from highly unpredictable inputs.", 
    characteristics: "The defining characteristic of the Exchange dataset is its aperiodicity and high volatility. Because it represents 8 major global economies reacting to real-world events, it serves as the ultimate test of a model's ability to handle financial unpredictability. It is small enough in dimensionality to train quickly, but mathematically complex enough to expose models that overfit to simple seasonal patterns."
  },
  ili: {
    title: 'ILI (Influenza-Like Illness)',
    introduction: "In public health, anticipating the spread of infectious diseases is critical for allocating medical resources, staffing hospitals, and planning vaccination campaigns. The Influenza-Like Illness (ILI) dataset is a standard benchmark used to train machine learning models to forecast the severity and timing of seasonal flu epidemics based on historical medical reporting.",
    contains: [
      "ILI Data: This dataset contains weekly records of influenza-like illness ratios collected by the Centers for Disease Control and Prevention (CDC) in the United States. It spans multiple flu seasons, capturing both mild and severe outbreaks.",
      "Low Dimensionality: The data is recorded at a weekly interval and forms a univariate time series with 7 distinct features, each representing different age groups or geographic regions."
    ],
    importance: "The ILI dataset provides a stark contrast to high-frequency engineering or energy datasets. Epidemics exhibit irregular seasonality—while the flu reliably happens every winter, the exact peak week, transmission speed, and overall severity vary wildly from year to year. This dataset is crucial for testing whether a machine learning model can capture broad, macroscopic seasonal trends without being thrown off by the erratic, year-to-year differences in the exact timing of outbreaks. ",
    tasks: [
      { name: 'Forecasting', desc: 'The absolute primary task. It is widely used for long-term multivariate forecasting, where models attempt to predict flu transmission rates several weeks or months into the future. ' },
      { name: 'Classification', desc: 'As with the other benchmark datasets, classification is not commonly associated with ILI, as the primary goal is predicting continuous patient ratios and case volumes, not discrete labels.' },
      { name: 'Imputation', desc: ' Not typically used. Weekly CDC public health data is highly curated and retrospectively corrected, meaning missing data gaps are rare compared to minute-by-minute physical sensor readings. ' }, 
      { name: 'Anomaly Detection', desc: 'Relevant for early warning systems. Models can be evaluated on their ability to detect anomalous early spikes that might indicate an unexpectedly severe outbreak or the emergence of a novel flu strain. ' }
    ],
    research: "In modern time series research, the ILI dataset is practically always included alongside high-frequency benchmarks (like ETTm1 or Traffic) to ensure a model is versatile. Because the data is recorded weekly, the total sequence length is drastically shorter than datasets recordedby the minute or hour. Researchers use the ILI dataset to prove that an architecture (like a modern Transformer) does not strictly require massive, dense, high-frequency data to learn temporal patterns, but can also excel in low-frequency, data-scarce scenarios. ",
    characteristics: "The defining characteristics of the ILI dataset are its low frequency (weekly) and its irregular periodicity. It prevents models from becoming lazy and over-relying on perfectly repetitive, high-frequency cycles (like a daily temperature drop). It forces architectures to focus on broader cyclical dynamics, making it an excellent testbed for epidemiological modeling and macro-level forecasting."
  },
  pemso3: {
    title: 'PEMS03 (Caltrans Traffic Graph - District 3)',
    introduction: "While traditional time series datasets treat variables as independent streams of data, the real world is highly interconnected. The PEMS03 dataset is a specialized traffic forecasting benchmark designed to capture these physical connections. It is a favorite among researchers building advanced models that need to understand not just when an event happens, but where it happens in relation to everything else on a physical road network.",
    contains: [
      "PEMS03: is a curated subset of data from the California Department of Transportation's Performance Measurement System (PeMS). Specifically, it tracks traffic flow (the volume of vehicles) across District 3 (North Central California).",
      "Time Series Data: It contains traffic flow readings from 358 specific highway sensors, recorded at high-frequency 5-minute intervals over several months.",
      "Spatial Graph (Adjacency Matrix): Unlike standard datasets, PEMS03 comes with a map. It includes a mathematical structure that defines the exact physical distances and road connections between all 358 sensors."
    ],
    importance: "PEMS03 is crucial for testing models that need to understand spatial-temporal dependencies. Traffic congestion is not just a function of time; it propagates through a network. A jam at one sensor can cause delays at others down the line. This dataset challenges models to learn these hidden relationships and predict future traffic flow based on both temporal patterns and spatial context.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is the standard for spatial-temporal forecasting, where models predict traffic flow 15, 30, 45, or 60 minutes into the future across the entire 358-sensor network simultaneously.' },
      { name: 'Classification', desc: ' As with other traffic and energy datasets, classification is not commonly associated with PEMS03 because the data consists of continuous vehicle counts, not distinct categories.' },
      { name: 'Imputation', desc: 'Often used for missing data recovery. Since physical road sensors frequently malfunction, models are tested on their ability to guess a broken sensors reading based on the traffic flowing through neighboring connected sensors.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant for smart city applications. It is used to detect unexpected traffic behavior—such as a sudden drop in flow that indicates an accident, road closure, or severe weather.' }
    ],
    research: "If a researcher is developing a Graph Neural Network (GNN) for time series, PEMS03 is a mandatory benchmark. While models like standard Transformers excel at processing time, GNNs excel at processing interconnected networks. PEMS03 is heavily utilized in landmark papers to prove that a new architecture can successfully fuse spatial math (the road network) with temporal math (the 5-minute updates) to outsmart traditional forecasting models.",
    characteristics: "The defining advantage of PEMS03 is its inclusion of a pre-defined spatial graph. This forces machine learning models to step outside of pure historical pattern-matching and actually learn the physical physics of the environment. It is the ultimate testbed for proving a model can handle complex, multi-dimensional ripple effects in a real-world infrastructure system."
  },
  pemso4: {
    title: 'PEMS04 (Caltrans Traffic Graph - District 4)',
    introduction: "While the standard \"Traffic\" dataset provides a massive, flat view of highway congestion, the PEMS04 dataset is designed specifically for spatial-temporal machine learning. Focusing on the notoriously congested San Francisco Bay Area, this dataset challenges models to understand traffic not just as numbers changing over time, but as physical waves of vehicles moving through a dense, interconnected urban road network.",
    contains: [
      "High-Frequency Readings: This dataset features continuous traffic measurements recorded at 5-minute intervals over a multi-month period from the California Department of Transportation's Performance Measurement System (PeMS).",
      "Graph Topology & Multi-Feature Nodes: It maps 307 specific highway sensors as nodes in a spatial graph, capturing three distinct features per sensor (traffic flow, average speed, and road occupancy) alongside a mathematical adjacency matrix defining the physical distances and road connections between them."
    ],
    importance: "The San Francisco Bay Area features highly complex infrastructure, including massive bridge bottlenecks, intersecting freeways, and extreme commute-hour variations. PEMS04 is important because it forces machine learning models to navigate this specific geographical complexity. If a major bridge backs up, the model must use the spatial graph to predict exactly how that delay will ripple backward through the 307-node network over the next hour.",
    tasks: [
      { name: 'Forecasting', desc: 'The primary use case. PEMS04 is a standard benchmark for spatial-temporal forecasting, where models must predict future traffic conditions (usually 15 to 60 minutes ahead) for the entire 307-sensor network simultaneously.' },
      { name: 'Classification', desc: 'As with other continuous traffic datasets, classification is not commonly associated with PEMS04, as the goal is to predict continuous vehicle metrics rather than distinct categories.' },
      { name: 'Imputation', desc: 'Frequently used for spatial data recovery. Models are tested on their ability to estimate the readings of a broken sensor by analyzing the traffic flowing through its immediate physical neighbors.' }, 
      { name: 'Anomaly Detection', desc: 'Highly relevant for identifying sudden spatial anomalies, such as severe accidents or sudden lane closures, which cause immediate, abnormal drops in speed and flow.' }
    ],
    research: "PEMS04 is practically mandatory for researchers developing Graph Neural Networks (GNNs) or Spatial-Temporal Graph Convolutional Networks (STGCNs). In research papers, PEMS04 is almost always benchmarked alongside PEMS03 and PEMS08. By testing a new model across all these different districts, researchers can prove that their architecture is versatile enough to learn the traffic physics of different city layouts, rather than just memorizing one specific map.",
    characteristics: "The defining advantage of PEMS04 is its combination of a complex urban graph (307 sensors) and multi-feature data (flow, speed, occupancy). This provides a much richer, more difficult spatial-temporal environment than single-variable datasets. It is the perfect testbed for proving that a model can successfully fuse complex geographical road maps with high-frequency time series data."
  },
  pemso7: {
    title: 'PEMS07 (Caltrans Traffic Graph - District 7)',
    introduction: "If the PEMS03 and PEMS04 datasets test a machine learning model's fundamental ability to understand road networks, the PEMS07 dataset is the ultimate stress test. Focusing on District 7 in California—which encompasses the notoriously dense and gridlocked highways of Los Angeles—this dataset challenges models to predict traffic patterns in one of the most complex, high-volume transportation networks in the world.",
    contains: [
      "High-Frequency Traffic Flow: It features continuous traffic flow readings recorded at 5-minute intervals over a multi-month period, extracted from the California Department of Transportation's Performance Measurement System (PeMS).",
      "Massive Scale Graph Network: The data maps a massive web of 883 distinct highway sensors as nodes, accompanied by an intricate mathematical adjacency matrix defining the physical distances and complex interconnected routing across the Los Angeles metropolis."
    ],
    importance: "Los Angeles traffic is highly volatile and densely interconnected. A single accident on one freeway can cause cascading traffic jams that ripple across dozens of other interconnected highways. PEMS07 is important because of its sheer scale. It forces machine learning models to track thousands of simultaneous physical interactions across a vast urban environment, ensuring that a model's understanding of \"traffic physics\" doesn't break down when applied to a sprawling metropolis.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is a rigorous benchmark for spatial-temporal forecasting, where models must simultaneously predict the future traffic flow across all 883 sensors for the next 15 to 60 minutes.' },
      { name: 'Classification', desc: 'As with other continuous vehicle tracking datasets, classification is not commonly associated with PEMS07, since the goal is predicting numeric flow rates rather than categorical labels.' },
      { name: 'Imputation', desc: 'Heavily used for missing data recovery. In a network of nearly 900 sensors, hardware failures are constant. Models use this dataset to practice guessing a broken sensor\'s data by looking at the traffic flow of its surrounding neighbors.' }, 
      { name: 'Anomaly Detection', desc: 'Highly relevant for smart city management. It is used to quickly identify large-scale traffic anomalies, such as major multi-lane pileups or extreme weather-induced gridlock.' }
    ],
    research: "In modern time series research, PEMS07 is used primarily to benchmark the computational scalability of Graph Neural Networks (GNNs) and Spatial-Temporal architectures. Processing the cross-correlations of 883 physical nodes at 5-minute intervals requires an immense amount of memory. Researchers use PEMS07 to prove that their newly proposed models are not just accurate, but highly optimized and capable of running in real-time on massive, city-scale infrastructure.",
    characteristics: "The defining characteristic of PEMS07 is its massive spatial scale (883 nodes) combined with high-frequency updates. It acts as the \"heavyweight\" benchmark in the PeMS family. If a spatial-temporal model can achieve high forecasting accuracy on PEMS07 without suffering from computational bottlenecks, it is generally considered ready for real-world, large-scale deployment."
  },
  pemso8: {
    title: 'PEMS08 (Caltrans Traffic Graph - District 8)',
    introduction: "While the massive PEMS07 dataset acts as a heavyweight stress test for machine learning models, the PEMS08 dataset serves as a highly efficient, compact testing ground. Focusing on District 8 in California (which covers the San Bernardino and Riverside areas), this dataset allows researchers to tackle the complexities of spatial-temporal traffic forecasting without the overwhelming computational costs of city-scale data.",
    contains: [
      "High-Frequency Multi-Metric Readings: It features continuous traffic readings recorded at high-frequency 5-minute intervals over a multi-month period, capturing traffic flow, average speed, and road occupancy from the California Department of Transportation's Performance Measurement System (PeMS).",
      "Compact Graph Network: The data maps 170 specific highway sensors as nodes, complete with a critical mathematical adjacency matrix that defines the physical distances and exact road connections between them."
    ],
    importance: "The highway systems in the San Bernardino and Riverside regions serve as major arterial routes connecting suburban areas to larger urban centers. Because the PEMS08 dataset features fewer nodes (170) compared to PEMS03 or PEMS07, it provides a \"lighter\" but mathematically identical environment. It is incredibly important because it allows researchers to rapidly prototype, train, and test complex spatial models on real-world highway physics without requiring massive supercomputers.",
    tasks: [
      { name: 'Forecasting', desc: 'The primary use case. PEMS08 is a standard for spatial-temporal forecasting, where models predict short-term to medium-term future traffic conditions (15, 30, 45, or 60 minutes ahead) across the 170-node network.' },
      { name: 'Classification', desc: 'As with the rest of the PeMS family, classification is not commonly associated with PEMS08, as the objective is to predict continuous traffic metrics rather than discrete categories.' },
      { name: 'Imputation', desc: 'Frequently used to test missing data recovery. The model acts as a digital backup, estimating the readings of a broken or offline sensor based on the traffic flowing through its connected neighbors.' }, 
      { name: 'Anomaly Detection', desc: 'Used to identify localized disruptions, such as accidents or unexpected lane closures, by spotting abrupt, non-seasonal changes in the traffic flow.' }
    ],
    research: "In Spatial-Temporal Graph Neural Network (STGCN) research, PEMS08 is almost always benchmarked as a set alongside PEMS03, PEMS04, and PEMS07. Because of its manageable 170-node size, researchers frequently use PEMS08 as their baseline dataset to tune model parameters, iterate on new architectural designs, and debug their code before running highly expensive, multi-day training jobs on the massive PEMS07 dataset.",
    characteristics: "The defining advantage of PEMS08 is that it is compact but topologically complex. It retains the rigorous mathematical challenges of a physical road graph and high-frequency (5-minute) data but requires significantly less memory and computing power to process. It is the perfect entry-level graph dataset for students, researchers, and developers entering the spatial-temporal forecasting space."
  },

  'm4-yearly': {
    title: 'M4-Yearly (Makridakis Competition - Yearly)',
    introduction: "The Makridakis (M) Competitions are widely considered the \"Olympics\" of time series forecasting. While datasets like ETTh1 or Traffic test a model's ability to process massive, high-frequency sensor networks, the M4-Yearly dataset serves as a reality check for real-world business and economic forecasting. It provides a diverse, unpredictable environment to test whether modern machine learning models can actually outperform traditional statistical methods.",
    contains: [
      "Data Structure: Unlike the multivariate sensor datasets, these series are entirely univariate (single variables tracked over time).",
      "Frequency: The data is recorded at yearly intervals.",
      "Domains: The series are sourced from a wide variety of real-world sectors, including demographics, finance, industry, macroeconomics, and microeconomics. Because they come from different domains, the historical lengths of the individual series vary significantly."
    ],
    importance: "Yearly data is uniquely challenging because it lacks typical seasonality. There are no daily temperature drops, weekly traffic patterns, or monthly sales cycles to rely on. Instead, models must understand long-term historical trends, macroeconomic cycles, and abrupt structural shifts. It is incredibly important because it exposes models that overfit to dense, high-frequency data but fail at fundamental, real-world business planning.",
    tasks: [
      { name: 'Forecasting', desc: 'The absolute primary use case. Despite the yearly interval, this dataset is famously used for short-term forecasting. Because the series are univariate and often relatively short, models are typically challenged to predict just a few steps into the future (specifically, a 6-year horizon in the official competition).' },
      { name: 'Classification', desc: 'Classification is not associated with the M4 dataset, as it consists entirely of numerical target variables for regression/forecasting.' },
      { name: 'Imputation', desc: 'Not commonly used. The M4 competition data was heavily curated and provided as contiguous, pre-cleaned blocks, meaning missing data recovery is not the focus here.' },
      { name: 'Anomaly Detection', desc: 'Rarely used for this task. While the dataset contains historical anomalies (like economic crashes), the rigid focus is purely on future horizon prediction.' }
    ],
    research: "In the time series community, M4-Yearly is the ultimate benchmark for generalization. Researchers use this dataset to prove that their new neural network or Transformer model isn't just hyper-optimized for one specific type of data (like weather). Because the dataset contains 23,000 completely different series, a model must be highly adaptable. Furthermore, researchers frequently benchmark against M4-Yearly to prove their complex deep-learning architecture can actually beat simple, highly efficient statistical baselines (like ARIMA or Exponential Smoothing), which traditionally dominate yearly data.",
    characteristics: "The defining characteristic of M4-Yearly is its massive cross-sectional diversity (23,000 series) combined with its univariate, low-frequency nature. It strips away the complex spatial graphs and highly correlated variables of other datasets, forcing models to rely entirely on their ability to extract pure temporal trends from limited historical data."
  },
  'm4-quarterly': {
    title: 'M4-Quarterly (Makridakis Competition - Quarterly)',
    introduction: "In the corporate and economic world, time is typically measured in quarters. Every three months, public companies release earnings reports, governments publish GDP growth, and retailers assess their seasonal performance. The M4-Quarterly dataset captures this fundamental rhythm of the global economy, serving as a rigorous and highly realistic benchmark for business and financial forecasting.",
    contains: [
      "Data Structure: Like its yearly counterpart, the data is entirely univariate, meaning each series tracks only a single variable over time.",
      "Frequency: The data is recorded at quarterly intervals (four data points per year).",
      "Domains: The series represent a massive cross-section of real-world sectors, heavily featuring macroeconomics, microeconomics, finance, industry, and demographic data."
    ],
    importance: "Quarterly data introduces a very specific and challenging type of seasonality. Unlike yearly data (which has no repeating seasons) or daily data (which repeats constantly), quarterly data features distinct \"step-wise\" cycles — such as a reliable spike in retail sales every Q4, followed by a slump in Q1. This dataset is critically important because it challenges machine learning models to balance these recurring seasonal spikes against broader, multi-year economic trends.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. The dataset is famous for short-to-medium term forecasting, where models are typically challenged to predict exactly 8 quarters (two years) into the future based on limited historical data.' },
      { name: 'Classification', desc: 'Classification is not associated with this dataset, as the goal is entirely focused on predicting continuous numerical values for future time steps.' },
      { name: 'Imputation', desc: 'Not commonly used. Because this data was prepared for a major forecasting competition, it was provided as pre-cleaned, contiguous blocks, meaning researchers do not use it to practice missing data recovery.' },
      { name: 'Anomaly Detection', desc: 'Rarely used for this task. While economic shocks do exist in the data, the rigid, standardized focus of the dataset is purely on predicting the future horizon.' }
    ],
    research: "In time series research, M4-Quarterly is heavily utilized to test a model's cross-domain adaptability. Because it contains 24,000 completely distinct series, a neural network cannot simply memorize the behavior of one specific industry. Researchers benchmark against this dataset to prove that their deep learning models can successfully identify quarterly seasonality across thousands of different contexts, and ultimately beat highly efficient, traditional statistical methods (like ARIMA or the Theta method) which historically dominate quarterly financial forecasting.",
    characteristics: "The defining advantage of M4-Quarterly is its combination of massive cross-sectional diversity (24,000 series) and distinct quarterly seasonality. It strips away the overwhelming noise of high-frequency minute-by-minute data, forcing models to focus on the actionable, medium-term strategic forecasting that actually drives real-world business decisions."
  },
  'm4-monthly': {
    title: 'M4-Monthly (Makridakis Competition - Monthly)',
    introduction: "In the world of business, sales, and supply chain management, the \"month\" is the standard unit of measurement. It provides the perfect middle ground — smoothing out the chaotic, day-to-day noise of consumer behavior while remaining agile enough to capture changing seasonal trends. The M4-Monthly dataset is the ultimate testing ground for this kind of real-world operational forecasting, serving as the largest and most widely analyzed subset of the famous M4 Competition.",
    contains: [
      "Data Structure: The data is entirely univariate, meaning each series tracks only a single metric over time.",
      "Frequency: The data is recorded at monthly intervals (12 data points per year).",
      "Domains: The series are drawn from a vast array of real-world sectors, including microeconomics, macroeconomics, finance, industry, and demographics."
    ],
    importance: "Monthly data introduces strong, highly predictable 12-period seasonality. Whether it is a reliable spike in retail sales every December or a surge in airline travel every July, monthly data is heavily driven by the calendar. This dataset is critically important because it challenges machine learning models to cleanly separate these repeating, 12-month seasonal cycles from underlying, long-term business growth or decay trends.",
    tasks: [
      { name: 'Forecasting', desc: 'The absolute primary use case. It is a benchmark standard for short-to-medium term forecasting, where models are specifically tasked with predicting the next 18 months into the future based on the historical data of each series.' },
      { name: 'Classification', desc: 'As with the rest of the M4 family, classification is not associated with this dataset, since the goal is continuous numerical prediction rather than categorical labeling.' },
      { name: 'Imputation', desc: 'Not commonly used. The competition data was provided as pre-cleaned, contiguous blocks, so researchers do not use it to practice missing data recovery.' },
      { name: 'Anomaly Detection', desc: 'Rarely used. While real-world monthly data contains anomalies, the strict focus of this dataset is purely on predicting the future horizon accurately.' }
    ],
    research: "In modern time series research, M4-Monthly holds historical significance. It is heavily utilized to test global forecasting models — architectures that train on thousands of different series simultaneously rather than building a separate model for each one. Researchers use this massive 48,000-series dataset to prove that their deep learning models (like recurrent neural networks or Transformers) can successfully \"cross-learn\" seasonal patterns from a huge variety of industries and apply them to out-predict traditional, single-series statistical methods.",
    characteristics: "The defining advantage of M4-Monthly is its sheer volume (48,000 series) combined with its strong 12-month seasonality. Because it represents the most common frequency used in global business planning, demonstrating high accuracy on M4-Monthly is often considered proof that a forecasting model is ready for highly valuable, commercial-grade deployment."
  },
  'm4-weekly': {
    title: 'M4-Weekly (Makridakis Competition - Weekly)',
    introduction: "In business and economics, weekly data represents a unique operational cadence. It bridges the gap between the chaotic volatility of daily metrics and the smoothed-out, strategic trends of monthly reports. The M4-Weekly dataset tests a machine learning model's ability to handle this tricky middle ground, which is critical for real-world tasks like inventory management, workforce scheduling, and short-term financial tracking.",
    contains: [
      "Data Structure: The data is completely univariate, meaning each series tracks only a single metric over time.",
      "Frequency: The data is recorded at weekly intervals.",
      "Domains: Like the rest of the M4 family, these series represent real-world data drawn from various sectors, primarily finance, microeconomics, macroeconomics, and industry."
    ],
    importance: "Weekly data is notoriously difficult to forecast because it introduces non-integer seasonality. While a year divides neatly into 4 quarters or 12 months, a year contains approximately 52.14 weeks. This slight offset means that holidays, end-of-month effects, and seasonal shifts do not align perfectly with the same week every year. This dataset is important because it challenges models to navigate these shifting, complex seasonal alignments without losing track of the underlying trends.",
    tasks: [
      { name: 'Forecasting', desc: 'The undisputed primary use case. It is heavily utilized for short-term forecasting, where models are specifically challenged to predict exactly 13 weeks (roughly one business quarter) into the future based on historical patterns.' },
      { name: 'Classification', desc: 'Classification is not associated with this dataset, as the goal is exclusively to predict continuous numerical values for future time steps.' },
      { name: 'Imputation', desc: 'Not commonly used. The M4 competition data was provided as pre-cleaned, contiguous blocks, so researchers do not use this dataset to practice missing data recovery.' },
      { name: 'Anomaly Detection', desc: 'Rarely used. While real-world anomalies exist within the data, the rigid focus of this dataset is purely on accurately predicting the future 13-week horizon.' }
    ],
    research: "In modern time series research, M4-Weekly is often used to test a model's data efficiency. While deep learning models and Transformers excel on the M4-Monthly dataset because they have 48,000 different series to learn from, the M4-Weekly dataset only offers 359 series. Researchers use this benchmark to prove that their complex forecasting architectures can still perform well and avoid overfitting even when the available cross-sectional data is relatively scarce.",
    characteristics: "The defining characteristics of M4-Weekly are its tricky 52-week seasonality and its small sample size (359 series). It strips away the luxury of massive data volume, forcing machine learning models to be highly mathematically flexible and efficient. It is an excellent testbed for proving that a model can handle the awkward, shifting temporal patterns that define real-world weekly logistics."
  },
  'm4-daily': {
    title: 'M4-Daily (Makridakis Competition - Daily)',
    introduction: "In the fast-paced world of retail, finance, and digital services, critical operational decisions are made every single day. The M4-Daily dataset captures the volatile, high-frequency nature of daily business metrics, serving as a vital benchmark for machine learning models tasked with navigating the chaotic day-to-day fluctuations of the real-world economy.",
    contains: [
      "Data Structure: Like the rest of the M4 family, the data is strictly univariate, meaning each series tracks only a single variable over time.",
      "Frequency: The data is recorded at daily intervals.",
      "Domains: The series span a wide variety of sectors, heavily featuring financial markets, microeconomics, macroeconomics, and industry data."
    ],
    importance: "Daily data is notoriously noisy and heavily influenced by human behavior. It uniquely features overlapping seasonal patterns, such as a strong \"day-of-the-week\" effect (e.g., high sales on Saturdays, a sharp drop on Sundays) interacting with longer yearly trends. This dataset is important because it forces machine learning models to successfully filter out random daily noise while identifying these multi-layered, interacting seasonal cycles.",
    tasks: [
      { name: 'Forecasting', desc: 'The absolute primary use case. It is a benchmark standard for short-term forecasting, where models are specifically challenged to predict exactly 14 days (two full weeks) into the future based on the historical data of each series.' },
      { name: 'Classification', desc: 'As with the other M4 datasets, classification is not associated with this dataset, since the objective is strictly continuous numerical prediction rather than categorical labeling.' },
      { name: 'Imputation', desc: 'Not commonly used. The M4 competition data was provided as highly curated, pre-cleaned blocks, so researchers do not use this dataset to practice missing data recovery.' },
      { name: 'Anomaly Detection', desc: 'Rarely used. While real-world daily data is prone to unexpected spikes (like a sudden stock market drop), the rigid focus of this dataset is purely on predicting the future 14-day horizon.' }
    ],
    research: "M4-Daily is heavily utilized in time series research to evaluate a model's performance on high-frequency univariate data. Researchers use this dataset to prove that their architectures can rapidly adapt to sudden, short-term volatility without losing sight of the underlying weekly trends. Because daily data is so erratic, this dataset is a crucial benchmark for proving that a complex neural network can actually outperform highly tuned, traditional statistical models that historically excel at daily forecasting.",
    characteristics: "The defining characteristics of M4-Daily are its strong 7-day seasonality and its inherently volatile nature. With over 4,000 distinct series, it provides a robust, diverse testing ground for operational forecasting, ensuring that a machine learning model is agile enough to handle the unpredictable realities of daily business management."
  },
  'm4-hourly': {
    title: 'M4-Hourly (Makridakis Competition - Hourly)',
    introduction: "In modern business, some operations move too fast to be measured by the day. Metrics like server loads, call center volumes, and energy spot prices require constant, hour-by-hour monitoring. The M4-Hourly dataset bridges the gap between traditional business forecasting and high-frequency data tracking, challenging machine learning models to predict fast-moving operational metrics in real-time.",
    contains: [
      "Data Structure: As with all M4 subsets, the data is entirely univariate, meaning each series tracks a single distinct metric over time.",
      "Frequency: The data is recorded at hourly intervals (24 data points per day).",
      "Domains: These series are drawn from real-world sectors, primarily featuring microeconomics, macroeconomics, finance, and industry data."
    ],
    importance: "Hourly data is uniquely complex because it almost always features dual seasonality. For example, a business metric might experience a daily cycle (spiking every day at noon) that is nested inside a weekly cycle (dropping completely on the weekends). This dataset is important because it forces machine learning models to untangle these overlapping seasonal patterns without losing sight of the immediate, hour-to-hour trend.",
    tasks: [
      { name: 'Forecasting', desc: 'The absolute primary use case. The dataset serves as a standard benchmark for short-term forecasting, where models are specifically tasked with predicting exactly 48 hours (two full days) into the future based on historical behavior.' },
      { name: 'Classification', desc: 'Classification is not associated with this dataset, as the objective is entirely focused on predicting continuous numerical values for future time steps.' },
      { name: 'Imputation', desc: 'Not commonly used. Because it was curated for a major forecasting competition, the data was provided in clean, contiguous blocks, meaning researchers do not use it to practice missing data recovery.' },
      { name: 'Anomaly Detection', desc: 'Rarely used. While unexpected spikes occur in real-world hourly data, the rigid focus of this dataset is strictly on accurate future-horizon prediction.' }
    ],
    research: "In time series research, M4-Hourly is used to test how well a model handles univariate high-frequency data. While models like Transformers are often tested on hourly sensor datasets (like ETTh1), those datasets have multiple variables (multivariate) to help the model learn. M4-Hourly forces the model to predict the future using only a single historical timeline. Researchers use this benchmark to prove that their models can extract complex, overlapping seasonalities (like 24-hour and 168-hour cycles) from highly limited input data.",
    characteristics: "The defining characteristics of M4-Hourly are its dual seasonality and its relatively compact size (414 series). It strips away the complex spatial graphs of traffic datasets and the cross-correlations of energy datasets, providing a pure, difficult test of a model's ability to forecast fast-moving, real-world operational metrics using only historical time patterns."
  },

  'ethanol-concentration': {
    title: 'EthanolConcentration (UEA Classification Archive)',
    introduction: "Time series machine learning isn't just for tracking traffic or stock prices; it is also a powerful tool in chemistry and quality control. The EthanolConcentration dataset focuses on the food and beverage industry — specifically, verifying the authenticity of Scotch whisky. Because producers must legally ensure their spirits meet strict alcohol percentage requirements, this dataset was created to train machine learning models to non-invasively detect alcohol concentrations through sealed glass bottles.",
    contains: [
      "Data Structure: It is a multivariate dataset with 3 features, which represent three repeated spectrometer readings taken through the bottle.",
      "Sequence Length: Instead of tracking minutes or hours, the \"time\" steps in this sequence represent light wavelengths. Each sequence is highly detailed, containing 1,751 sequential data points representing the light spectrum.",
      "The Target: The goal is to classify the sample into one of 4 distinct categories based on its true ethanol concentration: 35%, 38%, 40%, or 45%."
    ],
    importance: "This dataset brilliantly illustrates how time series architectures can be applied to functional data like spectrometry. It is highly realistic and intentionally noisy. When the data was collected, no special attempts were made to avoid the seams, embossing, or varying glass thickness of the physical whisky bottles. It is incredibly important because it challenges a machine learning model to ignore the random physical noise of the glass and isolate the incredibly subtle, underlying chemical signature of the alcohol.",
    tasks: [
      { name: 'Classification', desc: 'The absolute primary use case. This dataset is a standard benchmark for multivariate time series classification, where models must ingest the 1,751-step sequence and accurately output the correct discrete category (e.g., "This is a 40% concentration bottle").' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. Because the sequence represents a static chemical spectrum across wavelengths rather than events changing in the future, predicting future steps is not logically applicable here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Lab-grade spectrometers record continuous, highly controlled sequences, meaning missing data points are extremely rare compared to wireless outdoor sensors.' },
      { name: 'Anomaly Detection', desc: 'Can be adapted for quality assurance to detect "forged" or anomalous samples — for instance, flagging a batch of spirits that unexpectedly drops below the legal 40% threshold.' }
    ],
    research: "In the time series classification (TSC) community, EthanolConcentration is frequently used to test the limits of deep learning classifiers like InceptionTime, ResNet, or modern Time Series Transformers. Because the sequences are very long (1,751 steps), traditional recurrent models (like RNNs) often struggle with \"vanishing gradients\" — forgetting the beginning of the sequence before they reach the end. Researchers use this dataset to prove that their proposed classification models have the memory capacity and computational efficiency to handle long-sequence data without breaking down.",
    characteristics: "The defining characteristics of the EthanolConcentration dataset are its long sequence length and its cross-domain application. It takes time series algorithms out of the computer lab and puts them into a realistic, noisy, physical testing environment. It is an excellent benchmark for proving that a classification model can achieve highly precise, real-world generalization despite environmental interference."
  },

  'face-detection': {
    title: 'FaceDetection (UEA Classification Archive)',
    introduction: "Time series machine learning is not limited to tracking financial markets or infrastructure; it is also a powerful tool in neuroscience and brain-computer interfaces. The FaceDetection dataset originates from a cognitive science experiment where researchers used Magnetoencephalography (MEG) to record the magnetic fields produced by electrical activity in the brain. The core objective is fascinating: decoding human perception by determining what a person is looking at based purely on their brainwave patterns.",
    contains: [
      "Data Structure: It is a highly multivariate dataset containing 144 features, which represent the continuous readings from 144 distinct MEG sensors placed around the subject's head.",
      "Sequence Length: The sequences are very short, rapid bursts of high-frequency data. Each sequence is exactly 62 data points long, representing a 1.5-second window of brain activity (recorded during and immediately before the image was shown).",
      "The Target: The goal is a strict binary classification task with 2 categories: \"Face\" (the subject saw a recognizable face) or \"Scramble\" (the subject saw a scrambled image)."
    ],
    importance: "Brainwave data is notoriously noisy, chaotic, and varies drastically from one person to another. When a subject looks at a face, the \"recognition\" signal in their brain is buried beneath a massive amount of unrelated neurological noise (such as breathing, blinking, or random wandering thoughts). This dataset is critically important because it challenges machine learning models to filter out this extreme background noise and isolate a universal, underlying biological pattern that indicates visual recognition across multiple different people.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must ingest the 144-channel, 62-step sequence of brainwaves and accurately classify which of the two visual stimuli the subject was experiencing.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequences represent a brief, contained reaction to a specific image, meaning predicting "future" brainwaves is not the objective here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Lab-grade medical sensors continuously record data during the brief 1.5-second trial, making missing data gaps highly uncommon compared to outdoor industrial sensors.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly meant for classification, the underlying algorithms used to solve it are highly relevant for anomaly detection in healthcare — such as monitoring continuous brainwaves to detect the early onset of epileptic seizures.' }
    ],
    research: "In the time series classification (TSC) community, the FaceDetection dataset is frequently used to benchmark a model's ability to handle high-dimensional, short-sequence data. Because the dataset has 144 features but only 62 time steps per feature, machine learning models are highly susceptible to \"overfitting\" — memorizing the training data instead of learning the true biological pattern. Researchers use this dataset to prove that their models (such as InceptionTime, MiniRocket, or modern Transformers) can successfully generalize across complex medical data without being confused by the high number of overlapping variables.",
    characteristics: "The defining characteristics of the FaceDetection dataset are its high dimensionality (144 sensors) and its extreme signal-to-noise ratio. It bridges the gap between machine learning and cognitive science, providing a rigorously difficult testbed to prove that time series algorithms are capable of decoding complex, unseen human biological states."
  },

  'handwriting': {
    title: 'Handwriting (UEA Classification Archive)',
    introduction: "In the realms of human-computer interaction and wearable technology, recognizing physical gestures is a massive challenge. While most people associate \"handwriting recognition\" with optical character recognition (OCR) scanning ink on paper, the Handwriting time series dataset takes a different approach. It focuses on motion, capturing how a person's hand physically moves through space as they write, challenging machine learning models to decode complex human intention purely from kinetic sensor data.",
    contains: [
      "Data Structure: It is a multivariate dataset containing 3 distinct features, which represent the 3-axis accelerometer readings (X, Y, and Z spatial coordinates) from the smartwatch.",
      "Sequence Length: Each instance is exactly 152 data points long, representing a brief, high-frequency recording window capturing a single continuous writing motion.",
      "The Target: The goal is a highly complex 26-class classification task, where the model must determine exactly which letter of the English alphabet (from 'a' to 'z') the user was writing based solely on the wrist's acceleration patterns."
    ],
    importance: "Motion sensor data is inherently noisy and subjective. Every individual has a slightly different handwriting style — some write quickly, some press hard, and some have natural kinetic tremors. This dataset is critically important because it challenges a machine learning model to filter out the unique, idiosyncratic variations of the writer and identify the universal, underlying \"shape\" of the letter's motion trajectory.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must ingest the 152-step, 3-dimensional sequence and accurately output one of the 26 discrete alphabet categories.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequence represents a self-contained, completed physical gesture, so predicting the "future" spatial coordinates is not logically applicable to the core problem.' },
      { name: 'Imputation', desc: 'Not commonly associated. Because the smartwatch sequences are recorded over a very brief window, missing data gaps are rare, meaning researchers do not typically use this dataset to practice data recovery.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly meant for classification, the underlying algorithms used to solve it are highly relevant for biometric security — such as verifying a user\'s identity by analyzing their unique handwriting motion signature and flagging unauthorized users as anomalies.' }
    ],
    research: "In the Time Series Classification (TSC) community, the Handwriting dataset is famous for being incredibly difficult due to its extreme data scarcity. It features an inverted split: there are only 150 training samples compared to 850 testing samples. Because there are 26 classes but so few training examples, deep learning models are highly susceptible to \"overfitting\" (memorizing the training data instead of learning the gestures). Researchers use this dataset specifically to prove that their models (such as ROCKET, HIVE-COTE, or Time Series Transformers) are highly data-efficient and can learn robust, generalizable features from a severely limited training set.",
    characteristics: "The defining characteristics of the Handwriting dataset are its high class count (26 classes) combined with its tiny training set (150 instances). It forces machine learning architectures to be incredibly mathematically efficient. It is the perfect benchmark for proving that a classification model can achieve high accuracy in real-world wearable tech applications where collecting massive amounts of labeled training data is expensive or impossible."
  },

  'heartbeat': {
    title: 'Heartbeat (UEA Classification Archive)',
    introduction: "Time series machine learning is revolutionizing non-invasive diagnostics in healthcare. While the electrocardiogram (ECG) is famous for tracking electrical heart activity, the Heartbeat dataset focuses on a different clinical tool: the phonocardiogram (PCG). By recording the actual physical sounds of a beating heart, this dataset challenges machine learning models to act as an expert cardiologist, listening for the subtle acoustic murmurs that indicate underlying cardiovascular disease.",
    contains: [
      "Data Structure: Instead of raw audio waveforms, the data has been converted into a spectrogram. It is a multivariate dataset containing 61 distinct features, where each feature represents a specific acoustic frequency band.",
      "Sequence Length: Each instance is exactly 405 data points long, representing the sequential time steps of a standardized 5-second audio recording.",
      "The Target: The goal is a strict binary classification task with 2 categories: \"Normal\" (healthy heart sounds) or \"Abnormal\" (patients with confirmed cardiac diagnoses, such as heart valve defects or coronary artery disease)."
    ],
    importance: "Real-world medical audio is notoriously messy. The recordings in this dataset were collected in both clinical and non-clinical environments from various locations on the patients' bodies (such as the aortic or mitral areas). Consequently, the data is filled with environmental interference, breathing sounds, talking, and stethoscope friction. This dataset is critically important because it challenges machine learning models to filter out severe background noise and isolate the true, underlying acoustic signature of a damaged heart valve.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must ingest the 61-channel, 405-step frequency sequence and accurately classify whether the patient\'s heart sounds are healthy or pathological.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequences represent a brief, self-contained diagnostic recording, meaning predicting the "future" acoustic frequencies is not logically applicable here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Because the audio is recorded as a continuous 5-second clip, missing data gaps are extremely rare compared to outdoor wireless network sensors.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly formatted for classification, the underlying algorithms used to solve it are highly relevant for smart-health wearables (like a digital stethoscope) designed to continuously monitor a patient and flag anomalous acoustic patterns for immediate medical review.' }
    ],
    research: "In the Time Series Classification (TSC) community, the Heartbeat dataset is frequently used to benchmark a model's ability to process frequency-domain audio data. Researchers use this dataset to prove that their architectures (such as InceptionTime, ROCKET, or modern Time Series Transformers) are not just limited to processing physical sensor data or stock prices, but can successfully decode complex, noisy spectrograms to assist in life-saving medical diagnostics.",
    characteristics: "The defining characteristics of the Heartbeat dataset are its high dimensionality (61 frequency bands) and its extreme environmental noise. It bridges the gap between traditional time series analysis and audio processing, providing a rigorously difficult testbed to prove that machine learning models are ready for real-world, noisy clinical deployment rather than just perfectly controlled laboratory environments."
  },

  'japanese-vowels': {
    title: 'JapaneseVowels (UEA Classification Archive)',
    introduction: "Time series machine learning bridges the gap between raw data and human biometrics, playing a crucial role in modern speech recognition systems. The JapaneseVowels dataset is a classic benchmark in the audio processing and machine learning communities. Originally curated for multidimensional curve classification, it challenges models to act as a digital biometric lock, identifying exactly who is speaking based on the subtle, underlying time-frequency patterns of their voice.",
    contains: [
      "Data Structure: Instead of raw audio waveforms, the data has been transformed into a multivariate dataset containing 12 distinct features. These represent 12-degree Linear Prediction Coefficients (LPC cepstrum) — a standard mathematical method used to represent the acoustic envelope of human speech.",
      "Sequence Length: Because humans speak at different speeds, the sequences naturally vary in length, ranging from 7 to 29 time steps (frames). In standard UEA benchmarking, these are typically padded to a uniform maximum length of 29 steps.",
      "The Target: The goal is a highly specific 9-class classification task, where the model must determine exactly which of the 9 male speakers is talking based solely on their LPC sequence."
    ],
    importance: "Human speech is incredibly dynamic. Even when the exact same person says the exact same word twice, the speed, pitch, and length of the utterance will subtly change. This dataset is critically important because it challenges machine learning models to handle variable-length, elastic sequences. A successful model cannot just memorize specific timestamps; it must understand the fundamental \"shape\" and acoustic trajectory of the speaker's voice, regardless of how quickly they spoke the vowels.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must ingest the 12-channel acoustic sequence and accurately classify the correct speaker among the 9 available categories.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequences represent a brief, self-contained spoken utterance, meaning predicting "future" acoustic coefficients is not logically applicable to the core problem.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Because the data is extracted from high-quality, continuous microphone recordings of a single brief utterance, missing data gaps are extremely rare.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly formatted for classification, the underlying algorithms used to solve it are highly relevant for biometric security (speaker verification) — such as continuously monitoring audio to flag an "imposter" voice as an anomaly.' }
    ],
    research: "In the Time Series Classification (TSC) community, the JapaneseVowels dataset is frequently used to benchmark a model's ability to process short, dynamically shifting multivariate sequences. Researchers use this dataset to prove that their architectures (such as Time Series Transformers, ResNet, or models using Dynamic Time Warping) can effectively align and compare sequential data that naturally expands and contracts in time, proving the model is robust to natural human variation.",
    characteristics: "The defining characteristics of the JapaneseVowels dataset are its acoustic frequency features (12 LPCs) and its naturally varying sequence lengths. It strips away the massive scale of continuous, conversational speech recognition and provides a highly focused, mathematically rigorous testbed for proving a time series model can reliably identify complex, underlying biometric signatures."
  },

  'pems-sf': {
    title: 'PEMS-SF (UEA Classification Archive)',
    introduction: "While traffic data is often used to forecast future congestion, the PEMS-SF dataset approaches transportation from a completely different angle: classification. Extracted from the California Department of Transportation's Performance Measurement System (PeMS), this dataset challenges machine learning models to act as temporal detectives. Instead of predicting what traffic will look like tomorrow, the model must look at a single, isolated day of highway activity and deduce exactly what day of the week it was.",
    contains: [
      "Data Structure: It is a massively multivariate dataset with 963 distinct features, representing the continuous road occupancy rates measured by 963 different physical highway sensors.",
      "Sequence Length: The data is recorded at 10-minute intervals. Because each instance covers a full 24-hour period, every daily sequence is exactly 144 data points long.",
      "The Target: The goal is a highly specific 7-class classification task, where the model must determine the exact day of the week (Monday through Sunday) based solely on the daily traffic occupancy pattern."
    ],
    importance: "Traffic is deeply tied to human routine. A Tuesday morning rush hour looks very different from a Sunday afternoon, but a Monday and a Wednesday might look almost identical to the untrained eye. PEMS-SF is critically important because it tests a model's ability to extract subtle, macro-level human behaviors from overwhelming amounts of data. The model must process the interconnected ripples of nearly 1,000 sensors simultaneously to find the hidden, systemic signatures that distinguish one day from another.",
    tasks: [
      { name: 'Classification', desc: 'The absolute primary use case. Models must ingest the massive 963-sensor, 144-step sequence and correctly classify the specific day of the week (labeled 1 to 7).' },
      { name: 'Forecasting', desc: 'While other PeMS datasets (like PEMS04 or PEMS08) are heavily used to predict future traffic flow, forecasting is not associated with this specific PEMS-SF classification benchmark.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this specific formulation of the dataset. In the official benchmark, missing data, holidays, and severe sensor anomalies were intentionally pre-filtered by the creators to focus purely on the core classification task.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant in real-world application. The algorithms used to solve this dataset essentially learn the "normal" behavioral profile of each day, making them excellent for detecting systemic anomalies — such as flagging a Tuesday that statistically looks like a Sunday due to a severe, city-wide weather lockdown.' }
    ],
    research: "In the Time Series Classification (TSC) community, PEMS-SF is famous for serving as a high-dimensional stress test. With 963 simultaneous variables, it is one of the widest datasets in the UEA archive. However, it features a very small sample size — typically split into just 267 training days and 173 testing days. Researchers use this dataset to prove that their classification architectures (like modern Time Series Transformers) can handle extreme dimensionality without collapsing under the \"curse of dimensionality\" or simply overfitting to the small amount of training data available.",
    characteristics: "The defining characteristics of the PEMS-SF dataset are its extreme dimensionality (963 sensors) and its human-behavioral target (day of the week). It bridges the gap between infrastructure physics and social science, providing a rigorously difficult testbed to prove that a machine learning model can efficiently process city-scale sensor networks to identify complex, underlying human routines."
  },

  'selfregulationscp1': {
    title: 'SelfRegulationSCP1 (UEA Classification Archive)',
    introduction: "Time series machine learning is a driving force behind the development of Brain-Computer Interfaces (BCIs) — technology that allows humans to interact with computers using only their thoughts. The SelfRegulationSCP1 dataset originates from a fascinating cognitive experiment where a healthy subject was trained to consciously control their brainwaves to move a cursor up and down on a screen. It challenges machine learning models to act as the \"interpreter\" between human intention and computer action.",
    contains: [
      "Data Structure: It is a multivariate dataset containing 6 distinct features, which represent continuous Electroencephalography (EEG) readings from 6 different physical locations on the subject's scalp.",
      "Sequence Length: The sequences capture high-frequency recordings taken over a 3.5-second trial window. Because the sensors operate at 256 Hz, each sequence is exactly 896 data points long.",
      "The Target: The goal is a strict binary classification task with 2 categories: \"Positivity\" (the subject consciously drove the cursor downward) or \"Negativity\" (the subject consciously drove the cursor upward)."
    ],
    importance: "EEG data is famously difficult to work with. Brainwaves do not move in clean, predictable lines; they are erratic, deeply complex, and flooded with biological noise like heartbeat artifacts and muscle twitches. This dataset is critically important because it tests a model's ability to decode a specific, conscious human thought (the intention to move a digital object) from the chaotic electrical background of a living brain.",
    tasks: [
      { name: 'Classification', desc: 'The absolute primary use case. Models must process the 6-channel, 896-step sequence of brain activity and accurately classify whether the subject was trying to move the cursor up or down.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The objective is to decode a self-contained, real-time command, meaning predicting "future" brainwaves is not logically applicable here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Medical-grade EEG caps record continuous, controlled sequences in a laboratory setting, making missing data gaps highly uncommon.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is formatted specifically for classification, the underlying algorithms used to solve it are highly relevant for continuously monitoring brain states — such as detecting sudden drops in cognitive focus or the onset of neurological distress.' }
    ],
    research: "In the Time Series Classification (TSC) community, SelfRegulationSCP1 is widely used to benchmark a model's ability to handle biomedical sensor data. It is particularly known for having an inverted, data-scarce split: it features only 268 training instances compared to 293 testing instances. Researchers use this dataset to prove that their architectures (such as InceptionTime, ResNet, or modern Time Series Transformers) are highly data-efficient. It demonstrates that a model can successfully learn the hidden signatures of neurological self-regulation without needing millions of examples to avoid overfitting.",
    characteristics: "The defining characteristics of the SelfRegulationSCP1 dataset are its multi-channel EEG structure (6 sensors) and its small training sample size. It strips away the abstraction of financial or infrastructure data and provides a rigorous, highly specialized testbed for proving that time series algorithms are capable of powering next-generation neurotechnology."
  },

  'selfregulationscp2': {
    title: 'SelfRegulationSCP2 (UEA Classification Archive)',
    introduction: "In the development of Brain-Computer Interfaces (BCIs), proving that a machine can decode the thoughts of a single individual is only half the battle. The SelfRegulationSCP2 dataset serves as the direct sibling and necessary counterpart to the SelfRegulationSCP1 dataset. Originating from the same cognitive cursor-control experiment, SCP2 introduces data from a different subject and recording paradigm, challenging machine learning models to prove that their neuro-decoding algorithms can adapt to the unique electrical landscape of a completely new human brain.",
    contains: [
      "Data Structure: It is a multivariate dataset containing 7 distinct features (compared to the 6 features in SCP1), representing continuous Electroencephalography (EEG) readings from 7 different physical sensors on the scalp.",
      "Sequence Length: The sequences in SCP2 capture a slightly longer, highly detailed trial window. Each sequence is exactly 1,152 data points long.",
      "The Target: The goal remains a strict binary classification task with 2 categories: \"Positivity\" (the subject consciously drove the cursor downward) or \"Negativity\" (the subject consciously drove the cursor upward)."
    ],
    importance: "No two human brains are identical. They have drastically different electrical baselines, noise profiles, and cognitive learning curves. A machine learning model that achieves perfect accuracy on the SCP1 dataset might fail completely on SCP2 if it simply memorized the specific biological quirks of the first patient. This dataset is critically important because it forces researchers to develop robust, adaptable algorithms that can discover the universal mathematical patterns of conscious intention across different individuals and different sensor configurations.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must ingest the 7-channel, 1,152-step sequence of complex brain activity and accurately classify the subject\'s conscious movement command.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. Because the sequences represent a self-contained, real-time thought command, predicting "future" brainwaves is not logically applicable to the core problem.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Medical-grade EEG caps record continuous sequences in highly controlled clinical settings, making missing data gaps very rare.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly meant for classification, the underlying algorithms used to solve it are highly relevant for smart-health monitoring — such as dynamically identifying when a BCI user loses focus, becomes fatigued, or experiences a sudden neurological anomaly.' }
    ],
    research: "In the Time Series Classification (TSC) community, SelfRegulationSCP2 is almost always benchmarked side-by-side with SCP1. Because SCP2 features a longer sequence length (1,152 steps compared to 896 steps) and an additional data channel, it is used to evaluate a model's computational scalability and cross-subject generalization. Researchers use this dataset to prove that their proposed architectures (such as Time Series Transformers, InceptionTime, or ROCKET) do not suffer from memory bottlenecks on longer sequences and are genuinely viable for real-world, multi-user neurotechnology.",
    characteristics: "The defining characteristics of the SelfRegulationSCP2 dataset are its longer sequence length (1,152 steps) and its role as a cross-subject validation tool. It prevents models from overfitting to a single patient, providing a rigorous, highly specialized testbed to prove that an algorithm is mathematically flexible enough to power generalized Brain-Computer Interfaces."
  },

  'spokenarabicdigits': {
    title: 'SpokenArabicDigits (UEA Classification Archive)',
    introduction: "Speech recognition is one of the most widely used applications of machine learning today, powering everything from smartphone virtual assistants to automated customer service. The SpokenArabicDigits dataset is a foundational benchmark in the audio processing community. It challenges machine learning models to bridge the gap between digital signal processing and human linguistics, acting as a digital ear that can accurately transcribe spoken numbers regardless of who is speaking.",
    contains: [
      "Data Structure: Instead of raw audio waveforms, the data has been transformed into a multivariate dataset containing 13 distinct features. These represent Mel-Frequency Cepstral Coefficients (MFCCs) — the industry-standard mathematical representation of the human voice.",
      "Sequence Length: Because humans naturally speak at different speeds, the sequences are elastic and vary significantly in length, typically ranging from 4 to 93 time steps (audio frames) per recording.",
      "The Target: The goal is a highly specific 10-class classification task, where the model must determine exactly which digit (0 through 9) was spoken based solely on the 13-channel MFCC sequence."
    ],
    importance: "Human speech is incredibly complex and diverse. An algorithm that memorizes the exact pitch and speed of a 20-year-old male saying \"five\" will likely fail when a 50-year-old female says the same word. This dataset is critically important because it tests a model's ability to extract the universal phonetic signature of a word while completely ignoring the demographic noise — such as the speaker's accent, pitch, gender, and speaking speed.",
    tasks: [
      { name: 'Classification', desc: 'The absolute primary use case. Models must ingest the variable-length, 13-channel sequence and accurately classify the correct spoken digit among the 10 available categories.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequence represents a completed, self-contained audio recording of a single word, meaning predicting "future" audio coefficients is not logically applicable here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated with this dataset. Because the audio clips are extracted from continuous, high-quality microphone recordings, random missing data gaps are extremely rare.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly meant for classification, the underlying algorithms used to solve it are highly relevant for real-world audio security — such as verifying voice passwords or detecting anomalous "deepfake" audio.' }
    ],
    research: "In the Time Series Classification (TSC) community, SpokenArabicDigits is frequently used to benchmark a model's ability to handle large-scale, variable-length sequences. Because it contains thousands of training examples (unlike smaller datasets like Handwriting or FaceDetection), it is an excellent testbed for deep learning architectures. Researchers use this dataset to prove that models like Time Series Transformers, LSTMs, or algorithms utilizing Dynamic Time Warping can smoothly align and process temporal data that naturally expands and contracts.",
    characteristics: "The defining characteristics of the SpokenArabicDigits dataset are its high sample volume (8,800 recordings) and its naturally varying sequence lengths. It strips away the massive complexities of continuous conversational AI, providing a highly focused, statistically robust environment to prove a time series model can reliably decode human speech patterns."
  },

  'uwavegesturelibrary': {
    title: 'UWaveGestureLibrary (UEA Classification Archive)',
    introduction: "Human-computer interaction is rapidly moving beyond keyboards and touchscreens. The UWaveGestureLibrary dataset captures this shift, focusing on Human Activity Recognition (HAR) and gesture-based controls. Originally collected to help develop personalized gesture recognition for consumer electronics, this dataset challenges machine learning models to act as the \"brain\" of a wearable device or smart controller, translating raw physical hand motions into specific digital commands.",
    contains: [
      "Data Structure: It is a multivariate dataset containing 3 distinct features, which represent the continuous physical acceleration along the X, Y, and Z spatial axes.",
      "Sequence Length: Each recorded gesture captures the continuous motion over a specific time window, resulting in a uniform sequence length of exactly 315 data points.",
      "The Target: The goal is an 8-class classification task. The model must analyze the 3-dimensional acceleration sequence and determine which of the 8 predefined gesture patterns (such as drawing a circle, a square, or an arrow in the air) the user just performed."
    ],
    importance: "Human physical motion is highly elastic and inconsistent. Even if a user draws a shape in the air twice, they will inevitably perform one motion slightly faster, wider, or more forcefully than the other. This dataset is critically important because it forces machine learning models to ignore these superficial variations in speed and scale. To succeed, the algorithm must successfully align the time steps and identify the underlying geometric \"shape\" of the gesture, making it robust to natural human inconsistency.",
    tasks: [
      { name: 'Classification', desc: 'The undisputed primary use case. Models must process the 3-channel, 315-step temporal sequence and correctly classify the user\'s hand motion into one of the 8 discrete gesture categories.' },
      { name: 'Forecasting', desc: 'Forecasting is not associated with this dataset. The sequence represents a self-contained, completed physical movement, meaning predicting "future" spatial coordinates is not logically applicable here.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated. Because the gestures are recorded during a brief, focused action using high-frequency hardware, missing data gaps are extremely rare compared to outdoor network sensors.' },
      { name: 'Anomaly Detection', desc: 'While the dataset is strictly formulated for classification, the underlying algorithms used to solve it are highly relevant for biometric authentication. A model trained on a specific user\'s gestures can be used to detect an anomaly — flagging an unauthorized user whose physical "motion signature" looks mathematically different.' }
    ],
    research: "In the Time Series Classification (TSC) community, UWaveGestureLibrary is frequently used to benchmark a model's ability to handle cross-channel spatial dependencies. Because a physical gesture moves through 3D space, the X, Y, and Z axes are deeply interconnected. Researchers use this dataset to prove that their architectures (such as Time Series Transformers, ResNet, or algorithms utilizing Dynamic Time Warping) can effectively fuse multiple sensor channels together to decode complex, real-world physical behavior.",
    characteristics: "The defining characteristics of the UWaveGestureLibrary dataset are its 3-axis spatial tracking and its focus on elastic human motion. It strips away the abstraction of financial or meteorological data, providing a highly practical testbed for proving that a time series model is ready to power next-generation IoT devices, smartwatches, and motion-based user interfaces."
  },

  'smd': {
    title: 'SMD (Server Machine Dataset)',
    introduction: "Behind every website, app, and cloud service is a massive data center filled with physical servers. When these servers crash, businesses lose millions of dollars and users lose access to critical services. The Server Machine Dataset (SMD) is a cornerstone benchmark for AIOps (Artificial Intelligence for IT Operations). It challenges machine learning models to act as automated system administrators, constantly monitoring server vitals to detect hidden software bugs, hardware failures, or network attacks before they cause a catastrophic outage.",
    contains: [
      "Data Structure: The dataset is divided into data from 28 different server machines. For each machine, the dataset tracks 38 distinct features, which represent continuous hardware metrics like CPU load, memory usage, network receive/transmit rates, and disk I/O.",
      "Frequency: The data is recorded at high-frequency 1-minute intervals.",
      "The Target: The dataset provides a clean training set (representing healthy server behavior) and a testing set that has been painstakingly labeled by domain experts with exact timestamps of true system anomalies."
    ],
    importance: "Server environments are incredibly noisy and heavily routine-driven. For instance, a massive spike in CPU usage at 2:00 AM might look like a dangerous anomaly, but it could actually just be a scheduled daily data backup. This dataset is critically important because it challenges machine learning models to learn the complex, multivariate \"normal\" behavior of a server. The model must learn the difference between a harmless, routine traffic spike and a subtle, simultaneous drop in memory and network speed that indicates an impending system failure.",
    tasks: [
      { name: 'Anomaly Detection', desc: 'The absolute primary use case. It is a mandatory benchmark for multivariate anomaly detection, where models are tasked with flagging specific timestamps in the test set where the server\'s metrics deviate from healthy behavior.' },
      { name: 'Forecasting', desc: 'While forecasting is occasionally used as a technique to find anomalies (e.g., if the model\'s prediction of the CPU usage differs wildly from the actual CPU usage, it flags an anomaly), traditional future-horizon forecasting is not the end goal of this dataset.' },
      { name: 'Classification', desc: 'Classification is not commonly associated with SMD, as the input data consists of continuous hardware metrics rather than discrete categories.' },
      { name: 'Imputation', desc: 'Imputation is not commonly associated. Because server monitoring tools (like Prometheus or Zabbix) are highly reliable, missing data gaps are rare and are not the focus of this benchmark.' }
    ],
    research: "In the time series anomaly detection community, SMD is frequently used to benchmark the performance of advanced models like OmniAnomaly, Autoencoders, and modern Transformers. Because it contains 38 interacting variables, researchers use this dataset to prove that their models can detect contextual anomalies — situations where no single metric (like CPU or RAM) is dangerously high on its own, but the relationship between the metrics has broken down.",
    characteristics: "The defining characteristics of the SMD dataset are its realistic IT operations data and its expert-labeled ground truth. Anomaly detection datasets are notoriously difficult to label, but SMD provides high-quality, verified labels of real-world server failures. It is the perfect testbed for proving that a machine learning model is ready to be deployed in a live, commercial data center."
  },

  'msl': {
    title: 'MSL (Mars Science Laboratory)',
    introduction: " The Mars Science Laboratory (MSL) dataset, released by NASA's Jet Propulsion Laboratory (JPL), brings time series machine learning to aerospace engineering. It was created to develop autonomous systems that can monitor the Curiosity rover's health in real-time, catching subtle anomalies before they result in catastrophic hardware failure or permanent mission loss.",
    contains: [
      "Data Structure: It is a multivariate time series dataset, typically featuring 55 distinct telemetry channels in its standard benchmark format. These features represent a wide array of continuous physical and operational metrics, such as temperature, power consumption, radiation levels, and actuator statuses.",
      "The Target: Instead of predicting future values, the dataset provides a clean set of training data and a testing set accompanied by expert-verified ground truth labels. NASA engineers manually reviewed incident reports to identify the exact timestamps where point anomalies (sudden sensor spikes) and contextual anomalies (subtle, abnormal behavioral shifts over time) occurred in the physical hardware."
    ],
    importance: "Spacecraft telemetry is uniquely challenging because it is highly deterministic but filled with routine environmental extremes. For instance, a massive spike in a rover's power draw might be a dangerous short-circuit, or it might just be a scheduled command to fire a laser spectrometer. This dataset is critically important because it challenges machine learning models to understand the physical context of the rover's operations. The model must learn the complex, multi-channel baseline of \"normal\" Martian operations to successfully spot the rare, hidden signatures of true mechanical distress.",
    tasks: [
      { name: 'Anomaly Detection', desc: 'The absolute primary use case. It is a mandatory benchmark for multivariate anomaly detection, where models are tasked with ingesting the telemetry streams and accurately flagging the exact timestamps of real-world spacecraft anomalies.' },
      { name: 'Forecasting', desc: 'While forecasting is frequently used as an underlying technique (e.g., if a model\'s prediction of the rover\'s temperature drastically deviates from the actual recorded temperature, an anomaly is flagged), predicting the future horizon is not the end goal of this benchmark.' },
      { name: 'Classification', desc: 'Classification is not commonly associated with MSL, as the data consists of continuous numerical telemetry streams rather than discrete, pre-segmented categories.' },
      { name: 'Imputation', desc: 'Imputation is not the primary focus. While signal drops certainly happen in space communication, the core purpose of this dataset is identifying anomalous hardware behavior, not reconstructing lost transmission packets.' }
    ],
    research: "In the time series anomaly detection community, MSL is almost always benchmarked alongside its sister dataset, SMAP (Soil Moisture Active Passive satellite), and industrial datasets like SMD. It gained fame through NASA's Telemanom project, which utilized LSTMs for aerospace monitoring. Today, researchers use the MSL dataset to prove that their advanced architectures (such as Autoencoders, Graph Neural Networks, or modern Transformers) can successfully detect highly rare, imbalanced, and deeply contextual anomalies in mission-critical physical machinery.",
    characteristics: "The defining characteristics of the MSL dataset are its real-world aerospace origin and its incredibly valuable expert-labeled ground truth. True anomaly detection datasets with verified, real-world labels are exceedingly rare. MSL provides researchers with a rigorous, high-stakes environment to prove that a machine learning model is robust and reliable enough to be deployed in extreme, zero-margin-for-error industrial applications."
  },

  'smap': {
    title: 'SMAP (Soil Moisture Active Passive)',
    introduction: "In the harsh, unforgiving environment of Earth orbit, a minor hardware glitch can quickly escalate into a multi-million-dollar satellite failure. The Soil Moisture Active Passive (SMAP) dataset, released alongside the MSL dataset by NASA's Jet Propulsion Laboratory (JPL), brings time series machine learning to the forefront of aerospace engineering. It focuses on the telemetry of the SMAP satellite, challenging machine learning models to monitor the spacecraft's physical health and autonomously detect subtle mechanical or electrical deviations before they compromise the mission.",
    contains: [
      "Data Structure: It is a multivariate time series dataset, typically formatted with 25 distinct input dimensions in its standard benchmark release. These features represent continuous operational metrics, such as component temperatures, power voltages, radiation levels, and attitude control signals.",
      "The Target: Instead of forecasting future steps, the dataset provides a nominal (healthy) training set and a testing set accompanied by highly prized, expert-verified ground truth labels. NASA engineers manually reviewed Incident, Surprise, Anomaly (ISA) reports to flag the exact timestamps where true point anomalies (sudden sensor spikes) and contextual anomalies (abnormal behavioral shifts over time) occurred in the physical hardware."
    ],
    importance: "Unlike the Mars Curiosity rover (which receives unique, irregular daily driving commands), SMAP is an Earth-orbiting satellite with a highly repetitive, routine behavioral cycle. This dataset is critically important because it tests a machine learning model's ability to monitor a highly stable, cyclical system. The model must learn the precise, multi-dimensional rhythms of the satellite's standard orbit and effectively spot the incredibly subtle, hidden signatures of true hardware degradation amidst the routine background noise.",
    tasks: [
      { name: 'Anomaly Detection', desc: 'The absolute primary use case. It is a mandatory benchmark for multivariate anomaly detection, where models are tasked with ingesting the telemetry streams and accurately flagging the exact timestamps of real-world spacecraft anomalies.' },
      { name: 'Forecasting', desc: 'While forecasting is frequently used as an underlying technique (e.g., if a model\'s prediction of the satellite\'s expected voltage drastically deviates from the actual recorded voltage, an anomaly is flagged), predicting the future horizon is not the end goal of this benchmark.' },
      { name: 'Classification', desc: 'Classification is not commonly associated with SMAP, as the data consists of continuous numerical telemetry streams rather than discrete, pre-segmented categories.' },
      { name: 'Imputation', desc: 'Imputation is not the primary focus. While signal drops certainly happen in space communication, the core purpose of this dataset is identifying anomalous hardware behavior, not reconstructing lost transmission packets.' }
    ],
    research: "In the time series anomaly detection community, SMAP is almost exclusively benchmarked side-by-side with its sister dataset, MSL. It gained prominence through NASA's Telemanom project, which utilized LSTMs for automated spacecraft monitoring. Today, researchers use the SMAP dataset to prove that their advanced architectures (such as Graph Neural Networks, Autoencoders, or modern Time Series Transformers) can successfully detect highly rare, imbalanced anomalies in mission-critical physical machinery operating in a routine environment.",
    characteristics: "The defining characteristics of the SMAP dataset are its routine aerospace telemetry and its incredibly valuable expert-labeled ground truth. Finding genuine anomaly detection datasets with verified, real-world mechanical failures is exceedingly difficult. SMAP provides researchers with a rigorous, high-stakes environment to prove that a machine learning model is robust and reliable enough to be deployed in extreme, zero-margin-for-error industrial applications."
  },

  'swat': {
    title: 'SWaT (Secure Water Treatment)',
    introduction: "When we think of cyber-security, we usually picture hackers stealing credit card numbers or leaking private emails. But as physical infrastructure becomes increasingly connected to the internet, hackers can now target the physical world. The Secure Water Treatment (SWaT) dataset shifts time series machine learning into the realm of Cyber-Physical Systems (CPS). It challenges models to act as an automated security guard for a critical municipal utility, detecting malicious actors trying to manipulate the physical flow of a city's water supply.",
    contains: [
      "Data Structure: It is a highly multivariate dataset containing 51 distinct features. These represent continuous physical readings from sensors (like flow meters, pH sensors, and water level monitors) alongside discrete statuses of actuators (whether specific pumps and valves are open or closed).",
      "Frequency: The data is recorded at ultra-high 1-second intervals.",
      "The Target: The dataset is perfectly structured for anomaly detection. It provides 7 continuous days of normal, healthy plant operations for training. The testing set contains 4 days of operation where researchers intentionally injected 36 specific cyber-attacks into the system, with expert-labeled timestamps indicating exactly when the hacks occurred."
    ],
    importance: "In a cyber-physical system, everything is interconnected through physics. If a pump turns on, the water level in the next tank must rise. If a hacker intercepts the sensor data and falsely tells the control room that the tank is empty, the physical reality will contradict the digital data. This dataset is critically important because it challenges a machine learning model to learn the immutable laws of physics and logic governing the water plant. The model must learn these complex spatial-temporal relationships to flag an attack the moment a hacker tries to force a valve open when it should be closed.",
    tasks: [
      { name: 'Anomaly Detection', desc: 'The absolute primary use case. It is a world-renowned benchmark for multivariate cyber-physical anomaly detection, where models must ingest the 51-sensor network data and flag the exact seconds when a cyber-attack begins and ends.' },
      { name: 'Forecasting', desc: 'While predicting the next state of the system is often used as a technique (e.g., if the model predicts the water level will drop, but the sensor says it is rising, it flags an anomaly), traditional future-horizon forecasting is not the end goal of this benchmark.' },
      { name: 'Classification', desc: 'Classification is not commonly associated with this dataset. While the 36 attacks are of different types, the core objective is binary anomaly detection (Normal vs. Attack) rather than categorizing continuous sensor streams.' },
      { name: 'Imputation', desc: 'Imputation is not the focus. The data was recorded over a hard-wired industrial network in a laboratory setting, meaning missing data is extremely rare compared to wireless outdoor sensors.' }
    ],
    research: "In the time series anomaly detection community, SWaT is considered the gold standard for testing security algorithms on industrial control systems. It is almost always benchmarked alongside its sister dataset, WADI (Water Distribution). Researchers use SWaT to prove that advanced architectures — such as Graph Neural Networks (GNNs), Autoencoders, and Generative Adversarial Networks (GANs) — can successfully map out the intricate, multi-stage relationships of a physical factory and detect highly sophisticated, stealthy cyber-attacks that traditional IT security software would completely miss.",
    characteristics: "The defining characteristics of the SWaT dataset are its real-world physical testbed origin (it is not a software simulation) and its deliberate cyber-attack ground truth. It bridges the gap between mechanical engineering and cybersecurity, providing researchers with a rigorous, high-stakes environment to prove their models can protect critical, life-sustaining civil infrastructure."
  },

  'psm': {
    title: 'PSM (Pooled Server Metrics)',
    introduction: "In the world of massive, global e-commerce, user experience is everything. If an application server lags or crashes during a checkout process, it directly translates to millions of dollars in lost revenue. The Pooled Server Metrics (PSM) dataset, originally collected and released by researchers at eBay, brings time series machine learning into the high-stakes environment of enterprise data centers. It challenges models to act as autonomous IT operators, monitoring massive clusters of application servers to detect silent failures and performance bottlenecks in real-time.",
    contains: [
      "Data Structure: It is a multivariate time series dataset containing 25 distinct features. These features represent highly granular, continuous server metrics such as CPU utilization, memory consumption, network throughput, and disk I/O.",
      "The Target: The dataset is explicitly designed for anomaly detection. It provides a historical training set to establish baseline server behavior, alongside a testing set featuring carefully labeled ground truth timestamps where true system anomalies (such as node failures, latency spikes, or memory leaks) occurred."
    ],
    importance: "Unlike a perfectly controlled laboratory system, a commercial e-commerce platform is incredibly chaotic. Server metrics are constantly fluctuating due to dynamic, real-world human behavior — such as a sudden surge of weekend shoppers or a flash sale. This dataset is critically important because it challenges machine learning models to untangle \"feature entanglement.\" The model must learn the complex, shifting relationships between the 25 server metrics to accurately differentiate between a perfectly healthy, massive traffic spike and a genuine, subtle hardware failure.",
    tasks: [
      { name: 'Anomaly Detection', desc: 'The absolute primary use case. It is a highly respected benchmark for multivariate anomaly detection, where models are tasked with ingesting the continuous server telemetry and flagging the exact timestamps when a server begins to exhibit pathological behavior.' },
      { name: 'Forecasting', desc: 'While forecasting is frequently used as the underlying technique to calculate anomaly scores (e.g., if the model\'s prediction of CPU load differs significantly from the actual load, an anomaly is flagged), traditional future-horizon forecasting is not the end goal of this benchmark.' },
      { name: 'Classification', desc: 'Classification is not commonly associated with PSM, as the dataset consists of continuous numerical telemetry streams rather than discrete, predefined categories.' },
      { name: 'Imputation', desc: 'Imputation is not the primary focus. In modern enterprise IT environments, telemetry collection is highly robust, making missing data gaps a secondary concern compared to the core goal of identifying system failures.' }
    ],
    research: "In the time series anomaly detection community, PSM is frequently used alongside other industrial datasets like SMD (Server Machine Dataset), SWaT, and MSL. It gained significant traction as a benchmark for models handling asynchronous multivariate data and complex spatial-temporal dependencies. Researchers use the PSM dataset to prove that their advanced architectures — such as Graph Neural Networks (GNNs), modern Transformers, and specialized models like RANSynCoders — can successfully minimize false alarms (false positives) in highly volatile, commercial internet traffic.",
    characteristics: "The defining characteristics of the PSM dataset are its real-world e-commerce origin and its complex inter-variable dependencies. Finding publicly available, expert-labeled anomaly datasets from leading technology giants is exceptionally rare. PSM provides researchers with a rigorous, commercially relevant environment to prove that a machine learning model is scalable, accurate, and ready to protect the infrastructure of a massive digital enterprise."
  }
};

export default function DynamicDatasetPage() {
  const params = useParams();
  const task = params.task as string;
  const dataset = params.dataset as string;

  // Formatting helpers to display clean names
  const formatTaskName = (str: string) => {
    if (!str) return '';
    return str
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatDatasetName = (str: string) => {
    if (!str) return '';
    const upper = str.toUpperCase();
    if (upper === 'ETTM1' || upper === 'ETTM2' || str.toLowerCase() === 'ettm1 / ettm2') {
      return 'ETTm1, ETTm2';
    }
    if (upper === 'ETTH1' || upper === 'ETTH2' || str.toLowerCase() === 'etth1 / etth2') {
      return 'ETTh1, ETTh2';
    }
    if (upper.startsWith('ETTM') || upper.startsWith('ETTH')) {
      return upper.slice(0, 3) + upper.slice(3, 4).toLowerCase() + upper.slice(4);
    }
    if (upper.startsWith('PEMSO')) {
      return 'PEMSO' + str.slice(5);
    }
    if (str.toLowerCase().startsWith('m4-')) {
      if (str.toLowerCase() === 'm4-weekly') {
        return 'M4-Weakly';
      }
      return 'M4-' + str.slice(3).charAt(0).toUpperCase() + str.slice(4);
    }
    const classificationMapping: Record<string, string> = {
      'ethanol-concentration': 'EthanolConcentration',
      'face-detection': 'FaceDetection',
      'handwriting': 'Handwriting',
      'heartbeat': 'Heartbeat',
      'japanese-vowels': 'JapaneseVowels',
      'pems-sf': 'PEMS-SF',
      'selfregulationscp1': 'SelfRegulationSCP1',
      'selfregulationscp2': 'SelfRegulationSCP2',
      'spokenarabicdigits': 'SpokenArabicDigits',
      'uwavegesturelibrary': 'UWaveGestureLibrary',
      'smd': 'SMD',
      'msl': 'MSL',
      'smap': 'SMAP',
      'swat': 'SWaT',
      'psm': 'PSM',
    };
    if (classificationMapping[str.toLowerCase()]) {
      return classificationMapping[str.toLowerCase()];
    }
    if (str.toLowerCase() === 'electricity' || str.toLowerCase() === 'electricity (ecl)') {
      return 'Electricity';
    }
    if (str.toLowerCase() === 'exchange' || str.toLowerCase() === 'exchange rate') {
      return 'Exchange';
    }
    return str
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const cleanTask = formatTaskName(task);
  const cleanDataset = formatDatasetName(dataset);
  
  const isLongTerm = task === 'long-term-forecasting';
  const isShortTerm = task === 'short-term-forecasting';
  const isImputation = task === 'imputation';
  const isClassification = task === 'classification';
  const isAnomalyDetection = task === 'anomaly-detection';
  const desc = datasetDescriptions[dataset.toLowerCase()] || '';
  const details = detailedDatasetContent[dataset.toLowerCase()] || null;

  const isRowCurrent = (itemDatasetName: string) => {
    let normItem = itemDatasetName.toLowerCase().replace(/[^a-z0-9]/g, '');
    let normDataset = dataset.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    // Normalize letter 'o' vs digit '0' for PEMSO/PEMS0 ambiguity
    normItem = normItem.replace(/o/g, '0');
    normDataset = normDataset.replace(/o/g, '0');
    
    if (normItem.includes(normDataset)) return true;
    if (normDataset === 'electricity' && normItem.includes('ecl')) return true;
    return false;
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
        <Compass className="h-3.5 w-3.5 text-amber-500" />
        <span>Datasets</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span>{cleanTask}</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="text-slate-800">{cleanDataset}</span>
      </div>

      {/* Main Glassmorphic Article Container */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          <div className="flex items-center gap-3 mb-6 mt-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h1 className={`text-3xl font-black text-slate-900 leading-none my-0 ${cleanDataset === 'ILI' ? 'tracking-tight' : 'tracking-tight'}`}>
                {cleanDataset}
              </h1>
              <span className="text-xs font-bold text-amber-500 tracking-wider uppercase block mt-1">
                {cleanTask} Task Dataset
              </span>
            </div>
          </div>
          
          <hr className="border-slate-100 my-6" />

          {desc && (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 mb-6 text-sm text-slate-600 leading-relaxed">
              <strong>About {cleanDataset}:</strong> {desc}
            </div>
          )}
          
          {(isLongTerm || isShortTerm || isImputation || isClassification || isAnomalyDetection) && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Info className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-bold my-0">{isClassification ? 'Classification' : isAnomalyDetection ? 'Anomaly Detection' : isImputation ? 'Imputation' : `${isLongTerm ? 'Long-Term' : 'Short-Term'} Forecasting`} Benchmark Datasets</h3>
              </div>
              <p className="text-sm text-slate-500 my-0">
                Below is a comparison of standard datasets used for evaluating {isClassification ? 'time series classification' : isAnomalyDetection ? 'anomaly detection' : isImputation ? 'imputation' : `${isLongTerm ? 'long-term' : 'short-term'} forecasting`} models.
              </p>
              
              <div className="overflow-x-auto rounded-xl border border-slate-200 mt-6 shadow-sm">
                <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
                  <thead className="bg-amber-500 text-white font-semibold">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Dataset</th>
                      <th className="px-4 py-3 text-center">Features</th>
                      <th className="px-4 py-3">Series Length / Horizons</th>
                      <th className="px-4 py-3">Dataset Size</th>
                      <th className="px-4 py-3">Information</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {datasetBenchmarks.filter(item => {
                      if (isLongTerm) return item.task === 'Forecasting (Long-term)';
                      if (isShortTerm) return item.task === 'Forecasting (Short-term)';
                      if (isImputation) return item.task === 'Imputation';
                      if (isClassification) return item.task === 'Classification (UEA)';
                      if (isAnomalyDetection) return item.task === 'Anomaly Detection';
                      return true;
                    }).map((item, idx) => {
                      const active = isRowCurrent(item.dataset);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 transition-colors ${active ? 'bg-amber-50/40' : ''}`}>
                          <td className={`px-4 py-3 font-medium text-slate-800 ${active ? 'border-l-4 border-l-amber-500 pl-3' : ''}`}>
                            {item.task}
                          </td>
                          <td className="px-4 py-3">
                            <span className={active ? 'font-bold text-slate-900' : ''}>{item.dataset}</span>
                            {active && (
                              <span className="ml-2 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">{item.features}</td>
                          <td className="px-4 py-3">{item.horizons}</td>
                          <td className="px-4 py-3 text-slate-500">{item.size}</td>
                          <td className="px-4 py-3">{item.info}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. Show the Detailed Content below the table (if we have data for it) */}
          {details && (
            <div className="mt-12 space-y-8">
              <hr className="border-slate-100" />
              
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-slate-900">Introduction</h2>
                <p className="leading-relaxed">{details.introduction}</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">What the Dataset Contains</h3>
                <ul className="list-disc list-inside space-y-2 marker:text-amber-500">
                  {details.contains.map((item, idx) => {
                    const [boldPart, rest] = item.split(': ');
                    return (
                      <li key={idx} className="leading-relaxed">
                        <strong className="text-slate-800">{boldPart}:</strong> {rest}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Why This Dataset is Important</h3>
                <p className="leading-relaxed">{details.importance}</p>
              </div>

              <div className="space-y-4 bg-slate-50 p-6 rounded-xl border border-slate-100">
                <h3 className="text-xl font-bold text-slate-900 mt-0">Commonly Used Tasks</h3>
                <ul className="space-y-4 my-0 list-none p-0">
                  {details.tasks.map((task, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <strong className="text-slate-800 block text-lg mb-1">{task.name}</strong>
                      {task.desc}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Research Applications & Benchmarking</h3>
                <p className="leading-relaxed">{details.research}</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Key Characteristics & Advantages</h3>
                <p className="leading-relaxed">{details.characteristics}</p>
              </div>
            </div>
          )}

          {/* 3. Show "Empty" ONLY if there is no table AND no details */}
          {!(isLongTerm || isShortTerm || isImputation || isClassification || isAnomalyDetection) && !details && (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 mt-8">
              <Info className="h-10 w-10 text-slate-400/80 mb-3" />
              <h3 className="text-base font-bold text-slate-800 mb-1">Content Empty</h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                The dataset profile and benchmark guide for <span className="font-semibold text-slate-600">{cleanDataset}</span> under the <span className="font-semibold text-slate-600">{cleanTask.toLowerCase()}</span> task is empty for now.
              </p>
            </div>
          )}

        </div>
      </article>
    </div>
  );
}