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

/** Data colors that have no token: the dot, the tile and the bar of a person, app or category. */
export type Tone = 'blue' | 'green' | 'orange' | 'violet' | 'pink' | 'lilac' | 'amber';

export type ToneColors = {
  /** The solid fill of a tile, dot or bar. */
  readonly solid: string;
  /** The same hue at 30%, for a tile that is switched off or waiting. */
  readonly dim: string;
};

export const toneColors: Readonly<Record<Tone, ToneColors>> = {
  blue: { solid: '#51a2ff', dim: '#51a2ff4d' },
  green: { solid: '#05df72', dim: '#05df724d' },
  orange: { solid: '#ff8904', dim: '#ff89044d' },
  violet: { solid: '#a684ff', dim: '#a684ff4d' },
  pink: { solid: '#fb64b6', dim: '#fb64b64d' },
  lilac: { solid: '#c4b4ff', dim: '#c4b4ff4d' },
  amber: { solid: '#ffb900', dim: '#ffb9004d' },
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

/** The ink of an app tile's icon (black at 70%) and its hairline ring (white at 10%). */
export const tileInk = '#000000b3';
export const tileRing = '#ffffff1a';
