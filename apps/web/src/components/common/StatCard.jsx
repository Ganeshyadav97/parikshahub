export default function StatCard({ label, value, note, icon: Icon, tone = "blue" }) {
    const tones = {
        blue: "bg-blue-50 text-blue-700",
        green: "bg-emerald-50 text-emerald-700",
        amber: "bg-amber-50 text-amber-700",
        slate: "bg-slate-100 text-slate-600"
    };
    return (
        <article className="surface p-5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-medium text-slate-500">{label}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{value ?? "—"}</p>
                    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
                </div>
                {Icon && <span className={`rounded-xl p-2.5 ${tones[tone] || tones.blue}`}><Icon size={19} aria-hidden="true" /></span>}
            </div>
        </article>
    );
}
