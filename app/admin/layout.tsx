import type { Metadata } from "next";
import NavBar from "../components/Navbar";

export const metadata: Metadata = {
  title: "Admin · Three Strands",
  robots: { index: false, follow: false },
};

// No auth check here: layouts don't re-run on navigation. Each page calls requireAdmin().
export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="mx-10 flex min-h-screen flex-col">
      <NavBar />
      {children}
    </div>
  );
}
