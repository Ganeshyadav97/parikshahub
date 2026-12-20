import { Upload } from "lucide-react";

export default function FileUpload({ id, label, accept, onChange, hint }) {
    return (
        <div>
            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
            <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 hover:border-blue-400 hover:bg-blue-50">
                <Upload size={19} className="text-blue-700" aria-hidden="true" />
                <span className="text-sm text-slate-600">Choose a file</span>
            </label>
            <input id={id} type="file" accept={accept} className="sr-only" onChange={onChange} />
            {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
    );
}
