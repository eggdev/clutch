"use client"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export default function Demo() {
  return (
    <div className="flex w-[360px] flex-col gap-6">
      <Field label="Email" htmlFor="f-email" description="We will never share it.">
        <Input id="f-email" type="email" placeholder="you@example.com" />
      </Field>
      <Field label="Name" htmlFor="f-name" required>
        <Input id="f-name" placeholder="Ada Lovelace" />
      </Field>
      <Field label="Nickname" htmlFor="f-nick" optional>
        <Input id="f-nick" placeholder="Optional" />
      </Field>
      <Field label="Username" htmlFor="f-user" error="That username is taken" description="Hidden by the error">
        <Input id="f-user" defaultValue="ada" />
      </Field>
    </div>
  )
}
