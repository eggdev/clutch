/**
 * `useEnterComplete`: true once a mount-progress value reaches 1, and it stays
 * true (a replay resetting progress to 0 must not swap static paths back to
 * animated ones). React subscribes to a MotionValue; here the owner keeps the
 * latch in its model and calls this with each progress it receives.
 */
export const isEnterComplete = (progress: number, latched: boolean): boolean => latched || progress >= 1
