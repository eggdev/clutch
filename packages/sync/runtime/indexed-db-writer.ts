type Writer = {
  held: boolean;
  readonly taken: Promise<null>;
  readonly release: () => Promise<void>;
};

/** Handles in one page share a writer lock until their last scope closes. */
const writers = new Map<string, { users: number; readonly writer: Promise<Writer> }>();

async function takeWriter(name: string): Promise<Writer> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) {
    return { held: true, taken: Promise.resolve(null), release: () => Promise.resolve() };
  }
  const controller = new AbortController();
  const taken = Promise.withResolvers<null>();
  const released = Promise.withResolvers<null>();
  const free = Promise.withResolvers<boolean>();
  let held = false;
  const hold = async () => {
    held = true;
    taken.resolve(null);
    await released.promise;
    held = false;
  };
  const lock = `local-database:${name}`;
  let request = (async () => {
    try {
      await navigator.locks.request(lock, { ifAvailable: true }, (granted) => {
        free.resolve(granted !== null);
        return granted === null ? undefined : hold();
      });
    } catch (error) {
      free.reject(error);
    }
  })();
  if (!(await free.promise)) {
    request = (async () => {
      try {
        await navigator.locks.request(lock, { signal: controller.signal }, hold);
      } catch (error) {
        if (!controller.signal.aborted) {
          taken.reject(error);
        }
      }
    })();
  }
  return {
    get held() {
      return held;
    },
    taken: taken.promise,
    release: async () => {
      controller.abort();
      released.resolve(null);
      await request;
    },
  };
}

export async function writerOf(name: string): Promise<Writer> {
  let entry = writers.get(name);
  if (!entry) {
    entry = { users: 0, writer: takeWriter(name) };
    writers.set(name, entry);
  }
  entry.users += 1;
  const acquired = entry;
  let writer: Writer;
  try {
    writer = await acquired.writer;
  } catch (error) {
    acquired.users -= 1;
    if (acquired.users === 0) {
      writers.delete(name);
    }
    throw error;
  }
  let closed = false;
  return {
    get held() {
      return writer.held;
    },
    taken: writer.taken,
    release: async () => {
      if (closed) {
        return;
      }
      closed = true;
      acquired.users -= 1;
      if (acquired.users === 0) {
        writers.delete(name);
        await writer.release();
      }
    },
  };
}
