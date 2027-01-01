import Image from "next/image";
import type { Movie } from "@/lib/domain/types";

type PosterMovie = Pick<Movie, "title" | "titleTa" | "posterPath">;

/** Poster art with the title set in live text, so it stays sharp and readable. */
export function Poster({ movie, sizes = "(min-width: 1024px) 220px, 45vw", priority = false }: { movie: PosterMovie; sizes?: string; priority?: boolean }) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-ticket bg-ink-raised outline outline-1 outline-ink-line">
      <Image src={movie.posterPath} alt="" fill sizes={sizes} unoptimized priority={priority} className="object-cover" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-ink/85 px-3 pb-3 pt-2.5">
        <p className="board text-[1.35rem] leading-[1.08] text-paper" lang="ta">{movie.titleTa}</p>
      </div>
    </div>
  );
}
