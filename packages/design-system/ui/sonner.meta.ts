import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sonnerMeta = {
  component: 'Sonner',
  whenNotToUse: [
    {
      when: 'Any toast, typed or not',
      why: 'Sonner is the duplicate that the design system retires; Toast and Toaster have its tones, promise toasts, position and stacking',
      instead: 'Toaster and toast.success, toast.error or toast.promise',
    },
  ],
  example: "Sonner(h, { key: 'gallery-sonner' })",
} satisfies ComponentMeta;
