import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { createApplication } from "../../services/application.api.js";
import ApplicationPage from "./ApplicationPage.jsx";

vi.mock("../../context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));
vi.mock("../../context/ToastContext.jsx", () => ({ useToast: vi.fn() }));
vi.mock("../../services/application.api.js", () => ({ createApplication: vi.fn() }));

describe("candidate application", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useAuth.mockReturnValue({ user: { id: "11111111-1111-4111-8111-111111111111" } });
        useToast.mockReturnValue({ notify: vi.fn() });
    });

    it("sends the verified backend payload including ranked preferences and access needs", async () => {
        createApplication.mockResolvedValue({
            id: "22222222-2222-4222-8222-222222222222",
            applicationNumber: "PH-TEST-01",
            status: "PENDING"
        });
        render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ApplicationPage /></MemoryRouter>);

        fireEvent.change(screen.getByLabelText("Application number"), { target: { value: "PH-TEST-01" } });
        fireEvent.change(screen.getByLabelText("Exam shift ID"), { target: { value: "33333333-3333-4333-8333-333333333333" } });
        fireEvent.change(screen.getByLabelText("Preference 1"), { target: { value: "DEL" } });
        fireEvent.change(screen.getByLabelText("Preference 2"), { target: { value: "MUM" } });
        fireEvent.change(screen.getByLabelText("Preference 3"), { target: { value: "PUN" } });
        fireEvent.click(screen.getByRole("checkbox", { name: /Ground-floor seat required/ }));
        fireEvent.click(screen.getByRole("checkbox", { name: /Scribe assistance required/ }));
        fireEvent.click(screen.getByRole("button", { name: "Review application" }));
        fireEvent.click(await screen.findByRole("button", { name: "Submit application" }));

        expect(await screen.findByText("Application record created")).toBeInTheDocument();
        expect(createApplication).toHaveBeenCalledWith({
            candidateId: "11111111-1111-4111-8111-111111111111",
            applicationNumber: "PH-TEST-01",
            examShiftId: "33333333-3333-4333-8333-333333333333",
            needsGroundFloor: true,
            needsScribe: true,
            preferences: [
                { districtCode: "DEL", preferenceRank: 1 },
                { districtCode: "MUM", preferenceRank: 2 },
                { districtCode: "PUN", preferenceRank: 3 }
            ]
        });
    });
});
