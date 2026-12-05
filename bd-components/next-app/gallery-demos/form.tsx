"use client"
import { useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

interface Values {
  username: string
  email: string
  bio: string
}

const resolver: Resolver<Values> = async (values) => {
  const errors: Record<string, { type: string; message: string }> = {}
  if (values.username.length < 2) errors.username = { type: "minLength", message: "Username must be at least 2 characters." }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) errors.email = { type: "pattern", message: "Enter a valid email address." }
  if (values.bio.length > 40) errors.bio = { type: "maxLength", message: "Bio must be 40 characters or fewer." }
  return Object.keys(errors).length === 0 ? { values, errors: {} } : { values: {}, errors }
}

export default function Demo() {
  const [status, setStatus] = useState("Not submitted")
  const form = useForm<Values>({ defaultValues: { username: "", email: "", bio: "" }, resolver })
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <Form {...form}>
        <form
          className="space-y-6"
          onSubmit={form.handleSubmit(
            (values) => setStatus(`Saved ${values.username} <${values.email}>`),
            () => setStatus("Fix the errors")
          )}
        >
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input placeholder="shadcn" {...field} />
                </FormControl>
                <FormDescription>This is your public display name.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input placeholder="you@example.com" {...field} />
                </FormControl>
                <FormDescription>We only use it for receipts.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="bio"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Bio</FormLabel>
                <FormControl>
                  <Textarea placeholder="Tell us a little about yourself" {...field} />
                </FormControl>
                <FormDescription>Up to 40 characters.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex gap-2">
            <Button type="submit">Submit</Button>
            <Button type="button" variant="outline" onClick={() => form.reset()}>
              Reset
            </Button>
          </div>
        </form>
      </Form>
      <p className="text-sm text-muted-foreground">{status}</p>
    </div>
  )
}
