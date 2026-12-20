import { Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/public/LandingPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import DashboardPage from "./pages/candidate/DashboardPage.jsx";
import ApplicationPage from "./pages/candidate/ApplicationPage.jsx";
import PaymentsPage from "./pages/candidate/PaymentsPage.jsx";
import AdmitCardPage from "./pages/candidate/AdmitCardPage.jsx";
import ResultsPage from "./pages/candidate/ResultsPage.jsx";
import NotificationsPage from "./pages/candidate/NotificationsPage.jsx";
import AdminLoginPage from "./pages/admin/AdminLoginPage.jsx";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage.jsx";
import {
    AdminAllocationPage,
    AdminApplicationsPage,
    AdminCentresPage,
    AdminEvaluationPage,
    AdminExaminationsPage,
    AdminNotificationsPage,
    AdminResultsPage
} from "./pages/admin/AdminSections.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";

export default function App() {
    return (
        <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/candidate" element={<ProtectedRoute />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="application" element={<ApplicationPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="admit-card" element={<AdmitCardPage />} />
                <Route path="results" element={<ResultsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
            </Route>
            <Route path="/admin" element={<ProtectedRoute role="ADMIN" />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="centres" element={<AdminCentresPage />} />
                <Route path="examinations" element={<AdminExaminationsPage />} />
                <Route path="allocation" element={<AdminAllocationPage />} />
                <Route path="evaluation" element={<AdminEvaluationPage />} />
                <Route path="results" element={<AdminResultsPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="applications" element={<AdminApplicationsPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
        </Routes>
    );
}
