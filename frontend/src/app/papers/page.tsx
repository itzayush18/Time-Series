'use client';

import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  GitBranch, 
  ExternalLink, 
  Search, 
  Calendar,
  Layers,
  Star,
  Filter,
  CheckCircle2,
  BookOpen
} from 'lucide-react';

interface Paper {
  title: string;
  url: string;
  code: string;
  venue: string;
  category: string;
  starred: boolean;
}

const PAPERS_DATA: Paper[] = [
  {
    "title": "MSTN: A Lightweight and Fast Model for General Time-Series Analysis",
    "url": "https://openreview.net/pdf?id=je2N2nnDry",
    "code": "https://github.com/SumitPTW/MSTN",
    "venue": "TMLR",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "EVENTTSF: Event-Aware Non-Stationary Time Series Forecasting",
    "url": "https://arxiv.org/abs/2508.13434",
    "code": "https://github.com/WinfredGe/EventTSF",
    "venue": "IJCAI 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SeesawNet: Towards Non-stationary Time Series Forecasting with Balanced Modeling of Common and Specific Dependencies",
    "url": "https://arxiv.org/abs/2605.14551",
    "code": "https://github.com/dreamone-Lee/SeesawNet",
    "venue": "IJCAI 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "From Values to Tokens: An LLM-Driven Framework for Context-Aware Time Series Forecasting via Symbolic Discretization",
    "url": "https://arxiv.org/abs/2508.09191",
    "code": "https://github.com/ustc-time-series/TokenCast",
    "venue": "IJCAI 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeDistill: Efficient Long-Term Time Series Forecasting with MLP via Cross-Architecture Distillation",
    "url": "https://arxiv.org/abs/2502.15016",
    "code": "https://github.com/LingFengGold/TimeDistill",
    "venue": "KDD 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "LoFT-LLM: Low-Frequency Time-series Forecasting with Large Language Models",
    "url": "https://arxiv.org/abs/2512.20002",
    "code": "https://github.com/yjcGitHub0/LoFT-LLM",
    "venue": "KDD 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "How to Train Your Mamba for Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3770854.3780279",
    "code": "",
    "venue": "KDD 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "From Tokenizer Bias to Backbone Capability: A Controlled Study of LLMs for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2504.08818",
    "code": "",
    "venue": "KDD 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "ChannelMTS: A Multi-modal Time-Series Framework for High-Speed Railway Channel Prediction",
    "url": "https://dl.acm.org/doi/10.1145/3770854.3783957",
    "code": "",
    "venue": "KDD 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Can Slow-thinking LLMs Reason Over Time? Empirical Studies in Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3773966.3777931",
    "code": "https://github.com/realwangjiahao/TimeReasoner",
    "venue": "WSDM 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Effective Dataset Distillation for Spatio-Temporal Forecasting with Bi-dimensional Compression",
    "url": "https://arxiv.org/abs/2603.10410",
    "code": "https://github.com/kbrother/STemDist",
    "venue": "ICDE 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "VisiFold: Long-Term Traffic Forecasting via Temporal Folding Graph and Node Visibility",
    "url": "https://arxiv.org/abs/2603.11816",
    "code": "https://github.com/PlanckChang/VisiFold",
    "venue": "ICDE 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Regularized Adaptive Graph Learning for Large-Scale Traffic Forecasting",
    "url": "https://arxiv.org/abs/2506.07179",
    "code": "",
    "venue": "ICDE 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Damba-ST: Domain-Adaptive Mamba for Efficient Urban Spatio-Temporal Prediction",
    "url": "https://arxiv.org/abs/2506.18939",
    "code": "",
    "venue": "ICDE 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Spatiotemporal Sketch Disaggregation: Streaming Analytics with Heterogeneous Resources",
    "url": "https://arxiv.org/abs/2503.13515",
    "code": "",
    "venue": "ICDE 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Time-TK: A Multi-Offset Temporal Interaction Framework Combining Transformer and Kolmogorov-Arnold Networks for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2602.11190",
    "code": "https://github.com/fsmss/Time-TK",
    "venue": "WWW 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SEMixer: Semantics Enhanced MLP-Mixer for Multiscale Mixing and Long-term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2602.16220",
    "code": "https://github.com/Meteor-Stars/SEMixer",
    "venue": "WWW 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Amortized Predictability-aware Training Framework for Time Series Forecasting and Classification",
    "url": "https://arxiv.org/abs/2602.16224",
    "code": "https://github.com/Meteor-Stars/APTF",
    "venue": "WWW 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Efficient High-Dimensional Time Series Forecasting with Transformers: A Channel Reordering Perspective",
    "url": "https://zheng-kai.com/paper/2026_www_fang.pdf",
    "code": "",
    "venue": "WWW 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "QuiZSF: A Retrieval-Augmented Framework for Zero-Shot Time Series Forecasting",
    "url": "https://arxiv.org/abs/2508.06915",
    "code": "",
    "venue": "WWW 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "DoFlow: Flow-based Generative Models for Interventional and Counterfactual Forecasting on Time Series",
    "url": "https://openreview.net/forum?id=4IPIhOgVqz",
    "code": "https://openreview.net/forum?id=4IPIhOgVqz",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Tackling Time-Series Forecasting Generalization via Mitigating Concept Drift",
    "url": "https://openreview.net/forum?id=emkvZ7NanK",
    "code": "https://openreview.net/forum?id=emkvZ7NanK",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "ResCP: Reservoir Conformal Prediction for Time Series Forecasting",
    "url": "https://openreview.net/forum?id=WGqibe5H3W",
    "code": "https://openreview.net/forum?id=WGqibe5H3W",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Semantic-Enhanced Time-Series Forecasting via Large Language Models",
    "url": "https://openreview.net/forum?id=GZ9uSxY3Yn",
    "code": "https://openreview.net/forum?id=GZ9uSxY3Yn",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Numerion: A Multi-Hypercomplex Model for Time Series Forecasting",
    "url": "https://openreview.net/forum?id=2hCwLqx5gm",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Delta-XAI: A Unified Framework for Explaining Prediction Changes in Online Time Series Monitoring",
    "url": "https://openreview.net/forum?id=ZHW5pp5nE5",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Flow-based Conformal Prediction for Multi-dimensional Time Series",
    "url": "https://openreview.net/forum?id=Uv3efQiPBZ",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Online time series prediction using feature adjustment",
    "url": "https://openreview.net/forum?id=s4U2FWEMTU",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "ReCast: Reliability-aware Codebook Assisted Lightweight Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2511.11991",
    "code": "",
    "venue": "AAAI 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CometNet: Contextual Motif-guided Long-term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2511.08049",
    "code": "",
    "venue": "AAAI 2026",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "DualSG: A Dual-Stream Explicit Semantic-Guided Multivariate Time Series Forecasting Framework",
    "url": "https://arxiv.org/pdf/2507.21830",
    "code": "https://github.com/BenchCouncil/DualSG",
    "venue": "MM 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Towards Measuring and Modeling Geometric Structures in Time Series Forecasting via Image Modality",
    "url": "https://dl.acm.org/doi/10.1145/3746027.3754794",
    "code": "",
    "venue": "MM 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "LSTPrompt: Large Language Models as Zero-Shot Time Series Forecasters by Long-Short-Term Prompting",
    "url": "https://arxiv.org/pdf/2402.16132",
    "code": "https://github.com/AdityaLab/lstprompt",
    "venue": "ACL 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Breaking\u00a0Silos: Adaptive Model Fusion Unlocks Better Time Series Forecasting",
    "url": "https://arxiv.org/abs/2505.18442",
    "code": "https://github.com/ZhiningLiu1998/TimeFuse",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeFilter: Patch\u2011Specific Spatial\u2011Temporal Graph Filtration for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2501.13041",
    "code": "https://github.com/TROUBADOUR000/TimeFilter",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "K\u00b2\u00a0VAE: A Koopman\u2011Kalman Enhanced Variational AutoEncoder for Probabilistic Time Series Forecasting",
    "url": "https://arxiv.org/abs/2505.23017",
    "code": "https://github.com/decisionintelligence/K2VAE",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "CMoS: Rethinking Time Series Prediction Through the Lens of Chunk\u2011wise Spatial Correlations",
    "url": "https://arxiv.org/abs/2505.19090",
    "code": "https://github.com/CSTCloudOps/CMoS",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "LightGTS: A\u00a0Lightweight General Time Series Forecasting Model",
    "url": "https://arxiv.org/abs/2506.06005",
    "code": "https://github.com/decisionintelligence/LightGTS",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Conditional Diffusion Model with Nonlinear Data Transformation for Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=kcUNMKqrCg",
    "code": "https://github.com/quest-lab-iisc/CNDiff",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Retrieval\u00a0Augmented Time Series Forecasting",
    "url": "https://arxiv.org/abs/2411.08249",
    "code": "https://github.com/kutaytire/Retrieval-Augmented-Time-Series-Forecasting",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Non\u2011stationary Diffusion for Probabilistic Time Series Forecasting",
    "url": "https://arxiv.org/abs/2505.04278",
    "code": "https://github.com/wwy155/NsDiff",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "WAVE: Weighted Autoregressive Varying Gate for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2410.03159",
    "code": "https://anonymous.4open.science/r/ARMA-attention-3437",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Patch\u2011wise Structural Loss for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2503.00877",
    "code": "https://github.com/Dilfiraa/PS_Loss",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TimeBridge: Non\u2011Stationarity Matters for Long\u2011term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2410.04442",
    "code": "https://github.com/Hank0626/TimeBridge",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TimePro: Efficient Multivariate Long\u2011term Time Series Forecasting with Variable\u2011 and Time\u2011Aware Hyper\u2011state",
    "url": "https://arxiv.org/abs/2505.20774",
    "code": "https://arxiv.org/pdf/2505.20774",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Winner\u2011takes\u2011all for Multivariate Probabilistic Time Series Forecasting",
    "url": "https://arxiv.org/abs/2506.05515",
    "code": "https://github.com/Victorletzelter/timeMCL",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeStacker: A\u00a0Novel Framework with Multilevel Observation for Capturing Non\u2011stationary Patterns in Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=5RYSqSKz9b",
    "code": "",
    "venue": "ICML\u202f2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "How Different from the Past? Spatio-Temporal Time Series Forecasting with Self-Supervised Deviation Learning",
    "url": "https://www.arxiv.org/abs/2510.04908",
    "code": "https://github.com/Jimmy-7664/ST-SSDL",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "xLSTM-Mixer: Multivariate Time Series Forecasting by Mixing via Scalar Memories",
    "url": "https://arxiv.org/abs/2410.16928",
    "code": "https://github.com/mauricekraus/xLSTM-Mixer",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Learning Pattern-Specific Experts for Time Series Forecasting Under Patch-level Distribution Shift",
    "url": "https://arxiv.org/abs/2410.09836",
    "code": "https://github.com/syrGitHub/TFPS",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TiRex: Zero-Shot Forecasting Across Long and Short Horizons with Enhanced In-Context Learning",
    "url": "https://arxiv.org/abs/2505.23719",
    "code": "https://github.com/NX-AI/tirex",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TransDF: Time-Series Forecasting Needs Transformed Label Alignment",
    "url": "https://arxiv.org/abs/2505.17847",
    "code": "https://anonymous.4open.science/r/TransDF-88CF",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "OLinear: A Linear Model for Time Series Forecasting in Orthogonally Transformed Domain",
    "url": "https://arxiv.org/abs/2505.08550",
    "code": "https://anonymous.4open.science/r/OLinear",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Neural MJD: Neural Non-Stationary Merton Jump Diffusion for Time Series Prediction",
    "url": "https://arxiv.org/abs/2506.04542",
    "code": "https://github.com/YuanpeiG/neural-MJD",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Selective Learning for Deep Time Series Forecasting",
    "url": "https://openreview.net/forum?id=iHYCdTAOqF",
    "code": "https://github.com/JonasBrusokas/Time-Energy-Model",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "On the Integration of Spatial-Temporal Knowledge: A Lightweight Approach to Atmospheric Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2408.09695v2",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Explainable Multi-modal Time Series Prediction with LLM-in-the-Loop",
    "url": "https://arxiv.org/abs/2503.01013",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeEmb: A Lightweight Static-Dynamic Disentanglement Framework for Time Series Forecasting",
    "url": "https://neurips.cc/virtual/2025/poster/115701",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Multi-Modal View Enhanced Large Vision Models for Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2505.24003",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Conformal Prediction for Time-series Forecasting with Change Points",
    "url": "https://www.arxiv.org/abs/2509.02844",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "FreEformer: Frequency Enhanced Transformer for Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/abs/2501.13989",
    "code": "https://anonymous.4open.science/r/FreEformer",
    "venue": "IJCAI 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Conditional Information Bottleneck-Based Multivariate Time Series Forecasting",
    "url": "https://openreview.net/forum?id=K1mcPiDdOJ",
    "code": "https://github.com/Xinhui-Lee/CIB-MTSF",
    "venue": "IJCAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "A Dynamic Stiefel Graph Neural Network for Efficient Spatio-Temporal Time Series Forecasting",
    "url": "https://arxiv.org/abs/2506.00798",
    "code": "https://github.com/komorebi424/DST-SGNN",
    "venue": "IJCAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Non-collective Calibrating Strategy for Time Series Forecasting",
    "url": "https://www.arxiv.org/abs/2506.03176",
    "code": "https://github.com/hanyuki23/SoP",
    "venue": "IJCAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CASA: CNN Autoencoder-based Score Attention for Efficient Multivariate Long-term Time-series Forecasting",
    "url": "https://arxiv.org/abs/2505.02011",
    "code": "https://github.com/lmh9507/CASA",
    "venue": "IJCAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CrossLinear: Plug-and-Play Cross-Correlation Embedding for Time Series Forecasting with Exogenous Variables",
    "url": "https://arxiv.org/abs/2505.23116",
    "code": "https://github.com/mumiao2000/CrossLinear",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Performative Time-Series Forecasting",
    "url": "https://arxiv.org/pdf/2310.06077",
    "code": "https://github.com/AdityaLab/pets",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SDE: A Simplified and Disentangled Dependency Encoding Framework for State Space Models in Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2408.12068v3",
    "code": "https://github.com/YukinoAsuna/SAMBA",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Beyond Fixed Variables: Expanding-variate Time Series Forecasting via Flat Scheme and Spatio-temporal Focal Learning",
    "url": "https://arxiv.org/pdf/2502.15296",
    "code": "https://github.com/mb-Ma/STEV",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Merlin: Multi-View Representation Learning for Robust Multivariate Time Series Forecasting with Unfixed Missing Rates",
    "url": "https://arxiv.org/abs/2506.12459",
    "code": "https://github.com/ChengqingYu/Merlin",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeCapsule: Solving the Jigsaw Puzzle of Long-Term Time Series Forecasting with Compressed Predictive Representations",
    "url": "https://arxiv.org/pdf/2504.12721",
    "code": "https://github.com/Luoauoa/TimeCapsule",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Multi-period Learning for Financial Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709422",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Proactive Model Adaptation Against Concept Drift for Online Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709210",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "ST-MTM: Masked Time Series Modeling with Seasonal-Trend Decomposition for Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709254",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "DUET: Dual Clustering Enhanced Multivariate Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709325",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Quantum Time-index Models with Reservoir for Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709228",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "IN-Flow: Instance Normalization Flow for Non-stationary Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709260",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Exploiting Language Power for Time Series Forecasting with Exogenous Variables",
    "url": "https://openreview.net/pdf?id=dFapOK8Rhb",
    "code": "",
    "venue": "WWW 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Investigating Pattern Neurons in Urban Time Series Forecasting",
    "url": "https://openreview.net/forum?id=a9vey6B54y",
    "code": "https://anonymous.4open.science/r/PN-Train",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeKAN: KAN-based Frequency Decomposition Learning Architecture for Long-term Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=wTLc79YNbh",
    "code": "https://github.com/huangst21/TimeKAN",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "A Simple Baseline for Multivariate Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=oANkBaVci5",
    "code": "https://openreview.net/forum?id=oANkBaVci5",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Timer-XL: Long-Context Transformers for Unified Time Series Forecasting",
    "url": "https://openreview.net/forum?id=KMCJXjlDDr",
    "code": "https://github.com/thuml/OpenLTM",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "In-context Time Series Predictor",
    "url": "https://openreview.net/forum?id=dCcY2pyNIO",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Fast and Slow Streams for Online Time Series Forecasting Without Information Leakage",
    "url": "https://openreview.net/forum?id=I0n3EyogMi",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Root Cause Analysis of Anomalies in Multivariate Time Series through Granger Causal Discovery",
    "url": "https://openreview.net/forum?id=k38Th3x4d9",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Label Correlation Biases Direct Time Series Forecast",
    "url": "https://openreview.net/pdf/0fccc26b8bb98e9da2d0932820aa42c47e8ab9e0.pdf",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TimeMixer++: A General Time Series Pattern Machine for Universal Predictive Analysis",
    "url": "https://openreview.net/forum?id=1CLzLXSFNn",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Battling the Non-stationarity in Time Series Forecasting via Test-time Adaptation",
    "url": "https://arxiv.org/abs/2501.04970",
    "code": "https://github.com/kimanki/TAFAS",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CALF: Aligning LLMs for Time Series Forecasting via Cross-modal Fine-Tuning",
    "url": "https://arxiv.org/pdf/2403.07300",
    "code": "https://github.com/Hank0626/CALF",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Revisiting Attention for Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2407.13806",
    "code": "https://github.com/Joeland4/FSatten-SOatten",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Unlocking the Power of Patch: Patch-Based MLP for Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2405.13575",
    "code": "https://github.com/TangPeiwang/PatchMLP",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Adaptive Multi-Scale Decomposition Framework for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2406.03751",
    "code": "https://github.com/TROUBADOUR000/AMD",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Neural Conformal Control for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2412.18144",
    "code": "https://github.com/complex-ai-lab/ncc",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeCMA: Towards LLM-Empowered Multivariate Time Series Forecasting via Cross-Modality Alignment",
    "url": "https://arxiv.org/pdf/2406.01638",
    "code": "https://github.com/ChenxiLiu-HNU/TimeCMA",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Hierarchical Classification Auxiliary Network for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2405.18975",
    "code": "https://github.com/syrGitHub/HCAN",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Auto-Regressive Moving Diffusion Models for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2412.09328",
    "code": "https://github.com/daxin007/ARMD",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "xPatch: Dual-Stream Time Series Forecasting with Exponential Seasonal-Trend Decomposition",
    "url": "https://arxiv.org/abs/2412.17323",
    "code": "https://github.com/stitsyuk/xpatch",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "WPMixer: Efficient Multi-Resolution Mixing for Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2412.17176",
    "code": "https://github.com/Secure-and-Intelligent-Systems-Lab/WPMixer",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Cherry-Picking in Time Series Forecasting: How to Select Datasets to Make Your Model Shine",
    "url": "https://arxiv.org/abs/2412.14435",
    "code": "https://github.com/luisroque/bench",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TimePFN: Effective Multivariate Time Series Forecasting with Synthetic Data",
    "url": "https://openreview.net/forum?id=A9iqHtj3dk",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "WaveletMixer: A Multi-resolution Wavelets Based MLP-Mixer For Multivariate Long-term Time Series Forecasting",
    "url": "https://pure.qub.ac.uk/en/publications/waveletmixer-a-multi-resolution-wavelets-based-mlp-mixer-for-mult",
    "code": "",
    "venue": "AAAI2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "HDT: Hierarchical Discrete Transformer for Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/abs/2502.08302",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Apollo-Forecast: Overcoming Aliasing and Inference Speed Challenges in Language Models for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2412.12226",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Sequence Complementor: Complementing Transformers For Time Series Forecasting with Learnable Sequences",
    "url": "https://arxiv.org/pdf/2501.02735",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Unlocking the Power of LSTM for Long Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2408.10006",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CSformer: Combining Channel Independence and Mixing for Robust Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/abs/2312.06220",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "VarDrop: Enhancing Training Efficiency by Reducing Variate Redundancy in Periodic Time Series Forecasting",
    "url": "https://arxiv.org/abs/2501.14183",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Amplifier: Bringing Attention to Neglected Low-Energy Components in Time Series Forecasting",
    "url": "https://arxiv.org/abs/2501.17216",
    "code": "",
    "venue": "AAAI 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Multiple Time Series Forecasting with Dynamic Graph Modeling",
    "url": "https://www.vldb.org/pvldb/vol17/p753-zhao.pdf",
    "code": "https://github.com/zhkai/MTSF-DG",
    "venue": "VLDB 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TFB: Towards Comprehensive and Fair Benchmarking of Time Series Forecasting Methods",
    "url": "https://www.vldb.org/pvldb/vol17/p2363-hu.pdf",
    "code": "https://github.com/decisionintelligence/TFB",
    "venue": "VLDB 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Weakly Guided Adaptation for Robust Time Series Forecasting",
    "url": "https://www.vldb.org/pvldb/vol17/p766-cheng.pdf",
    "code": "https://github.com/YunyaoCheng/DARF",
    "venue": "VLDB 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Retrieval-Augmented Diffusion Models for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2410.18712",
    "code": "https://github.com/AdityaLab/FOIL",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Attractor Memory for Long-Term Time Series Forecasting: A Chaos Perspective",
    "url": "https://arxiv.org/abs/2402.11463",
    "code": "",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Frequency Adaptive Normalization For Non-stationary Time Series Forecasting",
    "url": "https://arxiv.org/abs/2409.20371",
    "code": "https://github.com/wayne155/FAN",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Rethinking the Power of Timestamps for Robust Time Series Forecasting: A Global-Local Fusion Perspective",
    "url": "https://arxiv.org/pdf/2409.18696",
    "code": "https://github.com/ForestsKing/GLAFF",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "AutoTimes: Autoregressive Time Series Forecasters via Large Language Models",
    "url": "https://arxiv.org/abs/2402.02370",
    "code": "https://github.com/thuml/AutoTimes",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "BackTime: Backdoor Attacks on Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2410.02195",
    "code": "https://github.com/xiaolin-cs/BackTime",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Are Language Models Actually Useful for Time Series Forecasting?",
    "url": "https://arxiv.org/abs/2406.16964",
    "code": "https://github.com/BennyTMT/LLMsForTimeSeries",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Parsimony or Capability? Decomposition Delivers Both in Long-term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2401.11929",
    "code": "https://github.com/AdityaLab/FOIL",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SOFTS: Efficient Multivariate Time Series Forecasting with Series-Core Fusion",
    "url": "https://arxiv.org/abs/2404.14197",
    "code": "https://github.com/Secilia-Cxy/SOFTS",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CycleNet: Enhancing Time Series Forecasting through Modeling Periodic Patterns",
    "url": "https://arxiv.org/abs/2409.18479",
    "code": "https://github.com/ACAT-SCUT/CycleNet",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CondTSF: One-line Plugin of Dataset Condensation for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2406.02131",
    "code": "https://github.com/RafaDD/CondTSF",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Scaling Law for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2405.15124",
    "code": "https://github.com/JingzheShi/ScalingLawForTimeSeriesForecasting",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "From News to Forecast: Integrating Event Analysis in LLM-Based Time Series Forecasting with Reflection",
    "url": "https://arxiv.org/abs/2409.17515",
    "code": "https://github.com/ameliawong1996/From_News_to_Forecast",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeXer: Empowering Transformers for Time Series Forecasting with Exogenous Variables",
    "url": "https://arxiv.org/pdf/2402.19072",
    "code": "https://github.com/thuml/TimeXer",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Are Self-Attentions Effective for Time Series Forecasting?",
    "url": "https://arxiv.org/abs/2405.16877",
    "code": "https://github.com/dongbeank/CATS",
    "venue": "NeurIPS 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Time-Series Forecasting for Out-of-Distribution Generalization Using Invariant Learning",
    "url": "https://arxiv.org/abs/2406.09130",
    "code": "https://github.com/AdityaLab/FOIL",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Learning Optimal Projection for Forecast Reconciliation of Hierarchical Time Series",
    "url": "https://openreview.net/pdf?id=55HfvJ6lDB",
    "code": "",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SparseTSF: Modeling Long-term Time Series Forecasting with 1k Parameters",
    "url": "https://arxiv.org/abs/2405.00946",
    "code": "https://github.com/lss-1138/SparseTSF",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SIN: Selective and Interpretable Normalization for Long-Term Time Series Forecasting",
    "url": "https://icml.cc/virtual/2024/poster/33594",
    "code": "",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CATS: Enhancing Multivariate Time Series Forecasting by Constructing Auxiliary Time Series as Exogenous Variables",
    "url": "https://arxiv.org/pdf/2403.01673",
    "code": "https://github.com/LJC-FVNR/CATS",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Unified Training of Universal Time Series Forecasting Transformers",
    "url": "https://arxiv.org/abs/2402.02592",
    "code": "https://github.com/SalesforceAIResearch/uni2ts",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Transformers with Loss Shaping Constraints for Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2402.09373",
    "code": "",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Deep Functional Factor Models: Forecasting High-Dimensional Functional Time Series via Bayesian Nonparametric Factorization",
    "url": "https://arxiv.org/abs//2403.14587",
    "code": "https://github.com/yiruiliu110/df2m",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "An Analysis of Linear Time Series Forecasting Models",
    "url": "https://arxiv.org/abs//2403.14587",
    "code": "https://github.com/VEWOXIC/FITS/",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "SAMformer: Unlocking the Potential of Transformers in Time Series Forecasting with Sharpness-Aware Minimization and Channel-Wise Attention",
    "url": "https://arxiv.org/pdf/2402.10198",
    "code": "https://github.com/romilbert/samformer",
    "venue": "ICML 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Heterogeneity-Informed Meta-Parameter Learning for Spatiotemporal Time Series Forecasting",
    "url": "https://arxiv.org/abs/2405.10800",
    "code": "https://github.com/XDZhelheim/HimNet",
    "venue": "KDD 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "STEMO: Early Spatio-temporal Forecasting with Multi-Objective Reinforcement Learning",
    "url": "https://arxiv.org/abs/2406.04035",
    "code": "https://github.com/coco0106/MO-STEP",
    "venue": "KDD 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "UniST: A Prompt-empowered Universal Model for Urban Spatio-temporal Prediction",
    "url": "https://arxiv.org/abs/2402.11838",
    "code": "https://github.com/tsinghua-fib-lab/UniST",
    "venue": "KDD 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "UniTS: Building a Unified Time Series Model",
    "url": "https://arxiv.org/pdf/2403.00131.pdf",
    "code": "https://github.com/mims-harvard/units",
    "venue": "arXiv",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimeMachine: A Time Series is Worth 4 Mambas for Long-term Forecasting",
    "url": "https://arxiv.org/pdf/2403.09898.pdf",
    "code": "https://github.com/Atik-Ahamed/TimeMachine",
    "venue": "ECAI 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Time Evidence Fusion Network: Multi-source View in Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2405.06419",
    "code": "https://github.com/ztxtech/Time-Evidence-Fusion-Network",
    "venue": "arXiv",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "E2Usd: Efficient-yet-effective Unsupervised State Detection for Multivariate Time Series",
    "url": "https://arxiv.org/pdf/2402.14041",
    "code": "https://github.com/AI4CTS/E2Usd",
    "venue": "WWW 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "UniTime: A Language-Empowered Unified Model for Cross-Domain Time Series Forecasting",
    "url": "https://arxiv.org/abs/2310.09751",
    "code": "https://github.com/liuxu77/UniTime",
    "venue": "WWW 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Dynamic Multi-Network Mining of Tensor Time Series",
    "url": "https://arxiv.org/abs/2310.09751",
    "code": "https://github.com/KoheiObata/DMM",
    "venue": "WWW 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "CARD: Channel Aligned Robust Blend Transformer for Time Series Forecasting",
    "url": "https://openreview.net/forum?id=MJksrOhurE",
    "code": "https://github.com/wxie9/card",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Pathformer: Multi-scale Transformers with Adaptive Pathways for Time Series Forecasting",
    "url": "https://openreview.net/forum?id=lJkOCMP2aW",
    "code": "https://github.com/decisionintelligence/pathformer",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "GAFormer: Enhancing Timeseries Transformers Through Group-Aware Embeddings",
    "url": "https://openreview.net/forum?id=c56TWtYp0W",
    "code": "",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Transformer-Modulated Diffusion Models for Probabilistic Multivariate Time Series Forecasting",
    "url": "https://openreview.net/forum?id=qae04YACHs",
    "code": "",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "iTransformer: Inverted Transformers Are Effective for Time Series Forecasting",
    "url": "https://openreview.net/forum?id=JePfAI8fah",
    "code": "https://github.com/thuml/iTransformer?utm_source=catalyzex.com",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "TimeMixer: Decomposable Multiscale Mixing for Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=7oLshfEIC2",
    "code": "https://github.com/kwuking/TimeMixer",
    "venue": "ICLR 2024",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Considering Nonstationary within Multivariate Time Series with Variational Hierarchical Transformer for Forecasting",
    "url": "https://arxiv.org/abs/2403.05406",
    "code": "https://github.com/flare200020/HTV_Trans",
    "venue": "AAAI 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Latent Diffusion Transformer for Probabilistic Time Series Forecasting",
    "url": "https://ojs.aaai.org/index.php/AAAI/article/view/29085",
    "code": "",
    "venue": "AAAI 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis",
    "url": "https://arxiv.org/abs/2210.02186",
    "code": "https://github.com/thuml/TimesNet",
    "venue": "ICLR 2023",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "MICN: Multi-scale Local and Global Context Modeling for Long-term Series Forecasting",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/wanghq21/MICN",
    "venue": "ICLR 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Crossformer: Transformer Utilizing Cross-Dimension Dependency for Multivariate Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=vSVLM2j9eie",
    "code": "https://github.com/Thinklab-SJTU/Crossformer",
    "venue": "ICLR 2023",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Scaleformer: Iterative Multi-scale Refining Transformers for Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=sCrnllCtjoE",
    "code": "https://github.com/BorealisAI/scaleformer",
    "venue": "ICLR 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SAITS: Self-Attention-based Imputation for Time Series",
    "url": "https://arxiv.org/abs/2202.08516",
    "code": "https://github.com/WenjieDu/SAITS/",
    "venue": "Expert Systems with Applications",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "A Time Series is Worth 64 Words: Long-term Forecasting with Transformers",
    "url": "http://arxiv.org/abs/2211.14730",
    "code": "https://github.com/yuqinie98/PatchTST",
    "venue": "ICLR 2023",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Non-stationary Transformers: Rethinking the Stationarity in Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Generative Time Series Forecasting with Diffusion, Denoise and Disentanglement",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SCINet: Time Series Modeling and Forecasting with Sample Convolution and Interaction",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Learning Latent Seasonal-Trend Representations for Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "GT-GAN: General Purpose Time Series Synthesis with Generative Adversarial Networks",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "FiLM: Frequency improved Legendre Memory Model for Long-term Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=zt53IDUR1U",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Probabilistic Transformer For Time Series Analysis",
    "url": "https://openreview.net/forum?id=HfpNVDg3ExA",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2021",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Autoformer: Decomposition transformers with auto-correlation for long-term series forecasting",
    "url": "https://papers.nips.cc/paper/2021/file/bcc0d400288793e8bdcd7c19a8ac0c2b-Paper.pdf",
    "code": "https://github.com/user/repo",
    "venue": "NeurIPS 2021",
    "category": "Time Series Forecasting",
    "starred": true
  },
  {
    "title": "Whittle Networks: A Deep Likelihood Model for Time Series",
    "url": "https://www.ml.informatik.tu-darmstadt.de/papers/yu2021icml_wspn.pdf",
    "code": "https://github.com/ml-research/WhittleNetworks",
    "venue": "ICML 2021",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Z-GCNETs: Time Zigzags at Graph Convolutional Networks for Time Series Forecasting",
    "url": "https://arxiv.org/abs/2105.04100",
    "code": "https://github.com/Z-GCNETs/Z-GCNETs",
    "venue": "ICML 2021",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Informer: Beyond Efficient Transformer for Long Sequence Time-Series Forecasting",
    "url": "https://arxiv.org/abs/2012.07436",
    "code": "https://github.com/zhouhaoyi/Informer2020",
    "venue": "AAAI 2021",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Learning Hyperspherical Time\u2013Frequency Representations for Time-Series Out-of-Distribution Detection",
    "url": "https://arxiv.org/abs/2605.31155",
    "code": "https://github.com/tiiuae/hypertf-time-series-ood",
    "venue": "IJCAI 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "HYDRA: A Multi-Level Hierarchy-Driven Approach for Robust Anomaly Detection in Time Series",
    "url": "https://dl.acm.org/doi/10.1145/3802074",
    "code": "https://github.com/TheDatumOrg/HYDRA",
    "venue": "SIGMOD 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "GlassboxAD: An Interactive System for Dissecting Hierarchical Time-Series Anomaly Detection",
    "url": "https://2026.sigmod.org/sigmod_demos.shtml",
    "code": "",
    "venue": "SIGMOD 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Dual Data-centric Separation with Circular Mixup for Noise-resistant Time Series Learning",
    "url": "https://dl.acm.org/doi/10.1145/3770854.3780265",
    "code": "https://zenodo.org/records/18042701",
    "venue": "KDD 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Can Multimodal LLMs Perform Time Series Anomaly Detection?",
    "url": "https://arxiv.org/abs/2502.17812",
    "code": "https://github.com/mllm-ts/VisualTimeAnomaly",
    "venue": "WWW 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "ViTs: Teaching Machines to See Time Series Anomalies Like Human Experts",
    "url": "https://arxiv.org/abs/2510.04710",
    "code": "",
    "venue": "WWW 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "PaAno: Patch-Based Representation Learning for Time-Series Anomaly Detection",
    "url": "https://openreview.net/forum?id=NXThkM7Iym",
    "code": "https://openreview.net/forum?id=NXThkM7Iym",
    "venue": "ICLR 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "When Foundation Models are One-Liners: Limitations and Future Directions for Time Series Anomaly Detection",
    "url": "https://openreview.net/forum?id=H27kvyG4qf",
    "code": "https://openreview.net/forum?id=H27kvyG4qf",
    "venue": "ICLR 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "ICDiffAD: Implicit Conditioning Diffusion Model for Time Series Anomaly Detection",
    "url": "https://openreview.net/forum?id=HIkuWAikXC",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "An Encode-then-Decompose Approach to Unsupervised Time Series Anomaly Detection on Contaminated Training Data",
    "url": "https://arxiv.org/abs/2510.18998",
    "code": "",
    "venue": "ICDE 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Harnessing Vision-Language Models for Time Series Anomaly Detection",
    "url": "https://arxiv.org/abs/2506.06836",
    "code": "https://github.com/ZLHe0/VLM4TS",
    "venue": "AAAI 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "A Theoretical Analysis of Detecting Large Model-Generated Time Series",
    "url": "https://arxiv.org/abs/2511.07104",
    "code": "",
    "venue": "AAAI 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Finding Time Series Anomalies using Granular-ball Vector Data Description",
    "url": "https://www.arxiv.org/abs/2511.12147",
    "code": "",
    "venue": "AAAI 2026",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Unsupervised Dual-Domain Memory Model for Time Series Anomaly Detection",
    "url": "https://dl.acm.org/doi/10.1145/3746027.3754892",
    "code": "",
    "venue": "MM 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "KAN\u2011AD: Time Series Anomaly Detection with Kolmogorov\u2013Arnold Networks",
    "url": "https://arxiv.org/abs/2411.00278",
    "code": "https://github.com/CSTCloudOps/KAN-AD",
    "venue": "ICML\u202f2025",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "When\u00a0Will\u00a0It\u00a0Fail?: Anomaly to Prompt for Forecasting Future Anomalies in Time Series",
    "url": "https://arxiv.org/abs/2505.06492",
    "code": "https://github.com/KU-VGI/AP",
    "venue": "ICML\u202f2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "CrossAD: Time Series Anomaly Detection with Cross-scale Associations and Cross-window Modeling.",
    "url": "http://arxiv.org/abs/2510.12489",
    "code": "https://github.com/decisionintelligence/CrossAD",
    "venue": "NeurIPS 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "ScatterAD: Temporal-Topological Scattering Mechanism for Time Series Anomaly Detection",
    "url": "https://arxiv.org/abs/2509.24414",
    "code": "https://github.com/jk-sounds/ScatterAD",
    "venue": "NeurIPS 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "NSF-MAP: Neurosymbolic Multimodal Fusion for Robust and Interpretable Anomaly Prediction in Assembly Pipelines",
    "url": "https://www.arxiv.org/abs/2505.06333",
    "code": "https://github.com/ChathurangiShyalika/NSF-MAP",
    "venue": "IJCAI 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Noise-Resilient Point-wise Anomaly Detection in Time Series Using Weak Segment Labels",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709257",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "TSINR: Capturing Temporal Continuity via Implicit Neural Representations for Time Series Anomaly Detection",
    "url": "https://dl.acm.org/doi/10.1145/3690624.3709266",
    "code": "",
    "venue": "KDD 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Learn hybrid prototypes for multivariate time series anomaly detection",
    "url": "https://openreview.net/forum?id=8TBGdH3t6a",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Can LLMs Understand Time Series Anomalies?",
    "url": "https://openreview.net/forum?id=LGafQ1g2D2",
    "code": "https://openreview.net/forum?id=LGafQ1g2D2",
    "venue": "ICLR 2025",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "CATCH: Channel-Aware Multivariate Time Series Anomaly Detection via Frequency Patching",
    "url": "https://openreview.net/pdf?id=m08aK3xxdJ",
    "code": "https://anonymous.4open.science/r/CATCH-E535/README.md",
    "venue": "ICLR 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Multi-Resolution Decomposable Diffusion Model for Non-Stationary Time Series Anomaly Detection",
    "url": "https://openreview.net/pdf?id=eWocmTQn7H",
    "code": "https://openreview.net/forum?id=eWocmTQn7H",
    "venue": "ICLR 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Towards a General Time Series Anomaly Detector with Adaptive Bottlenecks and Dual Adversarial",
    "url": "https://arxiv.org/abs/2405.15273",
    "code": "",
    "venue": "ICLR 2025",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "ImDiffusion: Imputed Diffusion Models for Multivariate Time Series Anomaly Detection",
    "url": "https://www.vldb.org/pvldb/vol17/p359-zhang.pdf",
    "code": "https://github.com/17000cyh/IMDiffusion",
    "venue": "VLDB 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "An Experimental Evaluation of Anomaly Detection in Time Series",
    "url": "https://www.vldb.org/pvldb/vol17/p483-zhang.pdf",
    "code": "https://github.com/zaqthss/experiment-tsad",
    "venue": "VLDB 2024",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "AutoTSAD: Unsupervised Holistic Anomaly Detection for Time Series Data",
    "url": "https://www.vldb.org/pvldb/vol17/p483-zhang.pdf",
    "code": "https://github.com/zaqthss/experiment-tsad",
    "venue": "VLDB 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Tiny Time Mixers (TTMs): Fast Pre-trained Models for Enhanced Zero/Few-Shot Forecasting of Multivariate Time Series",
    "url": "https://arxiv.org/abs/2401.03955",
    "code": "https://github.com/ibm-granite/granite-tsfm/tree/main/tsfm_public/models/tinytimemixer",
    "venue": "NeurIPS 2024",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "STONE: A Spatio-temporal OOD Learning Framework Kills Both Spatial and Temporal Shifts",
    "url": "https://dl.acm.org/doi/10.1145/3637528.3671680",
    "code": "",
    "venue": "KDD 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "LARA: A Light and Anti-overfitting Retraining Approach for Unsupervised Time Series Anomaly Detection",
    "url": "https://arxiv.org/abs/2405.06419",
    "code": "",
    "venue": "WWW 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Breaking the Time-Frequency Granularity Discrepancy in Time-Series Anomaly Detection",
    "url": "https://arxiv.org/abs/2405.06419",
    "code": "https://dl.acm.org/doi/10.1145/3589334.3645556",
    "venue": "WWW 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Revisiting VAE for Unsupervised Time Series Anomaly Detection: A Frequency Perspective",
    "url": "https://arxiv.org/pdf/2402.02820",
    "code": "https://github.com/CSTCloudOps/FCVAE",
    "venue": "WWW 2024",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "MEMTO: Memory-guided Transformer for Multivariate Time Series Anomaly Detection",
    "url": "https://openreview.net/forum?id=UFW67uduJd",
    "code": "",
    "venue": "NeurIPS 2023",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "CAT: Beyond Efficient Transformer for Content-Aware Anomaly Detection in Event Sequences",
    "url": "https://dl.acm.org/doi/abs/10.1145/3534678.3539155",
    "code": "https://github.com/mmichaelzhang/CAT",
    "venue": "KDD 2022",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "DCT-GAN: Dilated Convolutional Transformer-based GAN for Time Series Anomaly Detection",
    "url": "https://ieeexplore.ieee.org/abstract/document/9626552",
    "code": "",
    "venue": "TKDE 2022",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "Concept Drift Adaptation for Time Series Anomaly Detection via Transformer",
    "url": "https://link.springer.com/article/10.1007/s11063-022-11015-0",
    "code": "",
    "venue": "Neural Processing Letters 2022",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Anomaly Transformer: Time Series Anomaly Detection with Association Discrepancy",
    "url": "https://arxiv.org/abs/2110.02642",
    "code": "https://github.com/thuml/Anomaly-Transformer",
    "venue": "ICLR 2022",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "TranAD: Deep Transformer Networks for Anomaly Detection in Multivariate Time Series Data",
    "url": "https://arxiv.org/abs/2201.07284",
    "code": "https://github.com/imperial-qore/tranad",
    "venue": "VLDB 2022",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "Learning graph structures with transformer for multivariate time series anomaly detection in IoT",
    "url": "https://arxiv.org/abs/2104.03466",
    "code": "https://github.com/ZEKAICHEN/GTA",
    "venue": "IEEE Internet of Things Journal 2021",
    "category": "Time Series Anomaly Detection",
    "starred": true
  },
  {
    "title": "Spacecraft Anomaly Detection via Transformer Reconstruction Error",
    "url": "http://www.utias.utoronto.ca/wp-content/uploads/2019/07/88-Spacecraft-anomaly-detection-via-transformer-reconstruction-error.pdf",
    "code": "",
    "venue": "ICASSE 2019",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Unsupervised Anomaly Detection in Multivariate Time Series through Transformer-based Variational Autoencoder",
    "url": "https://ieeexplore.ieee.org/abstract/document/9601669",
    "code": "",
    "venue": "CCDC 2021",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "Variational Transformer-based anomaly detection approach for multivariate time series",
    "url": "https://www.sciencedirect.com/science/article/abs/pii/S0263224122000914",
    "code": "",
    "venue": "Measurement 2022",
    "category": "Time Series Anomaly Detection",
    "starred": false
  },
  {
    "title": "MoST: A Foundation Model for Multi-modality Spatio-temporal Traffic Prediction",
    "url": "https://dl.acm.org/doi/10.1145/3770854.3780162",
    "code": "",
    "venue": "KDD 2026",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "CauKer: classification time series foundation models can be pretrained on synthetic data only",
    "url": "https://arxiv.org/abs/2508.02879",
    "code": "https://openreview.net/forum?id=xBW2FIfswU",
    "venue": "ICLR 2026 Oral",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "TimeOmni-1: Incentivizing Complex Reasoning with Time Series in Large Language Models",
    "url": "https://openreview.net/forum?id=kOIclg7muL",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Beyond Accuracy: Are Time Series Foundation Models Well-Calibrated?",
    "url": "https://openreview.net/forum?id=nGBN7UjHcy",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "SciTS: Scientific Time Series Understanding and Generation with LLMs",
    "url": "https://openreview.net/forum?id=5YXccEP6uc",
    "code": "",
    "venue": "ICLR 2026",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "TimesBERT: A BERT-Style Foundation Model for Time Series Understanding",
    "url": "https://arxiv.org/abs/2502.21245",
    "code": "",
    "venue": "MM 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Time-MQA: Time Series Multi-Task Question Answering with Context Enhancement",
    "url": "https://arxiv.org/pdf/2503.01875",
    "code": "https://huggingface.co/Time-MQA",
    "venue": "ACL 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Time-LlaMA: Adapting Large Language Models for Time Series Modeling via Dynamic Low-rank Adaptation",
    "url": "https://aclanthology.org/2025.acl-srw.90.pdf",
    "code": "",
    "venue": "ACL 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Exploring Representations and Interventions in Time Series Foundation Models",
    "url": "https://arxiv.org/abs/2409.12915",
    "code": "https://github.com/moment-timeseries-foundation-model/representations-in-tsfms",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Sundial: A Family of Highly Capable Time Series Foundation Models",
    "url": "https://arxiv.org/abs/2502.00816",
    "code": "https://github.com/thuml/Sundial",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": true
  },
  {
    "title": "AdaPTS: Adapting Univariate Foundation Models to Probabilistic Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/abs/2502.10235",
    "code": "https://github.com/abenechehab/AdaPTS",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Moirai-MoE: Empowering Time Series Foundation Models with Sparse Mixture of Experts",
    "url": "https://arxiv.org/pdf/2410.10469",
    "code": "",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Enhancing Foundation Models for Time Series Forecasting via Wavelet-based Tokenization",
    "url": "https://arxiv.org/abs/2412.05244",
    "code": "",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Lightweight Online Adaption for Time Series Foundation Model Forecasts",
    "url": "https://openreview.net/forum?id=gAxYbvoOQz",
    "code": "",
    "venue": "ICML 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Less is More: Unlocking Specialization of Time Series Foundation Models via Structured Pruning",
    "url": "https://arxiv.org/abs/2505.23195",
    "code": "https://github.com/SJTU-DMTai/Prune-then-Finetune",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Synthetic Series-Symbol Data Generation for Time Series Foundation Models",
    "url": "https://arxiv.org/abs/2510.08445",
    "code": "https://github.com/wwhenxuan/SymTime",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Multi-Scale Finetuning for Encoder-based Time Series Foundation Models",
    "url": "https://arxiv.org/abs/2506.14087",
    "code": "https://github.com/zqiao11/MSFT",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "This Time is Different: An Observability Perspective on Time Series Foundation Models",
    "url": "https://arxiv.org/abs/2505.14766",
    "code": "https://github.com/DataDog/toto",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": true
  },
  {
    "title": "TS-RAG: Retrieval-Augmented Generation based Time Series Foundation Models are Stronger Zero-Shot Forecaster",
    "url": "https://arxiv.org/abs/2503.07649",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Investigating Hallucinations in Time Series Foundation Models through Signal Subspace Analysis",
    "url": "https://dynresmanagement.com/uploads/3/5/2/7/35274584/tsfm.pdf",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "MIRA: Medical Time Series Foundation Model for Real-World Health Data",
    "url": "https://arxiv.org/abs/2506.07584",
    "code": "",
    "venue": "NeurIPS 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "A decoder-only foundation model for time-series forecasting",
    "url": "https://arxiv.org/pdf/2310.10688",
    "code": "https://github.com/google-research/timesfm",
    "venue": "ICML 2024",
    "category": "Time Series Foundation Model",
    "starred": true
  },
  {
    "title": "EarlyMix: Hierarchical Mixing for Early Time Series Classification",
    "url": "https://www.computer.org/csdl/proceedings-article/icme/2025/11209452/2beCG8sJoEo",
    "code": "https://github.com/TSCenter/EarlyMix",
    "venue": "ICME 2025",
    "category": "Time Series Early Classification",
    "starred": true
  },
  {
    "title": "Second-order Confidence Network for Early Classification of Time Series",
    "url": "https://dl.acm.org/doi/10.1145/3631531",
    "code": "",
    "venue": "TIST 2023",
    "category": "Time Series Early Classification",
    "starred": true
  },
  {
    "title": "CALIMERA: A new early time series classification method",
    "url": "https://dl.acm.org/doi/10.1016/j.ipm.2023.103465",
    "code": "https://github.com/JakubBilski/CALIMERA",
    "venue": "IPM 2023",
    "category": "Time Series Early Classification",
    "starred": false
  },
  {
    "title": "TEASER: Early and Accurate Time Series Classification",
    "url": "https://arxiv.org/abs/1908.03405",
    "code": "https://github.com/patrickzib/SFA",
    "venue": "DMKD 2020",
    "category": "Time Series Early Classification",
    "starred": true
  },
  {
    "title": "An Effective Confidence-Based Early Classification of Time Series",
    "url": "https://ieeexplore.ieee.org/stamp/stamp.jsp?arnumber=8765556",
    "code": "https://github.com/junweilvhfut/ECEC",
    "venue": "Access 2019",
    "category": "Time Series Early Classification",
    "starred": false
  },
  {
    "title": "T1: One-to-One Channel-Head Binding for Multivariate Time-Series Imputation",
    "url": "https://openreview.net/forum?id=IAnIlFsPEW",
    "code": "https://openreview.net/forum?id=IAnIlFsPEW",
    "venue": "ICLR 2026",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "FlowPath: Learning Data-Driven Manifolds with Invertible Flows for Robust Irregularly-sampled Time Series Classification",
    "url": "https://www.arxiv.org/abs/2511.10841",
    "code": "https://github.com/yongkyung-oh/FlowPath",
    "venue": "AAAI 2026",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "Beyond Observations: Reconstruction Error-Guided Irregularly Sampled Time Series Representation Learning",
    "url": "https://arxiv.org/abs/2511.06854",
    "code": "",
    "venue": "AAAI 2026",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "HyperIMTS: Hypergraph Neural Network for Irregular Multivariate Time Series Forecasting",
    "url": "https://arxiv.org/abs/2505.17431",
    "code": "https://github.com/Ladbaby/PyOmniTS",
    "venue": "ICML\u202f2025",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "IMTS\u00a0is\u00a0Worth\u00a0Time\u00a0\u00d7\u00a0Channel\u00a0Patches: Visual Masked\u00a0Autoencoders for Irregular Multivariate Time Series Prediction",
    "url": "https://arxiv.org/abs/2505.22815",
    "code": "https://github.com/WHU-HZY/VIMTS",
    "venue": "ICML\u202f2025",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "LSCD: Lomb\u2011Scargle Conditioned Diffusion for Time Series Imputation",
    "url": "https://www.arxiv.org/abs/2506.17039",
    "code": "https://github.com/WenjieDu/PyGrinder",
    "venue": "ICML\u202f2025",
    "category": "Irregular Time Series Learning",
    "starred": true
  },
  {
    "title": "Glocal Information Bottleneck for Time Series Imputation",
    "url": "https://www.arxiv.org/abs/2510.04910",
    "code": "https://github.com/Muyiiiii/NeurIPS-25-Glocal-IB",
    "venue": "NeurIPS 2025",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "A Diffusion Model for Regular Time Series Generation from Irregular Data with Completion and Masking",
    "url": "https://arxiv.org/abs/2510.06699",
    "code": "https://github.com/azencot-group/ImagenI2R",
    "venue": "NeurIPS 2025",
    "category": "Irregular Time Series Learning",
    "starred": false
  },
  {
    "title": "The Accuracy Law of Deep Time Series Forecasting",
    "url": "https://arxiv.org/abs/2510.02729",
    "code": "",
    "venue": "arXiv 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "OpenLTM: A Pretrain-Finetuning Paradigm for Large Time Series Models",
    "url": "https://github.com/thuml/OpenLTM",
    "code": "https://github.com/thuml/OpenLTM",
    "venue": "GitHub 2024",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Deep Time Series Models: A Comprehensive Survey and Benchmark",
    "url": "https://arxiv.org/abs/2407.13278",
    "code": "https://github.com/thuml/Time-Series-Library",
    "venue": "arXiv 2024",
    "category": "Other",
    "starred": false
  },
  {
    "title": "Mamba: Linear-Time Sequence Modeling with Selective State Spaces",
    "url": "https://arxiv.org/abs/2312.00752",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Mamba.py",
    "venue": "arXiv 2023",
    "category": "Other",
    "starred": false
  },
  {
    "title": "TSMixer: An All-MLP Architecture for Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2303.06053.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/TSMixer.py",
    "venue": "arXiv 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Are Transformers Effective for Time Series Forecasting?",
    "url": "https://arxiv.org/pdf/2205.13504.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/DLinear.py",
    "venue": "AAAI 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Less Is More: Fast Multivariate Time Series Forecasting with Light Sampling-oriented MLP Structures",
    "url": "https://arxiv.org/abs/2207.01186",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/LightTS.py",
    "venue": "arXiv 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "ETSformer: Exponential Smoothing Transformers for Time-series Forecasting",
    "url": "https://arxiv.org/abs/2202.01381",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/ETSformer.py",
    "venue": "arXiv 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Non-stationary Transformers: Exploring the Stationarity in Time Series Forecasting",
    "url": "https://openreview.net/pdf?id=ucNDIDRNjjv",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Nonstationary_Transformer.py",
    "venue": "NeurIPS 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "FEDformer: Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting",
    "url": "https://proceedings.mlr.press/v162/zhou22g.html",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/FEDformer.py",
    "venue": "ICML 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Pyraformer: Low-complexity Pyramidal Attention for Long-range Time Series Modeling and Forecasting",
    "url": "https://openreview.net/pdf?id=0EXmFzUn5I",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Pyraformer.py",
    "venue": "ICLR 2022",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Reformer: The Efficient Transformer",
    "url": "https://openreview.net/forum?id=rkgNKkHtvB",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Reformer.py",
    "venue": "ICLR 2020",
    "category": "Other",
    "starred": false
  },
  {
    "title": "Attention is All You Need",
    "url": "https://proceedings.neurips.cc/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Transformer.py",
    "venue": "NeurIPS 2017",
    "category": "Other",
    "starred": false
  },
  {
    "title": "MambaSL: Exploring Single-Layer Mamba for Time Series Classification",
    "url": "https://openreview.net/forum?id=YDl4vqQqGP",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/MambaSingleLayer.py",
    "venue": "ICLR 2026",
    "category": "Time Series Early Classification",
    "starred": false
  },
  {
    "title": "A multiscale model for multivariate time series forecasting",
    "url": "https://www.nature.com/articles/s41598-024-82417-4",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/MultiPatchFormer.py",
    "venue": "Scientific Reports 2025",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "MSGNet: Learning Multi-Scale Inter-Series Correlations for Multivariate Time Series Forecasting",
    "url": "https://dl.acm.org/doi/10.1609/aaai.v38i10.28991",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/MSGNet.py",
    "venue": "AAAI 2024",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "SegRNN: Segment Recurrent Neural Network for Long-Term Time Series Forecasting",
    "url": "https://arxiv.org/abs/2308.11200.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/SegRNN.py",
    "venue": "arXiv 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Koopa: Learning Non-stationary Time Series Dynamics with Koopman Predictors",
    "url": "https://arxiv.org/pdf/2305.18803.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Koopa.py",
    "venue": "NeurIPS 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Frequency-domain MLPs are More Effective Learners in Time Series Forecasting",
    "url": "https://arxiv.org/pdf/2311.06184.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/FreTS.py",
    "venue": "NeurIPS 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Long-term Forecasting with TiDE: Time-series Dense Encoder",
    "url": "https://arxiv.org/pdf/2304.08424.pdf",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/TiDE.py",
    "venue": "arXiv 2023",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Temporal Fusion Transformers for Interpretable Multi-horizon Time Series Forecasting",
    "url": "https://arxiv.org/abs/1912.09363",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/TemporalFusionTransformer.py",
    "venue": "arXiv 2019",
    "category": "Time Series Forecasting",
    "starred": false
  },
  {
    "title": "Chronos-2: From Univariate to Universal Forecasting",
    "url": "https://arxiv.org/abs/2510.15821",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Chronos2.py",
    "venue": "arXiv 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Time-MoE: Billion-Scale Time Series Foundation Models with Mixture of Experts",
    "url": "https://arxiv.org/pdf/2409.16040",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/TimeMoE.py",
    "venue": "ICLR 2025",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Toto: Time Series Optimized Transformer for Observability",
    "url": "https://arxiv.org/pdf/2407.07874",
    "code": "",
    "venue": "arXiv 2024",
    "category": "Time Series Foundation Model",
    "starred": false
  },
  {
    "title": "Chronos: Learning the Language of Time Series",
    "url": "https://arxiv.org/pdf/2403.07815",
    "code": "https://github.com/thuml/Time-Series-Library/blob/main/models/Chronos.py",
    "venue": "TMLR 2024",
    "category": "Time Series Foundation Model",
    "starred": false
  }
];

