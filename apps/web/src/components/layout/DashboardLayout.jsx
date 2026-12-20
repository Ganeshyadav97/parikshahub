import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import Sidebar from "./Sidebar.jsx";

export default function DashboardLayout({ portal = "Candidate", items, title, description, children }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const { user, logout } = useAuth();
    const { notify } = useToast();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login");
        } catch {
            notify("You have been signed out locally. The server could not revoke the refresh token.", "error");
            navigate("/login");
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 lg:flex">
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
                <Link to="/" className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-900 text-xs font-black text-white">PH</span>
                    <span className="font-extrabold text-slate-900">ParikshaHub</span>
                </Link>
                <Sidebar title={`${portal} portal`} items={items} />
                <div className="absolute bottom-4 left-0 w-64 px-4">
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-blue-100 text-sm font-bold text-blue-800">{user?.fullName?.slice(0, 1) || <ShieldCheck size={17} />}</span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">{user?.fullName || portal}</p>
                            <p className="truncate text-xs text-slate-500">{user?.email || "Secure portal"}</p>
                        </div>
                        <button className="text-slate-500 hover:text-red-700" aria-label="Sign out" onClick={handleLogout}><LogOut size={17} /></button>
                    </div>
                </div>
            </aside>
            {mobileOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <button className="absolute inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
                    <aside className="relative h-full w-[min(19rem,85vw)] bg-white shadow-2xl">
                        <div className="flex h-[68px] items-center justify-between border-b border-slate-100 px-4">
                            <Link to="/" className="font-extrabold text-slate-900">ParikshaHub</Link>
                            <button onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={21} /></button>
                        </div>
                        <Sidebar title={`${portal} portal`} items={items} onNavigate={() => setMobileOpen(false)} />
                    </aside>
                </div>
            )}
            <main className="min-w-0 flex-1">
                <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
                    <div className="flex items-center gap-3">
                        <button className="rounded-lg p-2 text-slate-700 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
                        <div>
                            <p className="hidden text-xs font-semibold uppercase tracking-wider text-slate-500 sm:block">{portal} portal</p>
                            <h1 className="text-base font-bold text-slate-900 sm:text-lg">{title}</h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="hidden max-w-[180px] truncate text-sm text-slate-600 sm:block">{user?.fullName}</span>
                        <button className="btn btn-secondary !p-2 lg:hidden" onClick={handleLogout} aria-label="Sign out"><LogOut size={17} /></button>
                    </div>
                </header>
                <div className="content-width py-6 sm:py-8">
                    {description && <p className="mb-6 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>}
                    {children}
                </div>
            </main>
        </div>
    );
}
