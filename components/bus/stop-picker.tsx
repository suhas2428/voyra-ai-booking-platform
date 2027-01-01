import { formatTime } from "@/lib/domain/time";
import type { StopPoint } from "@/lib/domain/types";

interface StopPickerProps { legend: string; name: string; stops: StopPoint[]; value: string; onChange: (stopId: string) => void }

export function StopPicker({ legend, name, stops, value, onChange }: StopPickerProps) {
  return (
    <fieldset>
      <legend className="board-sm mb-2 text-[1.3rem]">{legend}</legend>
      <div className="divide-y divide-paper-line border-y border-paper-line">
        {stops.map((stop) => (
          <label key={stop.id} className="flex cursor-pointer items-center gap-3 px-1 py-2.5 has-checked:bg-paper-deep">
            <input type="radio" name={name} value={stop.id} checked={value === stop.id} onChange={() => onChange(stop.id)} className="size-5 shrink-0 accent-ink" />
            <span className="w-[5.2rem] shrink-0 font-bold">{formatTime(stop.time)}</span>
            <span className="min-w-0"><span className="block font-semibold">{stop.name}</span><span className="block text-[0.9rem] text-faded">{stop.landmark}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
