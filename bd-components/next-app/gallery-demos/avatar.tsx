"use client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

// A data URL that decodes to an image, and one that does not: no network.
const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%235e6ad2'/%3E%3C/svg%3E"
const broken = "data:text/plain,not-an-image"

export default function Demo() {
  return (
    <div className="flex items-center gap-4">
      <Avatar>
        <AvatarImage src={picture} alt="Ada Lovelace" />
        <AvatarFallback>AL</AvatarFallback>
      </Avatar>
      <Avatar>
        <AvatarImage src={broken} alt="Grace Hopper" />
        <AvatarFallback>GH</AvatarFallback>
      </Avatar>
      <Avatar className="h-12 w-12">
        <AvatarFallback className="text-base">BE</AvatarFallback>
      </Avatar>
    </div>
  )
}
