import {
  LOGIN_CODE,
  LOGIN_RESEND_SECONDS,
  loginEmailProblem,
} from '@repo/design-system/ui/block-login-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockLoginMessage = UiSchema.TaggedEnum({
  ChoseLayout: { layout: Schema.String },
  Edited: { field: Schema.String, value: Schema.String },
  Flagged: { field: Schema.String, on: Schema.Boolean },
  ContinuedEmail: {},
  CodeEdited: { value: Schema.String },
  VerifiedCode: { value: Schema.NullOr(Schema.String) },
  ResentCode: {},
  ChangedEmail: {},
  Ticked: {},
  UsedPasskey: {},
  UsedWorkAccount: {},
  UsedSso: {},
  SubmittedPassword: {},
  ForgotPassword: {},
  SubmittedSignup: {},
  Restarted: { flow: Schema.String },
});

const Message = BlockLoginMessage;

export const blockLoginSpec = {
  name: 'DesignSystemBlockLogin',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    layout: Schema.String,
    email: Schema.String,
    step: Schema.Literals(['email', 'code', 'done']),
    code: Schema.String,
    clearToken: Schema.Number,
    cooldown: Schema.Number,
    notice: Schema.NullOr(Schema.String),
    pwEmail: Schema.String,
    pw: Schema.String,
    showPw: Schema.Boolean,
    keep: Schema.Boolean,
    suName: Schema.String,
    suClinic: Schema.String,
    suEmail: Schema.String,
    suPw: Schema.String,
    suShow: Schema.Boolean,
    suAccept: Schema.Boolean,
    errors: Schema.Record(Schema.String, Schema.String),
    done: Schema.Record(Schema.String, Schema.String),
    focusSeq: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockLoginSpec);

function without(
  errors: Readonly<Record<string, string>>,
  ...keys: ReadonlyArray<string>
): Record<string, string> {
  const drop = new Set(keys);
  return Object.fromEntries(Object.entries(errors).filter(([k]) => !drop.has(k)));
}

