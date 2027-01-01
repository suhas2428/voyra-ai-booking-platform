"use client";

import { Field } from "@/components/ui/field";
import { addDays, type IsoDate } from "@/lib/domain/time";

interface DayPickerProps { id: string; label: string; value: IsoDate; today: IsoDate; lastDate: IsoDate; onChange: (date: IsoDate) => void }

/** A date box with shortcuts for the two most common days. */
export function DayPicker({ id, label, value, today, lastDate, onChange }: DayPickerProps) {
  const shortcuts = [{ label: "Today", date: today }, { label: "Tomorrow", date: addDays(today, 1) }];
  return (
    <Field id={id} label={label}>
      <div className="flex flex-wrap gap-2">
        <input id={id} name="date" type="date" required min={today} max={lastDate} value={value}
          onChange={(event) => { if (event.target.value) onChange(event.target.value); }} className="field min-w-0 basis-full sm:flex-1 sm:basis-36" />
        {shortcuts.map((day) => (
          <button key={day.date} type="button" aria-pressed={value === day.date} onClick={() => onChange(day.date)}
            className={`min-h-12 flex-1 rounded-control px-3 sm:flex-none text-[0.92rem] font-bold transition-colors duration-150 ${
              value === day.date ? "bg-ink text-paper" : "bg-paper-deep hover:bg-paper-line"}`}>
            {day.label}
          </button>
        ))}
      </div>
    </Field>
  );
}
