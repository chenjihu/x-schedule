import type { ReactNode } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  actions?: ReactNode;
  footnote?: string;
  compact?: boolean;
}

export function EmptyState({ icon, title, description, actions, footnote, compact = false }: EmptyStateProps) {
  return (
    <div className={`empty-state empty-state-rich ${compact ? "empty-state-compact" : ""}`}>
      <div className="empty-state-icon" aria-hidden="true">
        <Icon name={icon} />
      </div>
      <div className="empty-state-copy">
        <strong>{title}</strong>
        <p className="subtle">{description}</p>
        {actions ? <div className="empty-state-actions">{actions}</div> : null}
        {footnote ? <div className="empty-state-footnote">{footnote}</div> : null}
      </div>
    </div>
  );
}
