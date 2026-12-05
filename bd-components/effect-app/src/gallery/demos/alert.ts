import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { define, Icon } from "@/lib/icons"
import CircleAlertNode from "lucide/dist/esm/icons/circle-alert.js"
import TriangleAlertNode from "lucide/dist/esm/icons/triangle-alert.js"
import { stateless } from "../demo.ts"

const CircleAlert = define("circle-alert", CircleAlertNode)
const TriangleAlert = define("triangle-alert", TriangleAlertNode)

export default stateless("AlertDemo", (h) =>
  h.div.class("flex w-[480px] flex-col gap-4").children(
    Alert(h).children(
      Icon(h, CircleAlert, { className: "size-4" }),
      AlertTitle(h).children("Heads up"),
      AlertDescription(h).children("You can add components to your app using the CLI.")
    ),
    Alert(h, { variant: "destructive" }).children(
      Icon(h, TriangleAlert, { className: "size-4" }),
      AlertTitle(h).children("Error"),
      AlertDescription(h).children("Your session has expired. Please log in again.")
    )
  )
)
