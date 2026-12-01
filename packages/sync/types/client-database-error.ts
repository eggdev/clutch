import { Data } from 'effect';

export class LocalDatabaseError extends Data.TaggedError('LocalDatabaseError')<{
  readonly operation: 'open' | 'close' | 'clear';
  readonly cause: unknown;
}> {
  override get message() {
    return `${this.operation}: ${this.cause instanceof Error ? this.cause.message : String(this.cause)}`;
  }
}
