"use client"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupItem } from "@/components/ui/button-group"

export default function Demo() {
  return (
    <div className="flex flex-col items-start gap-6">
      <ButtonGroup>
        <Button variant="outline">Years</Button>
        <Button variant="outline">Months</Button>
        <Button variant="outline">Days</Button>
      </ButtonGroup>
      <ButtonGroup orientation="vertical" className="w-40">
        <Button variant="outline">Top</Button>
        <Button variant="outline">Middle</Button>
        <Button variant="outline">Bottom</Button>
      </ButtonGroup>
      <ButtonGroup attached={false}>
        <ButtonGroupItem>
          <Button variant="secondary">Cancel</Button>
        </ButtonGroupItem>
        <ButtonGroupItem>
          <Button>Save</Button>
        </ButtonGroupItem>
      </ButtonGroup>
    </div>
  )
}
