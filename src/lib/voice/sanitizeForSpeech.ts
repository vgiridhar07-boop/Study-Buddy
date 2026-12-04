/**
 * Sanitizes Markdown, LaTeX, and repeated greetings before sending text to TTS.
 */
export function sanitizeForSpeech(rawText: string): string {
  if (!rawText) return '';

  return (
    rawText
      // Strip fenced code blocks and inline backticks
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      // Convert common LaTeX math to clear spoken words
      .replace(/\$\$([^$]+)\$\$/g, '$1')
      .replace(/\$([^$]+)\$/g, '$1')
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 over $2')
      .replace(/\\sqrt\{([^}]+)\}/g, 'square root of $1')
      .replace(/\\times/g, ' times ')
      .replace(/\\cdot/g, ' times ')
      .replace(/\\div/g, ' divided by ')
      .replace(/\\pm/g, ' plus or minus ')
      .replace(/\\approx/g, ' approximately ')
      .replace(/\\neq/g, ' not equal to ')
      .replace(/\\leq/g, ' less than or equal to ')
      .replace(/\\geq/g, ' greater than or equal to ')
      .replace(/\\Omega/g, ' Ohms ')
      .replace(/\\pi/g, ' pi ')
      .replace(/\\theta/g, ' theta ')
      .replace(/\\alpha/g, ' alpha ')
      .replace(/\\beta/g, ' beta ')
      .replace(/\\Delta/g, ' delta ')
      .replace(/\\[a-zA-Z]+/g, ' ')
      // Strip Markdown headers, bold, italic, links, bullets
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      .replace(/^\s*[-*+•]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      // Normalize whitespace and line breaks into natural pauses
      .replace(/\n{2,}/g, '. ')
      .replace(/\n/g, ', ')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

/**
 * Splits cleaned spoken text into natural sentence chunks for low-latency TTS prefetching.
 */
export function splitIntoSpeechChunks(text: string): string[] {
  const cleaned = sanitizeForSpeech(text);
  if (!cleaned) return [];

  const rawSentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
  const chunks: string[] = [];
  let current = '';

  for (const sentence of rawSentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if ((current + ' ' + trimmed).trim().length <= 180) {
      current = (current + ' ' + trimmed).trim();
    } else {
      if (current) chunks.push(current);
      current = trimmed;
    }
  }
  if (current) chunks.push(current);

  return chunks;
}
