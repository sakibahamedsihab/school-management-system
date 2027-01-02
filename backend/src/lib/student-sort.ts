export interface StudentSortValue {
  studentCode?: unknown;
  id?: unknown;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim().normalize("NFKC") : "";
}

function splitCode(value: unknown): { prefix: string; suffix: bigint | null; normalized: string } {
  const normalized = text(value);
  const match = normalized.match(/^(.*?)(\d+)$/u);
  if (!match) return { prefix: normalized.toLocaleLowerCase(), suffix: null, normalized };
  try {
    return {
      prefix: match[1].toLocaleLowerCase(),
      suffix: BigInt(match[2]),
      normalized,
    };
  } catch {
    return { prefix: normalized.toLocaleLowerCase(), suffix: null, normalized };
  }
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareStudentIds(a: StudentSortValue, b: StudentSortValue): number {
  const aHasCode = typeof a?.studentCode === "string" && a.studentCode.trim().length > 0;
  const bHasCode = typeof b?.studentCode === "string" && b.studentCode.trim().length > 0;
  if (aHasCode !== bHasCode) return aHasCode ? -1 : 1;
  const left = splitCode(a?.studentCode);
  const right = splitCode(b?.studentCode);
  let result = cmp(left.prefix, right.prefix);
  if (result) return result;

  if (left.suffix !== null && right.suffix !== null) {
    if (left.suffix !== right.suffix) return left.suffix < right.suffix ? -1 : 1;
  } else if (left.suffix !== null) return -1;
  else if (right.suffix !== null) return 1;

  result = cmp(left.normalized.toLocaleLowerCase(), right.normalized.toLocaleLowerCase());
  if (result) return result;
  result = cmp(left.normalized, right.normalized);
  if (result) return result;
  return cmp(text(a?.id), text(b?.id));
}

export function sortByStudentId<T extends StudentSortValue>(items: readonly T[]): T[] {
  return [...items].sort(compareStudentIds);
}

export function sortAttendanceRoster<T extends { student: StudentSortValue }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareStudentIds(a.student, b.student));
}

export function sortMarksRoster<T extends { student: StudentSortValue }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareStudentIds(a.student, b.student));
}
