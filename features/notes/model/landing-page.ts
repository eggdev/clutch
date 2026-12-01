/** The content both platform landing views show when the app opens. */
export function landingPage(): { title: string; action: string } {
  //@ verify
  //@ ensures \result.title === "Clutch"
  //@ ensures \result.action === "Open notes"
  return { title: 'Clutch', action: 'Open notes' };
}
