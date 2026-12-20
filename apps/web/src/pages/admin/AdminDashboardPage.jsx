import { Activity, ClipboardList, CreditCard, FileCheck2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import CapabilityNotice from "../../components/common/CapabilityNotice.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import StatCard from "../../components/common/StatCard.jsx";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { getServiceHealth } from "../../services/admin.api.js";

export default function AdminDashboardPage() {
    const [health, setHealth] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        getServiceHealth().then((items) => {
            if (mounted) setHealth(items);
        }).finally(() => {
            if (mounted) setLoading(false);
        });
        return () => { mounted = false; };
    }, []);

    return (
        <AdminLayout title="Administration overview" description="This area requires a server-issued admin role before administrative data or operations can be enabled.">
            <CapabilityNotice title="Aggregate statistics are not exposed by the backend" tone="amber">
                Candidate, application, payment, waiver, allocation, admit-card, evaluation and result totals are not inferred. Connect an authenticated admin API that returns these metrics before showing them here.
            </CapabilityNotice>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard label="Registered candidates" value="Not exposed" note="No dashboard aggregate endpoint" icon={Users} />
                <StatCard label="Applications" value="Not exposed" note="No candidate/application listing" icon={ClipboardList} tone="slate" />
                <StatCard label="Successful payments" value="Not exposed" note="No payment reporting endpoint" icon={CreditCard} tone="green" />
                <StatCard label="Allocated candidates" value="Not exposed" note="No allocation listing endpoint" icon={Activity} tone="amber" />
                <StatCard label="Generated admit cards" value="Not exposed" note="No aggregate report endpoint" icon={FileCheck2} />
                <StatCard label="Published results" value="Not exposed" note="No admin reporting endpoint" icon={Activity} tone="slate" />
            </div>
            <section className="surface mt-6 p-5 sm:p-6">
                <h2 className="font-bold text-slate-900">Service health</h2>
                <p className="mt-1 text-sm text-slate-500">Health endpoints are public and do not report candidate information.</p>
                {loading ? <LoadingSpinner label="Checking configured services…" /> : (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {health.map((service) => (
                            <li key={service.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
                                <span className="font-medium capitalize text-slate-700">{service.name.replace(/([A-Z])/g, " $1")}</span>
                                <span className={`text-xs font-semibold ${service.status === "Running" || service.status === "Available" ? "text-emerald-700" : "text-slate-500"}`}>{service.status}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </AdminLayout>
    );
}
