import { LockKeyhole } from "lucide-react";
import CapabilityNotice from "../../components/common/CapabilityNotice.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import AdminLayout from "../../components/layout/AdminLayout.jsx";

export default function AdminCapabilityPage({ title, summary, requirement }) {
    return (
        <AdminLayout title={title} description={summary}>
            <CapabilityNotice title="This workflow is not fully available" tone="amber">
                This signed-in admin session can authorize supported service operations. This particular workflow remains unavailable until its required browser-safe listing or management endpoints are implemented.
            </CapabilityNotice>
            <section className="surface mt-6 p-5 sm:p-7">
                <EmptyState
                    title="This workflow is not available in the browser"
                    description={requirement}
                    icon={LockKeyhole}
                />
            </section>
        </AdminLayout>
    );
}
