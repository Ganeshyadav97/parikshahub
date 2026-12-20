import { z } from "zod";
import type { NotificationEvent } from "@parikshahub/notification-service/worker-api";
import type { CandidateContact } from "@parikshahub/notification-service/worker-api";

const profileResponseSchema = z.object({
    success: z.literal(true),
    data: z.array(z.object({
        id: z.string().uuid(),
        fullName: z.string().min(1),
        email: z.string().email(),
        phone: z.string()
    }))
});

const resultRecipientsResponseSchema = z.object({
    success: z.literal(true),
    data: z.object({
        publicationId: z.string().uuid(),
        examId: z.string().uuid(),
        normalisationVersion: z.number().int().positive(),
        recipients: z.array(z.object({
            candidateId: z.string().uuid(),
            applicationId: z.string().uuid()
        }))
    })
});

export interface ResolvedNotificationRecipients {
    contacts: CandidateContact[];
    resultApplications: ReadonlyMap<string, string>;
}

const required = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not configured`);
    return value;
};

const fetchProfiles = async (candidateIds: readonly string[]) => {
    const baseUrl = required("CANDIDATE_SERVICE_URL").replace(/\/+$/, "");
    const key = required("CANDIDATE_INTERNAL_API_KEY");
    const profiles: CandidateContact[] = [];

    for (let offset = 0; offset < candidateIds.length; offset += 500) {
        const batch = candidateIds.slice(offset, offset + 500);
        const response = await fetch(
            `${baseUrl}/api/candidates/internal/notification-profiles`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-internal-api-key": key
                },
                body: JSON.stringify({ candidateIds: batch }),
                signal: AbortSignal.timeout(10000)
            }
        );
        if (!response.ok) {
            throw new Error(`CANDIDATE_PROFILE_LOOKUP_FAILED:${response.status}`);
        }
        const decoded: unknown = await response.json();
        const parsed = profileResponseSchema.parse(decoded);
        profiles.push(...parsed.data);
    }
    return profiles;
};

export const resolveNotificationRecipients = async (
    event: NotificationEvent
): Promise<ResolvedNotificationRecipients> => {
    let candidateIds: string[];
    const resultApplications = new Map<string, string>();
    if (event.eventType === "result.published") {
        const resultEvent = event;
        const baseUrl = required("RESULT_SERVICE_URL").replace(/\/+$/, "");
        const key = required("RESULT_INTERNAL_API_KEY");
        const response = await fetch(
            `${baseUrl}/api/results/internal/publications/${encodeURIComponent(resultEvent.data.publicationId)}/recipients`,
            {
                headers: { Authorization: `Bearer ${key}` },
                signal: AbortSignal.timeout(10000)
            }
        );
        if (!response.ok) {
            throw new Error(`RESULT_RECIPIENT_LOOKUP_FAILED:${response.status}`);
        }
        const decoded: unknown = await response.json();
        const parsed = resultRecipientsResponseSchema.parse(decoded);
        if (
            parsed.data.publicationId !== resultEvent.data.publicationId ||
            parsed.data.recipients.length !== resultEvent.data.resultCount
        ) {
            throw new Error("RESULT_PUBLICATION_RECIPIENTS_MISMATCH");
        }
        candidateIds = parsed.data.recipients.map((recipient) => {
            resultApplications.set(recipient.candidateId, recipient.applicationId);
            return recipient.candidateId;
        });
        if (new Set(candidateIds).size !== candidateIds.length) {
            throw new Error("RESULT_PUBLICATION_DUPLICATE_CANDIDATE");
        }
    } else {
        candidateIds = [event.data.candidateId];
    }

    const contacts = await fetchProfiles([...new Set(candidateIds)]);
    if (contacts.length !== new Set(candidateIds).size) {
        throw new Error("CANDIDATE_PROFILE_COUNT_MISMATCH");
    }
    return { contacts, resultApplications };
};
