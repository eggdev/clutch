import { IconStack } from "@/components/ui/ix-icon-stack"
import { FileText, Icon, Upload } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("IxIconStackDemo", (h) =>
  h.div.class("flex items-end gap-16").children(
    IconStack(h, { children: Icon(h, FileText, { className: "size-6" }) }),
    IconStack(h, { className: "scale-125", children: Icon(h, Upload, { className: "size-5" }) }),
    IconStack(h)
  )
)
