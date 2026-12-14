import type { Metadata } from "next";
import { getCategories, searchVendors } from "@/lib/data/public";
import { ExploreView } from "@/components/marketing/explore-view";
import { pageMeta } from "@/lib/seo";
import { isFilteredView } from "@/lib/explore";

const BASE_META: Metadata = pageMeta({
  title: "Explore Local Services in Hyderabad",
  description: "Browse trusted local providers in Hyderabad: home bakers, tiffin services, home tutors, beauticians, cleaning, repairs, travel planners and more. Filter by area and send one enquiry.",
  path: "/services",
  keywords: ["local services in Hyderabad", "services near me", "home services Hyderabad", "local providers Hyderabad"],
});

type SP = Promise<{ q?: string; category?: string; locality?: string; sort?: string; verified?: string; page?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  return isFilteredView(sp) ? { ...BASE_META, robots: { index: false, follow: true } } : BASE_META;
}

export default async function ServicesPage({ searchParams }: { searchParams: SP }) {
  const { q, locality, sort, verified, page } = await searchParams; // ?category= is redirected by proxy.ts
  const sp = { q, locality, sort, verified, page };
  const [categories, vendors] = await Promise.all([getCategories(), searchVendors(sp)]);
  return (
    <ExploreView categories={categories} vendors={vendors} sp={sp} active={null}
      heading="Explore local services in Hyderabad"
      intro="Independent providers across Hyderabad, with every enquiry coordinated by Tarkkash."
      crumbs={[{ href: "/", label: "Home" }, { label: "Explore services" }]} />
  );
}
