import { CreditCard, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { getMyFeeWaivers, getMyPaymentHistory } from "../../services/payment.api.js";
import { getApiErrorMessage } from "../../services/apiClient.js";
import { formatDate } from "../../utils/format.js";

export default function PaymentsPage() {
    const [page, setPage] = useState(1);
    const [state, setState] = useState({
        loading: true,
        payments: [],
        waivers: [],
        pagination: null,
        error: ""
    });

    useEffect(() => {
        let mounted = true;
        setState((current) => ({ ...current, loading: true }));
        Promise.allSettled([
            getMyPaymentHistory({ page }),
            getMyFeeWaivers()
        ]).then((results) => {
            if (!mounted) return;
            const paymentResult = results[0];
            const waiverResult = results[1];
            setState({
                loading: false,
                payments: paymentResult.status === "fulfilled"
                    ? paymentResult.value.payments
                    : [],
                waivers: waiverResult.status === "fulfilled"
                    ? waiverResult.value
                    : [],
                pagination: paymentResult.status === "fulfilled"
                    ? paymentResult.value
                    : null,
                error: [
                    paymentResult.status === "rejected"
                        ? `Payment history: ${getApiErrorMessage(paymentResult.reason)}`
                        : "",
                    waiverResult.status === "rejected"
                        ? `Fee-waiver history: ${getApiErrorMessage(waiverResult.reason)}`
                        : ""
                ].filter(Boolean).join(" ")
            });
        });
        return () => { mounted = false; };
    }, [page]);

    if (state.loading) {
        return <CandidateLayout title="Payments & fee waiver"><LoadingSpinner label="Loading your payment history…" /></CandidateLayout>;
    }

    return (
        <CandidateLayout title="Payments & fee waiver" description="Payment history and waiver status are retrieved from your authenticated account.">
            {state.error && <div className="mb-5"><ErrorMessage message={state.error} /></div>}
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
                <section className="surface p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><CreditCard size={21} /></span>
                        <div><h2 className="font-bold text-slate-900">Payment summary</h2><p className="text-xs text-slate-500">Payment Service</p></div>
                    </div>
                    <p className="mt-4 text-sm text-slate-500">The portal displays payment records but does not simulate payment or offer checkout/retry until a provider flow is available.</p>
                    {state.payments.length ? (
                        <ul className="mt-4 divide-y divide-slate-100">
                            {state.payments.map((payment) => (
                                <li key={payment.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Application {payment.applicationId}</p>
                                        <p className="mt-1 text-xs text-slate-500">{payment.amount} {payment.currency} · {formatDate(payment.createdAt)}</p>
                                    </div>
                                    <StatusBadge status={payment.status} />
                                </li>
                            ))}
                        </ul>
                    ) : !state.error.includes("Payment history:") ? (
                        <div className="mt-5"><EmptyState title="No payment records" description="No payment records are currently associated with your account." /></div>
                    ) : null}
                    {state.pagination && <Pagination
                        page={state.pagination.page}
                        pages={Math.ceil(state.pagination.total / state.pagination.limit)}
                        onChange={setPage}
                    />}
                </section>
                <section className="surface p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                        <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><ShieldAlert size={21} /></span>
                        <div><h2 className="font-bold text-slate-900">Fee waiver</h2><p className="text-xs text-slate-500">Application and review status</p></div>
                    </div>
                    {state.waivers.length ? (
                        <ul className="mt-4 divide-y divide-slate-100">
                            {state.waivers.map((waiver) => (
                                <li key={waiver.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Application {waiver.applicationId}</p>
                                        <p className="mt-1 text-xs text-slate-500">Submitted {formatDate(waiver.createdAt)}</p>
                                    </div>
                                    <StatusBadge status={waiver.status} />
                                </li>
                            ))}
                        </ul>
                    ) : !state.error.includes("Fee-waiver history:") ? (
                        <div className="mt-5"><EmptyState title="No fee-waiver requests" description="No fee-waiver requests are currently associated with your account." /></div>
                    ) : null}
                </section>
            </div>
        </CandidateLayout>
    );
}
