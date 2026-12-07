import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPreview } from "@/components/admin/AdminConsole";
import { IS_ADMIN_PORTAL } from "@/lib/portal";

export const metadata: Metadata = {
  title: "GAWA · Admin Interface Preview",
  robots: { index: false, follow: false },
};

// Public sample-data preview. Live administration must retain the existing auth/role checks.
export default function AdminPreviewPage() {
  if (!IS_ADMIN_PORTAL) {
    notFound();
  }
  return <AdminPreview />;
}
