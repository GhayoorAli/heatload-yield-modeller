import { WAVE_LABELS, type Wave } from "@/domain/waves";
import { WAVE_STATUS } from "@/lib/waves";
import { StatusBadge } from "./ui";

export function WaveBadge({ wave }: { wave: Wave }) {
  return <StatusBadge status={WAVE_STATUS[wave]}>{WAVE_LABELS[wave]}</StatusBadge>;
}
