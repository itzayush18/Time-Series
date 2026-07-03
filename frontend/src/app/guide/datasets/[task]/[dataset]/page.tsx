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
  { task: 'Forecasting (Long-term)', dataset: 'ETTm1 / ETTm2', features: 7, horizons: '{96, 192, 336, 720}', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'ETTh1 / ETTh2', features: 7, horizons: '{96, 192, 336, 720}', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Electricity (ECL)', features: 321, horizons: '{96, 192, 336, 720}', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Traffic', features: 862, horizons: '{96, 192, 336, 720}', size: '(12185, 1757, 3509)', info: 'Transportation (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Weather', features: 21, horizons: '{96, 192, 336, 720}', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'Exchange', features: 8, horizons: '{96, 192, 336, 720}', size: '(5120, 665, 1422)', info: 'Exchange Rate (Daily)' },
  { task: 'Forecasting (Long-term)', dataset: 'ILI', features: 7, horizons: '{24, 36, 48, 60}', size: '(617, 74, 170)', info: 'Illness (Weekly)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS03', features: 358, horizons: '{12, 24, 48, 96}', size: '(15724, 5241, 5243)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS04', features: 307, horizons: '{12, 24, 48, 96}', size: '(10195, 3398, 3399)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS07', features: 883, horizons: '{12, 24, 48, 96}', size: '(16934, 5644, 5646)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS08', features: 170, horizons: '{12, 24, 48, 96}', size: '(10713, 3571, 3572)', info: 'Transportation (5 mins)' },
];

const datasetDescriptions: Record<string, string> = {
  ettm1: 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  ettm2: 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  etth1: 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  etth2: 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  weather: 'A local climate database from the Max Planck Institute containing 21 meteorological features (e.g. temperature, humidity, pressure) recorded at 10-minute intervals.',
  electricity: 'A high-dimensional dataset containing hourly electricity consumption (ECL) records of 321 customers, reflecting long-term power grid patterns.',
  traffic: 'A high-dimensional road occupancy rate dataset measured by 862 sensors in the San Francisco Bay Area, recorded hourly.',
  exchange: 'Daily exchange rates of 8 major global currencies relative to the USD, spanning multiple years.',
  ili: 'Influenza-like illness ratios collected weekly by the CDC, representing a challenging healthcare forecasting task with low sample sizes.',
  pemso3: 'PEMS03 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 358 sensors.',
  pemso4: 'PEMS04 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 307 sensors.',
  pemso7: 'PEMS07 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 883 sensors.',
  pemso8: 'PEMS08 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 170 sensors.',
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
    if (upper.startsWith('ETTM') || upper.startsWith('ETTH')) {
      return upper.slice(0, 3) + upper.slice(3, 4).toLowerCase() + upper.slice(4);
    }
    if (upper.startsWith('PEMSO')) {
      return 'PEMSO' + str.slice(5);
    }
    if (str.toLowerCase().startsWith('m4-')) {
      return 'M4 - ' + str.slice(3).charAt(0).toUpperCase() + str.slice(4);
    }
    if (str.toLowerCase() === 'ethanol-concentration') {
      return 'EthanolConcentration';
    }
    return str
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const cleanTask = formatTaskName(task);
  const cleanDataset = formatDatasetName(dataset);
  
  const isLongTerm = task === 'long-term-forecasting';
  const desc = datasetDescriptions[dataset.toLowerCase()] || '';
  const details = detailedDatasetContent[dataset.toLowerCase()] || null;

  const isRowCurrent = (itemDatasetName: string) => {
    const normItem = itemDatasetName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normDataset = dataset.toLowerCase().replace(/[^a-z0-9]/g, '');
    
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
              <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none my-0">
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
          
          {isLongTerm && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Info className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-bold my-0">Long-Term Forecasting Benchmark Datasets</h3>
              </div>
              <p className="text-sm text-slate-500 my-0">
                Below is a comparison of standard datasets used for evaluating long-term forecasting models.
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
                    {datasetBenchmarks.map((item, idx) => {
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
          {!isLongTerm && !details && (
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