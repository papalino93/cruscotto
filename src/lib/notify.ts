// Fase 3: avvisi Telegram. Per ora no-op.
export async function afterRun(args: { runId: number; trigger: string; probe: boolean; ghTokenExpiry: string | null }): Promise<void> {
  void args;
}
