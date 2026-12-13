import type { RiskLevel } from "../../types/risk.types";
import { RISK_CONFIG } from "../../constants/risk.constants";

interface Props {
  level: RiskLevel | null | undefined;
}

export default function RiskBadge({ level }: Props) {
  if (level == null) return <span>N/A</span>;
  const config = RISK_CONFIG[level];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold ${config.className}`}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: config.color }}
      />

      {config.label}
    </span>
  );
}
