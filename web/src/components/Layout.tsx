import { Users } from "lucide-react";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[100dvh] flex-col bg-[#f0f2f5]">
      <header className="flex items-center gap-2 border-b border-[#e4e6eb] bg-white px-4 py-2 shadow-sm">
        <Users className="h-5 w-5 text-[#0084ff]" />
        <span className="text-lg font-bold text-[#050505]">CeylonAuto Customer Messages</span>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
