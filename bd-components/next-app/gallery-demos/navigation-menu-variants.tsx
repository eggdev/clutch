"use client"
import * as React from "react"
import * as NavigationMenuPrimitive from "@radix-ui/react-navigation-menu"
import { Button } from "@/components/ui/button"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu"

// A controlled menu, a sub menu inside a panel, a right-to-left menu and a
// vertical one: the parts of Radix's navigation menu the shadcn demo does not use.

const linkClass =
  "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"

function ListItem({ title, href, children }: { title: string; href: string; children: string }) {
  return (
    <li>
      <NavigationMenuLink href={href} className={linkClass}>
        <div className="text-sm font-medium leading-none">{title}</div>
        <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">{children}</p>
      </NavigationMenuLink>
    </li>
  )
}

type Row = readonly [string, string, string]

function Panel({ items }: { items: ReadonlyArray<Row> }) {
  return (
    <ul className="grid w-[240px] gap-2 p-3">
      {items.map(([title, href, text]) => (
        <ListItem key={title} title={title} href={href}>
          {text}
        </ListItem>
      ))}
    </ul>
  )
}

const guides: ReadonlyArray<Row> = [
  ["Quick start", "#quick-start", "Install and render your first page."],
  ["Concepts", "#concepts", "The ideas behind the library."],
]
const reference: ReadonlyArray<Row> = [
  ["Components", "#components", "Every part and its options."],
  ["Hooks", "#hooks", "State and effects, as functions."],
]

export default function Demo() {
  const [value, setValue] = React.useState("")
  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-6">
      <div className="flex h-[300px] flex-col gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setValue("guides")}>Open guides</Button>
          <Button variant="outline" size="sm" onClick={() => setValue("reference")}>Open reference</Button>
          <Button variant="outline" size="sm" onClick={() => setValue("")}>Close</Button>
        </div>
        <p className="text-sm text-muted-foreground">{`value: ${value === "" ? "none" : value}`}</p>
        <NavigationMenu value={value} onValueChange={setValue}>
          <NavigationMenuList>
            <NavigationMenuItem value="guides">
              <NavigationMenuTrigger>Guides</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={guides} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="reference">
              <NavigationMenuTrigger>Reference</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={reference} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="blog">
              <NavigationMenuLink href="#blog" className={navigationMenuTriggerStyle()}>
                Blog
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
      <div className="h-[300px]">
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem value="products">
              <NavigationMenuTrigger>Products</NavigationMenuTrigger>
              <NavigationMenuContent>
                <div className="relative h-[140px] w-[380px] p-3">
                  <NavigationMenuPrimitive.Sub defaultValue="hardware" orientation="vertical">
                    <NavigationMenuList className="w-28 flex-col items-stretch space-x-0 space-y-1">
                      <NavigationMenuItem value="hardware">
                        <NavigationMenuTrigger>Hardware</NavigationMenuTrigger>
                        <NavigationMenuContent className="left-32">
                          <ul className="grid w-[200px] gap-1">
                            <ListItem title="Sensors" href="#sensors">Small and cheap.</ListItem>
                            <ListItem title="Gateways" href="#gateways">Bridge to the cloud.</ListItem>
                          </ul>
                        </NavigationMenuContent>
                      </NavigationMenuItem>
                      <NavigationMenuItem value="software">
                        <NavigationMenuTrigger>Software</NavigationMenuTrigger>
                        <NavigationMenuContent className="left-32">
                          <ul className="grid w-[200px] gap-1">
                            <ListItem title="Dashboard" href="#dashboard">See every device.</ListItem>
                            <ListItem title="Alerts" href="#alerts">Know before they do.</ListItem>
                          </ul>
                        </NavigationMenuContent>
                      </NavigationMenuItem>
                    </NavigationMenuList>
                  </NavigationMenuPrimitive.Sub>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="pricing">
              <NavigationMenuLink href="#pricing" className={navigationMenuTriggerStyle()}>
                Pricing
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
      <div className="h-[300px]">
        <NavigationMenu dir="rtl">
          <NavigationMenuList>
            <NavigationMenuItem value="overview">
              <NavigationMenuTrigger>Overview</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={guides} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="guides">
              <NavigationMenuTrigger>Guides</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={reference} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="pricing">
              <NavigationMenuLink href="#pricing" className={navigationMenuTriggerStyle()}>
                Pricing
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
      <div className="h-[300px]">
        <NavigationMenu orientation="vertical">
          <NavigationMenuList className="flex-col items-start space-x-0 space-y-1">
            <NavigationMenuItem value="overview">
              <NavigationMenuTrigger>Overview</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={guides} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="guides">
              <NavigationMenuTrigger>Guides</NavigationMenuTrigger>
              <NavigationMenuContent>
                <Panel items={reference} />
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem value="pricing">
              <NavigationMenuLink href="#pricing" className={navigationMenuTriggerStyle()}>
                Pricing
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
          <NavigationMenuIndicator />
        </NavigationMenu>
      </div>
    </div>
  )
}
