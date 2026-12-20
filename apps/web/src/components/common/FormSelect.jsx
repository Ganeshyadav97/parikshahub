export default function FormSelect({ id, label, error, children, className = "", ...props }) {
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
            <select id={id} className={`field ${error ? "field-error" : ""}`} aria-invalid={Boolean(error)} {...props}>
                {children}
            </select>
            {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
        </div>
    );
}
