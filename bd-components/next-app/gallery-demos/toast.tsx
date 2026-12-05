"use client"
import { Button } from "@/components/ui/button"
import { ToastAction } from "@/components/ui/toast"
import { Toaster } from "@/components/ui/toaster"
import { useToast } from "@/components/ui/use-toast"

export default function Demo() {
  const { toast, dismiss } = useToast()
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "Scheduled: Catch up",
              description: "Friday, February 10, 2023 at 5:57 PM",
            })
          }
        >
          Show toast
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              variant: "destructive",
              title: "Uh oh! Something went wrong.",
              description: "There was a problem with your request.",
            })
          }
        >
          Destructive
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "Undo available",
              description: "Your changes were saved.",
              action: <ToastAction altText="Undo the change">Undo</ToastAction>,
            })
          }
        >
          With action
        </Button>
        <Button
          variant="outline"
          onClick={() => toast({ title: "Title only" })}
        >
          Title only
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: (
                <span className="flex items-center gap-2">
                  <strong>{`Build`}</strong>
                  {` finished`}
                </span>
              ),
              description: (
                <p className="font-mono text-xs">
                  {`Deployed `}
                  <code className="rounded bg-muted px-1">{`v2.4.1`}</code>
                  {` to production`}
                </p>
              ),
            })
          }
        >
          Rich content
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "File shared",
              description: "Anyone with the link can view it.",
              action: (
                <ToastAction
                  altText="Open the file"
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Open
                </ToastAction>
              ),
            })
          }
        >
          Action view
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "Background toast",
              description: "Announced politely.",
              type: "background",
              duration: 30000,
            })
          }
        >
          Background
        </Button>
        <Button variant="outline" onClick={() => dismiss()}>
          Dismiss
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Toasts appear in the corner.</p>
      <Toaster />
    </div>
  )
}
