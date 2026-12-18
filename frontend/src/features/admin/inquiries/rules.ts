import { inquiryTopics } from "@/features/contact/schema";

export const INQUIRY_STATUSES = ["open", "closed"] as const;
export const INQUIRY_TOPICS = inquiryTopics;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

export type InquiryFilters = {
  status: InquiryStatus | "";
  topic: InquiryTopic | "";
};

/** Reads filters from a URL query; unknown values are dropped. */
export function parseInquiryFilters(params: URLSearchParams): InquiryFilters {
  const status = params.get("status") as InquiryStatus;
  const topic = params.get("topic") as InquiryTopic;
  return {
    status: INQUIRY_STATUSES.includes(status) ? status : "",
    topic: INQUIRY_TOPICS.includes(topic) ? topic : "",
  };
}

export function matchesInquiryFilters(
  inquiry: { status: InquiryStatus; topic: InquiryTopic },
  filters: InquiryFilters,
) {
  return (
    (!filters.status || inquiry.status === filters.status) &&
    (!filters.topic || inquiry.topic === filters.topic)
  );
}

/** Staff can close an open inquiry or reopen a closed one; setting the same status is invalid. */
export const canSetInquiryStatus = (current: InquiryStatus, next: InquiryStatus) =>
  next !== current;

/** Single-line excerpt for the inbox table; collapses line breaks. */
export function messagePreview(message: string, maxLength = 88) {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}
