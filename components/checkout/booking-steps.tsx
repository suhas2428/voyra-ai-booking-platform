const STEPS = { bus: ["Seats", "Passengers", "Review", "Payment"], movie: ["Seats", "Review", "Payment"], ride: ["Ride", "Review", "Payment"] } as const;

interface BookingStepsProps { kind: keyof typeof STEPS; current: string }

/** Where you are in the booking, drawn as stops along a road. */
export function BookingSteps({ kind, current }: BookingStepsProps) {
  const steps: readonly string[] = STEPS[kind];
  const currentIndex = steps.indexOf(current);
  return (
    <ol aria-label="Booking steps" className="mb-5 flex text-[0.95rem]">
      {steps.map((step, index) => (
        <li key={step} aria-current={index === currentIndex ? "step" : undefined}
          className={`flex-auto border-t-[3px] pr-2 pt-2 sm:flex-1 ${index <= currentIndex ? "border-amber font-bold text-paper" : "border-ink-line text-mist"}`}>
          {step}{index < currentIndex && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}
