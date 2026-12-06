export const LOGIN_CODE = '204816';
export const LOGIN_RESEND_SECONDS = 30;

export type LoginLayoutId = 'code' | 'centred' | 'split' | 'immersive' | 'signup';
export type LoginFlow = 'code' | 'password' | 'signup';
export type LoginTextField =
  | 'email'
  | 'pwEmail'
  | 'pw'
  | 'suName'
  | 'suClinic'
  | 'suEmail'
  | 'suPw';
export type LoginFlagField = 'showPw' | 'keep' | 'suShow' | 'suAccept';

export const LOGIN_LAYOUTS: ReadonlyArray<{ readonly id: LoginLayoutId; readonly label: string }> =
  [
    { id: 'code', label: 'Email code' },
    { id: 'centred', label: 'Centred' },
    { id: 'split', label: 'Split' },
    { id: 'immersive', label: 'Immersive' },
    { id: 'signup', label: 'Sign up' },
  ];

export type ScheduleSlot = {
  readonly day: number;
  readonly top: number;
  readonly height: number;
  readonly tone: 'blue' | 'orange' | 'green' | 'violet' | 'pink';
};

export const LOGIN_SCHEDULE: ReadonlyArray<ScheduleSlot> = [
  { day: 0, top: 8, height: 47, tone: 'blue' },
  { day: 0, top: 85, height: 20, tone: 'orange' },
  { day: 0, top: 136, height: 46, tone: 'green' },
  { day: 1, top: 35, height: 71, tone: 'green' },
  { day: 1, top: 137, height: 20, tone: 'violet' },
  { day: 2, top: 8, height: 21, tone: 'pink' },
  { day: 2, top: 60, height: 45, tone: 'blue' },
  { day: 2, top: 137, height: 45, tone: 'orange' },
  { day: 3, top: 9, height: 71, tone: 'orange' },
  { day: 3, top: 111, height: 20, tone: 'blue' },
  { day: 4, top: 35, height: 45, tone: 'violet' },
  { day: 4, top: 111, height: 46, tone: 'green' },
];

export const LOGIN_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
export const LOGIN_HOUR_LINES = [6, 32, 57, 83, 108, 134, 159, 185] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/u;

/** What is wrong with an address, or `null` when it can be used. */
export function loginEmailProblem(value: string): string | null {
  const text = value.trim();
  if (text === '') {
    return 'Enter your work email.';
  }
  if (!EMAIL_RE.test(text)) {
    return 'Add the @ and the domain, such as name@clinic.org.';
  }
  return null;
}

/** The attributes a control takes from its field. */
export function loginFieldProps(
  id: string,
  error: string | undefined,
  hasHint = false,
): Record<string, string | undefined> {
  return {
    id,
    'aria-invalid': error === undefined ? undefined : 'true',
    'aria-describedby': error !== undefined || hasHint ? `${id}-message` : undefined,
  };
}
