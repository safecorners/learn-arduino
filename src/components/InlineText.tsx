/** 백틱(`)으로 감싼 부분을 코드로 보여 주는 한 줄 글 */
export function InlineText({ text }: { text: string }) {
  return text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}
