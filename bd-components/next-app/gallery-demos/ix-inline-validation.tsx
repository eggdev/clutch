"use client"
import { useState } from "react"
import { InlineValidation } from "@/components/ui/ix-inline-validation"

const validateEmail = (value: string) =>
  value.length === 0 ? "Enter your email address." : /^\S+@\S+\.\S+$/.test(value) ? null : "That doesn't look like an email address."

const validateUsername = (value: string) =>
  value.length >= 3 ? null : "Usernames need at least three characters, so keep typing until this message goes away."

export default function Demo() {
  const [email, setEmail] = useState("")
  const [username, setUsername] = useState("")
  return (
    <div className="flex w-[360px] flex-col gap-6">
      <InlineValidation
        label="Email"
        value={email}
        onChange={setEmail}
        validate={validateEmail}
        hint="We never share your email."
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
      />
      <InlineValidation
        label="Username"
        value={username}
        onChange={setUsername}
        validate={validateUsername}
        reserveLines={2}
        required
        placeholder="ada"
      />
    </div>
  )
}
