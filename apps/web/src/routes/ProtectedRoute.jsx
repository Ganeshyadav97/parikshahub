import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute({ role = "CANDIDATE" }) {
    const { user } = useAuth();
    const location = useLocation();
    if (!user) {
        return <Navigate to={role === "ADMIN" ? "/admin/login" : "/login"} replace state={{ from: location.pathname }} />;
    }
    if (user.role !== role) return <Navigate to="/candidate/dashboard" replace />;
    return <Outlet />;
}
