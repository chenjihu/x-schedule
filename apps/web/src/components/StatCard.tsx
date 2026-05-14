import type { ReactNode } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";
import { PanelLoadingOverlay } from "./LoadingSkeleton";

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint: string;
  icon?: IconName;
  isLoading?: boolean;
  tone?: "default" | "healthy" | "live" | "attention" | "critical";
}

export function StatCard({ label, value, hint, icon, isLoading = false, tone = "default" }: StatCardProps) {
  return (
    <div className={`panel stat-card stat-card-${tone} ${isLoading ? "is-loading" : ""}`}>
      <div className="stat-card-header">
        <span className="eyebrow">{label}</span>
        {icon ? (
          <span className="stat-card-icon" aria-hidden="true">
            <Icon name={icon} />
          </span>
        ) : null}
      </div>
      <strong>{value}</strong>
      <p>{hint}</p>
      {isLoading ? <PanelLoadingOverlay lines={2} /> : null}
    </div>
  );
}
