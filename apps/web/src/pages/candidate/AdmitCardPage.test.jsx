import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useToast } from "../../context/ToastContext.jsx";
import { downloadMyAdmitCard, listMyAdmitCards } from "../../services/admitCard.api.js";
import AdmitCardPage from "./AdmitCardPage.jsx";

vi.mock("../../components/layout/CandidateLayout.jsx", () => ({
    default: ({ title, children }) => <main><h1>{title}</h1>{children}</main>
}));
vi.mock("../../context/ToastContext.jsx", () => ({ useToast: vi.fn() }));
vi.mock("../../services/admitCard.api.js", () => ({
    downloadMyAdmitCard: vi.fn(),
    listMyAdmitCards: vi.fn(),
    verifyAdmitCardQr: vi.fn()
}));

describe("candidate admit cards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useToast.mockReturnValue({ notify: vi.fn() });
        listMyAdmitCards.mockResolvedValue([{
            id: "card-1",
            applicationId: "app-1",
            applicationNumber: "PH-01",
            status: "READY",
            examDate: "2026-07-01T00:00:00.000Z",
            shiftCode: "MORNING",
            centreName: "Example Centre",
            seatNumber: "A-10"
        }]);
        downloadMyAdmitCard.mockResolvedValue(new Blob(["pdf"], { type: "application/pdf" }));
    });

    it("loads the candidate's card and calls the authorized PDF download API", async () => {
        vi.stubGlobal("URL", {
            ...URL,
            createObjectURL: vi.fn(() => "blob:admit-card"),
            revokeObjectURL: vi.fn()
        });
        const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
        render(<AdmitCardPage />);

        fireEvent.click(await screen.findByRole("button", { name: /Download PDF/ }));
        await waitFor(() => expect(downloadMyAdmitCard).toHaveBeenCalledWith("app-1"));

        expect(downloadMyAdmitCard).toHaveBeenCalledWith("app-1");
        click.mockRestore();
        vi.unstubAllGlobals();
    });
});
