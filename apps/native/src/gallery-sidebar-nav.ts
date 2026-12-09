import * as Native from '@effect/ui-native/Native';
import {
  sidebarNavSampleMessage as Message,
  sidebarNavSampleSpec,
  sidebarNavSampleState,
  sidebarNavSections,
  sidebarNavWorkspace,
} from '@repo/application/ui/gallery-sidebar-nav';
import { SidebarNav } from '@repo/design-system/ui/native/sidebar-nav';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

/** The SidebarNav sample: the gallery owns the destination and answers New task with one more task. */
export const SidebarNavSample = Native.component({
  ...sidebarNavSampleSpec,
  reads: nativeThemeReads,
}).make({
  ...sidebarNavSampleState,
  view: (h, model) =>
    SidebarNav(h, {
      key: 'gallery-sidebar-nav',
      workspace: sidebarNavWorkspace(model),
      onWorkspace: () => Message.SwitchedWorkspace(),
      sections: sidebarNavSections(model),
      active: model.active,
      onNavigate: (key) => Message.Went({ key }),
      onAdd: (key) => Message.Added({ key }),
      action: { label: 'New task', onPress: Message.AddedTask() },
    }),
});
