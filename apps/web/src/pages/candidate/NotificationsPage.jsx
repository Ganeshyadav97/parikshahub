import { Bell, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import DataTable from "../../components/common/DataTable.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getMyNotifications } from "../../services/notification.api.js";
import { getApiErrorMessage } from "../../services/apiClient.js";
import { formatDate, formatLabel } from "../../utils/format.js";

const pageSize = 10;

export default function NotificationsPage() {
    const { user } = useAuth();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setRows(await getMyNotifications(user.id));
            setPage(1);
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, "Notification history could not be loaded."));
        } finally {
            setLoading(false);
        }
    }, [user.id]);

    useEffect(() => { void load(); }, [load]);
    const columns = [
        { key: "createdAt", label: "Date", render: (row) => formatDate(row.createdAt) },
        { key: "eventType", label: "Notification", render: (row) => row.subject || formatLabel(row.eventType) },
        { key: "channel", label: "Channel", render: (row) => formatLabel(row.channel) },
        { key: "status", label: "Delivery", render: (row) => <StatusBadge status={row.status} /> },
        { key: "attemptCount", label: "Attempts" },
        { key: "message", label: "Message", render: (row) => <span className="block max-w-sm whitespace-normal text-xs leading-5 text-slate-600">{row.message}</span> }
    ];
    const pages = Math.ceil(rows.length / pageSize);
    const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize);

    return (
        <CandidateLayout title="Notifications" description="The Notification Service provides your latest delivery history. Read/unread state is not supported by the current API.">
            <section className="surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><Bell size={20} /></span><div><h2 className="font-bold text-slate-900">Delivery history</h2><p className="text-xs text-slate-500">Latest {Math.min(rows.length, 100)} records</p></div></div>
                    <button className="btn btn-secondary" onClick={load} disabled={loading}><RotateCw size={16} /> Refresh</button>
                </div>
                {loading ? <LoadingSpinner label="Loading notifications…" /> : error ? <div className="mt-5"><ErrorMessage message={error} onRetry={load} /></div> : rows.length ? (
                    <>
                        <div className="mt-5"><DataTable columns={columns} rows={visibleRows} emptyTitle="No notifications" /></div>
                        <Pagination page={page} pages={pages} onChange={setPage} />
                    </>
                ) : <div className="mt-5"><EmptyState title="No notifications yet" description="Delivery records from supported events will appear here." icon={Bell} /></div>}
            </section>
        </CandidateLayout>
    );
}
