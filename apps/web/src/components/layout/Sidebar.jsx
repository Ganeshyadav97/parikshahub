import { NavLink } from "react-router-dom";

export default function Sidebar({ title, items, onNavigate }) {
    return (
        <nav className="space-y-1 px-3 py-5" aria-label={`${title} navigation`}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">{title}</p>
            {items.map(({ label, to, icon: Icon }) => (
                <NavLink
                    key={to}
                    to={to}
                    onClick={onNavigate}
                    className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}
                >
                    {Icon && <Icon size={18} aria-hidden="true" />}
                    <span>{label}</span>
                </NavLink>
            ))}
        </nav>
    );
}
