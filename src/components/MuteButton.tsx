import { muteAction } from "@/app/mutes";

/** "Lo so, ignora": per sempre o fino a una data. */
export function MuteButton({ projectId, checkKey }: { projectId: string | null; checkKey: string }) {
  return (
    <form action={muteAction} className="flex items-center gap-2">
      <input type="hidden" name="projectId" value={projectId ?? ""} />
      <input type="hidden" name="checkKey" value={checkKey} />
      <select name="days" defaultValue="30" className="rounded border border-white/15 bg-neutral-900 px-1.5 py-0.5 text-xs text-neutral-300">
        <option value="30">30 giorni</option>
        <option value="90">90 giorni</option>
        <option value="0">per sempre</option>
      </select>
      <button className="text-xs text-neutral-400 hover:text-white">Silenzia</button>
    </form>
  );
}
