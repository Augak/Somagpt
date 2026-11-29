export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const SUPPORTED_ATTACHMENT_TYPES = [
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type AttachmentDecision =
  | { accepted: true; reason: "supported" }
  | { accepted: false; reason: "missing" | "too-large" | "unsupported-type"; message: string };

export function evaluateAttachment(file: Pick<File, "size" | "type" | "name"> | null | undefined): AttachmentDecision {
  if (!file) {
    return { accepted: false, reason: "missing", message: "Choose a file before attaching it." };
  }

  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return {
      accepted: false,
      reason: "too-large",
      message: "Attachments must be larger than 0 bytes and no larger than 10 MB.",
    };
  }

  if (!SUPPORTED_ATTACHMENT_TYPES.includes(file.type as (typeof SUPPORTED_ATTACHMENT_TYPES)[number])) {
    return {
      accepted: false,
      reason: "unsupported-type",
      message: "Supported attachments are PDF, TXT, CSV and DOCX files.",
    };
  }

  return { accepted: true, reason: "supported" };
}
