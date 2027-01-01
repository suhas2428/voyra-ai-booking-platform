export function SeatLegend() {
  const items = [
    { label: "Available", look: "border-faded bg-[#fffdf6]" },
    { label: "Your pick", look: "border-vermilion bg-vermilion" },
    { label: "Taken", look: "border-paper-deep bg-paper-deep" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2"><span aria-hidden="true" className={`size-5 rounded-[4px] border-[1.5px] ${item.look}`} />{item.label}</li>
      ))}
    </ul>
  );
}
