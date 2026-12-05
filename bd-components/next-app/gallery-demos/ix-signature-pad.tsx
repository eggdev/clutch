"use client"
import { useState } from "react"
import {
  SignaturePad,
  SignaturePadArea,
  SignaturePadControls,
  SignaturePadGuide,
  SignaturePadPlaceholder,
  type SignaturePadStroke,
} from "@/components/ui/ix-signature-pad"
import {
  SignaturePadClear,
  SignaturePadPreview,
  SignaturePadRedo,
  SignaturePadSave,
  SignaturePadUndo,
} from "@/components/ui/ix-signature-pad-controls"

export default function Demo() {
  const [count, setCount] = useState(0)
  const [saved, setSaved] = useState<SignaturePadStroke[]>([])

  return (
    <div className="flex w-[420px] flex-col gap-3">
      <SignaturePad onValueChange={(value) => setCount(value.length)}>
        <SignaturePadArea>
          <SignaturePadGuide />
          <SignaturePadPlaceholder />
          <SignaturePadControls>
            <SignaturePadUndo />
            <SignaturePadRedo />
            <SignaturePadClear />
            <SignaturePadSave onSave={(_value, strokes) => setSaved(strokes)} />
          </SignaturePadControls>
        </SignaturePadArea>
      </SignaturePad>
      <p className="text-sm text-muted-foreground">{`Strokes: ${count}`}</p>
      <div className="flex h-16 items-center rounded-md border border-border px-3">
        {saved.length === 0 ? (
          <span className="text-sm text-muted-foreground">No saved signature</span>
        ) : (
          <SignaturePadPreview strokes={saved} className="h-10 w-auto" />
        )}
      </div>
    </div>
  )
}
