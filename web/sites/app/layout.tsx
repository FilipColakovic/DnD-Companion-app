import type { Metadata } from "next";
export const metadata: Metadata = {
    title: "DnD Companion",
    description: "Manage your characters, spells and combat resources across devices.",
    icons: { icon: "/app-icon.png" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
