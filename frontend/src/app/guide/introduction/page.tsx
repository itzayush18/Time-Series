'use client';

import React from 'react';
import { Compass, ChevronRight } from 'lucide-react';

export default function GuidePage() {
  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
        <Compass className="h-3.5 w-3.5 text-primary" />
        <span>Time Series Guide</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="text-slate-800">Components & Introduction</span>
      </div>

      {/* Main Glassmorphic Article Container */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          <h1 className="text-3xl font-black mb-8 mt-4 text-slate-900 border-b border-slate-200 pb-3 tracking-tight">Components of Time Series</h1>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">1. Introduction</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">What Are Time Series Components?</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Imagine you are tracking the daily temperature of a city for an entire year. You will notice several things happening at once: the temperature slowly rises toward summer and falls toward winter (a long-term pattern), it gets warmer every afternoon and cooler every night (a repeating daily pattern), and some days are unusually cold or warm for no clear reason (random noise). These different layers of behavior, happening simultaneously inside a single stream of data, are what we call the <strong className="font-extrabold text-slate-900">components of a time series</strong>.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A <strong className="font-extrabold text-slate-900">time series</strong> is any sequence of data points collected or recorded at successive, equally spaced points in time. When we study a time series, our goal is often to understand <em className="italic text-slate-800">why</em> it behaves the way it does, and to use that understanding to make accurate predictions. To do that, we need to break the data apart into its underlying components.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Decomposing</strong> a time series into its components is one of the most foundational skills in time series analysis. It allows us to:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Understand the structure hidden inside the data.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Remove predictable patterns so we can study what is truly unpredictable.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Build better forecasting models by handling each component separately.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Communicate data trends clearly to non-technical stakeholders.</li></ul></p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Why Does This Matter?</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Without decomposition, a raw time series can look like a confusing, noisy signal. With decomposition, we can see the "skeleton" of the data — the clean, interpretable layers beneath the surface. This is why decomposition is step one in almost every time series analysis pipeline, from academic benchmark papers to production forecasting systems in industry.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Where Is It Used?</h3>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Finance</strong>: Separating the long-term growth of a stock from seasonal earnings cycles and daily market noise.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Retail</strong>: Understanding how holiday shopping spikes (seasonality) overlay a gradual growth trend in e-commerce sales.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Energy</strong>: Isolating daily and weekly electricity consumption patterns from long-term infrastructure trends.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Healthcare</strong>: Detecting unusual spikes in flu cases against a backdrop of seasonal variation.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Climate Science</strong>: Separating the long-term warming trend from natural annual temperature cycles.</li></ul>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">2. Fundamental Concepts</h2>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Before diving into each component, let us build up a few basic ideas from scratch.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">2.1 What Is a Time Series?</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A time series is simply a list of measurements, each tied to a specific moment in time. For example:</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|------------|------------------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Date</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Temperature (°C)</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Jan 1</td><td className="px-5 py-3 text-sm text-slate-600">5.2</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Jan 2</td><td className="px-5 py-3 text-sm text-slate-600">6.1</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Jan 3</td><td className="px-5 py-3 text-sm text-slate-600">4.8</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">...</td><td className="px-5 py-3 text-sm text-slate-600">...</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Dec 31</td><td className="px-5 py-3 text-sm text-slate-600">7.0</td></tr></tbody></table></div>

<p className="text-sm text-slate-600 leading-relaxed mb-4">This is a univariate time series — one variable measured over time. Time series can also be multivariate (multiple variables recorded together), but we will focus on univariate for now.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">2.2 What Does "Pattern" Mean in Time Series?</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A pattern is any systematic, repeatable behavior in the data. Patterns are the opposite of randomness — they can be explained, modeled, and predicted. Our goal in decomposition is to separate patterns from noise.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">2.3 What Is Decomposition?</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Decomposition is the process of splitting a time series into several distinct parts (components), each capturing a different type of behavior. Think of it like splitting white light through a prism — the single beam is made up of many individual colors, and decomposition reveals each one separately.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">2.4 Classical Components at a Glance</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|-------------|-------------------------------------------|-------------------------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Component</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">What It Captures</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Is It Predictable?</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Trend</td><td className="px-5 py-3 text-sm text-slate-600">Long-term direction (up, down, or flat)</td><td className="px-5 py-3 text-sm text-slate-600">Yes</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Seasonality</td><td className="px-5 py-3 text-sm text-slate-600">Fixed, repeating cycles tied to a calendar</td><td className="px-5 py-3 text-sm text-slate-600">Yes</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Cyclical</td><td className="px-5 py-3 text-sm text-slate-600">Irregular long waves (e.g., economic cycles)</td><td className="px-5 py-3 text-sm text-slate-600">Partially</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Residual</td><td className="px-5 py-3 text-sm text-slate-600">What remains after all patterns are removed</td><td className="px-5 py-3 text-sm text-slate-600">No (random noise)</td></tr></tbody></table></div>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">3. Technical Explanation</h2>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Time series decomposition traditionally identifies <strong className="font-extrabold text-slate-900">four components</strong>: Trend, Seasonality, Cyclical variation, and Residual (Irregular) noise. Let us examine each one carefully.</p>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">3.1 Trend (T)</h3>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">What It Is</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The <strong className="font-extrabold text-slate-900">trend</strong> is the long-term, sustained direction of movement in a time series. It describes whether the series is generally increasing, decreasing, or remaining flat over a long period of time, ignoring short-term fluctuations.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Think of a city's population growing year after year. Even if the count dips slightly in one census due to migration patterns, the overall direction over decades is upward. That upward sweep is the trend.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Types of Trend</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Upward (Positive) Trend</strong>: The series generally increases over time. Example: global smartphone adoption from 2007 to 2023.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Downward (Negative) Trend</strong>: The series generally decreases. Example: the price of solar panels per watt over the last 20 years.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Horizontal (Stationary) Trend</strong>: No clear long-term direction. The series oscillates around a stable mean. Example: a well-managed reservoir level.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Linear Trend</strong>: The rate of change is constant — the series increases or decreases at a steady pace.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Nonlinear Trend</strong>: The rate of change itself changes over time — for example, exponential growth seen in early pandemic case counts.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Intuition</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The trend answers the question: <em className="italic text-slate-800">If I zoom all the way out and squint at this data, which direction is it heading?</em></p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Advantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Easy to identify visually and mathematically.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Provides the "backbone" for forecasting.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Stabilizes the series when removed (de-trending), making other components easier to study.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Disadvantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Trends can shift over time — a long upward trend can reverse without warning.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Over-fitting a trend model to historical data can lead to very poor forecasts when the trend changes.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Linear trend models cannot capture accelerating or decelerating growth without transformation.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">When to Use</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Always identify the trend first. If a series has a clear trend, many standard models (like basic regression or ARIMA with d=0) will fail unless the trend is handled explicitly.</p>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">3.2 Seasonality (S)</h3>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">What It Is</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Seasonality</strong> refers to regular, repeating patterns that occur at fixed intervals tied to a calendar unit — day, week, month, or year. These patterns are predictable and periodic, meaning they repeat with the same rough magnitude and timing, cycle after cycle.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The word "seasonal" can be misleading — it does not always mean it is connected to the four seasons. It simply means there is a fixed period of repetition.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Examples of Seasonal Periods</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|----------------|-----------------------------------------------------------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Period</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Real-World Example</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Daily</td><td className="px-5 py-3 text-sm text-slate-600">Electricity demand peaks every morning and evening</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Weekly</td><td className="px-5 py-3 text-sm text-slate-600">Retail stores see more customers on weekends</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Monthly</td><td className="px-5 py-3 text-sm text-slate-600">Credit card bills cluster at the end of each month</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Quarterly</td><td className="px-5 py-3 text-sm text-slate-600">Company earnings reports drive stock volatility</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Yearly</td><td className="px-5 py-3 text-sm text-slate-600">Ice cream sales peak every summer</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Hourly</td><td className="px-5 py-3 text-sm text-slate-600">Web traffic spikes during business hours</td></tr></tbody></table></div>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Seasonality vs. Cycles (A Critical Distinction)</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">This is one of the most commonly confused pairs in time series analysis:</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|----------------|------------------------------------|---------------------------------------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Property</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Seasonality</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Cyclical Variation</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Period</td><td className="px-5 py-3 text-sm text-slate-600">Fixed and known</td><td className="px-5 py-3 text-sm text-slate-600">Variable and irregular</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Duration</td><td className="px-5 py-3 text-sm text-slate-600">Repeats within a year (usually)</td><td className="px-5 py-3 text-sm text-slate-600">Usually spans multiple years</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Predictability</td><td className="px-5 py-3 text-sm text-slate-600">High</td><td className="px-5 py-3 text-sm text-slate-600">Low to moderate</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Example</td><td className="px-5 py-3 text-sm text-slate-600">Christmas shopping spike</td><td className="px-5 py-3 text-sm text-slate-600">Economic recession and recovery</td></tr></tbody></table></div>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Intuition</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Seasonality answers: <em className="italic text-slate-800">What time of year (or week, or day) is it? Because that alone tells me something reliable about where the data will be.</em></p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Advantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Very predictable — can be modeled with high accuracy.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Removing seasonality (seasonal adjustment) makes it much easier to compare data points across time periods.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Disadvantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Seasonal drift</strong>: The seasonal pattern itself can evolve slowly over the years. For example, the timing of peak retail sales may shift as online shopping grows.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Multiple seasonalities</strong>: Real-world data often has overlapping seasonal patterns (e.g., hourly + daily + weekly), which are harder to model.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Incorrect identification of seasonal period is a common and costly mistake.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">When to Use</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Model seasonality explicitly whenever you detect a fixed repeating pattern. Ignoring it will make your residuals contain structure — which means your model is missing something important.</p>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">3.3 Cyclical Variation (C)</h3>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">What It Is</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Cyclical variation</strong> refers to long-term fluctuations in the data that rise and fall over periods longer than one year, but which do not follow a fixed, predictable calendar period. They are wave-like oscillations driven by underlying forces such as economic expansion and contraction, business investment cycles, or infrastructure boom-and-bust periods.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Key Characteristics</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Cycles are <strong className="font-extrabold text-slate-900">longer</strong> than one year (often 2–10 years or more).</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Cycles are <strong className="font-extrabold text-slate-900">irregular</strong> — the duration and amplitude of each wave vary.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Cycles are driven by structural forces, not calendar patterns.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Cycles are <strong className="font-extrabold text-slate-900">not perfectly predictable</strong> but are also not pure noise — they have a degree of recognizable shape.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Example</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A country's GDP growth rate rises during economic expansion, slows at the peak, contracts during a recession, and recovers again. This boom-recession-recovery wave repeats, but no two cycles are exactly the same in timing or depth. This is cyclical variation.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Intuition</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Cyclical variation answers: <em className="italic text-slate-800">Is the economy (or industry, or system) in an expansion phase or a contraction phase right now?</em></p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Relationship with Trend</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Cycles are sometimes confused with the trend. The key difference is:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">The <strong className="font-extrabold text-slate-900">trend</strong> is the very long-term direction of the whole series (decades of sustained growth, for example).</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Cycles</strong> are medium-term swings (years) that happen above and below the trend line.</li></ul></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">In practice, cycles are often left combined with the trend and referred to as the "trend-cycle" component, especially in classical decomposition methods.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Advantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Capturing cycles can give valuable medium-term signals for forecasting.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Cyclical analysis is core to macroeconomic forecasting.</li></ul>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Disadvantages</h4>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Much harder to estimate than trend or seasonality.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Requires long historical series (many years of data).</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">No universal method for isolating cycles reliably.</li></ul>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">3.4 Residual / Irregular Component (R or I)</h3>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">What It Is</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The <strong className="font-extrabold text-slate-900">residual</strong> (also called the irregular or noise component) is what remains after the trend, seasonality, and cyclical components have been removed. It represents the truly random, unpredictable part of the time series — the movements that cannot be explained by any systematic pattern.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Residuals are caused by:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Random shocks</strong>: One-time unexpected events (a natural disaster, a sudden policy change).</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Measurement error</strong>: Inaccuracies in how the data was collected.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Unmodeled factors</strong>: Variables that influence the series but are not captured in the model.</li></ul></p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Why Residuals Matter</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">If your residuals look like pure white noise (random, with no structure), that is a good sign — it means your model has successfully captured all the patterns. If your residuals still contain patterns (autocorrelation, clustering of large errors), it means your model is incomplete.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Residual analysis is therefore one of the primary tools for diagnosing whether a time series model is well-specified.</p>

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Intuition</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Residuals answer: <em className="italic text-slate-800">After everything we know and can model, what is left that we cannot explain?</em></p>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">4. Mathematical Explanation</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">4.1 Classical Decomposition Models</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">There are two fundamental mathematical frameworks for combining the components: <strong className="font-extrabold text-slate-900">Additive</strong> and <strong className="font-extrabold text-slate-900">Multiplicative</strong>.</p>

<hr className="border-slate-200 my-8" />

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">The Additive Model</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Formula:</strong></p>


      <div className="my-6 border border-slate-200 rounded-xl overflow-hidden bg-slate-950 font-mono text-[11px] leading-relaxed shadow-lg relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-slate-400 text-[10px] font-bold tracking-wider uppercase select-none">
          <span>code</span>
        </div>
        <pre className="p-4 overflow-x-auto text-slate-300 leading-normal"><code className="language-none" dangerouslySetInnerHTML={{ __html: `Y(t) = T(t) + S(t) + C(t) + R(t)
` }} /></pre>
      </div>
    

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Variable Definitions:</strong></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|--------|---------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Symbol</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Meaning</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Y(t)</td><td className="px-5 py-3 text-sm text-slate-600">The observed value of the time series at time t</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">T(t)</td><td className="px-5 py-3 text-sm text-slate-600">The Trend component at time t</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">S(t)</td><td className="px-5 py-3 text-sm text-slate-600">The Seasonal component at time t</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">C(t)</td><td className="px-5 py-3 text-sm text-slate-600">The Cyclical component at time t</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">R(t)</td><td className="px-5 py-3 text-sm text-slate-600">The Residual (Irregular) component at time t</td></tr></tbody></table></div>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">What This Means:</strong></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">In the additive model, the observed value is simply the <em className="italic text-slate-800">sum</em> of all the components. This implies that the components are <strong className="font-extrabold text-slate-900">independent</strong> of one another in magnitude. For example, if the seasonal effect in December is +500 units, it adds 500 units to the trend regardless of whether the trend value is 1,000 or 10,000.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">When to Use the Additive Model:</strong>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">When the magnitude of the seasonal and cyclical fluctuations remains roughly <strong className="font-extrabold text-slate-900">constant</strong> over time, regardless of the level of the trend.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">When the series does not grow or shrink dramatically.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Example: The number of daily visitors to a small local museum, where the seasonal bump is about the same every year.</li></ul></p>

<hr className="border-slate-200 my-8" />

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">The Multiplicative Model</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Formula:</strong></p>


      <div className="my-6 border border-slate-200 rounded-xl overflow-hidden bg-slate-950 font-mono text-[11px] leading-relaxed shadow-lg relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-slate-400 text-[10px] font-bold tracking-wider uppercase select-none">
          <span>code</span>
        </div>
        <pre className="p-4 overflow-x-auto text-slate-300 leading-normal"><code className="language-none" dangerouslySetInnerHTML={{ __html: `Y(t) = T(t) × S(t) × C(t) × R(t)
` }} /></pre>
      </div>
    

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">What This Means:</strong></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">In the multiplicative model, the components are multiplied together. This means the seasonal and cyclical effects are expressed as <strong className="font-extrabold text-slate-900">ratios or proportions</strong> of the trend. If the seasonal factor for December is 1.5, that means December values are 50% higher than the trend, regardless of whether the trend is 1,000 or 10,000 — the absolute swing scales with the trend level.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">When to Use the Multiplicative Model:</strong>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">When the magnitude of seasonal or cyclical fluctuations <strong className="font-extrabold text-slate-900">grows proportionally</strong> with the level of the series.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">When the series is growing or shrinking significantly over time.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Example: Online retail sales during Black Friday, where the seasonal spike grows larger every year as the baseline grows.</li></ul></p>

<hr className="border-slate-200 my-8" />

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Log Transformation Bridge</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A multiplicative model can be converted into an additive model by taking the <strong className="font-extrabold text-slate-900">natural logarithm</strong> of both sides:</p>


      <div className="my-6 border border-slate-200 rounded-xl overflow-hidden bg-slate-950 font-mono text-[11px] leading-relaxed shadow-lg relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-slate-400 text-[10px] font-bold tracking-wider uppercase select-none">
          <span>code</span>
        </div>
        <pre className="p-4 overflow-x-auto text-slate-300 leading-normal"><code className="language-none" dangerouslySetInnerHTML={{ __html: `log(Y(t)) = log(T(t)) + log(S(t)) + log(C(t)) + log(R(t))
` }} /></pre>
      </div>
    

<p className="text-sm text-slate-600 leading-relaxed mb-4">This is a widely used technique — take the log of the data, apply additive decomposition, then exponentiate the results back. This is why log transformation appears in so many time series workflows.</p>

<hr className="border-slate-200 my-8" />

<h4 className="text-base font-bold mb-2 mt-5 text-slate-800 tracking-tight">Mixed (Additive-Multiplicative) Model</h4>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Sometimes neither pure model fits:</p>


      <div className="my-6 border border-slate-200 rounded-xl overflow-hidden bg-slate-950 font-mono text-[11px] leading-relaxed shadow-lg relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-slate-400 text-[10px] font-bold tracking-wider uppercase select-none">
          <span>code</span>
        </div>
        <pre className="p-4 overflow-x-auto text-slate-300 leading-normal"><code className="language-none" dangerouslySetInnerHTML={{ __html: `Y(t) = T(t) × S(t) + R(t)
` }} /></pre>
      </div>
    

<p className="text-sm text-slate-600 leading-relaxed mb-4">Here, trend and seasonality interact multiplicatively, but the residual is additive. This is less common but can be appropriate for certain real-world datasets.</p>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">4.2 Moving Average for Trend Estimation</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The simplest mathematical tool for estimating the trend is the <strong className="font-extrabold text-slate-900">centered moving average (CMA)</strong>:</p>

<div className="my-6 py-5 px-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-x-auto min-h-[4rem] text-sm select-all shadow-inner text-slate-800" dangerouslySetInnerHTML={{ __html: `<span class="katex-display"><span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>T</mi><mo stretchy="false">(</mo><mi>t</mi><mo stretchy="false">)</mo><mo>=</mo><mfrac><mn>1</mn><mi>m</mi></mfrac><munderover><mo>∑</mo><mrow><mi>k</mi><mo>=</mo><mo>−</mo><mfrac><mrow><mi>m</mi><mo>−</mo><mn>1</mn></mrow><mn>2</mn></mfrac></mrow><mfrac><mrow><mi>m</mi><mo>−</mo><mn>1</mn></mrow><mn>2</mn></mfrac></munderover><mi>Y</mi><mo stretchy="false">(</mo><mi>t</mi><mo>+</mo><mi>k</mi><mo stretchy="false">)</mo></mrow><annotation encoding="application/x-tex">T(t) = \\frac{1}{m} \\sum_{k=-\\frac{m-1}{2}}^{\\frac{m-1}{2}} Y(t+k)</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord mathnormal" style="margin-right:0.1389em;">T</span><span class="mopen">(</span><span class="mord mathnormal">t</span><span class="mclose">)</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:3.7407em;vertical-align:-1.6478em;"></span><span class="mord"><span class="mopen nulldelimiter"></span><span class="mfrac"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:1.3214em;"><span style="top:-2.314em;"><span class="pstrut" style="height:3em;"></span><span class="mord"><span class="mord mathnormal">m</span></span></span><span style="top:-3.23em;"><span class="pstrut" style="height:3em;"></span><span class="frac-line" style="border-bottom-width:0.04em;"></span></span><span style="top:-3.677em;"><span class="pstrut" style="height:3em;"></span><span class="mord"><span class="mord">1</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.686em;"><span></span></span></span></span></span><span class="mclose nulldelimiter"></span></span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mop op-limits"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:2.0928em;"><span style="top:-1.743em;margin-left:0em;"><span class="pstrut" style="height:3.05em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight"><span class="mord mathnormal mtight" style="margin-right:0.0315em;">k</span><span class="mrel mtight">=</span><span class="mord mtight">−</span><span class="mord mtight"><span class="mopen nulldelimiter sizing reset-size3 size6"></span><span class="mfrac"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.8443em;"><span style="top:-2.656em;"><span class="pstrut" style="height:3em;"></span><span class="sizing reset-size3 size1 mtight"><span class="mord mtight"><span class="mord mtight">2</span></span></span></span><span style="top:-3.2255em;"><span class="pstrut" style="height:3em;"></span><span class="frac-line mtight" style="border-bottom-width:0.049em;"></span></span><span style="top:-3.384em;"><span class="pstrut" style="height:3em;"></span><span class="sizing reset-size3 size1 mtight"><span class="mord mtight"><span class="mord mathnormal mtight">m</span><span class="mbin mtight">−</span><span class="mord mtight">1</span></span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.344em;"><span></span></span></span></span></span><span class="mclose nulldelimiter sizing reset-size3 size6"></span></span></span></span></span><span style="top:-3.05em;"><span class="pstrut" style="height:3.05em;"></span><span><span class="mop op-symbol large-op">∑</span></span></span><span style="top:-4.4518em;margin-left:0em;"><span class="pstrut" style="height:3.05em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight"><span class="mord mtight"><span class="mopen nulldelimiter sizing reset-size3 size6"></span><span class="mfrac"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.8443em;"><span style="top:-2.656em;"><span class="pstrut" style="height:3em;"></span><span class="sizing reset-size3 size1 mtight"><span class="mord mtight"><span class="mord mtight">2</span></span></span></span><span style="top:-3.2255em;"><span class="pstrut" style="height:3em;"></span><span class="frac-line mtight" style="border-bottom-width:0.049em;"></span></span><span style="top:-3.384em;"><span class="pstrut" style="height:3em;"></span><span class="sizing reset-size3 size1 mtight"><span class="mord mtight"><span class="mord mathnormal mtight">m</span><span class="mbin mtight">−</span><span class="mord mtight">1</span></span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.344em;"><span></span></span></span></span></span><span class="mclose nulldelimiter sizing reset-size3 size6"></span></span></span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:1.6478em;"><span></span></span></span></span></span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.2222em;">Y</span><span class="mopen">(</span><span class="mord mathnormal">t</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord mathnormal" style="margin-right:0.0315em;">k</span><span class="mclose">)</span></span></span></span></span>` }} />

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Variable Definitions:</strong></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|--------|---------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Symbol</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Meaning</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">T(t)</td><td className="px-5 py-3 text-sm text-slate-600">Estimated trend at time t</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">m</td><td className="px-5 py-3 text-sm text-slate-600">Window size (must be equal to the seasonal period, e.g., m=12 for monthly data)</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Y(t+k)</td><td className="px-5 py-3 text-sm text-slate-600">Observed values within the window</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Σ</td><td className="px-5 py-3 text-sm text-slate-600">Sum over all values in the window</td></tr></tbody></table></div>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">What This Means:</strong>
By averaging over a full seasonal period (e.g., all 12 months), the seasonal effects cancel out, and what remains is a smoothed estimate of the trend. This is the foundation of classical decomposition.</p>

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">4.3 Seasonal Indices</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Once the trend is estimated, the seasonal component at each period p is estimated as the average of the de-trended values at that period across all years:</p>


      <div className="my-6 border border-slate-200 rounded-xl overflow-hidden bg-slate-950 font-mono text-[11px] leading-relaxed shadow-lg relative">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/60 text-slate-400 text-[10px] font-bold tracking-wider uppercase select-none">
          <span>code</span>
        </div>
        <pre className="p-4 overflow-x-auto text-slate-300 leading-normal"><code className="language-none" dangerouslySetInnerHTML={{ __html: `S(p) = mean of [Y(t) - T(t)]   for all t where t falls in period p    [Additive]

S(p) = mean of [Y(t) / T(t)]   for all t where t falls in period p    [Multiplicative]
` }} /></pre>
      </div>
    

<p className="text-sm text-slate-600 leading-relaxed mb-4">These average deviations or ratios are called <strong className="font-extrabold text-slate-900">seasonal indices</strong>. They tell you, on average, how much above or below the trend the series is at each point within the seasonal cycle.</p>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">5. Practical Example</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Example: Monthly Ice Cream Sales</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Suppose we have 24 months of ice cream sales data (in thousands of units) from January 2022 to December 2023.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Raw Data (simplified):</strong></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|-----------|------|------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Month</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">2022</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">2023</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">January</td><td className="px-5 py-3 text-sm text-slate-600">10</td><td className="px-5 py-3 text-sm text-slate-600">12</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">February</td><td className="px-5 py-3 text-sm text-slate-600">11</td><td className="px-5 py-3 text-sm text-slate-600">13</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">March</td><td className="px-5 py-3 text-sm text-slate-600">14</td><td className="px-5 py-3 text-sm text-slate-600">16</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">April</td><td className="px-5 py-3 text-sm text-slate-600">18</td><td className="px-5 py-3 text-sm text-slate-600">21</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">May</td><td className="px-5 py-3 text-sm text-slate-600">24</td><td className="px-5 py-3 text-sm text-slate-600">27</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">June</td><td className="px-5 py-3 text-sm text-slate-600">30</td><td className="px-5 py-3 text-sm text-slate-600">34</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">July</td><td className="px-5 py-3 text-sm text-slate-600">35</td><td className="px-5 py-3 text-sm text-slate-600">40</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">August</td><td className="px-5 py-3 text-sm text-slate-600">33</td><td className="px-5 py-3 text-sm text-slate-600">37</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">September</td><td className="px-5 py-3 text-sm text-slate-600">27</td><td className="px-5 py-3 text-sm text-slate-600">30</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">October</td><td className="px-5 py-3 text-sm text-slate-600">20</td><td className="px-5 py-3 text-sm text-slate-600">23</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">November</td><td className="px-5 py-3 text-sm text-slate-600">14</td><td className="px-5 py-3 text-sm text-slate-600">16</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">December</td><td className="px-5 py-3 text-sm text-slate-600">11</td><td className="px-5 py-3 text-sm text-slate-600">13</td></tr></tbody></table></div>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Step 1 — Spot the Trend:</strong>
Sales are growing year over year. Every month in 2023 is higher than the same month in 2022. The overall trend is upward.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Step 2 — Spot the Seasonality:</strong>
Sales peak every July and bottom out every January, in both years. This is a clear annual seasonal pattern with a 12-month period.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Step 3 — Compute 12-Month Moving Average (Trend Estimate):</strong>
Averaging the values centered around each month (using a 12-month window) removes the seasonal swing and gives us the smooth trend line.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Step 4 — Compute Seasonal Indices (Additive):</strong>
For January: Average of (10 − trend_Jan_2022) + (12 − trend_Jan_2023). These negative values confirm January is consistently below the trend.
For July: Average of (35 − trend_Jul_2022) + (40 − trend_Jul_2023). These positive values confirm July is consistently above the trend.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Step 5 — Residuals:</strong>
After removing both trend and seasonality, the small leftover numbers (e.g., ±0.5 or ±1.0) are the residuals — random noise that cannot be explained.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4"><strong className="font-extrabold text-slate-900">Interpretation:</strong>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">The <strong className="font-extrabold text-slate-900">trend</strong> tells us the ice cream business is growing.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">The <strong className="font-extrabold text-slate-900">seasonal component</strong> tells us <em className="italic text-slate-800">when</em> demand will be high (summer) and low (winter).</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">The <strong className="font-extrabold text-slate-900">residual</strong> captures random variation like an unusually warm March or a supply chain disruption.</li></ul></p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A forecaster would use the trend to project next year's baseline and add the seasonal pattern on top to generate monthly sales forecasts.</p>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">6. Visual Explanation</h2>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The following diagrams are recommended for this section on a website:</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Diagram 1: Raw Series vs. Decomposed Components (4-Panel Plot)</h3>
A standard 4-panel stacked chart showing:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Top panel: The original raw series Y(t)</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Second panel: The Trend component T(t) — a smooth curve</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Third panel: The Seasonal component S(t) — a regular wave repeating every cycle</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Bottom panel: The Residual R(t) — random scatter around zero &gt; This is the most important visual for this topic. It immediately makes decomposition intuitive.</li></ul>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Diagram 2: Additive vs. Multiplicative Comparison</h3>
Two side-by-side time series plots:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Left: Additive — the seasonal swings stay the same height regardless of trend level.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Right: Multiplicative — the seasonal swings grow taller as the trend rises.</li></ul>

<p className="text-sm text-slate-600 leading-relaxed mb-4">A simple annotation drawing vertical arrows on both charts (to show swing amplitude) makes the difference instantly clear.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Diagram 3: Types of Trend</h3>
A single plot with four labeled curves:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Linear upward trend</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Linear downward trend</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Flat (stationary) trend</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Nonlinear (exponential) trend</li></ul>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Diagram 4: Seasonality vs. Cyclical — Timeline Comparison</h3>
A horizontal timeline showing:
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Short, regular, labeled peaks (seasonality, e.g., every 12 months exactly)</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">Longer, irregular, overlapping waves (cyclical, e.g., 3 years, then 5 years, then 4 years)</li></ul>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Table: Comparison of All Four Components</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">|----------------------|----------------|---------------------|-----------------------|-------------------|</p>

<div className="my-6 overflow-x-auto border border-slate-200 rounded-xl bg-slate-50/50 shadow-sm"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-100 border-b border-slate-200"><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Feature</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Trend</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Seasonality</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Cyclical</th><th className="px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-500">Residual</th></tr></thead><tbody><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Duration</td><td className="px-5 py-3 text-sm text-slate-600">Long-term</td><td className="px-5 py-3 text-sm text-slate-600">Short, fixed period</td><td className="px-5 py-3 text-sm text-slate-600">Medium to long-term</td><td className="px-5 py-3 text-sm text-slate-600">Instantaneous</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Predictability</td><td className="px-5 py-3 text-sm text-slate-600">High</td><td className="px-5 py-3 text-sm text-slate-600">Very high</td><td className="px-5 py-3 text-sm text-slate-600">Moderate</td><td className="px-5 py-3 text-sm text-slate-600">None</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Periodicity</td><td className="px-5 py-3 text-sm text-slate-600">None</td><td className="px-5 py-3 text-sm text-slate-600">Fixed</td><td className="px-5 py-3 text-sm text-slate-600">Variable</td><td className="px-5 py-3 text-sm text-slate-600">None</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Driver</td><td className="px-5 py-3 text-sm text-slate-600">Structural</td><td className="px-5 py-3 text-sm text-slate-600">Calendar</td><td className="px-5 py-3 text-sm text-slate-600">Economic / structural</td><td className="px-5 py-3 text-sm text-slate-600">Random events</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Removed by</td><td className="px-5 py-3 text-sm text-slate-600">Differencing / moving average</td><td className="px-5 py-3 text-sm text-slate-600">Seasonal adjustment</td><td className="px-5 py-3 text-sm text-slate-600">Business cycle filters</td><td className="px-5 py-3 text-sm text-slate-600">Cannot be removed</td></tr><tr className="hover:bg-slate-100/30 transition-colors border-b border-slate-200/50"><td className="px-5 py-3 text-sm text-slate-600">Visible in short data?</td><td className="px-5 py-3 text-sm text-slate-600">Sometimes</td><td className="px-5 py-3 text-sm text-slate-600">Yes</td><td className="px-5 py-3 text-sm text-slate-600">Rarely</td><td className="px-5 py-3 text-sm text-slate-600">Always</td></tr></tbody></table></div>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">7. Real-World Applications</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Finance</h3>
Stock markets exhibit all four components simultaneously. A long upward <strong className="font-extrabold text-slate-900">trend</strong> in equities over decades, quarterly earnings <strong className="font-extrabold text-slate-900">seasonality</strong>, multi-year boom-bust <strong className="font-extrabold text-slate-900">cycles</strong> (e.g., the dot-com boom and the 2008 financial crisis), and daily <strong className="font-extrabold text-slate-900">noise</strong> driven by sentiment and news events.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Retail and E-commerce</h3>
Retail sales have a strong annual <strong className="font-extrabold text-slate-900">seasonal</strong> pattern (holiday shopping, back-to-school). E-commerce platforms like Amazon use decomposition to separate the seasonal spike from the underlying <strong className="font-extrabold text-slate-900">trend</strong> of platform growth, allowing them to plan logistics, inventory, and staffing independently for each component.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Energy Forecasting</h3>
Electricity demand has hourly, daily, and weekly <strong className="font-extrabold text-slate-900">seasonal</strong> patterns (morning and evening peaks, weekday vs. weekend). Long-term <strong className="font-extrabold text-slate-900">trends</strong> in demand are driven by population growth and electrification of transportation. Short-term <strong className="font-extrabold text-slate-900">residuals</strong> are caused by weather anomalies.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Healthcare</h3>
Hospital admissions have a weekly <strong className="font-extrabold text-slate-900">seasonal</strong> pattern (more admissions on Mondays after weekends without routine care) and an annual pattern (flu season). Public health officials use decomposition to detect <strong className="font-extrabold text-slate-900">anomalies</strong> (residuals) that signal outbreaks — when a spike in admissions cannot be explained by the seasonal pattern, it is flagged for investigation.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Weather and Climate</h3>
Climate scientists separate the long-term global warming <strong className="font-extrabold text-slate-900">trend</strong> from annual temperature <strong className="font-extrabold text-slate-900">seasonality</strong> and multi-year oscillation <strong className="font-extrabold text-slate-900">cycles</strong> like El Niño / La Niña. The residuals help scientists understand how much of the observed temperature variability is truly unexplained.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Manufacturing and IoT</h3>
Sensor data from manufacturing equipment (vibration, temperature, pressure) exhibits operational <strong className="font-extrabold text-slate-900">seasonality</strong> tied to production shifts, gradual <strong className="font-extrabold text-slate-900">trends</strong> tied to machine aging, and <strong className="font-extrabold text-slate-900">residual</strong> spikes that indicate developing faults. Anomaly detection systems monitor residuals to trigger preventive maintenance.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Agriculture</h3>
Crop yield data has obvious annual <strong className="font-extrabold text-slate-900">seasonality</strong> tied to growing seasons. Long-term <strong className="font-extrabold text-slate-900">trends</strong> reflect technological improvements in farming. Multi-year <strong className="font-extrabold text-slate-900">cycles</strong> correlate with rainfall and soil health patterns. Governments use decomposed yield data to plan food policy and subsidies.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Traffic and Transportation</h3>
Urban traffic volume has strong daily and weekly <strong className="font-extrabold text-slate-900">seasonality</strong> (rush hours, weekend lows). Long-term <strong className="font-extrabold text-slate-900">trends</strong> reflect population growth and infrastructure changes. <strong className="font-extrabold text-slate-900">Residuals</strong> capture accidents, events, and road closures. Autonomous vehicles and navigation systems rely on this decomposition for arrival time estimation.

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">8. Common Mistakes</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 1: Confusing Seasonality and Cyclical Variation</h3>
This is the most common beginner error. Seasonal patterns have a <strong className="font-extrabold text-slate-900">fixed, known period</strong> (e.g., 12 months, 7 days). Cyclical patterns are <strong className="font-extrabold text-slate-900">irregular</strong> in their timing and length. Treating a multi-year economic cycle as a seasonal pattern will produce very poor models.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 2: Assuming Additive When Multiplicative Is Correct</h3>
If the amplitude of seasonal swings is growing over time (as the series grows), an additive model will underfit the peaks and overfit the troughs. Always visually inspect whether the swings grow proportionally with the series level.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 3: Ignoring the Trend Before Modeling</h3>
Many classical models (like ARIMA with d=0 or standard regression) assume <strong className="font-extrabold text-slate-900">stationarity</strong> — they assume the mean of the series does not drift over time. Applying these models to a series with a strong trend without removing the trend first will produce unreliable predictions.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 4: Treating Residuals as Unimportant</h3>
The residuals are not "leftovers" to be discarded. They are <strong className="font-extrabold text-slate-900">diagnostic tools</strong>. If your residuals are not white noise (i.e., they still have structure or patterns), your model has missed something. Always plot and test your residuals.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 5: Fixing the Seasonal Period Without Verifying It</h3>
Just because data is monthly does not mean the seasonal period is 12. Some monthly series have no seasonality, while others have multiple overlapping seasonal periods. Always verify the seasonal period using autocorrelation plots or domain knowledge before setting it in your model.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 6: Using Too Short a Time Series to Detect Cycles</h3>
To reliably identify a cyclical pattern, you typically need <strong className="font-extrabold text-slate-900">at least 2–3 complete cycles</strong> of data. Trying to identify a 5-year business cycle with only 4 years of data is unreliable. Trend and seasonality can be identified with less data, but cycles require long histories.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 7: Thinking Decomposition = Forecasting</h3>
Decomposition is an <strong className="font-extrabold text-slate-900">analytical and diagnostic</strong> step, not a forecasting method by itself. Decomposing a series helps you understand it, but you still need a separate forecasting model for each component (or for the whole series) to produce predictions.

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Mistake 8: Assuming Trend and Seasonality Are Stable</h3>
Both the trend and the seasonal pattern can change over time. A product's seasonal sales pattern may shift as consumer behavior evolves. A model trained on old seasonal patterns may perform poorly if seasonality has drifted. This is why modern methods like <strong className="font-extrabold text-slate-900">STL (Seasonal-Trend decomposition using LOESS)</strong> allow for time-varying components.

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">9. Interview Questions</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Beginner Level</h3>
<ol className="my-4 space-y-1"><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is a time series, and how is it different from regular tabular data?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What are the four classical components of a time series?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is the difference between additive and multiplicative decomposition?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Can you give a real-world example of a time series with a strong seasonal component?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is the residual component, and why is it important to examine it?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is a moving average, and how does it help estimate the trend?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What does it mean for a time series to be "stationary"?</li></ol>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Intermediate Level</h3>
<ol className="my-4 space-y-1"><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How do you decide whether to use an additive or multiplicative decomposition model?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is a seasonal index, and how is it calculated?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How does the seasonal period affect the moving average calculation used in classical decomposition?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Explain the difference between seasonality and cyclical variation with a real-world example of each.</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What does it mean when residuals are not white noise? What does this imply about your model?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What is STL decomposition, and what advantages does it have over classical decomposition?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How does taking the logarithm of a time series convert a multiplicative model into an additive one?</li></ol>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Advanced Level</h3>
<ol className="my-4 space-y-1"><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How does the X-13-ARIMA-SEATS method handle both seasonal adjustment and trend estimation simultaneously, and how does it differ from STL?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">In the context of multiple seasonalities (e.g., hourly data with daily + weekly + annual patterns), how would you approach decomposition?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How can decomposition be used as a preprocessing step in a deep learning forecasting pipeline (e.g., for Transformer-based models like Autoformer)?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">What are the theoretical limitations of classical (Census Method II) decomposition, and how do modern nonparametric methods address them?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">How would you test whether a decomposed trend is statistically significant versus a trend that has emerged by chance in a short series?</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Explain how the concept of decomposition is embedded implicitly inside certain neural forecasting architectures (e.g., how Autoformer uses decomposition as an inductive bias).</li></ol>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">10. Research Perspective</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Why Researchers Care About Decomposition</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">In machine learning research, time series decomposition plays two distinct roles: as a <strong className="font-extrabold text-slate-900">preprocessing technique</strong> that conditions data before feeding it to a model, and as an <strong className="font-extrabold text-slate-900">architectural inductive bias</strong> embedded directly inside model designs.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The foundational challenge in time series forecasting is that raw series carry multiple superimposed patterns operating at different frequencies and scales. A model that tries to learn all of these simultaneously from scratch faces a much harder optimization problem than a model that is explicitly told to handle trend and seasonality separately.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">How Decomposition Appears in Benchmark Papers</h3>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Most benchmark papers in time series (such as those evaluated on the ETT datasets, M4, or M5) report results on raw, undecomposed series and rely on the model to handle decomposition implicitly. However, several landmark papers have shown that <strong className="font-extrabold text-slate-900">explicitly incorporating decomposition logic into model architecture significantly improves long-horizon forecasting performance</strong>.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">The most prominent example is <strong className="font-extrabold text-slate-900">Autoformer (Wu et al., NeurIPS 2021)</strong>, which introduced the "decomposition architecture" as a design principle: at each layer of the Transformer, the model separates the series into trend and seasonal parts, processes them independently, and recombines them. This made decomposition a first-class architectural concept rather than just a preprocessing step.</p>

<p className="text-sm text-slate-600 leading-relaxed mb-4">Following Autoformer, <strong className="font-extrabold text-slate-900">FEDformer (Zhou et al., ICML 2022)</strong> further extended this idea by combining decomposition with frequency-domain analysis. <strong className="font-extrabold text-slate-900">DLinear (Zeng et al., AAAI 2023)</strong> took the most radical position — arguing that simple linear layers applied to decomposed trend and seasonal components independently could outperform complex Transformer-based models on standard benchmarks, raising important questions about what deep models actually learn in time series.</p>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Recent Advancements</h3>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">STL-based neural hybrids</strong>: Combining classical STL decomposition with neural forecasting backbones (e.g., N-BEATS, N-HiTS) has become a common pattern.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Learnable decomposition</strong>: Rather than using fixed window moving averages, newer models learn the optimal decomposition as part of end-to-end training.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Multi-scale decomposition</strong>: Models like <strong className="font-extrabold text-slate-900">TimesNet (Wu et al., ICLR 2023)</strong> transform 1D time series into 2D representations to simultaneously handle multiple seasonal periods.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Foundation models and decomposition</strong>: Models like <strong className="font-extrabold text-slate-900">Chronos (Ansari et al., 2024)</strong> pre-train on large corpora of diverse time series, implicitly learning to handle trends and seasonality through attention mechanisms rather than explicit decomposition.</li></ul>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Current Limitations</h3>
<ul className="my-4 space-y-1"><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">No universal method</strong> for determining the correct number of components or the correct seasonal period for arbitrary series.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Non-stationary seasonality</strong> (where the seasonal pattern itself evolves) is still poorly handled by most classical decomposition methods.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Causal identification</strong>: We cannot always determine whether a detected trend is a true long-term phenomenon or an artifact of a short observation window.</li><li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm"><strong className="font-extrabold text-slate-900">Benchmarking inconsistency</strong>: Different papers apply different preprocessing (some decompose, some do not), making fair comparison between models difficult.</li></ul>

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">11. Recommended Research Papers</h2>

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 1</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: Autoformer: Decomposition Transformers with Auto-Correlation for Long-Term Series Forecasting
<strong className="font-extrabold text-slate-900">Authors</strong>: Haixu Wu, Jiehui Xu, Jianmin Wang, Mingsheng Long
<strong className="font-extrabold text-slate-900">Year</strong>: 2021
<strong className="font-extrabold text-slate-900">Venue</strong>: NeurIPS 2021
<strong className="font-extrabold text-slate-900">Why Important</strong>: Introduced decomposition as a first-class architectural principle inside a deep learning model, replacing the traditional Transformer attention mechanism with an Auto-Correlation mechanism and an explicit series decomposition block.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: Series decomposition blocks are placed at every layer of the encoder-decoder Transformer, progressively separating trend and seasonal components during learning rather than as a pre-processing step.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/2106.13008

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 2</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: FEDformer: Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting
<strong className="font-extrabold text-slate-900">Authors</strong>: Tian Zhou, Ziqing Ma, Qingsong Wen, Xue Wang, Liang Sun, Rong Jin
<strong className="font-extrabold text-slate-900">Year</strong>: 2022
<strong className="font-extrabold text-slate-900">Venue</strong>: ICML 2022
<strong className="font-extrabold text-slate-900">Why Important</strong>: Combined series decomposition with frequency-domain (Fourier and Wavelet) processing, achieving better long-horizon forecasting by processing seasonal components in the frequency domain.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: Decomposition-based architecture that operates on the frequency representation of the seasonal sub-series, enabling global view of temporal patterns.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/2201.12740

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 3</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: Are Transformers Effective for Time Series Forecasting? (DLinear)
<strong className="font-extrabold text-slate-900">Authors</strong>: Ailing Zeng, Muxi Chen, Lei Zhang, Qiang Xu
<strong className="font-extrabold text-slate-900">Year</strong>: 2023
<strong className="font-extrabold text-slate-900">Venue</strong>: AAAI 2023
<strong className="font-extrabold text-slate-900">Why Important</strong>: Challenged the necessity of complex Transformer architectures by showing that a simple linear model applied to decomposed components (DLinear) could match or outperform Transformer-based models on standard benchmarks.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: DLinear — a simple, parameter-efficient model using a single linear layer on the trend component and another on the de-trended (seasonal) component.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/2205.13504

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 4</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis
<strong className="font-extrabold text-slate-900">Authors</strong>: Haixu Wu, Tengge Hu, Yong Liu, Hang Zhou, Jianmin Wang, Mingsheng Long
<strong className="font-extrabold text-slate-900">Year</strong>: 2023
<strong className="font-extrabold text-slate-900">Venue</strong>: ICLR 2023
<strong className="font-extrabold text-slate-900">Why Important</strong>: Proposed transforming 1D time series into 2D space based on multiple detected periodicities, enabling CNNs to simultaneously capture intraperiod (seasonal) and interperiod (trend-like) variations.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: Period detection via Fast Fourier Transform (FFT) to identify dominant seasonal periods, followed by 2D temporal modeling.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/2210.02186

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 5</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: STL: A Seasonal-Trend Decomposition Procedure Based on Loess
<strong className="font-extrabold text-slate-900">Authors</strong>: Robert B. Cleveland, William S. Cleveland, Jean E. McRae, Irma Terpenning
<strong className="font-extrabold text-slate-900">Year</strong>: 1990
<strong className="font-extrabold text-slate-900">Venue</strong>: Journal of Official Statistics (Vol. 6, No. 1)
<strong className="font-extrabold text-slate-900">Why Important</strong>: The foundational paper for STL decomposition — the most widely used classical decomposition method in practice. STL remains a competitive baseline for modern time series models.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: A robust, flexible decomposition method using locally weighted regression (LOESS), capable of handling changing seasonality and resistant to outliers.
<strong className="font-extrabold text-slate-900">Link</strong>: https://www.scb.se/contentassets/ca21efb41fee47d293bbee5bf7be7fb3/stl-a-seasonal-trend-decomposition-procedure-based-on-loess.pdf

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 6</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: N-BEATS: Neural Basis Expansion Analysis for Interpretable Time Series Forecasting
<strong className="font-extrabold text-slate-900">Authors</strong>: Boris N. Oreshkin, Dmitri Carpov, Nicolas Chapados, Yoshua Bengio
<strong className="font-extrabold text-slate-900">Year</strong>: 2020
<strong className="font-extrabold text-slate-900">Venue</strong>: ICLR 2020
<strong className="font-extrabold text-slate-900">Why Important</strong>: Introduced interpretable deep learning blocks for time series that learn to separate trend and seasonality via neural basis expansions, blending classical decomposition ideas with deep learning.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: Doubly residual stacking architecture with trend and seasonality stacks, achieving state-of-the-art on the M4 competition dataset.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/1905.10437

<hr className="border-slate-200 my-8" />

<h3 className="text-lg font-bold mb-3 mt-6 text-slate-800 tracking-tight">Paper 7</h3>
<strong className="font-extrabold text-slate-900">Title</strong>: Chronos: Learning the Language of Time Series
<strong className="font-extrabold text-slate-900">Authors</strong>: Abdul Fatir Ansari, Lorenzo Stella, Caner Turkmen, et al. (Amazon Science)
<strong className="font-extrabold text-slate-900">Year</strong>: 2024
<strong className="font-extrabold text-slate-900">Venue</strong>: arXiv preprint / TMLR (under review at time of writing)
<strong className="font-extrabold text-slate-900">Why Important</strong>: Pre-trained language model approach to time series forecasting that implicitly learns decomposition-like representations across a large corpus of diverse series without explicit decomposition.
<strong className="font-extrabold text-slate-900">Key Contribution</strong>: Tokenization of time series values and pre-training on a massive, heterogeneous collection of real and synthetic series.
<strong className="font-extrabold text-slate-900">Link</strong>: https://arxiv.org/abs/2403.07815

<hr className="border-slate-200 my-8" />

<h2 className="text-2xl font-black mb-4 mt-10 text-slate-800 tracking-tight flex items-center gap-2 border-b border-slate-200 pb-2">12. References</h2>
<ol className="my-4 space-y-1"><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Cleveland, R. B., Cleveland, W. S., McRae, J. E., & Terpenning, I. (1990). STL: A Seasonal-Trend Decomposition Procedure Based on Loess. <em className="italic text-slate-800">Journal of Official Statistics</em>, 6(1), 3–73.</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Hyndman, R. J., & Athanasopoulos, G. (2021). <em className="italic text-slate-800">Forecasting: Principles and Practice</em> (3rd ed.). OTexts. https://otexts.com/fpp3/</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Hamilton, J. D. (1994). <em className="italic text-slate-800">Time Series Analysis</em>. Princeton University Press.</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Box, G. E. P., Jenkins, G. M., Reinsel, G. C., & Ljung, G. M. (2015). <em className="italic text-slate-800">Time Series Analysis: Forecasting and Control</em> (5th ed.). Wiley.</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Wu, H., Xu, J., Wang, J., & Long, M. (2021). Autoformer: Decomposition Transformers with Auto-Correlation for Long-Term Series Forecasting. <em className="italic text-slate-800">Advances in Neural Information Processing Systems (NeurIPS 2021)</em>. https://arxiv.org/abs/2106.13008</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Zhou, T., Ma, Z., Wen, Q., Wang, X., Sun, L., & Jin, R. (2022). FEDformer: Frequency Enhanced Decomposed Transformer for Long-term Series Forecasting. <em className="italic text-slate-800">Proceedings of the 39th International Conference on Machine Learning (ICML 2022)</em>. https://arxiv.org/abs/2201.12740</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Zeng, A., Chen, M., Zhang, L., & Xu, Q. (2023). Are Transformers Effective for Time Series Forecasting? <em className="italic text-slate-800">Proceedings of the AAAI Conference on Artificial Intelligence (AAAI 2023)</em>. https://arxiv.org/abs/2205.13504</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Wu, H., Hu, T., Liu, Y., Zhou, H., Wang, J., & Long, M. (2023). TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis. <em className="italic text-slate-800">International Conference on Learning Representations (ICLR 2023)</em>. https://arxiv.org/abs/2210.02186</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Oreshkin, B. N., Carpov, D., Chapados, N., & Bengio, Y. (2020). N-BEATS: Neural Basis Expansion Analysis for Interpretable Time Series Forecasting. <em className="italic text-slate-800">International Conference on Learning Representations (ICLR 2020)</em>. https://arxiv.org/abs/1905.10437</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Ansari, A. F., Stella, L., Turkmen, C., et al. (2024). Chronos: Learning the Language of Time Series. <em className="italic text-slate-800">arXiv preprint</em>. https://arxiv.org/abs/2403.07815</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">Makridakis, S., Spiliotis, E., & Assimakopoulos, V. (2018). The M4 Competition: Results, Findings, Conclusion and Way Forward. <em className="italic text-slate-800">International Journal of Forecasting</em>, 34(4), 802–808. https://doi.org/10.1016/j.ijforecast.2018.06.001</li><li className="ml-6 list-decimal pl-1 mb-1.5 text-slate-600 text-sm">U.S. Census Bureau. (2017). <em className="italic text-slate-800">X-13ARIMA-SEATS Reference Manual</em>. U.S. Department of Commerce. https://www.census.gov/data/software/x13as.html</li></ol>

<hr className="border-slate-200 my-8" />

<p className="text-sm text-slate-600 leading-relaxed mb-4"><em className="italic text-slate-800">Content generated for TimeBench — a Time Series Benchmarking and Learning Platform.</em>
<em className="italic text-slate-800">All referenced papers are from peer-reviewed venues or official preprint archives (arXiv).</em>
<em className="italic text-slate-800">For corrections or additions, consult the research team.</em></p>
        </div>
      </article>
    </div>
  );
}
