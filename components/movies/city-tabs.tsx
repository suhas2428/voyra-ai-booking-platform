import Link from "next/link";
import type { City } from "@/lib/domain/types";

export function CityTabs({ cities, selected, hrefFor }: { cities: City[]; selected: string; hrefFor: (cityId: string) => string }) {
  return (
    <nav aria-label="City" className="-mx-4 mb-3 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
      <ul className="flex gap-5">
        {cities.map((city) => (
          <li key={city.id}>
            <Link href={hrefFor(city.id)} scroll={false} aria-current={city.id === selected ? "true" : undefined}
              className={`flex min-h-11 items-center whitespace-nowrap border-b-[3px] text-[1.15rem] font-bold ${city.id === selected ? "border-amber text-paper" : "border-transparent text-mist hover:text-paper"}`}>
              {city.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
