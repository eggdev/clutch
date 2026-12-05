import { ComboboxDemo } from "@/components/ui/combobox"
import { stateless } from "../demo.ts"

export default stateless("ComboboxDemoPage", (h) =>
  h.div.class("flex h-[360px] gap-8").children(ComboboxDemo(h, { key: "first" }), ComboboxDemo(h, { key: "second" }))
)
