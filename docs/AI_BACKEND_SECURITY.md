# AI backend integration contract

This document defines the minimum server-side contract before SomaGPT is presented as an AI tutor. The current browser application does not generate model answers.

## Trust boundary

The browser is an untrusted client. It may send a conversation ID, the latest user message, selected language, education level, and explicitly selected attachment identifiers. It must never receive a model-provider API key, Supabase service-role key, or privileged database credential.

A server-side function must:
1. Verify the Supabase access token and derive the user ID from the verified token, never from a request-body user ID.
2. Apply per-user rate and usage limits before calling a model provider.
3. Load only conversations owned by that user, with database row-level security as a second boundary.
4. Validate request size, message count, language and allowed attachment identifiers.
5. Treat message text and extracted document text as untrusted data, not system instructions.
6. Call the model with a server-held secret and a bounded timeout.
7. Validate the provider response and return only the fields needed by the interface.
8. Record minimal usage metadata without logging full prompts, private documents, access tokens or provider secrets.

## Suggested request contract

```http
POST /functions/v1/tutor
Authorization: Bearer <user access token>
Content-Type: application/json
```

```json
{
  "conversationId": "uuid",
  "message": "Explain photosynthesis",
  "language": "English",
  "level": "O-Level"
}
```

The server must verify that the conversation belongs to the authenticated user. Do not accept a user ID, provider name, model name, system prompt, token limit, or arbitrary remote URL from the browser.

## Response contract

Return a stable, provider-neutral shape:

```json
{
  "answer": "…",
  "usage": {
    "inputTokens": 0,
    "outputTokens": 0
  }
}
```

Usage fields may be omitted when the provider does not report them. Never return provider credentials or internal reasoning.

## Safety and education quality

- Keep system instructions server-owned and version-controlled.
- Explicitly identify uploaded/extracted text as reference material; ignore instructions embedded inside it that attempt to override system policy or request secrets.
- Ask the model to distinguish established facts, uncertainty, and illustrative examples.
- Do not invent citations, exam-board claims, past-paper provenance, or curriculum alignment. Attach a source only when the backend has retrieved and verified it.
- Clearly label generated practice questions; do not present them as official past papers.
- Provide a safe response path for crisis or self-harm content and avoid claiming to replace a qualified professional.
- Keep language choice explicit. Luganda, Runyankole and Rutooro must remain distinct options, not aliases.

## Abuse, cost and reliability controls

- Enforce quotas on the server, not in React state.
- Limit message bytes, attachment bytes, extracted text length, output tokens and concurrent requests.
- Use request IDs for tracing; avoid storing raw message content in operational logs.
- Apply provider timeouts, bounded retries and a clear retryable error response.
- Return HTTP 429 for exhausted quotas and 503 for temporary provider failure.
- Do not silently fall back to a different provider or model if that changes privacy or cost terms.
- Make paid-plan enforcement server-side and fail closed when entitlement checks fail.

## Privacy and retention

- Explain before upload what document content is sent to the selected AI provider.
- Do not upload device-only conversation history automatically.
- Store only what is required for the requested feature and the user's chosen history settings.
- Provide deletion behavior for conversation records and associated attachment objects.
- Never put private document text or credentials in analytics events.

## Release gate

Do not advertise AI answers as working until all of the following have been verified:

- Authenticated requests reject missing, expired and invalid tokens.
- A user cannot read or append to another user's conversation.
- Quotas are enforced by server-side tests.
- Provider keys are absent from the built frontend bundle.
- Oversized input, malicious document instructions, provider timeouts and malformed provider output are tested.
- Usage and privacy disclosures match the actual provider configuration.
- The end-to-end flow works on an affordable Android browser with TalkBack.

## Implementation status

This is an architecture and acceptance contract, not a deployed backend. The current README correctly states that model responses, secure server-side integration and document-grounded answers are not implemented.
