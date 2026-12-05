import { TextResponse } from "@/components/ui/text-response"
import { stateless } from "../demo.ts"

export default stateless("TextResponseDemo", (h) =>
  h.div.class("flex w-[420px] flex-col gap-6").children(
    TextResponse(h, {
      key: "complete",
      onFeedback: () => undefined,
      children: (c) => [
        c.p.children(
          "The migration finished with ",
          c.code.children("3"),
          " warnings. Two come from the deprecated ",
          c.code.children("legacy_id"),
          " column."
        ),
        c.p.children("Nothing was dropped, and every row kept its original timestamps.")
      ]
    }),
    TextResponse(h, {
      key: "streaming",
      status: "streaming",
      children: (c) => c.p.children("Reading the schema and checking each foreign key")
    }),
    TextResponse(h, {
      key: "stopped",
      status: "stopped",
      children: (c) => c.p.children("The index on the orders table is missing, so")
    }),
    TextResponse(h, {
      key: "failed",
      status: "failed",
      onRetry: () => undefined,
      children: (c) => c.p.children("Comparing the two query plans")
    }),
    TextResponse(h, {
      key: "refused",
      status: "refused",
      refusal: { topic: "deleting audit logs", alternative: "I can archive them to cold storage instead." }
    })
  )
)
