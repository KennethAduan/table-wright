import { HomeLayout } from "fumadocs-ui/layouts/home";
import Link from "next/link";
import { baseOptions } from "@/lib/layout.shared";

export default function Layout({ children }: LayoutProps<"/">) {
  const options = baseOptions();
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <HomeLayout
        {...options}
        // Fumadocs hides the nav links under 640px and keeps them in the menu: keep Docs one tap away on a phone.
        nav={{
          ...options.nav,
          children: (
            <Link
              href="/docs"
              className="ms-4 inline-flex min-h-11 items-center px-2 text-sm font-medium sm:hidden"
            >
              Docs
            </Link>
          ),
        }}
        links={[{ text: "Docs", url: "/docs", active: "nested-url" }]}
      >
        {children}
      </HomeLayout>
    </>
  );
}
