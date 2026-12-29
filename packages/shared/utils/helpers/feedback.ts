export const FEEDBACK_MESSAGE_MAX_LENGTH = 2000;
export const FEEDBACK_PAGE_MAX_LENGTH = 512;

/** Return `false` to hide the feature from the panel and refuse new messages. */
export const isFeedbackEnabled = (): boolean => true;
