import * as Native from '@effect/ui-native/Native';
import {
  checksGallerySpec,
  checksGalleryState,
  demoCheckboxes,
  demoGroups,
  demoSwitches,
} from '@repo/application/ui/gallery-checks';
import { checkbox } from '@repo/design-system/ui/native/checkbox';
import { checkboxGroup } from '@repo/design-system/ui/native/checkbox-group';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Demo = Native.component({ ...checksGallerySpec, reads: nativeThemeReads }).make({
  ...checksGalleryState,
  view: (h, model) => {
    const styles = checks(h.reads.theme);
    const wrapper = h.view.style({
      ...styles.demo.view,
      ...(h.props.scene === 'checkbox-group' && styles.groupsDemo.view),
    });
    if (h.props.scene === 'checkbox') {
      return wrapper.children(demoCheckboxes(model).map((row) => checkbox(h, row)));
    }
    if (h.props.scene === 'switch') {
      return wrapper.children(demoSwitches(model).map((row) => switchControl(h, row)));
    }
    const groups = demoGroups(model, {
      email: h.text.children(h.view.style(styles.dot.view), '  Email'),
      emailDescription: h.text.children(
        'Sent ',
        h.text.style({ fontStyle: 'italic' }).children('daily'),
        ' at ',
        h.text.style({ fontWeight: 'bold' }).children('8am'),
      ),
      push: h.text.children('Push ', h.text.style(styles.code.text).children('beta')),
      pushDescription: h.text.style(styles.underline.text).children('Needs the app'),
    });
    return wrapper.children(
      ...groups.map((group) => checkboxGroup(h, group)),
      ...[
        `Selected: ${model.fruit.join(', ') || 'none'}`,
        `Channels: ${model.channels.join(', ') || 'none'}`,
      ].map((text) => h.text.style(styles.summary.text).children(text)),
    );
  },
});
export function galleryChecks<M>(h: ThemedH<M>) {
  return {
    checkbox: () => Demo(h, { key: 'gallery-checkbox', props: { scene: 'checkbox' } }),
    switch: () => Demo(h, { key: 'gallery-switch', props: { scene: 'switch' } }),
    'checkbox-group': () =>
      Demo(h, { key: 'gallery-checkbox-group', props: { scene: 'checkbox-group' } }),
  };
}
