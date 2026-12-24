import { useState } from 'react';

function renderLineTokens(line, language) {
  if (language === 'bash') {
    if (line.trim().startsWith('#')) {
      return <span className="tok-comment">{line}</span>;
    }
    const parts = line.split(/(\s+-[A-Za-z]+|"[^"]*"|'[^']*'|&&|\\$)/g);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (/^\s*-[A-Za-z]+$/.test(part)) return <span key={idx} className="tok-flag">{part}</span>;
      if (/^["']/.test(part)) return <span key={idx} className="tok-string">{part}</span>;
      if (part === '&&' || part === '\\') return <span key={idx} className="tok-op">{part}</span>;
      if (idx === 0) return <span key={idx} className="tok-keyword">{part}</span>;
      return <span key={idx}>{part}</span>;
    });
  }

  // JavaScript / JSON highlighting
  const tokenRegex =
    /(\/\/.*$|`[^`]*`|'[^']*'|"[^"]*"|\b(?:const|let|var|function|return|require|if|else)\b|\b\d+\b)/g;
  const result = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = '';
    if (token.startsWith('//')) cls = 'tok-comment';
    else if (/^[`'"]/.test(token)) cls = 'tok-string';
    else if (/^\d+$/.test(token)) cls = 'tok-number';
    else cls = 'tok-keyword';

    result.push(
      <span key={`${match.index}-${token}`} className={cls}>
        {token}
      </span>
    );
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    result.push(line.slice(lastIndex));
  }
  return result;
}

export default function CodeBlock({ code, language = 'bash' }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const lines = code.split('\n');

  return (
    <div className="docs-code-wrap">
      <div className="docs-code-header">
        <span className="docs-code-lang">{language}</span>
        <button type="button" className="docs-copy-btn" onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="docs-code">
        {lines.map((line, i) => (
          <div key={i}>{renderLineTokens(line, language) || ' '}</div>
        ))}
      </pre>
    </div>
  );
}
