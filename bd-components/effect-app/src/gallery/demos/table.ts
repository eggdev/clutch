import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { stateless } from "../demo.ts"

const invoices = [
  { id: "INV001", status: "Paid", method: "Credit Card", amount: "$250.00" },
  { id: "INV002", status: "Pending", method: "PayPal", amount: "$150.00" },
  { id: "INV003", status: "Unpaid", method: "Bank Transfer", amount: "$350.00" }
]

export default stateless("TableDemo", (h) =>
  Table(h).children(
    TableCaption(h).children("A list of recent invoices."),
    TableHeader(h).children(
      TableRow(h).children(
        TableHead(h).children("Invoice"),
        TableHead(h).children("Status"),
        TableHead(h).children("Method"),
        TableHead(h).children("Amount")
      )
    ),
    TableBody(h).children(
      invoices.map((invoice) =>
        TableRow(h).key(invoice.id).children(
          TableCell(h).attr("class", "p-4 align-middle font-medium").children(invoice.id),
          TableCell(h).children(invoice.status),
          TableCell(h).children(invoice.method),
          TableCell(h).children(invoice.amount)
        )
      )
    ),
    TableFooter(h).children(
      TableRow(h).children(
        TableCell(h).attr("colspan", "3").children("Total"),
        TableCell(h).children("$750.00")
      )
    )
  )
)
