import type { Metadata } from "next";
import "../portal.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vos fichiers",
  robots: { index: false, follow: false },
};

export default function LivraisonLayout({ children }: { children: React.ReactNode }) {
  return children;
}
