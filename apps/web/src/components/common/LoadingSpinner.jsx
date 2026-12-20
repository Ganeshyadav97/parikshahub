export default function LoadingSpinner({ label = "Loading", className = "" }) {
    return (
        <div className={`flex items-center justify-center gap-3 py-10 text-sm text-slate-600 ${className}`} role="status">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" aria-hidden="true" />
            <span>{label}</span>
        </div>
    );
}
