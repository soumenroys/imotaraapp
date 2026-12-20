import type { Metadata } from "next";

// #290: a utility page reached from a TV's QR code — not for search results.
export const metadata: Metadata = {
    title: "Sign in on your TV · Imotara",
    robots: { index: false, follow: false },
};

export default function TvLayout({ children }: { children: React.ReactNode }) {
    return children;
}
