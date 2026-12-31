import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MerchOrder } from "@/components/MerchOrder";
import { siteCopy } from "@/content/content";
import { getCatalogue, readFreshCatalogue } from "@/lib/merchData";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

async function findProduct(params: Props["params"]) {
  const { slug } = await params;
  return (await getCatalogue())?.find(product => product.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await findProduct(params);
  return { title: product ? `${product.name} | ${siteCopy.navigation.merch}` : siteCopy.navigation.merch };
}

/** Only a product on sale has a page. */
export default async function ProductPage({ params }: Props) {
  let product = await findProduct(params);
  if (product?.status !== "open") {
    // The kept copy can be older than a product that has just gone on sale, so nobody is sent away on its word alone.
    const { slug } = await params;
    const fresh = await readFreshCatalogue(8_000);
    if (fresh) product = fresh.find(item => item.slug === slug);
  }
  // The cards say why.
  if (product?.status !== "open") redirect("/merch");
  return <MerchOrder initial={product} />;
}
