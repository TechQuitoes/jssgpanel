import { useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SubscribeAdvertisementFlow } from "./SubscribeAdvertisementFlow"

export default function CreateAdvertisementPage() {
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => navigate("/admin/advertisements")}
          aria-label="Back to advertisements"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Subscribe Advertisement
          </h1>
          <p className="text-xs text-muted-foreground">
            Choose a subscription plan, add details, and complete payment.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <SubscribeAdvertisementFlow
            active
            onSuccess={() => navigate("/admin/advertisements")}
          />
        </CardContent>
      </Card>
    </div>
  )
}
