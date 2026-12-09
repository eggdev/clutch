import type { FileInputOptions } from '@repo/design-system/ui/file-input-options';
import {
  FileMessage,
  fileInputSpec,
  fileInputState,
  fileSize,
  maxSizeLabel,
} from '@repo/design-system/ui/file-input-state';
import { fileInput } from '@repo/design-system/ui/styles/file-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import { FileZone } from '@repo/design-system/ui/web/internal/file-input-zone';
import { fileInputWeb } from '@repo/design-system/ui/web/internal/file-input.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { FileText, Upload, X } from 'lucide';

const Control = Html.component(fileInputSpec).make({
  ...fileInputState,
  view: (h, model) => {
    const { accept, multiple, disabled, maxSize, className, attrs } = h.props;
    return h.div
      .class(stylex.props(fileInput.root).className, className)
      .attrs({ role: 'group', ...attrs })
      .children(
        h.div
          .class(
            stylex.props(
              fileInput.zone,
              fileInputWeb.zone,
              model.isDragging && fileInputWeb.dragging,
              disabled && fileInput.disabled,
            ).className,
          )
          .attrs({
            role: 'button',
            tabindex: disabled ? '-1' : '0',
            'aria-disabled': disabled ? 'true' : undefined,
          })
          .onMount(FileZone({ disabled }))
          .children(
            h.div
              .class(stylex.props(fileInput.badge, disabled && fileInput.disabledText).className)
              .children(Icon(h, { icon: Upload, size: 20 })),
            h.div
              .class(stylex.props(fileInput.copy).className)
              .children(
                h.p
                  .class(
                    stylex.props(fileInput.title, disabled && fileInput.disabledText).className,
                  )
                  .children(h.props.prompt),
                accept &&
                  h.p
                    .class(
                      stylex.props(fileInput.hint, disabled && fileInput.disabledText).className,
                    )
                    .children(accept),
                maxSize !== undefined &&
                  h.p
                    .class(
                      stylex.props(fileInput.hint, disabled && fileInput.disabledText).className,
                    )
                    .children(maxSizeLabel(maxSize)),
              ),
            h.input
              .class(stylex.props(fileInputWeb.hidden).className)
              .attrs({
                type: 'file',
                accept,
                multiple: multiple ? '' : undefined,
                tabindex: '-1',
                'aria-hidden': 'true',
              })
              .disabled(disabled),
          ),
        model.files.length > 0 &&
          h.div.class(stylex.props(fileInput.list).className).children(
            model.files.map((file, index) =>
              h.div
                .key(String(index))
                .class(stylex.props(fileInput.row).className)
                .children(
                  h.span
                    .class(stylex.props(fileInput.rowIcon).className)
                    .children(Icon(h, { icon: FileText, size: 16 })),
                  h.div
                    .class(stylex.props(fileInput.rowText).className)
                    .children(
                      h.p
                        .class(stylex.props(fileInput.name, fileInputWeb.name).className)
                        .children(file.name),
                      h.p
                        .class(stylex.props(fileInput.size).className)
                        .children(fileSize(file.size)),
                    ),
                  h.button
                    .attrs({ type: 'button', 'aria-label': `Remove ${file.name}` })
                    .class(stylex.props(fileInput.remove).className)
                    .on('click', FileMessage.Removed({ index }))
                    .children(Icon(h, { icon: X, size: 16 })),
                ),
            ),
          ),
      );
  },
});

/**
 * Drag-and-drop file upload. Clicking the zone opens the browser's chooser;
 * dropped or chosen files join the list (`multiple`) or replace it, and files
 * over `maxSize` are left out.
 *
 * ```ts
 * FileInput(h, { key: 'docs', multiple: true, accept: '.pdf', maxSize: 5 * 1024 * 1024 })
 * ```
 */
export function FileInput<M>(h: Html.H<M>, options: FileInputOptions<M, File> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.accept === undefined ? {} : { accept: options.accept }),
      multiple: options.multiple === true,
      prompt: options.labels?.prompt ?? 'Click to upload or drag and drop',
      disabled: options.disabled === true,
      ...(options.maxSize === undefined ? {} : { maxSize: options.maxSize }),
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {},
    },
    onEmit: {
      Changed: ({ files }) =>
        options.onFileChange?.(files.filter((file): file is File => file instanceof File)),
    },
  });
}
