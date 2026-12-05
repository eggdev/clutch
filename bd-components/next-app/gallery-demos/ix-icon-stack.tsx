"use client"
import { FileText, Upload } from "lucide-react"
import { IconStack } from "@/components/ui/ix-icon-stack"

export default function Demo() {
  return (
    <div className="flex items-end gap-16">
      <IconStack>
        <FileText className="size-6" />
      </IconStack>
      <IconStack className="scale-125">
        <Upload className="size-5" />
      </IconStack>
      <IconStack />
    </div>
  )
}
