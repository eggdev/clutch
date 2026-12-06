import { card } from '@repo/design-system/ui/native/styles/card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { CardOptions } from '@repo/design-system/ui/options';

export function Card<M>(h: ThemedH<M>, options: CardOptions = {}) {
  const styles = card(h.reads.theme);
  return h.view.style({
    ...styles.root.view,
    ...(options.layout === 'row' && styles.row.view),
    ...(options.size === 'sm' && styles.compact.view),
  });
}

export function CardHeader<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.view.style(card(h.reads.theme).header.view);
}

export function CardTitle<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.text.prop('accessibilityRole', 'header').style(card(h.reads.theme).title.text);
}

export function CardDescription<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.text.style(card(h.reads.theme).description.text);
}

export function CardContent<M>(h: ThemedH<M>, options: CardOptions = {}) {
  const styles = card(h.reads.theme);
  return h.view.style({
    ...styles.content.view,
    ...(options.size === 'sm' && styles.contentCompact.view),
  });
}

export function CardFooter<M>(h: ThemedH<M>, _options: CardOptions = {}) {
  return h.view.style(card(h.reads.theme).footer.view);
}
