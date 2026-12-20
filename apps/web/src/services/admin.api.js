import { API_BASES, clients } from "./apiClient.js";
import { getAllocationAudit, runAllocation } from "./allocation.api.js";
import {
    createAnswerKeyVersion,
    createCentre,
    createDistrict,
    createExam,
    createExamShift,
    createQuestion,
    finalizeExam,
    getExam,
    listExams,
    setCentreCapacity
} from "./exam.api.js";
import {
    createNormalisationVersion,
    requestResultRevision
} from "./result.api.js";
import {
    ingestAnswerSheet,
    registerAnswerKey,
    registerScanBatch
} from "./evaluation.api.js";
import { createRefund, reviewFeeWaiver } from "./payment.api.js";

export const getServiceHealth = async () => {
    const services = Object.entries(API_BASES);
    return Promise.all(services.map(async ([name, baseURL]) => {
        try {
            const response = await clients[name].get("/health");
            return { name, status: response.data?.status || "Available" };
        } catch {
            return { name, status: "Unavailable" };
        }
    }));
};

export const adminApi = {
    listExams,
    getExam,
    createExam,
    createShift: createExamShift,
    createDistrict,
    createCentre,
    setCapacity: setCentreCapacity,
    createQuestion,
    createAnswerKeyVersion,
    finalizeExam,
    runAllocation,
    getAllocationAudit,
    reviewFeeWaiver,
    createRefund,
    registerAnswerKey,
    registerScanBatch,
    ingestAnswerSheet,
    createNormalisationVersion,
    requestResultRevision
};
