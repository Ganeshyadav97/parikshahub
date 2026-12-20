import { ArrowRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const { user } = useAuth();
    return (
        <header className="relative z-30 border-b border-slate-200 bg-white">
            <div className="content-width flex min-h-[76px] items-center justify-between gap-5">
                <Link to="/" className="flex items-center gap-3" aria-label="ParikshaHub home">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-900 text-sm font-black text-white">PH</span>
                    <span>
                        <span className="block text-lg font-extrabold tracking-tight text-slate-900">ParikshaHub</span>
                        <span className="hidden text-[10px] font-semibold uppercase tracking-[.15em] text-slate-500 sm:block">Examination Services</span>
                    </span>
                </Link>
                <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
                    <a href="/#process" className="text-sm font-medium text-slate-600 hover:text-blue-700">How it works</a>
                    <a href="/#notices" className="text-sm font-medium text-slate-600 hover:text-blue-700">Notices</a>
                    <Link to="/admin/login" className="text-sm font-medium text-slate-600 hover:text-blue-700">Administration</Link>
                    {user ? (
                        <Link className="btn btn-primary" to="/candidate/dashboard">Candidate dashboard <ArrowRight size={16} /></Link>
                    ) : (
                        <div className="flex items-center gap-3">
                            <Link to="/login" className="text-sm font-semibold text-slate-700">Sign in</Link>
                            <Link to="/register" className="btn btn-primary">Register</Link>
                        </div>
                    )}
                </nav>
                <button className="rounded-lg p-2 text-slate-700 md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
                    {open ? <X size={22} /> : <Menu size={22} />}
                </button>
            </div>
            {open && (
                <nav className="absolute left-0 right-0 top-full flex flex-col gap-1 border-b border-slate-200 bg-white p-4 shadow-lg md:hidden" aria-label="Mobile navigation">
                    <a onClick={() => setOpen(false)} className="rounded-lg p-3 text-sm text-slate-700" href="/#process">How it works</a>
                    <a onClick={() => setOpen(false)} className="rounded-lg p-3 text-sm text-slate-700" href="/#notices">Notices</a>
                    <Link onClick={() => setOpen(false)} className="rounded-lg p-3 text-sm text-slate-700" to="/admin/login">Administration</Link>
                    {user ? (
                        <Link onClick={() => setOpen(false)} className="btn btn-primary mt-2" to="/candidate/dashboard">Candidate dashboard</Link>
                    ) : (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                            <Link onClick={() => setOpen(false)} className="btn btn-secondary" to="/login">Sign in</Link>
                            <Link onClick={() => setOpen(false)} className="btn btn-primary" to="/register">Register</Link>
                        </div>
                    )}
                </nav>
            )}
        </header>
    );
}
