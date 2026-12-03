import type { Metadata } from "next";
import { AdminPreview } from "@/components/admin/AdminConsole";

export const metadata: Metadata = {
  title: "GAWA · Admin Interface Preview",
  robots: { index: false, follow: false },
};

// Public sample-data preview. Live administration must retain the existing auth/role checks.
export default function AdminPreviewPage() {
  return <AdminPreview />;
}
