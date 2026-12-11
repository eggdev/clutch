import {
  sidebarNavSampleMessage as Message,
  sidebarNavSampleSpec,
  sidebarNavSampleState,
  sidebarNavSections,
  sidebarNavWorkspace,
} from '@repo/application/ui/gallery-sidebar-nav';
import { sidebarNav } from '@repo/design-system/ui/web/sidebar-nav';
import { Html } from 'effect/ui/html';

/** The SidebarNav sample: the gallery owns the destination and answers New task with one more task. */
export const SidebarNavSample = Html.component(sidebarNavSampleSpec).make({
  ...sidebarNavSampleState,
  view: (h, model) =>
    sidebarNav(h, {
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
