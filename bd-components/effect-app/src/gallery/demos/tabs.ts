import { Tabs } from "@/components/ui/tabs"
import { stateless } from "../demo.ts"

export default stateless("TabsDemo", (h) =>
  h.div.class("flex flex-col gap-8").children(
    Tabs(h, {
      key: "account",
      defaultValue: "account",
      tabs: ["account", "password", { value: "billing", disabled: true }],
      view: (t) =>
        t.root({ className: "w-[400px]" }).children(
          t.list().children(
            t.trigger("account").children("Account"),
            t.trigger("password").children("Password"),
            t.trigger("billing").children("Billing")
          ),
          t.content("account")?.children("Make changes to your account here."),
          t.content("password")?.children("Change your password here."),
          t.content("billing")?.children("Billing details.")
        )
    }),
    Tabs(h, {
      key: "range",
      defaultValue: "week",
      tabs: ["day", "week", "month"],
      view: (t) =>
        t.root().children(
          t.list({ className: "w-full" }).children(
            t.trigger("day").children("Day"),
            t.trigger("week").children("Week"),
            t.trigger("month").children("Month")
          ),
          t.content("day", { className: "text-sm text-muted-foreground" })?.children("Today"),
          t.content("week", { className: "text-sm text-muted-foreground" })?.children("This week"),
          t.content("month", { className: "text-sm text-muted-foreground" })?.children("This month")
        )
    })
  )
)
