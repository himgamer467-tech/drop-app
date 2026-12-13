import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="space-y-4 py-16 text-center">
      <h1 className="text-2xl font-extrabold">Page not found</h1>
      <Button asChild><Link href="/">Back to Home</Link></Button>
    </div>
  );
}
