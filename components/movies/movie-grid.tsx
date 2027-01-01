import Link from "next/link";
import { formatDuration, type IsoDate } from "@/lib/domain/time";
import type { Movie } from "@/lib/domain/types";
import { VoyraPick } from "@/components/voyra/voyra-pick";
import { Poster } from "./poster";

interface MovieGridProps { movies: Movie[]; city: string; date: IsoDate; headingLevel?: "h2" | "h3" }

export function MovieGrid({ movies, city, date, headingLevel: Heading = "h2" }: MovieGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
      {movies.map((movie, index) => (
        <li key={movie.id}><VoyraPick id={movie.id}>
          <Link href={`/movies/${movie.id}?city=${city}&date=${date}`} className="group block">
            <div className="transition-transform duration-200 group-hover:-translate-y-1"><Poster movie={movie} priority={index < 2} /></div>
            <Heading className="board-sm mt-3 text-[1.2rem]">{movie.title}</Heading>
            <p className="text-[0.95rem] text-mist">{movie.genres.join(", ")}</p>
            <p className="text-[0.95rem] text-mist">{movie.language}, {formatDuration(movie.runtimeMin)}</p>
          </Link>
        </VoyraPick></li>
      ))}
    </ul>
  );
}
