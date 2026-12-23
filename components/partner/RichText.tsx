// Renders the plain-text briefing / pricing a SuperAdmin writes: blank lines separate
// paragraphs, "## " starts a heading, lines starting with "- " form a bullet list and
// **text** is bold. Rendered as React text — no HTML from the database reaches the page.
import { Fragment, ReactNode } from 'react';

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-gray-900">{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>);
}

export default function RichText({ text }: { text: string | null | undefined }) {
  if (!text?.trim()) return null;
  const blocks = text.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-gray-700">
      {blocks.map((block, bi) => {
        const lines = block.split('\n').filter(l => l.trim() !== '');
        const out: ReactNode[] = [];
        let bullets: string[] = [];
        const flush = () => {
          if (bullets.length) {
            out.push(<ul key={`u${out.length}`} className="list-disc pl-5 space-y-1">{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>);
            bullets = [];
          }
        };
        let paragraph: string[] = [];
        const flushParagraph = () => {
          if (paragraph.length) {
            out.push(<p key={`p${out.length}`}>{paragraph.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>)}</p>);
            paragraph = [];
          }
        };
        for (const raw of lines) {
          const line = raw.trim();
          if (line.startsWith('## ')) {
            flush(); flushParagraph();
            out.push(<h3 key={`h${out.length}`} className="text-base font-semibold text-gray-900 pt-1">{line.slice(3)}</h3>);
          } else if (line.startsWith('- ')) {
            flushParagraph();
            bullets.push(line.slice(2));
          } else {
            flush();
            paragraph.push(line);
          }
        }
        flush(); flushParagraph();
        return <Fragment key={bi}>{out}</Fragment>;
      })}
    </div>
  );
}
