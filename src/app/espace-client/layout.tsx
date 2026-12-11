import type { Metadata } from "next";
import "../portal.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Espace client",
  robots: { index: false, follow: false },
};

export default function EspaceClientLayout({ children }: { children: React.ReactNode }) {
  return children;
}
