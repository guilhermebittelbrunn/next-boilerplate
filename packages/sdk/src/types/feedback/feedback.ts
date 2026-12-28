/** biome-ignore-all lint/style/noEnum: stable string union for API */
export enum FeedbackType {
    SUGGESTION = "suggestion",
    PROBLEM = "problem",
    OTHER = "other",
}

export enum FeedbackStatus {
    OPEN = "open",
    RESOLVED = "resolved",
}

export type FeedbackDTO = {
    id: string;
    userId: string;
    type: FeedbackType;
    message: string;
    page: string;
    locale: string;
    status: FeedbackStatus;
    createdAt: string;
    updatedAt: string;
};

/** Name and address are resolved on read and never stored with the message. */
export type FeedbackListItemDTO = FeedbackDTO & {
    senderName: string | null;
    senderEmail: string | null;
};

export type CreateFeedbackRequest = Pick<
    FeedbackDTO,
    "type" | "message" | "page" | "locale"
>;

export type UpdateFeedbackStatusRequest = Pick<FeedbackDTO, "id" | "status">;

export type FeedbackListQuery = { status?: FeedbackStatus };
