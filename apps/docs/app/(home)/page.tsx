import { Contract } from "@/components/landing/contract";
import { Footer } from "@/components/landing/footer";
import { Hero } from "@/components/landing/hero";
import { InstallCta } from "@/components/landing/install-cta";
import { Ownership } from "@/components/landing/ownership";
import { Scope } from "@/components/landing/scope";

export default function Page() {
  return (
    <>
      {/* Fumadocs' HomeLayout already renders the page's <main>. */}
      <div id="main-content" tabIndex={-1} className="scroll-mt-20 outline-none">
        <Hero />
        <Ownership />
        <Contract />
        <Scope />
        <InstallCta />
      </div>
      <Footer />
    </>
  );
}
