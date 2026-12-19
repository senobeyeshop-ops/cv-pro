import type { Run } from "@/lib/ai-text";
import { parseBlocks } from "@/lib/ai-text";

const Runs = ({ runs, bold }: { runs: Run[]; bold: boolean }) =>
  runs.map((r, i) =>
    r.bold && bold ? <strong key={i}>{r.text}</strong> : r.text,
  );

/** Texte de l'IA mis en forme. `bold={false}` pour la lettre : seul l'objet est en gras. */
export function AiText({ source, bold }: { source: string; bold: boolean }) {
  return parseBlocks(source).map((b, i) => {
    if (b.kind === "table")
      return (
        <div key={i} className="table-scroll">
          <table className="ai-table">
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>
                      <Runs runs={cell} bold={bold} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    const content = <Runs runs={b.runs} bold={bold} />;
    if (b.kind === "h") return <h3 key={i}>{content}</h3>;
    if (b.kind === "li")
      return (
        <p key={i} className="ai-li">
          {content}
        </p>
      );
    const subject = !bold && /^objet\s*:/i.test(b.runs[0]?.text ?? "");
    return <p key={i}>{subject ? <strong>{content}</strong> : content}</p>;
  });
}
