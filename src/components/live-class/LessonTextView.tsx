'use client';

import React, { useMemo } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { normalizeMarkdownText } from '@/lib/live-class/lessonLoader';

interface LessonMarkdownBodyProps {
  content: string;
  compact?: boolean;
}

export const LessonMarkdownBody: React.FC<LessonMarkdownBodyProps> = ({
  content,
  compact = false,
}) => {
  const normalized = useMemo(() => normalizeMarkdownText(content), [content]);

  const components: Components = useMemo(
    () => ({
      h1: ({ children }) => (
        <h1
          className={`${
            compact ? 'text-sm mt-2 mb-1.5' : 'text-lg sm:text-xl mt-2 mb-3 pb-2 border-b border-[#D8D2C5]'
          } font-extrabold tracking-tight text-[#1E242B]`}
        >
          {children}
        </h1>
      ),
      h2: ({ children }) => (
        <h2
          className={`${
            compact ? 'text-xs mt-3 mb-1.5' : 'text-base sm:text-[17px] mt-5 mb-2 pb-1.5 border-b border-[#EFECE2]'
          } font-extrabold tracking-tight text-[#1E242B]`}
        >
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3
          className={`${
            compact ? 'text-xs mt-2.5 mb-1' : 'text-sm sm:text-[15px] mt-4 mb-1.5'
          } font-bold text-[#2E6F5E]`}
        >
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className={`${compact ? 'text-[11px]' : 'text-sm'} font-bold text-[#1E242B] mt-3 mb-1`}>
          {children}
        </h4>
      ),
      p: ({ children }) => (
        <p
          className={`${
            compact ? 'text-xs leading-relaxed mb-2' : 'text-[14px] leading-7 mb-3 max-w-[72ch]'
          } text-[#1E242B]`}
        >
          {children}
        </p>
      ),
      ul: ({ children }) => (
        <ul
          className={`${
            compact ? 'text-xs space-y-1 mb-2 pl-4' : 'text-[14px] leading-relaxed space-y-1.5 mb-3 pl-5'
          } list-disc text-[#1E242B] marker:text-[#C85A32]`}
        >
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol
          className={`${
            compact ? 'text-xs space-y-1 mb-2 pl-4' : 'text-[14px] leading-relaxed space-y-1.5 mb-3 pl-5'
          } list-decimal text-[#1E242B] marker:font-bold marker:text-[#2E6F5E]`}
        >
          {children}
        </ol>
      ),
      li: ({ children }) => <li className="pl-1">{children}</li>,
      strong: ({ children }) => (
        <strong className="font-bold text-[#1E242B]">{children}</strong>
      ),
      em: ({ children }) => <em className="italic text-[#4A5562]">{children}</em>,
      blockquote: ({ children }) => (
        <blockquote className="my-3 rounded-r-xl border-l-4 border-[#C85A32] bg-[#FAF8F2] px-4 py-2.5 text-[#1E242B]">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="my-4 border-t border-[#D8D2C5]" />,
      a: ({ href, children }) => (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#2E6F5E] underline underline-offset-2 hover:text-[#1E242B]"
        >
          {children}
        </a>
      ),
      code: ({ className, children, ...props }) => {
        const isBlock = Boolean(className?.includes('language-'));
        if (isBlock) {
          return (
            <code
              className="block w-full overflow-x-auto rounded-lg bg-[#1E242B] p-3 text-xs font-mono text-[#F7F4EB]"
              {...props}
            >
              {children}
            </code>
          );
        }
        return (
          <code
            className="rounded-md bg-[#EFECE2] px-1.5 py-0.5 font-mono text-[0.9em] font-semibold text-[#1E242B] border border-[#D8D2C5]"
            {...props}
          >
            {children}
          </code>
        );
      },
      pre: ({ children }) => <pre className="my-3 overflow-x-auto rounded-xl">{children}</pre>,
      table: ({ children }) => (
        <div className="my-4 w-full overflow-x-auto rounded-xl border border-[#D8D2C5] bg-[#FFFFFF]">
          <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
            {children}
          </table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-[#EFECE2] text-[#1E242B] font-bold">{children}</thead>
      ),
      th: ({ children }) => (
        <th className="border-b border-[#D8D2C5] px-3 py-2.5 font-bold text-[#1E242B]">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="border-b border-[#EFECE2] px-3 py-2 text-[#1E242B] align-top">
          {children}
        </td>
      ),
    }),
    [compact]
  );

  return (
    <div className="lesson-markdown-root break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};
