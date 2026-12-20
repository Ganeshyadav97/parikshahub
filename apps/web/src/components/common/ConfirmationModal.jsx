import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export default function ConfirmationModal({ open, title, description, confirmLabel = "Confirm", onConfirm, onClose, busy = false }) {
    useEffect(() => {
        if (!open) return undefined;
        const closeOnEscape = (event) => {
            if (event.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [open, busy, onClose]);

    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
            <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
                <div className="flex justify-between">
                    <span className="rounded-lg bg-amber-50 p-2 text-amber-700"><AlertTriangle size={20} /></span>
                    <button className="text-slate-400 hover:text-slate-700" onClick={onClose} disabled={busy} aria-label="Close dialog"><X size={20} /></button>
                </div>
                <h2 id="confirm-title" className="mt-4 text-lg font-bold text-slate-900">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                <div className="mt-6 flex justify-end gap-3">
                    <button className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
                    <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>{busy ? "Please wait…" : confirmLabel}</button>
                </div>
            </section>
        </div>
    );
}
