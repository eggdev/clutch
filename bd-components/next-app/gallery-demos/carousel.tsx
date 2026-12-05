"use client"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"

// A plugin, as `embla-carousel` plugins are written: it dims every slide but the selected one.
const dimOthers = () => ({
  name: "dimOthers",
  options: {},
  init(api: NonNullable<CarouselApi>) {
    const paint = () =>
      api.slideNodes().forEach((node, index) => {
        node.style.opacity = index === api.selectedScrollSnap() ? "1" : "0.4"
      })
    api.on("select", paint).on("reInit", paint)
    paint()
  },
  destroy() {},
})
const plugins = [dimOthers()]

const slideCard = (text: string) => (
  <div className="p-1">
    <Card>
      <CardContent className="flex h-20 items-center justify-center p-6">
        <span className="text-4xl font-semibold">{text}</span>
      </CardContent>
    </Card>
  </div>
)

export default function Demo() {
  // `setApi`: the demo keeps the engine's API and calls it, as the original's callers do.
  const [api, setApi] = React.useState<CarouselApi>()
  const [current, setCurrent] = React.useState(0)
  const [count, setCount] = React.useState(0)
  React.useEffect(() => {
    if (!api) return
    setCount(api.scrollSnapList().length)
    setCurrent(api.selectedScrollSnap() + 1)
    api.on("select", () => setCurrent(api.selectedScrollSnap() + 1))
  }, [api])
  return (
    <div className="flex flex-col gap-12">
      <div className="mx-auto flex w-full max-w-xs flex-col gap-3">
        <Carousel className="w-full" plugins={plugins} setApi={setApi}>
          <CarouselContent>
            {["A", "B", "C"].map((n) => (
              <CarouselItem key={n}>{slideCard(n)}</CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>
        <p className="text-sm text-muted-foreground">{`Slide ${current} of ${count}`}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => api?.scrollTo(2)}>
            Go to last
          </Button>
          <Button variant="outline" size="sm" onClick={() => api?.scrollTo(0)}>
            Go to first
          </Button>
        </div>
      </div>
      <Carousel className="mx-auto w-full max-w-xs" opts={{ watchDrag: () => false }}>
        <CarouselContent>
          {["X", "Y", "Z"].map((n) => (
            <CarouselItem key={n}>{slideCard(n)}</CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
      <Carousel className="mx-auto w-full max-w-xs">
        <CarouselContent>
          {[1, 2, 3, 4, 5].map((n) => (
            <CarouselItem key={n}>
              <div className="p-1">
                <Card>
                  <CardContent className="flex aspect-square items-center justify-center p-6">
                    <span className="text-4xl font-semibold">{`${n}`}</span>
                  </CardContent>
                </Card>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
      <Carousel orientation="vertical" opts={{ align: "start" }} className="mx-auto w-full max-w-xs">
        <CarouselContent className="h-[200px]">
          {[1, 2, 3].map((n) => (
            <CarouselItem key={n} className="basis-1/2">
              <div className="flex h-full items-center justify-center rounded-lg border border-border text-2xl font-semibold">
                {`Slide ${n}`}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  )
}
