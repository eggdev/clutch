import { galaxyAccounts, galaxyGroupings } from '@repo/design-system/fixtures/customer-galaxy';

/** What the gallery passes the customer galaxy: the sample book of clinics, or none while loading. */
export const galaxyOptions = (loaded = true) => ({
  title: 'Every account at a glance',
  subtitle: 'Each dot is a clinic, sized by what it pays each month.',
  locale: 'en-US',
  currency: 'USD',
  accounts: loaded ? galaxyAccounts : [],
  groupings: galaxyGroupings,
  empty: { title: 'No accounts yet', description: 'Each clinic shows here once it signs up.' },
});
