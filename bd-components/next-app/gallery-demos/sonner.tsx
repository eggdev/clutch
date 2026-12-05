"use client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => toast("Event has been created")}>
          Default
        </Button>
        <Button variant="outline" onClick={() => toast("Pinned", { duration: 30000 })}>
          Pinned
        </Button>
        <Button
          variant="outline"
          onClick={() => toast.success("Saved", {
              description: "Your changes were saved.",
              duration: 30000,
            })}
        >
          Success
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.error("Something went wrong", {
              description: "There was a problem with your request.",
              duration: 30000,
            })
          }
        >
          Error
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast("File deleted", {
              description: "Monday, January 3rd at 6:00pm",
              duration: 30000,
              action: { label: "Undo", onClick: () => undefined },
            })
          }
        >
          With action
        </Button>
        <Button variant="outline" onClick={() => toast.loading("Uploading")}>
          Loading
        </Button>
        <Button variant="outline" onClick={() => toast.info("Heads up", { duration: 30000 })}>
          Info
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast(
              () => (
                <span className="flex items-center gap-2">
                  <b>{`Rich`}</b>
                  {` title`}
                </span>
              ),
              {
                description: () => <i>{`Italic description`}</i>,
                icon: <span className="text-sm">{`*`}</span>,
                duration: 30000,
              }
            )
          }
        >
          Rich toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.custom(
              (id) => (
                <div className="flex w-[356px] items-center justify-between gap-3 rounded-lg border bg-background p-4 text-sm shadow-lg">
                  <span>{`Custom toast`}</span>
                  <button
                    className="rounded-md border px-2 py-1 text-xs"
                    onClick={() => toast.dismiss(id)}
                  >
                    {`Dismiss custom`}
                  </button>
                </div>
              ),
              { duration: 30000 }
            )
          }
        >
          Custom
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast("Element buttons", {
              description: "Both drawn by the caller.",
              duration: 30000,
              action: (
                <button
                  className="ml-auto rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground"
                  onClick={() => toast.dismiss()}
                >
                  {`Retry`}
                </button>
              ),
              cancel: (
                <button className="rounded-md border px-2 py-1 text-xs">{`Skip`}</button>
              ),
            })
          }
        >
          Element buttons
        </Button>
        <Button variant="outline" onClick={() => toast.warning("Careful", { duration: 30000 })}>
          Warning
        </Button>
        <Button variant="outline" onClick={() => toast("With close", { closeButton: true, duration: 30000 })}>
          With close
        </Button>
        <Button variant="outline" onClick={() => toast.dismiss()}>
          Dismiss all
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Toasts appear in the corner.</p>
      <Toaster
        icons={{
          info: <span className="text-sm">{`i`}</span>,
          warning: null,
          loading: <span className="text-xs">{`...`}</span>,
          close: <span className="text-xs">{`x`}</span>,
        }}
      />
    </div>
  )
}
