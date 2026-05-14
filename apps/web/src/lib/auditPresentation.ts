export interface ChangeRow {
  path: string;
  before: unknown;
  after: unknown;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChangePair(value: unknown): value is { before: unknown; after: unknown } {
  return isPlainObject(value) && "before" in value && "after" in value;
}

export function humanizePath(path: string): string {
  return path
    .split(".")
    .map((segment) =>
      segment
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .replace(/^\w/, (letter) => letter.toUpperCase())
    )
    .join(" / ");
}

export function formatAuditValue(value: unknown): string {
  if (value === undefined) {
    return "empty";
  }

  if (value === null) {
    return "null";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value, null, 2);
}

function flattenChangeRows(before: unknown, after: unknown, path = ""): ChangeRow[] {
  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const rows = [...keys].flatMap((key) => flattenChangeRows(before[key], after[key], path ? `${path}.${key}` : key));
    return rows.length ? rows : [{ path, before, after }];
  }

  if (JSON.stringify(before) === JSON.stringify(after)) {
    return [];
  }

  return [{ path, before, after }];
}

export function extractChangeRows(metadata: Record<string, unknown>): ChangeRow[] {
  const changes = metadata.changes;
  if (!isPlainObject(changes)) {
    return [];
  }

  return Object.entries(changes).flatMap(([key, value]) => {
    if (isChangePair(value)) {
      return flattenChangeRows(value.before, value.after, key);
    }

    return [{ path: key, before: undefined, after: value }];
  });
}
