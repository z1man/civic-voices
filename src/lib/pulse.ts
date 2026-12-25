/** What `/api/pulse` answers: does the frame around the members' pages still show the right things? */
export type Pulse = {
  /** Changes with the bell, the banner, the numbers and the role. */
  state: string;
  /** The version of the site that answered. */
  release: string;
};

/**
 * For the browser. Null without a connection, when the session has ended, or when the site can't answer. Also after a
 * release (`data-release` in the root layout): then `router.refresh()` would load the whole page, and so does the next click.
 */
export async function askPulse(): Promise<Pulse | null> {
  try {
    const response = await fetch("/api/pulse", { cache: "no-store" });
    if (!response.ok) return null;
    const pulse = (await response.json()) as Pulse;
    // A page made during the build, such as the one for a wrong address, doesn't know its release.
    const shown = document.documentElement.dataset.release;
    return !shown || shown === pulse.release ? pulse : null;
  } catch {
    return null;
  }
}
