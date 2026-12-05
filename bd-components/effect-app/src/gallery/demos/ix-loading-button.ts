import { LoadingButton } from "@/components/ui/ix-loading-button"
import { stateless } from "../demo.ts"

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 900))
const publish = () => new Promise<void>((_, reject) => setTimeout(() => reject(new Error("nope")), 900))

export default stateless("IxLoadingButtonDemo", (h) =>
  h.div.class("flex flex-wrap items-center gap-4").children(
    LoadingButton(h, { key: "save", action: save, label: "Save changes" }),
    LoadingButton(h, { key: "publish", action: publish, label: "Publish", pendingLabel: "Publishing", errorLabel: "Try again" }),
    LoadingButton(h, { key: "disabled", action: save, label: "Disabled", disabled: true })
  )
)