const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  'Time Series Forecasting': 'Forecasting',
  'Time Series Anomaly Detection': 'Anomaly Detection',
  'Time Series Foundation Model': 'Foundation Models',
  'Time Series Early Classification': 'Early Classification',
  'Irregular Time Series Learning': 'Irregular Learning',
  'Other': 'Other'
};

export default function ResearchPapers() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedVenue, setSelectedVenue] = useState<string>('All');

  // Available Categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    PAPERS_DATA.forEach(p => set.add(p.category));
    return ['All', ...Array.from(set)];
  }, []);

  // Major Venues for filtering (e.g. KDD, ICLR, NeurIPS, AAAI, IJCAI)
  const venues = useMemo(() => {
    const set = new Set<string>();
    PAPERS_DATA.forEach(p => {
      const v = p.venue.split(' ')[0]; // Extract conference name prefix
      if (v) set.add(v);
    });
    return ['All', ...Array.from(set).sort()];
  }, []);

  // Filter papers based on search and filters
  const filteredPapers = useMemo(() => {
    return PAPERS_DATA.filter((p) => {
      // Category filter
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      
      // Venue filter
      if (selectedVenue !== 'All') {
        const vPrefix = p.venue.split(' ')[0];
        if (vPrefix !== selectedVenue) return false;
      }
      
      // Search query filter
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        p.title.toLowerCase().includes(q) ||
        p.venue.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory, selectedVenue]);

  // Statistics
  const stats = useMemo(() => {
    const total = PAPERS_DATA.length;
    const withCode = PAPERS_DATA.filter(p => p.code).length;
    const filteredCount = filteredPapers.length;
    return { total, withCode, filteredCount };
  }, [filteredPapers]);

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2.5">
            <BookOpen className="h-6.5 w-6.5 text-primary" />
            <span>Awesome Time Series Papers</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
            A curated, searchable index of state-of-the-art time series research papers, code repositories, and references compiled from top AI venues.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:max-w-xs">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-muted-foreground" />
          </div>
          <input
            type="text"
            className="block w-full rounded-lg border border-border bg-card py-2.5 pl-10 pr-3 text-xs placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all shadow-sm"
            placeholder="Search papers, venues, topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Stats and Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border/80 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Total Literature</span>
            <h3 className="text-xl font-black text-foreground mt-1">{stats.total} Papers</h3>
          </div>
          <Layers className="h-5 w-5 text-primary/70" />
        </div>
        <div className="bg-card border border-border/80 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Open Source Code</span>
            <h3 className="text-xl font-black text-foreground mt-1">{stats.withCode} Repositories</h3>
          </div>
          <GitBranch className="h-5 w-5 text-emerald-500/70" />
        </div>
        <div className="bg-card border border-border/80 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Active Search Matches</span>
            <h3 className="text-xl font-black text-foreground mt-1">{stats.filteredCount} Found</h3>
          </div>
          <CheckCircle2 className="h-5 w-5 text-indigo-500/70" />
        </div>
      </div>

      {/* Filters Box */}
      <div className="bg-card/45 border border-border/80 p-5 rounded-2xl shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Category Filter */}
          <div className="space-y-2 flex-1">
            <label className="text-[10px] uppercase font-black tracking-widest text-muted-foreground block flex items-center gap-1.5">
              <Filter className="h-3 w-3 text-primary" />
              <span>Filter by Research Area</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-200 cursor-pointer border ${
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground border-transparent shadow-sm'
                      : 'text-muted-foreground bg-muted hover:text-foreground border-border/30 hover:border-border/80'
                  }`}
                >
                  {CATEGORY_DISPLAY_NAMES[cat] || cat}
                </button>
              ))}
            </div>
          </div>

          {/* Venue filter */}
          <div className="space-y-2 md:w-56 shrink-0">
            <label className="text-[10px] uppercase font-black tracking-widest text-muted-foreground block flex items-center gap-1.5">
              <Calendar className="h-3 w-3 text-primary" />
              <span>Publication Venue</span>
            </label>
            <select
              value={selectedVenue}
              onChange={(e) => setSelectedVenue(e.target.value)}
              className="block w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all shadow-sm cursor-pointer"
            >
              <option value="All">All Venues</option>
              {venues.filter(v => v !== 'All').map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Papers Listing */}
      {filteredPapers.length === 0 ? (
        <div className="text-center py-20 text-sm text-muted-foreground bg-card border border-border rounded-2xl shadow-inner">
          No papers match your active search queries or filter choices.
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl overflow-hidden shadow-md animate-fade-in">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border/60">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-6 py-4.5 text-left text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                    Method & Title
                  </th>
                  <th className="px-6 py-4.5 text-left text-[10px] font-black text-muted-foreground uppercase tracking-widest w-40">
                    Source Venue
                  </th>
                  <th className="px-6 py-4.5 text-right text-[10px] font-black text-muted-foreground uppercase tracking-widest w-48">
                    Actions & Links
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 bg-card">
                {filteredPapers.map((paper, idx) => (
                  <tr key={idx} className="hover:bg-muted/10 transition-colors">
                    <td className="px-6 py-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-foreground leading-snug">
                            {paper.title}
                          </span>
                          {paper.starred && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">
                              <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                              <span>Key Paper</span>
                            </span>
                          )}
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-secondary text-muted-foreground border border-border/50">
                            {CATEGORY_DISPLAY_NAMES[paper.category] || paper.category}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-muted-foreground">
                      <span className="inline-flex items-center rounded-md bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary ring-1 ring-inset ring-primary/20">
                        {paper.venue}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium space-x-2.5">
                      {paper.url ? (
                        <a
                          href={paper.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary text-secondary-foreground hover:bg-primary hover:text-white border border-border hover:border-transparent transition-all duration-200 cursor-pointer font-bold"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Paper</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-muted text-muted-foreground/30 border border-border/10 cursor-not-allowed select-none font-bold">
                          <FileText className="h-3.5 w-3.5" />
                          <span>No PDF</span>
                        </span>
                      )}
                      {paper.code ? (
                        <a
                          href={paper.code}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary text-secondary-foreground hover:bg-emerald-500 hover:text-white border border-border hover:border-transparent transition-all duration-200 cursor-pointer font-bold"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          <span>Code</span>
                          <ExternalLink className="h-2.5 w-2.5 opacity-50" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-muted text-muted-foreground/30 border border-border/10 cursor-not-allowed select-none font-bold">
                          <GitBranch className="h-3.5 w-3.5" />
                          <span>No Code</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
