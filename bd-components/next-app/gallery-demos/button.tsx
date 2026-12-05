"use client"
import { Button } from "@/components/ui/button"

export default function Demo() {
  const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const
  const sizes = ["sm", "default", "lg"] as const
  return (
    <div className="flex flex-col gap-4">
      {variants.map((variant) => (
        <div key={variant} className="flex items-center gap-3">
          {sizes.map((size) => (
            <Button key={size} variant={variant} size={size}>
              {`${variant} ${size}`}
            </Button>
          ))}
          <Button variant={variant} size="icon" aria-label="Add">+</Button>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Button loading>Saving</Button>
        <Button disabled>Disabled</Button>
        <Button asChild variant="outline"><a href="#docs">Docs link</a></Button>
        <Button className="w-40">Custom width</Button>
      </div>
    </div>
  )
}
