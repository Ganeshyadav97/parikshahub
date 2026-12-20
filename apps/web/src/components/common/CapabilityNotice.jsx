import { Info } from "lucide-react";

export default function CapabilityNotice({ title, children, tone = "blue" }) {
    const palette = tone === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-950"
        : "border-blue-200 bg-blue-50 text-blue-950";
    return (
        <aside className={`flex items-start gap-3 rounded-xl border p-4 ${palette}`} role="note">
            <Info size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
                <p className="font-semibold">{title}</p>
                <div className="mt-1 text-sm leading-6 opacity-85">{children}</div>
            </div>
        </aside>
    );
}
