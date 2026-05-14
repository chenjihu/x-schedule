interface PanelLoadingOverlayProps {
  lines?: number;
}

export function PanelLoadingOverlay({ lines = 4 }: PanelLoadingOverlayProps) {
  return (
    <div className="panel-loading-overlay" aria-hidden="true">
      <div className="skeleton-line skeleton-line-title" />
      {Array.from({ length: lines }).map((_, index) => (
        <div
          className={`skeleton-line ${index % 3 === 0 ? "skeleton-line-short" : index % 3 === 1 ? "skeleton-line-medium" : ""}`}
          key={index}
        />
      ))}
    </div>
  );
}
