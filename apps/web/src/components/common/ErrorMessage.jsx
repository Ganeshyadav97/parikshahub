import { AlertCircle } from "lucide-react";

export default function ErrorMessage({ message, onRetry }) {
    return (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800" role="alert">
            <AlertCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="flex-1">
                <p className="font-semibold">We couldn’t load this information</p>
                <p className="mt-1 text-sm">{message}</p>
            </div>
            {onRetry && <button className="text-sm font-semibold underline" onClick={onRetry}>Try again</button>}
        </div>
    );
}
