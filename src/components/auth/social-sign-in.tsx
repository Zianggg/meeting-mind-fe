"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { GoogleIcon, MicrosoftIcon } from "@/components/brand/provider-icons"
import { Button } from "@/components/ui/button"

const providers = [
  { name: "Google", icon: GoogleIcon },
  { name: "Microsoft 365", icon: MicrosoftIcon },
]

export function SocialSignIn() {
  const router = useRouter()

  return (
    <div className="grid grid-cols-2 gap-3">
      {providers.map((provider) => (
        <Button
          key={provider.name}
          type="button"
          variant="outline"
          size="xl"
          className="h-11 rounded-xl bg-card text-[15px]"
          onClick={() => {
            toast.success(`Đã xác thực qua ${provider.name}`, {
              description: "Bản mockup chuyển thẳng vào workspace.",
            })
            router.push("/dashboard")
          }}
        >
          <provider.icon className="size-4.5" />
          {provider.name}
        </Button>
      ))}
    </div>
  )
}
