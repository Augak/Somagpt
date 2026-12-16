# Attachment handling status

## Current behavior

SomaGPT currently performs **local file selection and preflight only**. The composer accepts non-empty PDF, TXT, CSV and DOCX files up to 10 MB. It checks the browser-provided MIME type and size before keeping a selected `File` in component state.

## Important limitation

Selecting a file does not upload it, extract its text, parse its pages, or make its contents available to a tutor/model. When a message is sent, the message text explicitly records that the file contents were not uploaded or read. For signed-in conversations, the app stores only basic attachment metadata (name, size and MIME type) alongside the message.

The file chip is a local selection indicator, not evidence of a completed upload.

## Before enabling document-aware AI

Implement and test a complete pipeline:

1. Upload the binary to a private storage bucket with per-user authorization and size limits.
2. Validate actual file signatures server-side; do not trust the browser MIME type or filename.
3. Scan and safely parse supported formats in an isolated server-side process.
4. Enforce extraction limits for page count, decompressed size, processing time and text length.
5. Pass extracted text to the model only after explicit user submission and disclose that processing.
6. Apply retention/deletion rules to both source files and extracted text.
7. Test access isolation, expired links, malformed files, oversized archives and deletion.

Do not describe the current feature as document upload, OCR, PDF reading, past-paper analysis or AI document understanding until that pipeline is implemented and verified.

## Manual regression checks

- Select a supported non-empty file under 10 MB: it appears in the composer.
- Select an unsupported type, empty file or file over 10 MB: selection is rejected.
- Remove a selected file: it no longer appears in the composer.
- Send a message with a selected file: the saved message clearly says the contents were not uploaded or read.
- Repeat while signed in and signed out; verify no binary file is transmitted or persisted by this preflight-only flow.
