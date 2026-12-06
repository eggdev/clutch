import { expect, test } from 'bun:test';

import {
  otpSampleLines,
  otpSampleMessage,
  otpSampleSpec,
  otpSampleState,
} from '@repo/application/ui/gallery-input-otp';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@repo/design-system/ui/web/input-otp';
import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryInputOtp } from '@/src/gallery-input-otp';

/*
 * `TestHost` never runs a mount's body, and the field's listeners (typing,
 * selection, paste) live in one. So these tests send the messages that mount
 * would: `mounted` matches the live mount by its name.
 */
const Message = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
});
const Root = Html.component({
  name: 'InputOtpTest',
  model: Schema.Struct({ value: Schema.String, done: Schema.String }),
  message: Message,
}).make({
  init: () => ({ value: '', done: 'none' }),
  update: {
    Changed: ($, { value }) => $.evolve({ value }),
    Completed: ($, { value }) => $.evolve({ done: value }),
  },
  view: (h, model) =>
    h.div.children(
      InputOTP(h, {
        maxLength: 6,
        value: model.value,
        onChange: (value) => Message.Changed({ value }),
        onComplete: (value) => Message.Completed({ value }),
        attrs: { 'aria-label': 'Verification code' },
        view: (otp) => [
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 0),
            InputOTPSlot(h, otp, 1),
            InputOTPSlot(h, otp, 2),
          ),
          InputOTPSeparator(h),
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 3),
            InputOTPSlot(h, otp, 4),
            InputOTPSlot(h, otp, 5),
          ),
        ],
      }),
      h.p.children(`Value: ${model.value || 'empty'}, completed: ${model.done}`),
    ),
});
const Gallery = Html.component({
  name: 'InputOtpGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryInputOtp(h)['input-otp'](),
});

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

type Node = ReturnType<typeof Locator.elements>[number];
/** The slot boxes of the first field under `root`: the children of its groups. */
const slotsOf = (root: Node) => {
  const container = Locator.get(root, Locator.attr('data-input-otp-container'));
  const parts = (container.children ?? []).slice(0, -1);
  return parts
    .filter((part) => part.attrs?.['role'] !== 'separator')
    .flatMap((part) => part.children ?? []);
};
const chars = (slots: ReadonlyArray<Node>) => slots.map((slot) => Locator.textOf(slot));
/** A slot draws the active style as extra classes; the idle slots share the fewest. */
const activeOf = (slots: ReadonlyArray<Node>) => {
  const count = (slot: Node) => (slot.attrs?.['class'] ?? '').split(' ').length;
  const idle = Math.min(...slots.map(count));
  return slots.flatMap((slot, index) => (count(slot) > idle ? [index] : []));
};
/** The fake caret is the only element a slot holds; its digit is a text node. */
const labelled = (name: string) => HtmlLocator.role('textbox', { name });
const caretOf = (slot: Node | undefined) =>
  (slot?.children ?? []).some((child) => child.tag !== undefined);

test('web input-otp draws a slot per digit around a separator over one labelled input', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      const slots = slotsOf(play.root.container);
      expect(slots.length).toBe(6);
      expect(chars(slots)).toEqual(['', '', '', '', '', '']);
      yield* play.expect(HtmlLocator.role('separator')).toExist();
      const input = play.root.get(HtmlLocator.role('textbox', { name: 'Verification code' }));
      expect(input.attrs?.['maxlength']).toBe('6');
      expect(input.attrs?.['inputmode']).toBe('numeric');
      expect(input.attrs?.['autocomplete']).toBe('one-time-code');
      expect(input.attrs?.['data-input-otp-placeholder-shown']).toBe('true');
    }),
  ));

test('web input-otp fills the slots as the mount reports the code and reports it complete', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '', '', '']);
      expect(play.root.text()).toContain('Value: 123, completed: none');
      const input = play.root.get(HtmlLocator.role('textbox', { name: 'Verification code' }));
      expect(input.attrs?.['data-input-otp-placeholder-shown']).toBeUndefined();
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123456' });
      yield* play.mounted(OtpInput, { _tag: 'Completed', value: '123456' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(play.root.text()).toContain('Value: 123456, completed: 123456');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12345' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '4', '5', '']);
    }),
  ));

test('web input-otp marks the active slot with a fake caret only where there is no digit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(activeOf(slotsOf(play.root.container))).toEqual([]);
      yield* play.mounted(OtpInput, { _tag: 'Focused', start: 3, end: 3 });
      const typing = slotsOf(play.root.container);
      expect(activeOf(typing)).toEqual([3]);
      expect(caretOf(typing[3])).toBe(true);
      yield* play.mounted(OtpInput, { _tag: 'Selected', start: 1, end: 2 });
      const selected = slotsOf(play.root.container);
      expect(activeOf(selected)).toEqual([1]);
      expect(caretOf(selected[1])).toBe(false);
      yield* play.mounted(OtpInput, { _tag: 'Selected', start: 0, end: 3 });
      expect(activeOf(slotsOf(play.root.container))).toEqual([0, 1, 2]);
      yield* play.mounted(OtpInput, { _tag: 'Blurred' });
      expect(activeOf(slotsOf(play.root.container))).toEqual([]);
    }),
  ));

test('web input-otp gallery shows every variant and its fill and clear buttons', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Gallery, {});
      for (const name of [
        'Verification code',
        'PIN',
        'Pasted code',
        'Plain code',
        'Locked code',
        'Digits only',
      ]) {
        yield* play.expect(labelled(name)).toExist();
      }
      yield* play.expect(labelled('Locked code')).toBeDisabled();
      expect(play.root.get(labelled('PIN')).attrs?.['disabled']).toBeUndefined();
      expect(play.root.get(labelled('PIN')).attrs?.['pattern']).toBe('^[0-9]+$');
      expect(play.root.text()).toContain('Digits: empty, changes: 0, refused: 0');
      yield* play.click(HtmlLocator.role('button', { name: 'Fill digits' }));
      expect(play.root.text()).toContain('Digits: 424242, changes: 0, refused: 0');
      yield* play.click(HtmlLocator.role('button', { name: 'Clear digits' }));
      expect(play.root.text()).toContain('Digits: empty, changes: 0, refused: 0');
    }),
  ));

const Digits = Html.component(otpSampleSpec).make({
  ...otpSampleState,
  view: (h, model) =>
    h.div.children(
      InputOTP(h, {
        maxLength: 6,
        value: model.digits,
        onChange: (value) => otpSampleMessage.TriedDigits({ value }),
        attrs: { 'aria-label': 'Digits only' },
        view: (otp) =>
          InputOTPGroup(h).children(otp.slots.map((_, index) => InputOTPSlot(h, otp, index))),
      }),
      h.p.children(otpSampleLines(model).digits),
    ),
});

test('web input-otp controlled by a digits-only parent shows the parent value after a refused edit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Digits, {});
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '', '', '', '']);
      expect(play.root.text()).toContain('Digits: 12, changes: 1, refused: 0');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '12a' });
      // The parent kept `12`: the slots still show it and the field counts the refusal.
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '', '', '', '']);
      expect(play.root.text()).toContain('Digits: 12, changes: 2, refused: 1');
      yield* play.mounted(OtpInput, { _tag: 'Changed', value: '123' });
      expect(chars(slotsOf(play.root.container))).toEqual(['1', '2', '3', '', '', '']);
      expect(play.root.text()).toContain('Digits: 123, changes: 3, refused: 1');
    }),
  ));
