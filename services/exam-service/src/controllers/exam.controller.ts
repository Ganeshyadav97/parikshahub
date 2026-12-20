import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";
import {
    createAnswerKeyVersion,
    createCentre,
    createDistrict,
    createExam,
    createQuestion,
    createShift,
    finalizeExam,
    getExam,
    listExams,
    setCentreShiftCapacity
} from "../services/exam.service.js";
import {
    createAnswerKeyVersionSchema,
    createCentreSchema,
    createDistrictSchema,
    createExamSchema,
    createQuestionSchema,
    createShiftSchema,
    setCapacitySchema
} from "../validators/exam.validator.js";

const getRouteId = (req: Request) => {
    const id = req.params.id;
    return Array.isArray(id) ? id[0] ?? "" : id;
};

const createHandler = <T>(
    schema: ZodType<T>,
    action: (data: T, req: Request) => Promise<unknown>,
    status = 201
): RequestHandler => async (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: parsed.error.issues
        });
    }

    try {
        const data = await action(parsed.data, req);
        return res.status(status).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export const listExamsController: RequestHandler = async (_req, res, next) => {
    try {
        return res.json({ success: true, data: await listExams() });
    } catch (error) {
        next(error);
    }
};

export const getExamController: RequestHandler = async (req, res, next) => {
    try {
        return res.json({ success: true, data: await getExam(getRouteId(req)) });
    } catch (error) {
        next(error);
    }
};

export const createExamController = createHandler(createExamSchema, (data) => createExam(data));
export const createShiftController = createHandler(
    createShiftSchema,
    (data, req) => createShift(getRouteId(req), data)
);
export const createDistrictController = createHandler(
    createDistrictSchema,
    (data) => createDistrict(data)
);
export const createCentreController = createHandler(
    createCentreSchema,
    (data) => createCentre(data)
);
export const setCapacityController = createHandler(
    setCapacitySchema,
    (data) => setCentreShiftCapacity(data)
);
export const createQuestionController = createHandler(
    createQuestionSchema,
    (data) => createQuestion(data)
);
export const createAnswerKeyVersionController = createHandler(
    createAnswerKeyVersionSchema,
    (data) => createAnswerKeyVersion(data)
);

export const finalizeExamController: RequestHandler = async (req, res, next) => {
    try {
        const data = await finalizeExam(getRouteId(req));
        return res.json({ success: true, data });
    } catch (error) {
        next(error);
    }
};
