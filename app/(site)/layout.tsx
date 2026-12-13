import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { TourProvider } from "@/components/tour/tour";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <TourProvider>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </TourProvider>
  );
}
