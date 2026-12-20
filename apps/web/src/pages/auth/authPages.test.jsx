import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import LoginPage from "./LoginPage.jsx";
import RegisterPage from "./RegisterPage.jsx";
import AdminLoginPage from "../admin/AdminLoginPage.jsx";

vi.mock("../../context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));
vi.mock("../../context/ToastContext.jsx", () => ({ useToast: vi.fn() }));

describe("candidate authentication pages", () => {
    const login = vi.fn();
    const loginAdmin = vi.fn();
    const register = vi.fn();
    const notify = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        useAuth.mockReturnValue({
            user: null,
            isAuthenticated: false,
            login,
            loginAdmin,
            register
        });
        useToast.mockReturnValue({ notify });
    });

    it("submits candidate credentials and routes to the dashboard", async () => {
        login.mockResolvedValue({ id: "candidate-1" });
        render(
            <MemoryRouter initialEntries={["/login"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/candidate/dashboard" element={<p>Candidate dashboard</p>} />
                </Routes>
            </MemoryRouter>
        );

        fireEvent.change(screen.getByLabelText("Email address"), {
            target: { value: "candidate@example.test" }
        });
        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "password123" }
        });
        fireEvent.click(screen.getByRole("button", { name: "Sign in securely" }));

        await screen.findByText("Candidate dashboard");
        expect(login).toHaveBeenCalledWith({
            email: "candidate@example.test",
            password: "password123"
        });
    });

    it("validates and sends the registration fields accepted by Candidate Service", async () => {
        register.mockResolvedValue({ success: true });
        render(
            <MemoryRouter initialEntries={["/register"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/login" element={<p>Sign-in page</p>} />
                </Routes>
            </MemoryRouter>
        );

        fireEvent.change(screen.getByLabelText("Full name"), {
            target: { value: "Asha Candidate" }
        });
        fireEvent.change(screen.getByLabelText("Email address"), {
            target: { value: "ASHA@example.test" }
        });
        fireEvent.change(screen.getByLabelText("Phone number"), {
            target: { value: "9876543210" }
        });
        fireEvent.change(screen.getByLabelText("Date of birth"), {
            target: { value: "1998-02-03" }
        });
        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "password123" }
        });
        fireEvent.change(screen.getByLabelText("Confirm password"), {
            target: { value: "password123" }
        });
        fireEvent.click(screen.getByRole("button", { name: "Create account" }));

        await screen.findByText("Sign-in page");
        await waitFor(() => expect(register).toHaveBeenCalledWith({
            fullName: "Asha Candidate",
            email: "asha@example.test",
            phone: "9876543210",
            dateOfBirth: "1998-02-03T00:00:00.000Z",
            password: "password123"
        }));
        expect(notify).toHaveBeenCalledWith("Account registered. Sign in to continue.");
    });

    it("submits administrator credentials and enters the protected admin portal", async () => {
        loginAdmin.mockResolvedValue({ id: "admin-1" });
        render(
            <MemoryRouter initialEntries={["/admin/login"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route path="/admin" element={<p>Admin portal</p>} />
                </Routes>
            </MemoryRouter>
        );

        fireEvent.change(screen.getByLabelText("Email address"), {
            target: { value: "ADMIN@example.test" }
        });
        fireEvent.change(screen.getByLabelText("Password"), {
            target: { value: "admin-password" }
        });
        fireEvent.click(screen.getByRole("button", { name: "Sign in securely" }));

        await screen.findByText("Admin portal");
        expect(loginAdmin).toHaveBeenCalledWith({
            email: "ADMIN@example.test",
            password: "admin-password"
        });
    });
});
