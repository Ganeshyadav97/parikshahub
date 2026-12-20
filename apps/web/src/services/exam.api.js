import { clients } from "./apiClient.js";

export const listExams = async () => {
    const response = await clients.exam.get("/api/exams");
    return response.data.data;
};

export const getExam = async (examId) => {
    const response = await clients.exam.get(`/api/exams/${encodeURIComponent(examId)}`);
    return response.data.data;
};

export const createExam = async (data) => {
    const response = await clients.exam.post("/api/exams", data);
    return response.data.data;
};

export const createExamShift = async (examId, data) => {
    const response = await clients.exam.post(`/api/exams/${encodeURIComponent(examId)}/shifts`, data);
    return response.data.data;
};

export const createDistrict = async (data) => {
    const response = await clients.exam.post("/api/exams/districts", data);
    return response.data.data;
};

export const createCentre = async (data) => {
    const response = await clients.exam.post("/api/exams/centres", data);
    return response.data.data;
};

export const setCentreCapacity = async (data) => {
    const response = await clients.exam.put("/api/exams/capacities", data);
    return response.data.data;
};

export const createQuestion = async (data) => {
    const response = await clients.exam.post("/api/exams/questions", data);
    return response.data.data;
};

export const createAnswerKeyVersion = async (data) => {
    const response = await clients.exam.post("/api/exams/answer-key-versions", data);
    return response.data.data;
};

export const finalizeExam = async (examId) => {
    const response = await clients.exam.post(`/api/exams/${encodeURIComponent(examId)}/finalize`);
    return response.data.data;
};
