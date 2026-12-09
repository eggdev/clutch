/** "December 15, 2026" in English; another BCP 47 `locale` words it its own way. */
export const formatLongDate = (date: Date, locale?: string | undefined) =>
  date.toLocaleDateString(locale ?? 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
