import type { RiskLevel } from "../types/risk.types";

export const RISK_LEVELS: RiskLevel[] = [
  "LOW",
  "MODERATE",
  "HIGH",
  "SEVERE",
  "NO_TRAVEL",
  "UNKNOWN",
];

export const RISK_CONFIG = {
  LOW: {
    label: "Low",
    color: "#22c55e",
    className: "bg-green-50 text-green-800 border-green-200",
  },

  MODERATE: {
    label: "Moderate",
    color: "#eab308",
    className: "bg-yellow-50 text-yellow-800 border-yellow-200",
  },

  HIGH: {
    label: "High",
    color: "#f97316",
    className: "bg-orange-50 text-orange-800 border-orange-200",
  },

  SEVERE: {
    label: "Severe",
    color: "#ef4444",
    className: "bg-red-50 text-red-800 border-red-200",
  },

  NO_TRAVEL: {
    label: "No Travel",
    color: "#7f1d1d",
    className: "bg-red-100 text-red-950 border-red-300",
  },

  UNKNOWN: {
    label: "Unknown",
    color: "#94a3b8",
    className: "bg-slate-100 text-slate-700 border-slate-300",
  },
} satisfies Record<
  RiskLevel,
  {
    label: string;
    color: string;
    className: string;
  }
>;