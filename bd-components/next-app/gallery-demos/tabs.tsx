"use client"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function Demo() {
  return (
    <div className="flex flex-col gap-8">
      <Tabs defaultValue="account" className="w-[400px]">
        <TabsList>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="billing" disabled>Billing</TabsTrigger>
        </TabsList>
        <TabsContent value="account">Make changes to your account here.</TabsContent>
        <TabsContent value="password">Change your password here.</TabsContent>
        <TabsContent value="billing">Billing details.</TabsContent>
      </Tabs>
      <Tabs defaultValue="week">
        <TabsList className="w-full">
          <TabsTrigger value="day">Day</TabsTrigger>
          <TabsTrigger value="week">Week</TabsTrigger>
          <TabsTrigger value="month">Month</TabsTrigger>
        </TabsList>
        <TabsContent value="day" className="text-sm text-muted-foreground">Today</TabsContent>
        <TabsContent value="week" className="text-sm text-muted-foreground">This week</TabsContent>
        <TabsContent value="month" className="text-sm text-muted-foreground">This month</TabsContent>
      </Tabs>
    </div>
  )
}
