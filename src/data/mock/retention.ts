/**
 * The demo version of the daily cleanup job the backend will run: saved
 * options older than the retention period are deleted, and so are old
 * searches that have no options left.
 */
import { MS_PER_DAY } from "./dates";
import type { MockState } from "./state";

/** Returns the state without the rows that are past the retention period. */
export function applyRetention(state: MockState, now: Date): MockState {
  const cutoff = now.getTime() - state.settings.retentionDays * MS_PER_DAY;

  const options = state.options.filter((option) => Date.parse(option.seenAt) >= cutoff);

  // A search stays while it is recent (it is shown under "recent searches")
  // or while the board still shows at least one of its options.
  const searchesWithOptions = new Set(options.map((option) => option.searchId));
  const searches = state.searches.filter(
    (search) => Date.parse(search.createdAt) >= cutoff || searchesWithOptions.has(search.id),
  );

  return { ...state, options, searches };
}
