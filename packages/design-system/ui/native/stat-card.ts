import { Icon } from '@repo/design-system/ui/native/icon';
import { statCard } from '@repo/design-system/ui/native/styles/stat-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { StatCardOptions } from '@repo/design-system/ui/stat-card-options';

export function StatCard<M>(h: ThemedH<M>, options: StatCardOptions) {
  const s = statCard(h.reads.theme);
  const trend = s[options.change?.trend ?? 'neutral'];
  let root = h.view.style(s.root.view);
  if (options.className) {
    root = root.prop('className', options.className);
  }
  return root.children(
    h.view
      .style(s.content.view)
      .children(
        h.view
          .style(s.row.view)
          .children(
            h.view
              .style(s.text.view)
              .children(
                h.text.style(s.label.text).children(options.label),
                h.text.style(s.value.text).children(String(options.value)),
              ),
            options.icon
              ? h.view.style(s.icon.view).children(Icon(h, { icon: options.icon, size: 16 }))
              : null,
          ),
        options.change || options.description
          ? h.view
              .style(s.details.view)
              .children(
                options.change
                  ? h.view
                      .style({ ...s.change.view, ...trend.view })
                      .children(
                        h.text
                          .style({ ...s.change.text, ...trend.text })
                          .children(String(options.change.value)),
                      )
                  : null,
                options.description
                  ? h.text.style(s.description.text).children(options.description)
                  : null,
              )
          : null,
      ),
  );
}
