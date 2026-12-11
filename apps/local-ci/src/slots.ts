import type { Outcome, Pull, Target } from '@/plan';
import type { Seen } from '@/store';

/** Who waits for a slot: a test request (a bisect), the main run Sprig verifies, or a PR. */
export type Kind = 'test' | 'main' | 'pull';

/** A free slot goes to the first kind with a waiter, in this order. */
const kinds: ReadonlyArray<Kind> = ['test', 'main', 'pull'];

/** The agent reviews that run at once when the config names no `max_reviews`. */
export const defaultReviews = 4;

/**
 * A job that waits for a slot. `wake` hands it a slot, or null when its
 * signal aborts first. `rank` orders the waiters of one kind, lowest first,
 * at the moment a slot frees.
 */
type Waiter = { kind: Kind; rank: () => number; wake: (at: number | null) => void };

/**
 * A pool of numbered slots: the CPU slots of `max_jobs`, or the agent review
 * slots of `max_reviews`. A waiter whose signal aborts leaves the queue at
 * once, so a superseded head never takes a slot.
 */
export function createPool() {
  const free: number[] = [];
  const waiting: Waiter[] = [];

  /** Waits for a slot and gives its number, or null when `signal` aborts first. */
  function take(kind: Kind, signal: AbortSignal, rank: () => number = () => 0) {
    if (signal.aborted) {
      return Promise.resolve(null);
    }
    const at = free.pop();
    if (at !== undefined) {
      return Promise.resolve(at);
    }
    return new Promise<number | null>((resolve) => {
      const waiter: Waiter = { kind, rank, wake: resolve };
      waiting.push(waiter);
      signal.addEventListener(
        'abort',
        () => {
          const index = waiting.indexOf(waiter);
          if (index !== -1) {
            waiting.splice(index, 1);
            resolve(null);
          }
        },
        { once: true },
      );
    });
  }

  /** Hands slot `at` to the waiter of the first kind with the lowest rank, the earliest on a tie, or frees it. */
  function give(at: number) {
    let best: { waiter: Waiter; rank: number } | undefined;
    for (const kind of kinds) {
      for (const waiter of waiting.filter((each) => each.kind === kind)) {
        const rank = waiter.rank();
        best = best === undefined || rank < best.rank ? { waiter, rank } : best;
      }
      if (best) {
        break;
      }
    }
    if (best) {
      waiting.splice(waiting.indexOf(best.waiter), 1);
      best.waiter.wake(at);
    } else {
      free.push(at);
    }
  }

  /** Adds `count` slots. */
  function add(count: number) {
    free.push(...globalThis.Array.from({ length: count }, (_, at) => at));
  }

  return { take, give, add };
}

/** The outcome of a job whose head a newer commit replaced, before or while it ran. */
export const cancelled: Outcome = {
  state: 'error',
  description: 'Cancelled by a newer commit',
  cancelled: true,
};

/** The outcome of a PR job that its head's blocking agent review stopped. It runs after a passing rerun of the review. */
export const heldByReview: Outcome = {
  state: 'error',
  description: 'Not run: the agent review of this head has blocking findings',
};

/** Whether a PR targets the default branch: the bottom of its stack. */
function isBottom(target: Target) {
  const pull = target.payload['pull_request'] as Pull | undefined;
  const base = pull?.base as { ref?: string; repo?: { default_branch?: string } } | undefined;
  return base?.ref !== undefined && base.ref === base.repo?.default_branch;
}

/**
 * The rank of a PR job among the PR jobs that wait for a CPU slot: a head
 * whose agent review passed goes first, and the bottom of a stack before a PR
 * above it. Only a PR target has a review or a base, so other kinds tie.
 */
export function pullRank(record: Seen | undefined, target: Target) {
  return (record?.review === 'passed' ? 0 : 2) + (isBottom(target) ? 0 : 1);
}
