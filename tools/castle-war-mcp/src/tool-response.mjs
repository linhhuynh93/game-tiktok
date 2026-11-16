export function toolResult(data, summaryText) {
  const text =
    summaryText ??
    (typeof data === "string" ? data : JSON.stringify(data, null, 2));
  return {
    content: [{ type: "text", text }],
    structuredContent: data,
  };
}

export function toolError(message, extra = {}) {
  const payload = { error: message, ...extra };
  return toolResult(payload, message);
}