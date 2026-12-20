import AdminCapabilityPage from "./AdminCapabilityPage.jsx";

export const AdminCentresPage = () => (
    <AdminCapabilityPage
        title="Centres & shifts"
        summary="Centre, district, shift and capacity management."
        requirement="Exam Service supports authenticated creation and configuration, but centre/shift listing and editing APIs are missing."
    />
);

export const AdminExaminationsPage = () => (
    <AdminCapabilityPage
        title="Examination management"
        summary="Exam configuration, questions, answer-key versions and finalization."
        requirement="Exam Service provides protected create, question, answer-key and finalization routes. This portal does not yet include forms for those operations."
    />
);

export const AdminAllocationPage = () => (
    <AdminCapabilityPage
        title="Allocation management"
        summary="Allocation runs, pending applications, assigned seats and audit information."
        requirement="Allocation exposes role-protected run and audit operations, but no candidate/application listing endpoint. Allocation is not triggered from this portal."
    />
);

export const AdminEvaluationPage = () => (
    <AdminCapabilityPage
        title="Evaluation management"
        summary="Scan batches, sheet ingestion, answer keys and scoring status."
        requirement="Evaluation supports protected batch and sheet ingestion, but does not expose batch or answer-sheet listing and status endpoints suitable for this portal."
    />
);

export const AdminResultsPage = () => (
    <AdminCapabilityPage
        title="Result management"
        summary="Normalization configuration, revisions and controlled publication."
        requirement="Result normalization and revision operations are protected for admins. Publication scheduling and cohort summaries are not available through a browser-facing endpoint."
    />
);

export const AdminNotificationsPage = () => (
    <AdminCapabilityPage
        title="Notification delivery"
        summary="Delivery history, failed notifications, retries and dead-letter status."
        requirement="The Notification Service currently exposes only candidate-scoped history. Admin delivery, retry and dead-letter endpoints are not implemented."
    />
);

export const AdminApplicationsPage = () => (
    <AdminCapabilityPage
        title="Applications & payments"
        summary="Review candidate applications, payments and fee waivers."
        requirement="There are no admin list/search endpoints for applications, payments or fee waivers. Do not use client-side aggregation of service databases."
    />
);
