import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { withAttrs } from "@/components/ui/_input-internal"
import { Eye, EyeOff, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Password Input: input with a show/hide toggle. Whether the text shows is
// the component's own state.

const PasswordMessage = UiSchema.TaggedEnum({ Toggled: {} })

const PasswordInputState = Html.component({
  name: "PasswordInput",
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String)
  }),
  model: Schema.Struct({ show: Schema.Boolean }),
  message: PasswordMessage
}).make({
  init: () => ({ show: false }),
  update: {
    Toggled: ($) => $.evolve({ show: !$.model.show })
  },
  view: (h, model) => {
    const { className, attrs } = h.props
    return h.div.attr("class", "relative").children(
      withAttrs(
        h.input
          .attr("type", model.show ? "text" : "password")
          .attr(
            "class",
            cn(
              "flex h-10 w-full rounded-[0.625rem] border border-border bg-background px-3 py-2 pr-10 text-sm",
              "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
              "placeholder:text-muted-foreground",
              "transition duration-base ease-out",
              "hover:border-foreground/30",
              "focus-visible:outline-none focus-visible:border-foreground focus-visible:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
              "disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-70",
              className
            )
          ),
        attrs
      ),
      h.button
        .attr("type", "button")
        .attr(
          "class",
          "absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
        )
        .on("click", PasswordMessage.Toggled())
        .children(
          model.show ? Icon(h, EyeOff, { className: "h-4 w-4" }) : Icon(h, Eye, { className: "h-4 w-4" }),
          h.span.attr("class", "sr-only").children(model.show ? "Hide password" : "Show password")
        )
    )
  }
})

export interface PasswordInputOptions {
  /** The input's own attributes, such as `placeholder` or `disabled`. */
  readonly attrs?: Readonly<Record<string, string>> | undefined
  readonly className?: string | undefined
  readonly key?: string | undefined
}

const PasswordInput = <M>(h: Html.H<M>, options: PasswordInputOptions = {}) =>
  PasswordInputState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      attrs: options.attrs ?? {},
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { PasswordInput }
