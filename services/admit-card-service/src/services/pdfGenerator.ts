import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export interface AdmitCardPdfData {
    candidateName: string;
    applicationNumber: string;
    examDate: Date;
    shiftCode: string;
    startTime: string;
    endTime: string;
    centreName: string;
    centreAddress: string;
    seatNumber: string;
    photo: Buffer;
    verificationUrl: string;
}

const formatExamDate = (date: Date) => new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeZone: "UTC"
}).format(date);

export const generateAdmitCardPdf = async (
    data: AdmitCardPdfData
): Promise<Buffer> => {
    const qrCode = await QRCode.toBuffer(data.verificationUrl, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 180
    });

    return new Promise((resolve, reject) => {
        const document = new PDFDocument({ size: "A4", margin: 48 });
        const chunks: Buffer[] = [];

        document.on("data", (chunk: Buffer) => chunks.push(chunk));
        document.on("error", reject);
        document.on("end", () => resolve(Buffer.concat(chunks)));

        document.fontSize(22).text("ADMIT CARD", { align: "center" });
        document.moveDown(0.5);
        document.fontSize(11).text("Examination entry document", { align: "center" });
        document.moveDown(2);

        document.image(data.photo, 420, 145, {
            fit: [125, 150],
            align: "center",
            valign: "center"
        });

        const fields: Array<[string, string]> = [
            ["Candidate", data.candidateName],
            ["Application number", data.applicationNumber],
            ["Exam date", formatExamDate(data.examDate)],
            ["Shift", `${data.shiftCode} (${data.startTime} - ${data.endTime})`],
            ["Examination centre", data.centreName],
            ["Centre address", data.centreAddress],
            ["Seat number", data.seatNumber]
        ];

        document.fontSize(12);
        for (const [label, value] of fields) {
            document.font("Helvetica-Bold").text(`${label}:`, 48, document.y, {
                continued: true,
                width: 135
            });
            document.font("Helvetica").text(` ${value}`, {
                width: 220
            });
            document.moveDown(0.8);
        }

        document.moveDown(1);
        document.fontSize(9).text(
            "Scan the QR code to verify this admit card. Keep this document available on exam day.",
            48,
            document.y,
            { width: 330 }
        );
        document.image(qrCode, 420, document.y - 20, { fit: [100, 100] });
        document.end();
    });
};
