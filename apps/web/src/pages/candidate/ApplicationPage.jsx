import { ClipboardCheck, FilePlus2 } from "lucide-react";
import { useState } from "react";
import CapabilityNotice from "../../components/common/CapabilityNotice.jsx";
import ConfirmationModal from "../../components/common/ConfirmationModal.jsx";
import FormInput from "../../components/common/FormInput.jsx";
import CandidateLayout from "../../components/layout/CandidateLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { createApplication } from "../../services/application.api.js";
import { getApiErrorMessage } from "../../services/apiClient.js";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function ApplicationPage() {
    const { user } = useAuth();
    const { notify } = useToast();
    const [form, setForm] = useState({
        applicationNumber: "",
        examShiftId: "",
        districts: ["", "", ""],
        needsGroundFloor: false,
        needsScribe: false
    });
    const [created, setCreated] = useState(null);
    const [error, setError] = useState("");
    const [validation, setValidation] = useState("");
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    const update = (event) => {
        const { name, value, checked, type } = event.target;
        setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    };
    const updateDistrict = (index, value) => {
        setForm((current) => ({
            ...current,
            districts: current.districts.map((district, position) => position === index ? value.trim().toUpperCase() : district)
        }));
    };
    const review = (event) => {
        event.preventDefault();
        const districts = form.districts.map((district) => district.trim());
        if (form.applicationNumber.trim().length < 5) return setValidation("Application number must contain at least 5 characters.");
        if (!uuidPattern.test(form.examShiftId)) return setValidation("Enter a valid exam shift ID (UUID) from the official application instructions.");
        if (districts.some((district) => district.length < 2)) return setValidation("Enter all three district codes.");
        if (new Set(districts.map((district) => district.toLowerCase())).size !== 3) return setValidation("District preferences must be unique.");
        setValidation("");
        setConfirming(true);
    };
    const submit = async () => {
        setBusy(true);
        setError("");
        try {
            const application = await createApplication({
                candidateId: user.id,
                applicationNumber: form.applicationNumber.trim(),
                examShiftId: form.examShiftId.trim(),
                needsGroundFloor: form.needsGroundFloor,
                needsScribe: form.needsScribe,
                preferences: form.districts.map((districtCode, index) => ({
                    districtCode: districtCode.trim(),
                    preferenceRank: index + 1
                }))
            });
            setCreated(application);
            setConfirming(false);
            notify("Application created by the allocation service.");
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, "Application could not be submitted."));
            setConfirming(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <CandidateLayout title="Application" description="Review the available application fields before creating an application record.">
            <CapabilityNotice title="Some reference data must come from the official notice" tone="amber">
                The backend has no candidate-facing exam shift or district lookup. Enter only the shift ID and district codes stated in your official instructions. This endpoint also does not verify candidate JWT ownership server-side; the portal sends your signed-in candidate ID, but backend ownership enforcement is required for full security.
            </CapabilityNotice>
            {created ? (
                <section className="surface mt-6 p-6">
                    <div className="flex items-start gap-3">
                        <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><ClipboardCheck size={22} /></span>
                        <div><h2 className="text-lg font-bold text-slate-900">Application record created</h2><p className="mt-1 text-sm text-slate-600">This confirmation reflects the Allocation Service response. Application listing and status lookup are not available yet.</p></div>
                    </div>
                    <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                        <Summary label="Application number" value={created.applicationNumber || form.applicationNumber} />
                        <Summary label="Application ID" value={created.id || created.applicationId || "Returned by service"} />
                        <Summary label="Status" value={created.status || "Created"} />
                        <Summary label="Exam shift ID" value={created.examShiftId || form.examShiftId} />
                    </dl>
                    <button className="btn btn-secondary mt-6" onClick={() => setCreated(null)}>Create another application</button>
                </section>
            ) : (
                <form className="surface mt-6 p-5 sm:p-7" onSubmit={review}>
                    <div className="flex items-start gap-3">
                        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><FilePlus2 size={21} /></span>
                        <div><h2 className="font-bold text-slate-900">Application details</h2><p className="mt-1 text-sm text-slate-500">All fields below are required by the existing application contract.</p></div>
                    </div>
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                        <FormInput id="applicationNumber" label="Application number" value={form.applicationNumber} onChange={(event) => setForm((current) => ({ ...current, applicationNumber: event.target.value }))} required minLength={5} maxLength={50} hint="Use the application number provided by the official process." />
                        <FormInput id="examShiftId" label="Exam shift ID" value={form.examShiftId} onChange={(event) => setForm((current) => ({ ...current, examShiftId: event.target.value }))} required hint="UUID supplied in official application details; no public shift catalogue exists." />
                    </div>
                    <div className="mt-7">
                        <h3 className="text-sm font-bold text-slate-800">District preferences</h3>
                        <p className="mt-1 text-xs text-slate-500">Enter three distinct district codes in preference order.</p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-3">
                            {form.districts.map((district, index) => (
                                <FormInput key={index} id={`district-${index + 1}`} label={`Preference ${index + 1}`} value={district} onChange={(event) => updateDistrict(index, event.target.value)} required minLength={2} maxLength={20} />
                            ))}
                        </div>
                    </div>
                    <fieldset className="mt-7">
                        <legend className="text-sm font-bold text-slate-800">Accessibility requirements</legend>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
                                <input name="needsGroundFloor" type="checkbox" checked={form.needsGroundFloor} onChange={update} className="mt-1 h-4 w-4 accent-blue-700" />
                                <span><span className="block text-sm font-semibold text-slate-800">Ground-floor seat required</span><span className="mt-1 block text-xs text-slate-500">Request accessible ground-floor seating.</span></span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
                                <input name="needsScribe" type="checkbox" checked={form.needsScribe} onChange={update} className="mt-1 h-4 w-4 accent-blue-700" />
                                <span><span className="block text-sm font-semibold text-slate-800">Scribe assistance required</span><span className="mt-1 block text-xs text-slate-500">Request a scribe-supported seat.</span></span>
                            </label>
                        </div>
                    </fieldset>
                    {validation && <p className="mt-5 text-sm text-red-700" role="alert">{validation}</p>}
                    {error && <div className="mt-5"><div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div></div>}
                    <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                        <p className="max-w-xl text-xs leading-5 text-slate-500">The service’s create endpoint is available, but the backend does not expose an application history/status API.</p>
                        <button className="btn btn-primary" type="submit">Review application</button>
                    </div>
                </form>
            )}
            <ConfirmationModal
                open={confirming}
                title="Create this application?"
                description={`This sends the application number ${form.applicationNumber} and your three district preferences to the Allocation Service. Confirm that these details match the official notice.`}
                confirmLabel="Submit application"
                busy={busy}
                onClose={() => !busy && setConfirming(false)}
                onConfirm={submit}
            />
        </CandidateLayout>
    );
}

function Summary({ label, value }) {
    return <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-all text-sm font-medium text-slate-800">{String(value)}</dd></div>;
}
