import { SiteNavbar } from "@/components/SiteNavbar";
import { PublicBoard } from "@/components/PublicBoard";

export default function BoardPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <SiteNavbar />
      <PublicBoard />
    </div>
  );
}
