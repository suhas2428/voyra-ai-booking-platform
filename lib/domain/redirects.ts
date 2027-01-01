/** Allows only paths inside this site, so a login link cannot send people elsewhere. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\\\s]/.test(next)) return "/";
  return next;
}
