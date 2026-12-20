import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const dismiss = useCallback((id) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);
    const notify = useCallback((message, type = "success") => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts((current) => [...current, { id, message, type }]);
        window.setTimeout(() => dismiss(id), 4500);
    }, [dismiss]);
    const value = useMemo(() => ({ notify }), [notify]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div className="fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
                {toasts.map((toast) => {
                    const Icon = toast.type === "error" ? XCircle : CheckCircle2;
                    return (
                        <div
                            key={toast.id}
                            role={toast.type === "error" ? "alert" : "status"}
                            className={`flex items-start gap-3 rounded-xl border bg-white p-4 shadow-xl ${toast.type === "error" ? "border-red-200 text-red-800" : "border-emerald-200 text-emerald-800"}`}
                        >
                            <Icon size={20} aria-hidden="true" />
                            <p className="flex-1 text-sm font-medium">{toast.message}</p>
                            <button onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">
                                <X size={16} />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) throw new Error("useToast must be used within ToastProvider");
    return context;
};
