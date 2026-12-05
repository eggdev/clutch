"use client"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

export default function Demo() {
  return (
    <div className="flex w-[480px] flex-col gap-10">
      <Accordion type="single" collapsible defaultValue="item-1" className="w-full">
        <AccordionItem value="item-1">
          <AccordionTrigger>Is it accessible?</AccordionTrigger>
          <AccordionContent>Yes. It adheres to the WAI-ARIA design pattern.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>Is it styled?</AccordionTrigger>
          <AccordionContent>Yes. It comes with default styles that match the other components.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3">
          <AccordionTrigger>Is it animated?</AccordionTrigger>
          <AccordionContent>Yes. It is animated by default, but you can disable it if you prefer.</AccordionContent>
        </AccordionItem>
      </Accordion>
      <Accordion type="multiple" className="w-full">
        <AccordionItem value="a">
          <AccordionTrigger>Multiple one</AccordionTrigger>
          <AccordionContent>Several items can be open at once.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="b">
          <AccordionTrigger>Multiple two</AccordionTrigger>
          <AccordionContent>This one stays open beside the first.</AccordionContent>
        </AccordionItem>
      </Accordion>
      <Accordion type="single" defaultValue="x" className="w-full">
        <AccordionItem value="x">
          <AccordionTrigger>Not collapsible</AccordionTrigger>
          <AccordionContent>The open item cannot be closed by pressing it.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="y" disabled>
          <AccordionTrigger>Disabled item</AccordionTrigger>
          <AccordionContent>Never shown.</AccordionContent>
        </AccordionItem>
        <AccordionItem value="z">
          <AccordionTrigger>Last item</AccordionTrigger>
          <AccordionContent>Opening it closes the first.</AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}
