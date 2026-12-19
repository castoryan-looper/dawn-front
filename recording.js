// Ogg data is embedded when running from disk and fetched on demand online.
export async function decodeRecording(context, source) {
  if (source.startsWith("./audio/")) {
    const response = await fetch(source);
    if (!response.ok) throw new Error("Audio " + response.status);
    return context.decodeAudioData(await response.arrayBuffer());
  }
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(source)
    : Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
  return context.decodeAudioData(bytes.buffer);
}
