import { notFound } from "next/navigation"
import { demos } from "@/gallery-demos/registry"

// Visual baseline for the Effect UI port: renders one demo in the same stage
// as effect-app's /gallery/<name>.
export default async function GalleryPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const load = demos[name]
  if (load === undefined) notFound()
  const { default: Demo } = await load()
  return (
    <main className="min-h-svh bg-background p-10 text-foreground">
      <div id="stage" className="w-[960px]">
        <Demo />
      </div>
    </main>
  )
}
