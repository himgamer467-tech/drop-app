import type { Metadata } from "next";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { features } from "@/config/features";

export const metadata: Metadata = { title: features["earn"].title };

export default function Page() {
  return <FeaturePlaceholder feature={features["earn"]} />;
}
