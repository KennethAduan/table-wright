import type { Metadata } from "next";
import { RootProvider } from "fumadocs-ui/provider/next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import SearchDialog from "@/components/search";
import "./global.css";

export const metadata: Metadata = {
  title: { default: "Tablewright", template: "%s | Tablewright" },
  description:
    "Data tables you own: a framework-agnostic core and hand-written UI for Base UI, Radix and React Aria.",
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="font-sans antialiased"
      suppressHydrationWarning
    >
      <body className="flex min-h-screen flex-col">
        <RootProvider search={{ SearchDialog }} theme={{ defaultTheme: "dark" }}>
          <NuqsAdapter>{children}</NuqsAdapter>
        </RootProvider>
      </body>
    </html>
  );
}
