import { clients } from "./apiClient.js";

export const registerAnswerKey = async (answerKey) => {
    const response = await clients.evaluation.post("/api/evaluation/answer-keys", answerKey);
    return response.data.data;
};

export const registerScanBatch = async (batch) => {
    const response = await clients.evaluation.post("/api/evaluation/batches", batch);
    return response.data.data;
};

export const ingestAnswerSheet = async (batchId, metadata, image) => {
    const body = new FormData();
    body.append("externalSheetId", metadata.externalSheetId);
    body.append("candidateId", metadata.candidateId);
    body.append("applicationId", metadata.applicationId);
    body.append("dateOfBirth", metadata.dateOfBirth);
    body.append("responses", JSON.stringify(metadata.responses));
    body.append("image", image);
    const response = await clients.evaluation.post(
        `/api/evaluation/batches/${encodeURIComponent(batchId)}/sheets`,
        body
    );
    return response.data.data;
};

export const getEvaluationResult = async (sheetId) => {
    const response = await clients.evaluation.get(
        `/api/evaluation/sheets/${encodeURIComponent(sheetId)}/result`
    );
    return response.data.data;
};
