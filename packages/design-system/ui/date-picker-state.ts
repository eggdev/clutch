/** `locale` when the runtime knows the tag, else English, so a bad tag cannot break a render. */
export const knownLocale = (locale: string | undefined) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(locale ?? []).at(0) ?? 'en-US';
  } catch {
    return 'en-US';
  }
};

/** "December 15, 2026" in English; another BCP 47 `locale` words it its own way. */
export const formatLongDate = (date: Date, locale?: string | undefined) =>
  date.toLocaleDateString(knownLocale(locale), { year: 'numeric', month: 'long', day: 'numeric' });
