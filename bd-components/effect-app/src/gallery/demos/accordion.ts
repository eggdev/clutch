import { Accordion } from "@/components/ui/accordion"
import { stateless } from "../demo.ts"

export default stateless("AccordionDemo", (h) => {
  const entry = (value: string, title: string, body: string, disabled = false) => ({ value, title, body, disabled })
  const items = (list: ReadonlyArray<ReturnType<typeof entry>>) => (a: any) =>
    list.map(({ value, title, body, disabled }) =>
      a.item({
        value,
        ...(disabled ? { disabled } : {}),
        view: (i: any) =>
          h.div.style({ display: "contents" }).children(i.trigger().children(title), i.content().children(body))
      })
    )
  return h.div.class("flex w-[480px] flex-col gap-10").children(
    Accordion(h, {
      key: "single",
      type: "single",
      collapsible: true,
      defaultValue: "item-1",
      view: (a) =>
        a.root().class("w-full").children(
          items([
            entry("item-1", "Is it accessible?", "Yes. It adheres to the WAI-ARIA design pattern."),
            entry("item-2", "Is it styled?", "Yes. It comes with default styles that match the other components."),
            entry("item-3", "Is it animated?", "Yes. It is animated by default, but you can disable it if you prefer.")
          ])(a)
        )
    }),
    Accordion(h, {
      key: "multiple",
      type: "multiple",
      view: (a) =>
        a.root().class("w-full").children(
          items([
            entry("a", "Multiple one", "Several items can be open at once."),
            entry("b", "Multiple two", "This one stays open beside the first.")
          ])(a)
        )
    }),
    Accordion(h, {
      key: "locked",
      type: "single",
      defaultValue: "x",
      view: (a) =>
        a.root().class("w-full").children(
          items([
            entry("x", "Not collapsible", "The open item cannot be closed by pressing it."),
            entry("y", "Disabled item", "Never shown.", true),
            entry("z", "Last item", "Opening it closes the first.")
          ])(a)
        )
    })
  )
})
