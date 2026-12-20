import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ page, pages, onChange }) {
    if (pages <= 1) return null;
    return (
        <nav className="mt-4 flex items-center justify-between" aria-label="Table pagination">
            <p className="text-sm text-slate-500">Page {page} of {pages}</p>
            <div className="flex gap-2">
                <button className="btn btn-secondary !p-2" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
                <button className="btn btn-secondary !p-2" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
            </div>
        </nav>
    );
}
