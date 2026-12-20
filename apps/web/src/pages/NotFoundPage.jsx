import { Link } from "react-router-dom";
import SiteLayout from "../components/layout/SiteLayout.jsx";

export default function NotFoundPage() {
    return (
        <SiteLayout>
            <div className="content-width py-24 text-center">
                <p className="eyebrow">404 · Page not found</p>
                <h1 className="mt-3 text-3xl font-extrabold text-slate-900">This page is unavailable.</h1>
                <Link to="/" className="btn btn-primary mt-6">Return to ParikshaHub</Link>
            </div>
        </SiteLayout>
    );
}
