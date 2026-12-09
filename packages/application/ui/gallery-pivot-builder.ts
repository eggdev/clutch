import {
  pivotDimensions,
  pivotMeasures,
  pivotRecords,
  pivotZones,
} from '@repo/design-system/fixtures/pivot-builder';

/** What the gallery passes the pivot builder: the clinics' sample bookings, or none while loading. */
export const pivotOptions = (loaded = true) => ({
  title: 'Bookings pivot',
  subtitle: 'August to October, five clinics',
  locale: 'en-US',
  currency: 'USD',
  dimensions: pivotDimensions,
  measures: pivotMeasures,
  records: loaded ? pivotRecords : [],
  defaultZones: pivotZones,
  labels: { fileName: 'bookings-pivot.csv' },
  empty: {
    title: 'No bookings yet',
    description: 'The table fills once a clinic takes a booking.',
  },
});
