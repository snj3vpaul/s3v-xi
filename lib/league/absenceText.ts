/** Display text for absences. Tiny and dependency-free so client components can use it. */
import { shortDate } from "@/lib/format";
import type { AbsenceReason } from "./types";

export const REASON_LABEL: Record<AbsenceReason, string> = { travel: "Travelling", injury: "Injured", personal: "Away" };
export const REASON_ICON: Record<AbsenceReason, string> = { travel: "✈", injury: "✚", personal: "⚑" };

/** "back after Dec 14", "until further notice", or "" when there's no date range (a one-week flag). */
export const untilText = (until: string | null | undefined) => (until === undefined ? "" : until ? `back after ${shortDate(until)}` : "until further notice");
