import { useEffect, useRef } from 'react';

// Команда «создать элемент» из горячей клавиши: ждёт, пока страница нужного раздела смонтируется
// после перехода, и живёт не дольше 8 секунд.
let pending = null;

export function runCommand(name, payload) {
  pending = { name, payload, at: Date.now() };
}

export function useCommand(name, handler) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (pending && pending.name === name && Date.now() - pending.at < 8000) {
      const { payload } = pending;
      pending = null;
      ref.current(payload);
    }
  }, [name]);
}
