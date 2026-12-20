import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";

vi.mock("../context/AuthContext.jsx", () => ({
    useAuth: vi.fn()
}));

const renderRoutes = (initialPath = "/candidate/dashboard") => render(
    <MemoryRouter
        initialEntries={[initialPath]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
        <Routes>
            <Route path="/login" element={<p>Candidate sign in</p>} />
            <Route path="/admin/login" element={<p>Admin sign in</p>} />
            <Route path="/candidate/dashboard" element={<ProtectedRoute />}>
                <Route index element={<p>Candidate dashboard</p>} />
            </Route>
            <Route path="/admin" element={<ProtectedRoute role="ADMIN" />}>
                <Route index element={<p>Admin dashboard</p>} />
            </Route>
        </Routes>
    </MemoryRouter>
);

describe("role-protected routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("redirects unauthenticated users from candidate pages", () => {
        useAuth.mockReturnValue({ user: null });
        renderRoutes();
        expect(screen.getByText("Candidate sign in")).toBeInTheDocument();
    });

    it("does not allow a candidate into administration routes", () => {
        useAuth.mockReturnValue({ user: { id: "c-1", role: "CANDIDATE" } });
        renderRoutes("/admin");
        expect(screen.getByText("Candidate dashboard")).toBeInTheDocument();
        expect(screen.queryByText("Admin dashboard")).not.toBeInTheDocument();
    });

    it("renders a route only for the matching authenticated role", () => {
        useAuth.mockReturnValue({ user: { id: "c-1", role: "CANDIDATE" } });
        renderRoutes();
        expect(screen.getByText("Candidate dashboard")).toBeInTheDocument();
    });
});
