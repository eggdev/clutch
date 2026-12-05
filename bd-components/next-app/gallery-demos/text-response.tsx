"use client"
import { TextResponse } from "@/components/ui/text-response"

export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <TextResponse onFeedback={() => {}}>
        <p>
          The migration finished with <code>3</code> warnings. Two come from the deprecated <code>legacy_id</code> column.
        </p>
        <p>Nothing was dropped, and every row kept its original timestamps.</p>
      </TextResponse>
      <TextResponse status="streaming">
        <p>Reading the schema and checking each foreign key</p>
      </TextResponse>
      <TextResponse status="stopped">
        <p>The index on the orders table is missing, so</p>
      </TextResponse>
      <TextResponse status="failed" onRetry={() => {}}>
        <p>Comparing the two query plans</p>
      </TextResponse>
      <TextResponse
        status="refused"
        refusal={{ topic: "deleting audit logs", alternative: "I can archive them to cold storage instead." }}
      />
    </div>
  )
}
