import Navbar from "./Navbar.jsx";

export default function SiteLayout({ children }) {
    return (
        <div className="page-shell">
            <Navbar />
            <main>{children}</main>
            <footer className="border-t border-slate-200 bg-white py-8">
                <div className="content-width flex flex-col justify-between gap-3 text-xs text-slate-500 sm:flex-row">
                    <p>ParikshaHub · Government examination services</p>
                    <p>Use only official notifications for eligibility, dates and instructions.</p>
                </div>
            </footer>
        </div>
    );
}
