import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ThemeLayout from "@/components/ThemeLayout";
import { SiteSearchProvider } from "@/components/SiteSearch";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Time Series Leaderboard — Model Benchmarking Platform",
  description:
    "Ranking time series models across forecasting, imputation, classification, and anomaly detection benchmarks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <SiteSearchProvider>
          <ThemeLayout>{children}</ThemeLayout>
        </SiteSearchProvider>
      </body>
    </html>
  );
}
