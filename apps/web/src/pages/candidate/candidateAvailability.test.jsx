import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ResultsPage from "./ResultsPage.jsx";
import PaymentsPage from "./PaymentsPage.jsx";
import { getMyPaymentHistory, getMyFeeWaivers } from "../../services/payment.api.js";
import { getMyResults } from "../../services/result.api.js";

vi.mock("../../services/payment.api.js", () => ({
    getMyPaymentHistory: vi.fn(),
    getMyFeeWaivers: vi.fn()
}));
vi.mock("../../services/result.api.js", () => ({
    getMyResults: vi.fn()
}));

vi.mock("../../components/layout/CandidateLayout.jsx", () => ({
    default: ({ title, children }) => <main><h1>{title}</h1>{children}</main>
}));

describe("candidate availability states", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getMyPaymentHistory.mockResolvedValue({ payments: [], total: 0 });
        getMyFeeWaivers.mockResolvedValue([]);
        getMyResults.mockResolvedValue([]);
    });

    it("shows an empty state when the candidate has no published results", async () => {
        render(<ResultsPage />);
        expect(await screen.findByText("No published result is available")).toBeInTheDocument();
        expect(screen.queryByText("Raw marks")).not.toBeInTheDocument();
    });

    it("shows authenticated payment and waiver empty states without implying success", async () => {
        render(<PaymentsPage />);
        expect(await screen.findByText("No payment records")).toBeInTheDocument();
        expect(screen.getByText("No fee-waiver requests")).toBeInTheDocument();
        expect(getMyPaymentHistory).toHaveBeenCalledOnce();
        expect(getMyFeeWaivers).toHaveBeenCalledOnce();
    });

    it("renders payment and fee-waiver states returned by the backend", async () => {
        getMyPaymentHistory.mockResolvedValueOnce({
            payments: [{
                id: "payment-1",
                applicationId: "application-1",
                amount: 250,
                currency: "INR",
                status: "PENDING",
                createdAt: "2026-12-19T00:00:00.000Z"
            }],
            total: 1
        });
        getMyFeeWaivers.mockResolvedValueOnce([{
            id: "waiver-1",
            applicationId: "application-1",
            status: "APPROVED",
            createdAt: "2026-12-18T00:00:00.000Z"
        }]);

        render(<PaymentsPage />);

        expect(await screen.findAllByText("Application application-1")).toHaveLength(2);
        expect(screen.getByText("Pending")).toBeInTheDocument();
        expect(screen.getByText("Approved")).toBeInTheDocument();
    });

    it("renders marks only when returned by the candidate result API", async () => {
        getMyResults.mockResolvedValueOnce([{
            applicationId: "application-result",
            rawMarks: 48,
            normalisedMarks: 49.256,
            wrongAnswerCount: 2,
            meritRank: 7,
            answerKeyVersion: 3,
            publishedAt: "2026-12-19T00:00:00.000Z"
        }]);

        render(<ResultsPage />);

        expect(await screen.findByText(/Application application-result/)).toBeInTheDocument();
        expect(screen.getByText("48")).toBeInTheDocument();
        expect(screen.getByText("49.26")).toBeInTheDocument();
        expect(screen.getByText("Rank 7")).toBeInTheDocument();
    });
});
