import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import "@repo/ui-base/globals.css";

export const metadata: Metadata = {
  title: "Tablewright playground",
  description: "Tablewright Data Table demo",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="antialiased">
      <body>
        <NuqsAdapter>{children}</NuqsAdapter>
      </body>
    </html>
  );
}
