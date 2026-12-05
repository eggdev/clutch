"use client"
import { Blockquote, Code, H1, H2, H3, H4, InlineCode, Lead, Large, Muted, P, Small } from "@/components/ui/typography"

export default function Demo() {
  return (
    <div className="flex flex-col">
      <H1>The Great Gatsby</H1>
      <H2>The People of the Valley</H2>
      <H3>Chapter One</H3>
      <H4>Who gets the best</H4>
      <P>The king&apos;s ransom was paid in full, and the road was quiet for a time.</P>
      <Blockquote>&quot;After all,&quot; said the old woman, &quot;the road remembers everyone.&quot;</Blockquote>
      <Lead>A modal dialog that is open and waiting for a reply.</Lead>
      <Large>Are you absolutely sure?</Large>
      <Small>Email address</Small>
      <Muted>Enter your email address.</Muted>
      <P>Run <InlineCode>{`bun run dev`}</InlineCode> to start the server.</P>
      <Code>{`const greeting = "hello"\nconsole.log(greeting)`}</Code>
    </div>
  )
}
