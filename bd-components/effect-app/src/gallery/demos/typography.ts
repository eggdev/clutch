import { Blockquote, Code, H1, H2, H3, H4, InlineCode, Lead, Large, Muted, P, Small } from "@/components/ui/typography"
import { stateless } from "../demo.ts"

export default stateless("TypographyDemo", (h) =>
  h.div.class("flex flex-col").children(
    H1(h).children("The Great Gatsby"),
    H2(h).children("The People of the Valley"),
    H3(h).children("Chapter One"),
    H4(h).children("Who gets the best"),
    P(h).children("The king's ransom was paid in full, and the road was quiet for a time."),
    Blockquote(h).children("\"After all,\" said the old woman, \"the road remembers everyone.\""),
    Lead(h).children("A modal dialog that is open and waiting for a reply."),
    Large(h).children("Are you absolutely sure?"),
    Small(h).children("Email address"),
    Muted(h).children("Enter your email address."),
    P(h).children("Run ", InlineCode(h).children("bun run dev"), " to start the server."),
    Code(h).children("const greeting = \"hello\"\nconsole.log(greeting)")
  )
)
