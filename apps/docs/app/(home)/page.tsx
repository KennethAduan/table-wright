import { Bento } from "@/components/landing/bento";
import { Features } from "@/components/landing/features";
import { Footer } from "@/components/landing/footer";
import { GridSection } from "@/components/landing/grid-section";
import { Hero } from "@/components/landing/hero";
import { InstallCta } from "@/components/landing/install-cta";
import { loadLandingSource } from "@/components/landing/landing-source";
import { Ownership } from "@/components/landing/ownership";
import { Statement } from "@/components/landing/statement";

export default async function Page() {
  const source = await loadLandingSource();
  return (
    <>
      {/* Fumadocs' HomeLayout already renders the page's <main>. */}
      <div id="main-content" tabIndex={-1} className="scroll-mt-20 outline-none">
        <Hero />
        <Statement />
        <Features />
        <GridSection />
        <Ownership />
        <Bento source={source} />
        <InstallCta />
      </div>
      <Footer />
    </>
  );
}
