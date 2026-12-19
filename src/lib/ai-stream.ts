export type StreamUsage = { input: number; output: number };

/**
 * Transforme le flux SSE (format OpenAI) d'un fournisseur d'IA en flux de texte.
 * Aucune dépendance au reste de l'appli : testé par scripts/test-ai-stream.ts.
 *
 * Attention : `pull` n'est pas rappelé s'il se termine sans rien envoyer. Un fragment sans texte
 * (rôle, réflexion, ligne coupée) bloquerait alors le flux pour toujours : on lit donc jusqu'à avoir du texte.
 */
export function sseToText(
  body: ReadableStream<Uint8Array>,
  onEnd: (full: string, usage: StreamUsage | null) => Promise<void>,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = body.getReader();
  let full = "";
  let usage: StreamUsage | null = null;
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          await onEnd(full, usage);
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        let text = "";
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const payload = t.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const chunk = JSON.parse(payload);
            const delta: string | undefined = chunk.choices?.[0]?.delta?.content;
            if (delta) text += delta;
            const u = chunk.usage ?? chunk.x_groq?.usage;
            if (u) usage = { input: u.prompt_tokens ?? 0, output: u.completion_tokens ?? 0 };
          } catch {
            /* fragment illisible : ignoré */
          }
        }
        if (text) {
          full += text;
          controller.enqueue(encoder.encode(text));
          return;
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}
