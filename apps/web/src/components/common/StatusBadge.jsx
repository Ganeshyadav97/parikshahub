import { formatLabel } from "../../utils/format.js";

const tones = {
    READY: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    SENT: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    PUBLISHED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    PROCESSING: "bg-blue-50 text-blue-700 ring-blue-200",
    PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
    FAILED: "bg-red-50 text-red-700 ring-red-200",
    REJECTED: "bg-red-50 text-red-700 ring-red-200",
    REVOKED: "bg-red-50 text-red-700 ring-red-200",
    UNALLOCATED: "bg-slate-100 text-slate-700 ring-slate-200"
};

export default function StatusBadge({ status }) {
    const key = String(status || "UNKNOWN").toUpperCase();
    return (
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tones[key] || "bg-slate-100 text-slate-700 ring-slate-200"}`}>
            {formatLabel(status)}
        </span>
    );
}
