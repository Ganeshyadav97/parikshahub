import { Download, QrCode, RotateCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import CapabilityNotice from "../../components/common/CapabilityNotice.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import FormInput from "../../components/common/FormInput.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { downloadMyAdmitCard, listMyAdmitCards, verifyAdmitCardQr } from "../../services/admitCard.api.js";
import { getApiErrorMessage } from "../../services/apiClient.js";
import { formatDate } from "../../utils/format.js";

export default function AdmitCardPage() {
    const [cards, setCards] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [downloadId, setDownloadId] = useState("");
    const [qrToken, setQrToken] = useState("");
    const [qrState, setQrState] = useState({ loading: false, result: null, error: "" });
    const { notify } = useToast();

    const loadCards = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setCards(await listMyAdmitCards());
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, "Admit-card records could not be loaded."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadCards(); }, [loadCards]);

    const download = async (card) => {
        setDownloadId(card.applicationId);
        try {
            const blob = await downloadMyAdmitCard(card.applicationId);
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = `${(card.applicationNumber || "admit-card").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);
            notify("Admit card downloaded.");
        } catch (requestError) {
            notify(getApiErrorMessage(requestError, "Admit card download failed."), "error");
        } finally {
            setDownloadId("");
        }
    };

    const verify = async (event) => {
        event.preventDefault();
        setQrState({ loading: true, result: null, error: "" });
        try {
            const result = await verifyAdmitCardQr(qrToken.trim());
            setQrState({ loading: false, result, error: "" });
        } catch (requestError) {
            setQrState({ loading: false, result: null, error: getApiErrorMessage(requestError, "QR verification failed.") });
        }
    };

    return (
        <CandidateLayout title="Admit card" description="Cards and download links are retrieved from the Admit Card Service and are scoped to your candidate account.">
            {error && <div className="mb-5"><ErrorMessage message={error} onRetry={loadCards} /></div>}
            <section className="surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h2 className="font-bold text-slate-900">Your admit cards</h2><p className="mt-1 text-sm text-slate-500">Revoked cards cannot be downloaded.</p></div>
                    <button className="btn btn-secondary" onClick={loadCards} disabled={loading}><RotateCw size={16} /> Refresh</button>
                </div>
                {loading ? <LoadingSpinner label="Checking admit-card availability…" /> : cards.length ? (
                    <div className="mt-5 grid gap-4 xl:grid-cols-2">
                        {cards.map((card) => (
                            <article key={card.id} className="rounded-xl border border-slate-200 p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.applicationNumber}</p><h3 className="mt-1 font-bold text-slate-900">Examination admit card</h3></div>
                                    <StatusBadge status={card.status} />
                                </div>
                                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                                    <CardDetail label="Exam date" value={formatDate(card.examDate)} />
                                    <CardDetail label="Shift" value={card.shiftCode} />
                                    <CardDetail label="Centre" value={card.centreName} />
                                    <CardDetail label="Seat" value={card.seatNumber} />
                                    {card.revokedAt && <CardDetail label="Revoked on" value={formatDate(card.revokedAt)} />}
                                </dl>
                                {card.status === "READY" && (
                                    <button className="btn btn-primary mt-5 w-full sm:w-auto" disabled={downloadId === card.applicationId} onClick={() => download(card)}>
                                        <Download size={17} /> {downloadId === card.applicationId ? "Preparing download…" : "Download PDF"}
                                    </button>
                                )}
                                {card.status === "REVOKED" && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">This card has been revoked and is not valid for examination entry.</p>}
                            </article>
                        ))}
                    </div>
                ) : !error ? <div className="mt-5"><EmptyState title="No admit card is available" description="Cards appear after allocation and generation are confirmed by the Admit Card Service." icon={ShieldCheck} /></div> : null}
            </section>

            <section className="surface mt-6 p-5 sm:p-6">
                <div className="flex items-start gap-3">
                    <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><QrCode size={21} /></span>
                    <div><h2 className="font-bold text-slate-900">Verify a QR token</h2><p className="mt-1 text-sm text-slate-500">Paste the verification token from a QR verification link.</p></div>
                </div>
                <CapabilityNotice title="Token verification only">
                    Camera-based QR scanning is not provided. Verification uses the existing public verification endpoint and returns only whether the card is valid.
                </CapabilityNotice>
                <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={verify}>
                    <FormInput id="qrToken" label="Verification token" value={qrToken} onChange={(event) => setQrToken(event.target.value)} minLength={20} maxLength={200} required className="flex-1" />
                    <button className="btn btn-secondary sm:self-end" type="submit" disabled={qrState.loading}>{qrState.loading ? "Checking…" : "Verify token"}</button>
                </form>
                {qrState.error && <p className="mt-3 text-sm text-red-700" role="alert">{qrState.error}</p>}
                {qrState.result && <p className={`mt-4 rounded-lg px-4 py-3 text-sm font-semibold ${qrState.result.valid ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`} role="status">{qrState.result.valid ? "Verification passed: this card is valid." : "Verification failed: this card is not valid or has been revoked."}</p>}
            </section>
        </CandidateLayout>
    );
}

function CardDetail({ label, value }) {
    return <div><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 font-semibold text-slate-800">{value || "—"}</dd></div>;
}
