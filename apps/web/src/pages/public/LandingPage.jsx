import { ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, FileText, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import SiteLayout from "../../components/layout/SiteLayout.jsx";

const steps = [
    ["01", "Create your account", "Register with your verified contact details and sign in securely."],
    ["02", "Complete your application", "Enter the examination and preference details from the official notice."],
    ["03", "Track official updates", "Check confirmed allocation, admit-card and notification information in your portal."]
];

export default function LandingPage() {
    return (
        <SiteLayout>
            <section className="relative overflow-hidden bg-brand-900 text-white">
                <div className="absolute inset-0 opacity-20" aria-hidden="true">
                    <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full border-[48px] border-blue-300" />
                    <div className="absolute -bottom-44 left-[30%] h-96 w-96 rounded-full border-[32px] border-blue-300" />
                </div>
                <div className="content-width relative grid min-h-[510px] items-center gap-12 py-16 lg:grid-cols-[1.2fr_.8fr] lg:py-24">
                    <div className="max-w-2xl">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-300/30 bg-blue-100/10 px-3 py-1.5 text-xs font-semibold text-blue-100">
                            <ShieldCheck size={15} /> Secure examination services
                        </div>
                        <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                            Your examination journey, <span className="text-blue-200">clearly managed.</span>
                        </h1>
                        <p className="mt-6 max-w-xl text-base leading-7 text-blue-100 sm:text-lg">
                            A single portal for candidate registration, application updates, admit cards and official notifications.
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link to="/register" className="btn bg-white text-brand-900 hover:bg-blue-50">Create candidate account <ArrowRight size={17} /></Link>
                            <Link to="/login" className="btn border border-blue-200/50 bg-blue-900/40 text-white hover:bg-blue-800">Candidate sign in</Link>
                        </div>
                        <p className="mt-5 text-xs text-blue-200">Use the latest official examination notice for all eligibility and date information.</p>
                    </div>
                    <div className="mx-auto w-full max-w-sm">
                        <div className="rounded-2xl border border-white/15 bg-white p-6 text-slate-900 shadow-2xl">
                            <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><BadgeCheck size={23} /></span>
                                <div><p className="font-bold">Candidate services</p><p className="text-xs text-slate-500">A secure, personal account</p></div>
                            </div>
                            <ul className="space-y-4 py-5 text-sm text-slate-700">
                                <li className="flex gap-3"><CheckCircle2 size={18} className="shrink-0 text-emerald-600" />Application and preference details</li>
                                <li className="flex gap-3"><CheckCircle2 size={18} className="shrink-0 text-emerald-600" />Admit-card availability and download</li>
                                <li className="flex gap-3"><CheckCircle2 size={18} className="shrink-0 text-emerald-600" />Secure examination notifications</li>
                                <li className="flex gap-3"><LockKeyhole size={18} className="shrink-0 text-blue-700" />Access limited to your account</li>
                            </ul>
                            <Link to="/register" className="flex items-center justify-between rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800 hover:bg-blue-100">
                                Start registration <ArrowRight size={17} />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            <section id="process" className="content-width py-16 sm:py-20">
                <p className="eyebrow">Candidate guide</p>
                <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <h2 className="section-title max-w-xl text-3xl">A straightforward path from registration to examination day.</h2>
                    <p className="max-w-md text-sm leading-6 text-slate-500">Your dashboard displays information confirmed by the connected examination services.</p>
                </div>
                <div className="mt-8 grid gap-4 md:grid-cols-3">
                    {steps.map(([number, title, copy]) => (
                        <article key={number} className="surface p-6">
                            <span className="text-xs font-extrabold tracking-widest text-blue-700">{number}</span>
                            <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
                            <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
                        </article>
                    ))}
                </div>
            </section>

            <section id="notices" className="border-y border-slate-200 bg-white py-14">
                <div className="content-width grid gap-8 md:grid-cols-[.8fr_1.2fr] md:items-center">
                    <div>
                        <div className="mb-3 inline-flex rounded-xl bg-blue-50 p-3 text-blue-700"><CalendarDays size={23} /></div>
                        <h2 className="section-title">Notices and important dates</h2>
                        <p className="mt-3 text-sm leading-6 text-slate-600">No public notice or examination schedule endpoint is currently connected to this portal.</p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-5">
                        <div className="flex gap-3">
                            <FileText size={20} className="mt-0.5 shrink-0 text-blue-700" />
                            <div>
                                <p className="font-semibold text-blue-950">Please use the official examination notification</p>
                                <p className="mt-1 text-sm leading-6 text-blue-900/80">Application dates, eligibility criteria, fee amounts and examination instructions are not inferred or generated here. Refer to the notice published by the recruiting authority before applying.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="content-width py-14">
                <div className="surface flex flex-col items-start justify-between gap-5 p-7 sm:flex-row sm:items-center sm:p-9">
                    <div>
                        <p className="eyebrow">Candidate portal</p>
                        <h2 className="mt-2 text-2xl font-bold text-slate-900">Already registered?</h2>
                        <p className="mt-2 text-sm text-slate-600">Sign in to review available candidate services.</p>
                    </div>
                    <Link to="/login" className="btn btn-primary">Sign in securely <ArrowRight size={17} /></Link>
                </div>
            </section>
        </SiteLayout>
    );
}
