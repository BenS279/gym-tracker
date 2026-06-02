import type { ProgramSummary } from "./workout";

/** Program id to open in the editor — default plan first, then fallbacks. */
export function resolveWorkoutEditorProgramId(
  programs: ProgramSummary[],
  options?: { currentProgramId?: number | null }
): number | null {
  if (programs.length === 0) return null;

  const defaultProgram = programs.find((p) => p.isActive);
  if (defaultProgram) return defaultProgram.id;

  const currentId = options?.currentProgramId;
  if (currentId != null && programs.some((p) => p.id === currentId)) {
    return currentId;
  }

  return programs[0]?.id ?? null;
}
