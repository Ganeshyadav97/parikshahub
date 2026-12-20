import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import FormInput from "../../components/common/FormInput.jsx";
import SiteLayout from "../../components/layout/SiteLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiErrorMessage } from "../../services/apiClient.js";

export default function LoginPage() {
    const { login, isAuthenticated } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    if (isAuthenticated) return <Navigate to="/candidate/dashboard" replace />;
    const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await login({ email: form.email.trim(), password: form.password });
            navigate(location.state?.from || "/candidate/dashboard", { replace: true });
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, "Sign in failed. Check your email and password."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <SiteLayout>
            <div className="content-width grid min-h-[calc(100vh-160px)] items-center gap-10 py-10 lg:grid-cols-[1fr_.85fr]">
                <div className="mx-auto w-full max-w-md">
                    <Link className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700" to="/"><ArrowLeft size={16} /> Back to home</Link>
                    <div className="surface p-6 sm:p-8">
                        <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-700"><KeyRound size={23} /></span>
                        <p className="eyebrow mt-6">Candidate account</p>
                        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">Sign in to ParikshaHub</h1>
                        <p className="mt-2 text-sm text-slate-500">Use the email address and password associated with your account.</p>
                        <form className="mt-7 space-y-5" onSubmit={submit}>
                            <FormInput id="email" name="email" type="email" label="Email address" autoComplete="email" required value={form.email} onChange={update} />
                            <FormInput id="password" name="password" type="password" label="Password" autoComplete="current-password" required value={form.password} onChange={update} />
                            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
                            <button className="btn btn-primary w-full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</button>
                        </form>
                        <p className="mt-6 text-center text-sm text-slate-600">New to ParikshaHub? <Link className="font-semibold text-blue-700 hover:underline" to="/register">Create an account</Link></p>
                    </div>
                </div>
                <aside className="hidden rounded-2xl bg-brand-900 p-9 text-white lg:block">
                    <ShieldCheck size={30} className="text-blue-200" />
                    <h2 className="mt-6 text-2xl font-bold">Your information stays personal.</h2>
                    <p className="mt-3 text-sm leading-7 text-blue-100">Candidate access is verified by the connected authentication service. Your session is kept in memory in this browser tab and is not written to local storage.</p>
                    <ul className="mt-7 space-y-3 text-sm text-blue-100">
                        <li>• Candidate-specific information</li>
                        <li>• Secure admit-card download</li>
                        <li>• Official delivery status and notifications</li>
                    </ul>
                </aside>
            </div>
        </SiteLayout>
    );
}
