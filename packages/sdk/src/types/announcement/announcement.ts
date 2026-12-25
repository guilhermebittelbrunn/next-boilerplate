import type { UserPreferences } from "../user/user";

export const ANNOUNCEMENT_LEVELS = ["info", "warning"] as const;
export type AnnouncementLevel = (typeof ANNOUNCEMENT_LEVELS)[number];
export type AnnouncementStatus = "scheduled" | "active" | "ended";

export type AnnouncementLocale = UserPreferences["locale"];
export type AnnouncementMessages = Record<AnnouncementLocale, string | null>;

export const ANNOUNCEMENT_MESSAGE_MAX_LENGTH = 200;

export type AnnouncementDTO = {
    id: string;
    level: AnnouncementLevel;
    messages: AnnouncementMessages;
    defaultLocale: AnnouncementLocale;
    linkUrl: string | null;
    startsAt: string;
    endsAt: string;
    endedAt: string | null;
    status: AnnouncementStatus;
    createdByUserId: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type CreateAnnouncementRequest = Pick<
    AnnouncementDTO,
    "level" | "messages" | "defaultLocale" | "linkUrl" | "startsAt" | "endsAt"
>;
export type UpdateAnnouncementRequest = Partial<CreateAnnouncementRequest>;

export type ActiveAnnouncementDTO = {
    /** Changes with the text, so a reworded announcement shows up again for who closed it. */
    dismissKey: string;
    level: AnnouncementLevel;
    text: string;
    /** Language of `text`, which may be the fallback one. */
    locale: AnnouncementLocale;
    linkUrl: string | null;
    endsAt: string;
};
