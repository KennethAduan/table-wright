import { Em } from "./section";
import { Reveal } from "./motion";

/** One large sentence after the hero: the two problems from PRODUCT.md, and what Tablewright is instead. No numbers. */
export function Statement() {
  return (
    <section aria-label="What Tablewright solves" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal
        as="p"
        className="mx-auto max-w-4xl text-center text-2xl leading-tight font-semibold text-balance text-muted-foreground sm:text-4xl lg:text-5xl"
      >
        A generated table can be div markup with no keyboard support. A packaged table's code is not yours to change.{" "}
        <Em>Tablewright is a native table you copy in and own.</Em>
      </Reveal>
    </section>
  );
}
