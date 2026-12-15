import i18n from "i18next";

const UNKNOWN_JUDGE_PATTERN = /^unknown(?:_(\d+))?$/i;

export function isUnknownJudge(name: string | null | undefined): boolean {
  return UNKNOWN_JUDGE_PATTERN.test((name ?? "").trim());
}

function unknownJudgeSlot(name: string): string {
  return UNKNOWN_JUDGE_PATTERN.exec(name.trim())?.[1] ?? "1";
}

export function judgeDisplayName(name: string): string;
export function judgeDisplayName(
  name: string | null | undefined,
): string | null | undefined;
export function judgeDisplayName(name: string | null | undefined) {
  if (!name || !isUnknownJudge(name)) return name;
  return `${i18n.t("COMMON.UNKNOWN_JUDGE")} (${unknownJudgeSlot(name)})`;
}

export function unknownJudgeShortLabel(name: string): string {
  return `?${unknownJudgeSlot(name)}`;
}