const blockLoginStateRaw = {
  init: () => ({
    layout: 'code',
    email: '',
    step: 'email' as const,
    code: '',
    clearToken: 0,
    cooldown: 0,
    notice: null,
    pwEmail: '',
    pw: '',
    showPw: false,
    keep: true,
    suName: '',
    suClinic: '',
    suEmail: '',
    suPw: '',
    suShow: false,
    suAccept: false,
    errors: {},
    done: {},
    focusSeq: 0,
  }),
  update: definition.update({
    ChoseLayout: ($, { layout }) => $.evolve({ layout }),
    Edited: ($, { field, value }) => {
      const nextErrors = without($.model.errors, field, ...(field === 'email' ? ['code'] : []));
      switch (field) {
        case 'email': {
          return $.evolve({ email: value, errors: nextErrors });
        }
        case 'pwEmail': {
          return $.evolve({ pwEmail: value, errors: nextErrors });
        }
        case 'pw': {
          return $.evolve({ pw: value, errors: nextErrors });
        }
        case 'suName': {
          return $.evolve({ suName: value, errors: nextErrors });
        }
        case 'suClinic': {
          return $.evolve({ suClinic: value, errors: nextErrors });
        }
        case 'suEmail': {
          return $.evolve({ suEmail: value, errors: nextErrors });
        }
        case 'suPw': {
          return $.evolve({ suPw: value, errors: nextErrors });
        }
        default: {
          return $.model;
        }
      }
    },
    Flagged: ($, { field, on }) => {
      switch (field) {
        case 'showPw': {
          return $.evolve({ showPw: on });
        }
        case 'keep': {
          return $.evolve({ keep: on });
        }
        case 'suShow': {
          return $.evolve({ suShow: on });
        }
        case 'suAccept': {
          return $.evolve({
            suAccept: on,
            errors: without($.model.errors, 'suAccept'),
          });
        }
        default: {
          return $.model;
        }
      }
    },
    ContinuedEmail: ($) => {
      const problem = loginEmailProblem($.model.email);
      if (problem !== null) {
        return $.evolve({ errors: { ...$.model.errors, email: problem } });
      }
      return $.evolve({
        step: 'code',
        code: '',
        cooldown: LOGIN_RESEND_SECONDS,
        notice: null,
        errors: without($.model.errors, 'email', 'code'),
        clearToken: $.model.clearToken + 1,
        focusSeq: $.model.focusSeq + 1,
      });
    },
    CodeEdited: ($, { value }) =>
      $.evolve({ code: value, errors: without($.model.errors, 'code') }),
    VerifiedCode: ($, { value }) => {
      const code = value ?? $.model.code;
      if (code.length < 6) {
        return $.evolve({ errors: { ...$.model.errors, code: 'Enter all six digits.' } });
      }
      if (code !== LOGIN_CODE) {
        return $.evolve({
          errors: {
            ...$.model.errors,
            code: 'That code does not match. Check the latest email and try again.',
          },
        });
      }
      return $.evolve({
        step: 'done',
        done: { ...$.model.done, code: 'an emailed code' },
        errors: without($.model.errors, 'code'),
        focusSeq: $.model.focusSeq + 1,
      });
    },
    ResentCode: ($) =>
      $.model.cooldown > 0
        ? $.model
        : $.evolve({
            cooldown: LOGIN_RESEND_SECONDS,
            code: '',
            clearToken: $.model.clearToken + 1,
            errors: without($.model.errors, 'code'),
            notice: `We sent a new code to ${$.model.email.trim()}.`,
          }),
    ChangedEmail: ($) =>
      $.evolve({
        step: 'email',
        code: '',
        notice: null,
        cooldown: 0,
        errors: without($.model.errors, 'code'),
      }),
    Ticked: ($) => $.evolve({ cooldown: Math.max(0, $.model.cooldown - 1) }),
    UsedPasskey: ($) =>
      $.evolve({
        step: 'done',
        done: { ...$.model.done, code: 'your passkey' },
        errors: {},
        focusSeq: $.model.focusSeq + 1,
      }),
    UsedWorkAccount: ($) =>
      $.evolve({
        step: 'done',
        done: { ...$.model.done, code: 'your work account' },
        errors: {},
        focusSeq: $.model.focusSeq + 1,
      }),
    UsedSso: ($) => {
      const problem = loginEmailProblem($.model.email);
      if (problem !== null) {
        return $.evolve({
          errors: {
            ...$.model.errors,
            email: 'Enter your work email so we can find your single sign-on.',
          },
        });
      }
      return $.evolve({
        step: 'done',
        done: { ...$.model.done, code: 'single sign-on' },
        errors: {},
        focusSeq: $.model.focusSeq + 1,
      });
    },
    SubmittedPassword: ($) => {
      const email = loginEmailProblem($.model.pwEmail);
      const errors: Record<string, string> = {};
      if (email !== null) {
        errors['pwEmail'] = email;
      }
      if ($.model.pw === '') {
        errors['pw'] = 'Enter your password.';
      } else if ($.model.pw.length < 8) {
        errors['pw'] = 'Passwords here have at least 8 characters.';
      } else if (email === null && $.model.pw.toLowerCase().startsWith('wrong')) {
        errors['pw'] = 'That email and password do not match.';
      }
      if (Object.keys(errors).length > 0) {
        return $.evolve({ errors: { ...$.model.errors, ...errors, notice: '' } });
      }
      return $.evolve({
        done: { ...$.model.done, password: 'your password' },
        errors: {},
        focusSeq: $.model.focusSeq + 1,
      });
    },
    ForgotPassword: ($) => {
      const problem = loginEmailProblem($.model.pwEmail);
      if (problem !== null) {
        return $.evolve({
          errors: {
            ...without($.model.errors, 'notice'),
            pwEmail: 'Enter your email first, then ask for a reset link.',
          },
        });
      }
      return $.evolve({
        errors: {
          ...without($.model.errors, 'pwEmail', 'pw'),
          notice: `We sent a reset link to ${$.model.pwEmail.trim()}.`,
        },
      });
    },
    SubmittedSignup: ($) => {
      const errors: Record<string, string> = {};
      if ($.model.suName.trim() === '') {
        errors['suName'] = 'Enter your name.';
      }
      const email = loginEmailProblem($.model.suEmail);
      if (email !== null) {
        errors['suEmail'] = email;
      }
      if ($.model.suPw.length < 8) {
        errors['suPw'] = 'Use at least 8 characters.';
      }
      if (!$.model.suAccept) {
        errors['suAccept'] = 'Accept the terms to create an account.';
      }
      if (Object.keys(errors).length > 0) {
        return $.evolve({ errors: { ...$.model.errors, ...errors } });
      }
      return $.evolve({
        done: { ...$.model.done, signup: 'sign up' },
        errors: {},
        focusSeq: $.model.focusSeq + 1,
      });
    },
    Restarted: ($, { flow }) => {
      const done = without($.model.done, flow);
      if (flow === 'code') {
        return $.evolve({
          done,
          step: 'email',
          email: '',
          code: '',
          cooldown: 0,
          notice: null,
          errors: {},
        });
      }
      if (flow === 'password') {
        return $.evolve({ done, pwEmail: '', pw: '', showPw: false, errors: {} });
      }
      return $.evolve({
        done,
        suName: '',
        suClinic: '',
        suEmail: '',
        suPw: '',
        suShow: false,
        suAccept: false,
        errors: {},
      });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.cooldown > 0 &&
      Subscription.make('block-login-timer', 'tick', () =>
        Stream.tick('1000 millis').pipe(Stream.as(Message.Ticked())),
      ),
  ]),
};

export type BlockLoginModel = typeof blockLoginSpec.model.Type;

type BlockLoginStateUpdate = Component.Update<
  typeof blockLoginSpec.model.Type,
  typeof blockLoginSpec.message.Type,
  never,
  typeof blockLoginSpec.props.Type
>;

export const blockLoginState = {
  ...blockLoginStateRaw,
  update: ($: BlockLoginStateUpdate, message: typeof blockLoginSpec.message.Type) =>
    blockLoginStateRaw.update($, message),
};
