import { useCallback, useRef, useState } from 'react';

export interface Message { id: number; text: string; wrong: boolean }
export type Tell = (text: string, wrong?: boolean) => void;

/** Short messages about what was just done; each goes away on its own after a while. */
export function useTold() {
  const [messages, setMessages] = useState<Message[]>([]);
  const last = useRef(0);
  /** `tell('')`, said when somebody tries again, takes away what went wrong before. */
  const tell = useCallback<Tell>((text, wrong = false) => {
    if (!text) { setMessages((before) => (before.some((one) => one.wrong) ? before.filter((one) => !one.wrong) : before)); return; }
    const message = { id: ++last.current, text, wrong };
    // The same sentence twice is one message.
    setMessages((before) => [...before.filter((one) => one.text !== text), message].slice(-3));
  }, []);
  const drop = useCallback((id: number) => setMessages((before) => before.filter((one) => one.id !== id)), []);
  return { messages, tell, drop };
}
