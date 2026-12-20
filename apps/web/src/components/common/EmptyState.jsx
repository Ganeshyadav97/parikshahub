import { Inbox } from "lucide-react";

export default function EmptyState({ title, description, icon: Icon = Inbox, action }) {
    return (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
            <Icon className="mx-auto text-slate-400" size={30} aria-hidden="true" />
            <h3 className="mt-3 font-semibold text-slate-800">{title}</h3>
            {description && <p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-slate-500">{description}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}
