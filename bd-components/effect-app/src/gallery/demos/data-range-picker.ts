import "../date-picker-clock"
import { stateless } from "../demo.ts"
import { DataRangePicker } from "@/components/ui/data-range-picker"

export default stateless("DataRangePickerDemo", (h) => DataRangePicker(h, { key: "range" }))
