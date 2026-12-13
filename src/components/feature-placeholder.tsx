import Link from "next/link";
import { Check, Clock } from "lucide-react";
import type { Feature } from "@/config/features";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function FeaturePlaceholder({ feature }: { feature: Feature }) {
  return (
    <div className="rise space-y-4">
      <div>
        <Badge className="gap-1.5"><Clock className="size-3.5" />{feature.status}</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{feature.title}</h1>
        <p className="mt-2 text-muted">{feature.summary}</p>
      </div>
      <Card>
        <h2 className="font-extrabold">Planned</h2>
        <ul className="mt-3 space-y-3">
          {feature.planned.map((item) => (
            <li key={item} className="flex gap-3 text-sm"><Check className="size-5 shrink-0 text-brand" />{item}</li>
          ))}
        </ul>
      </Card>
      <Button asChild variant="secondary"><Link href="/">Back to Home</Link></Button>
    </div>
  );
}
