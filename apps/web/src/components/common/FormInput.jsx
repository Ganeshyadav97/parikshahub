export default function FormInput({
    id,
    label,
    error,
    hint,
    className = "",
    ...props
}) {
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">
                {label}
            </label>
            <input id={id} className={`field ${error ? "field-error" : ""}`} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} {...props} />
            {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{error}</p>}
            {!error && hint && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
    );
}
