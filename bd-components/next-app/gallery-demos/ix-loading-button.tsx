"use client"
import { LoadingButton } from "@/components/ui/ix-loading-button"

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 900))
const publish = () => new Promise<void>((_, reject) => setTimeout(() => reject(new Error("nope")), 900))

export default function Demo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <LoadingButton onAction={save}>Save changes</LoadingButton>
      <LoadingButton onAction={publish} pendingLabel="Publishing" errorLabel="Try again">Publish</LoadingButton>
      <LoadingButton onAction={save} disabled>Disabled</LoadingButton>
    </div>
  )
}
