import { dataColors, withAlpha } from '@repo/design-system/ui/block-colors';
import type { DataSlot } from '@repo/design-system/ui/block-colors';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import type { IconOptions } from '@repo/design-system/ui/options';
import { Effect, Stream } from 'effect';
import { Subscription } from 'effect/ui';
import {
  BookOpen,
  Calendar,
  Database,
  FolderOpen,
  Mail,
  MessageSquare,
  Users,
  Wallet,
} from 'lucide';

/** `1,234` */
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** `$1.23` */
export const usd = (n: number) => `$${n.toFixed(2)}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A response split into tokens: each word with the space after it. */
export const tokenize = (text: string): ReadonlyArray<string> => text.match(/\S+\s*/gu) ?? [];

/** The first `count` tokens, joined. */
export const revealed = (tokens: ReadonlyArray<string>, count: number): string =>
  tokens.slice(0, Math.max(0, count)).join('');

/** The data color of a person, an app or a category: the dot, the tile and the bar. */
export type Tone = 'blue' | 'green' | 'orange' | 'violet' | 'pink' | 'lilac' | 'amber';

export type ToneColors = {
  /** The solid fill of a tile, dot or bar. */
  readonly solid: string;
  /** The same hue at 30%, for a tile that is switched off or waiting. */
  readonly dim: string;
};

/** The categorical slot of theme.css that each tone reads, and its strength. `lilac` is violet's ink. */
export const toneSlot: Readonly<Record<Tone, readonly [DataSlot, 'fill' | 'ink']>> = {
  blue: [1, 'fill'],
  green: [9, 'fill'],
  orange: [6, 'fill'],
  violet: [4, 'fill'],
  pink: [8, 'fill'],
  lilac: [4, 'ink'],
  amber: [2, 'fill'],
};

const tone = ([slot, strength]: readonly [DataSlot, 'fill' | 'ink']): ToneColors => {
  const solid = dataColors(slot)[strength];
  return { solid, dim: withAlpha(solid, 0.3) };
};

export const toneColors: Readonly<Record<Tone, ToneColors>> = {
  blue: tone(toneSlot.blue),
  green: tone(toneSlot.green),
  orange: tone(toneSlot.orange),
  violet: tone(toneSlot.violet),
  pink: tone(toneSlot.pink),
  lilac: tone(toneSlot.lilac),
  amber: tone(toneSlot.amber),
};

export type App = {
  readonly id: string;
  readonly name: string;
  readonly icon: IconOptions['icon'];
  readonly tone: Tone;
};

/** The tools an agent can reach. */
const diary: App = { id: 'diary', name: 'Fernhill Diary', icon: Calendar, tone: 'blue' };

const APPS: Readonly<Record<string, App>> = {
  diary,
  records: { id: 'records', name: 'Patient records', icon: Database, tone: 'orange' },
  inbox: { id: 'inbox', name: 'Front desk inbox', icon: Mail, tone: 'green' },
  ledger: { id: 'ledger', name: 'Ledger', icon: Wallet, tone: 'pink' },
  payments: { id: 'payments', name: 'Clinic payments', icon: Wallet, tone: 'pink' },
  chat: { id: 'chat', name: 'Team chat', icon: MessageSquare, tone: 'blue' },
  rota: { id: 'rota', name: 'Staff rota', icon: Users, tone: 'violet' },
  files: { id: 'files', name: 'Shared files', icon: FolderOpen, tone: 'green' },
  handbook: { id: 'handbook', name: 'Clinic handbook', icon: BookOpen, tone: 'pink' },
};

export const app = (id: string): App => APPS[id] ?? diary;

/**
 * One beat of a block's run. A block keeps a `beat` count in its model and asks
 * for the next beat only while it runs, so the subscription restarts at every
 * beat and stops at once when the run does. Nothing polls and no timer is set:
 * a pause before a message is an Effect sleep that the runtime interrupts.
 *
 * @deprecated A component runs no server of its own. A converted block emits an
 * intent and takes the run as props; the gallery simulator plays the server. See
 * docs/contributing/architecture/component-contract.md#the-gallery-simulator.
 * It goes when the last block stops calling it.
 */
export const beatSubscription = <M>(
  name: string,
  active: boolean,
  key: ReadonlyArray<number>,
  ms: number,
  beat: M,
) =>
  active &&
  Subscription.make(name, key, () => Stream.fromEffect(Effect.sleep(ms)).pipe(Stream.as(beat)));

/** The ink of an app tile's icon: the `on-data` role. */
export const tileInk = nativeTokens.dark.onData;
/** The hairline ring inside an app tile, on web: private to the tile in theme.css. */
export const tileRing = 'var(--data-tile-ring)';
