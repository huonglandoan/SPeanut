// app/components/ai/AiMarkdownText.tsx
'use client';
import React from 'react';

function renderInlineMarkdown(line: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          style={{
            padding: '1px 5px',
            borderRadius: '5px',
            backgroundColor: 'rgba(115, 91, 242, 0.12)',
            fontSize: '0.9em',
            fontFamily: 'var(--font-geist-mono), monospace',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function AiMarkdownText({ text }: { text: string }) {
  const lines = (text || '').split('\n');
  const nodes: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    nodes.push(
      <ul
        key={`ul-${keyPrefix}`}
        style={{
          margin: '4px 0 6px 0',
          paddingLeft: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '3px',
        }}
      >
        {listItems.map((item, i) => (
          <li key={i} style={{ lineHeight: 1.5 }}>
            {renderInlineMarkdown(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(String(idx));

    if (!trimmed) {
      nodes.push(<div key={`sp-${idx}`} style={{ height: '6px' }} />);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      nodes.push(
        <div
          key={`h-${idx}`}
          style={{ fontWeight: 700, marginTop: idx > 0 ? '6px' : 0, marginBottom: '2px' }}
        >
          {renderInlineMarkdown(headingMatch[1])}
        </div>
      );
      return;
    }

    nodes.push(
      <div key={`p-${idx}`} style={{ lineHeight: 1.5 }}>
        {renderInlineMarkdown(rawLine)}
      </div>
    );
  });

  flushList('end');
  return <div>{nodes}</div>;
}
