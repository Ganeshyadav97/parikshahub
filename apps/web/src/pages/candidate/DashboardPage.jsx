import { Bell, CalendarDays, FileCheck2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CapabilityNotice from "../../components/common/CapabilityNotice.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import StatCard from "../../components/common/StatCard.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { getMyProfile } from "../../services/candidate.api.js";
import { listMyAdmitCards } from "../../services/admitCard.api.js";
import { getMyNotifications } from "../../services/notification.api.js";
import { formatDate, formatLabel } from "../../utils/format.js";

export default function DashboardPage() {
    const [state, setState] = useState({
        loading: true,
        profile: null,
        cards: [],
        notifications: [],
        errors: {}
    });

    useEffect(() => {
        let mounted = true;
        Promise.allSettled([getMyProfile(), listMyAdmitCards()]).then(async (results) => {
            const notificationsResult = results[0].status === "fulfilled"
                ? (await Promise.allSettled([getMyNotifications(results[0].value.id)]))[0]
                : { status: "rejected" };
            if (!mounted) return;
            const errors = {};
            if (results[0].status === "rejected") errors.profile = "Candidate profile could not be loaded.";
            if (results[1].status === "rejected") errors.cards = "Admit-card service is currently unavailable.";
            if (notificationsResult.status === "rejected") errors.notifications = "Notification history could not be loaded.";
            setState({
                loading: false,
                profile: results[0].status === "fulfilled" ? results[0].value : null,
                cards: results[1].status === "fulfilled" ? results[1].value : [],
                notifications: notificationsResult.status === "fulfilled" ? notificationsResult.value : [],
                errors
            });
        });
        return () => { mounted = false; };
    }, []);

    if (state.loading) return <CandidateLayout title="Overview"><LoadingSpinner label="Loading your portal…" /></CandidateLayout>;

    return (
        <CandidateLayout title="Candidate overview" description="Your profile and recent updates are retrieved from the connected services.">
            {state.errors.profile && <div className="mb-5"><ErrorMessage message={state.errors.profile} /></div>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Candidate" value={state.profile?.fullName || "Unavailable"} note={state.profile?.email || "Profile unavailable"} icon={UserRound} />
                <StatCard label="Admit cards" value={state.cards.length} note="Records returned by Admit Card Service" icon={FileCheck2} tone="green" />
                <StatCard label="Notifications" value={state.notifications.length} note="Latest records available" icon={Bell} tone="amber" />
                <StatCard label="Profile created" value={formatDate(state.profile?.createdAt)} note="Candidate Service record" icon={CalendarDays} tone="slate" />
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
                <section className="surface p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-bold text-slate-900">Examination status</h2>
                            <p className="mt-1 text-sm text-slate-500">Only records returned by available service APIs are shown.</p>
                        </div>
                        <Link className="text-sm font-semibold text-blue-700 hover:underline" to="/candidate/admit-card">View admit cards</Link>
                    </div>
                    <div className="mt-5 space-y-3">
                        <StatusRow label="Application status" value="Not available" note="No candidate application history endpoint is exposed." />
                        <StatusRow label="Payment & fee waiver" value="Check" note="View your candidate-scoped payment and fee-waiver history." />
                        <StatusRow label="Result" value="Check" note="Published results are shown through a candidate-authorized lookup." />
                    </div>
                </section>
                <section className="surface p-5 sm:p-6">
                    <div className="flex items-start justify-between">
                        <div><h2 className="font-bold text-slate-900">Candidate profile</h2><p className="mt-1 text-sm text-slate-500">Verified account data</p></div>
                        <span className="rounded-lg bg-blue-50 p-2 text-blue-700"><UserRound size={18} /></span>
                    </div>
                    {state.profile ? (
                        <dl className="mt-5 space-y-4">
                            <Detail label="Full name" value={state.profile.fullName} />
                            <Detail label="Email" value={state.profile.email} />
                            <Detail label="Phone" value={state.profile.phone} />
                            <Detail label="Date of birth" value={formatDate(state.profile.dateOfBirth)} />
                        </dl>
                    ) : <p className="mt-5 text-sm text-slate-500">Profile details could not be loaded.</p>}
                </section>
            </div>

            <div className="mt-6 grid gap-5 lg:grid-cols-2">
                <section className="surface p-5 sm:p-6">
                    <div className="flex items-center justify-between"><h2 className="font-bold text-slate-900">Recent notifications</h2><Link to="/candidate/notifications" className="text-sm font-semibold text-blue-700 hover:underline">View history</Link></div>
                    {state.errors.notifications ? <p className="mt-4 text-sm text-red-700">{state.errors.notifications}</p> : state.notifications.length ? (
                        <ul className="mt-4 divide-y divide-slate-100">
                            {state.notifications.slice(0, 4).map((notification) => (
                                <li key={notification.id} className="flex items-start justify-between gap-3 py-3">
                                    <div><p className="text-sm font-semibold text-slate-800">{notification.subject || formatLabel(notification.eventType)}</p><p className="mt-1 text-xs text-slate-500">{formatLabel(notification.channel)} · {formatDate(notification.createdAt)}</p></div>
                                    <StatusBadge status={notification.status} />
                                </li>
                            ))}
                        </ul>
                    ) : <div className="mt-4"><EmptyState title="No notifications yet" description="Service notifications will appear here when available." /></div>}
                </section>
                <section className="surface p-5 sm:p-6">
                    <h2 className="font-bold text-slate-900">Available services</h2>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <QuickLink to="/candidate/application" title="Application" description="Create an application using the currently available endpoint." />
                        <QuickLink to="/candidate/admit-card" title="Admit card" description="Check availability and download a generated card." />
                        <QuickLink to="/candidate/payments" title="Payments" description="Review payment capabilities and fee-waiver information." />
                        <QuickLink to="/candidate/results" title="Results" description="Check publication and secure lookup availability." />
                    </div>
                </section>
            </div>
            {state.errors.cards && <div className="mt-5"><CapabilityNotice title="Admit-card service unavailable">{state.errors.cards}</CapabilityNotice></div>}
        </CandidateLayout>
    );
}

function Detail({ label, value }) {
    return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value || "Not provided"}</dd></div>;
}

function StatusRow({ label, value, note }) {
    return <div className="flex flex-col justify-between gap-1 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center"><div><p className="text-sm font-semibold text-slate-800">{label}</p><p className="mt-0.5 text-xs text-slate-500">{note}</p></div><span className="text-sm font-semibold text-slate-500">{value}</span></div>;
}

function QuickLink({ to, title, description }) {
    return <Link to={to} className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-300 hover:bg-blue-50/50"><p className="text-sm font-bold text-slate-800">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></Link>;
}
