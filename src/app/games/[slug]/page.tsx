import { DetailView } from "@/components/market/detail-view";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <DetailView slug={(await params).slug} />;
}
