import { ArrowLeft, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FormInput from "../../components/common/FormInput.jsx";
import SiteLayout from "../../components/layout/SiteLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { getApiErrorMessage } from "../../services/apiClient.js";

const initialForm = { fullName: "", email: "", phone: "", dateOfBirth: "", password: "", confirmPassword: "" };

export default function RegisterPage() {
    const [form, setForm] = useState(initialForm);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [requestError, setRequestError] = useState("");
    const { register } = useAuth();
    const { notify } = useToast();
    const navigate = useNavigate();

    const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    const validate = () => {
        const next = {};
        if (form.fullName.trim().length < 3 || form.fullName.trim().length > 100) next.fullName = "Enter a name between 3 and 100 characters.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
        if (!/^[0-9]{10}$/.test(form.phone)) next.phone = "Enter a 10-digit phone number.";
        if (!form.dateOfBirth) next.dateOfBirth = "Date of birth is required.";
        if (form.password.length < 8 || form.password.length > 72) next.password = "Password must be 8–72 characters.";
        if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match.";
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const submit = async (event) => {
        event.preventDefault();
        setRequestError("");
        if (!validate()) return;
        setBusy(true);
        try {
            await register({
                fullName: form.fullName.trim(),
                email: form.email.trim().toLowerCase(),
                phone: form.phone,
                dateOfBirth: new Date(`${form.dateOfBirth}T00:00:00.000Z`).toISOString(),
                password: form.password
            });
            notify("Account registered. Sign in to continue.");
            navigate("/login", { replace: true });
        } catch (error) {
            setRequestError(getApiErrorMessage(error, "Registration could not be completed."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <SiteLayout>
            <div className="content-width py-10 sm:py-14">
                <div className="mx-auto max-w-2xl">
                    <Link className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700" to="/"><ArrowLeft size={16} /> Back to home</Link>
                    <div className="surface p-6 sm:p-9">
                        <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-700"><UserRoundPlus size={23} /></span>
                        <p className="eyebrow mt-5">Candidate registration</p>
                        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">Create your account</h1>
                        <p className="mt-2 text-sm leading-6 text-slate-500">Use accurate contact and identity information. Fields are validated against the registration service contract.</p>
                        <form className="mt-7 grid gap-5 sm:grid-cols-2" onSubmit={submit} noValidate>
                            <FormInput id="fullName" name="fullName" label="Full name" autoComplete="name" required maxLength={100} value={form.fullName} onChange={update} error={errors.fullName} className="sm:col-span-2" />
                            <FormInput id="email" name="email" type="email" label="Email address" autoComplete="email" required value={form.email} onChange={update} error={errors.email} />
                            <FormInput id="phone" name="phone" type="tel" inputMode="numeric" label="Phone number" autoComplete="tel-national" maxLength={10} required value={form.phone} onChange={update} error={errors.phone} hint="Use the 10-digit number registered to you." />
                            <FormInput id="dateOfBirth" name="dateOfBirth" type="date" label="Date of birth" autoComplete="bday" required value={form.dateOfBirth} onChange={update} error={errors.dateOfBirth} />
                            <div aria-hidden="true" className="hidden sm:block" />
                            <FormInput id="password" name="password" type="password" label="Password" autoComplete="new-password" minLength={8} maxLength={72} required value={form.password} onChange={update} error={errors.password} />
                            <FormInput id="confirmPassword" name="confirmPassword" type="password" label="Confirm password" autoComplete="new-password" required value={form.confirmPassword} onChange={update} error={errors.confirmPassword} />
                            {requestError && <div className="sm:col-span-2" role="alert"><div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{requestError}</div></div>}
                            <div className="sm:col-span-2">
                                <button className="btn btn-primary w-full" disabled={busy} type="submit">{busy ? "Creating account…" : "Create account"}</button>
                                <p className="mt-4 text-center text-sm text-slate-600">Already registered? <Link className="font-semibold text-blue-700 hover:underline" to="/login">Sign in</Link></p>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </SiteLayout>
    );
}
