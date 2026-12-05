import { demos } from "@/gallery-demos/registry"

export default function GalleryIndex() {
  return (
    <main className="p-10">
      <h1 className="mb-4 text-lg font-medium">Gallery (Next.js baseline)</h1>
      <ul className="columns-4 text-sm">
        {Object.keys(demos).sort().map((name) => (
          <li key={name}><a className="underline" href={`/gallery/${name}`}>{name}</a></li>
        ))}
      </ul>
    </main>
  )
}
