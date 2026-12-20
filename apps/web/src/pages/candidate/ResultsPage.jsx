import { LockKeyhole, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import ErrorMessage from "../../components/common/ErrorMessage.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { getMyResults } from "../../services/result.api.js";
import { getApiErrorMessage } from "../../services/apiClient.js";
import { formatDate } from "../../utils/format.js";

export default function ResultsPage() {
    const [state, setState] = useState({ loading: true, results: [], error: "" });

    useEffect(() => {
        let mounted = true;
        getMyResults().then((results) => {
            if (mounted) setState({ loading: false, results, error: "" });
        }).catch((error) => {
            if (mounted) {
                setState({
                    loading: false,
                    results: [],
                    error: getApiErrorMessage(error, "Result lookup failed.")
                });
            }
        });
        return () => { mounted = false; };
    }, []);

    if (state.loading) {
        return <CandidateLayout title="Examination results"><LoadingSpinner label="Checking published results…" /></CandidateLayout>;
    }

    return (
        <CandidateLayout title="Examination results" description="Only results published and visible to your authenticated account are shown.">
            {state.error && <div className="mb-5"><ErrorMessage message={state.error} /></div>}
            <section className="surface mt-6 p-6 sm:p-8">
                {state.results.length ? (
                    <div className="space-y-5">
                        {state.results.map((result) => (
                            <article key={result.applicationId} className="rounded-xl border border-slate-200 p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="font-bold text-slate-900">Published examination result</h2>
                                        <p className="mt-1 text-xs text-slate-500">Application {result.applicationId} · Published {formatDate(result.publishedAt)}</p>
                                    </div>
                                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Rank {result.meritRank}</span>
                                </div>
                                <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <ResultValue label="Raw marks" value={result.rawMarks} />
                                    <ResultValue label="Normalized marks" value={Number(result.normalisedMarks).toFixed(2)} />
                                    <ResultValue label="Wrong answers" value={result.wrongAnswerCount} />
                                    <ResultValue label="Answer-key version" value={result.answerKeyVersion} />
                                </dl>
                                {result.revisionReason && <p className="mt-4 text-sm text-slate-600">Revision: {result.revisionReason}</p>}
                            </article>
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        title={state.error ? "Results could not be loaded" : "No published result is available"}
                        description={state.error ? "Please try again later." : "Results will appear here after the backend confirms publication for your account."}
                        icon={Trophy}
                    />
                )}
                <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500"><LockKeyhole size={14} /> Results remain hidden until verified by the backend.</div>
            </section>
        </CandidateLayout>
    );
}

function ResultValue({ label, value }) {
    return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-lg font-bold text-slate-900">{value ?? "—"}</dd></div>;
}
