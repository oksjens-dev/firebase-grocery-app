const LETTER_DELAY = 48;
const LINE_PAUSE = 150;
const RESUME_DEBOUNCE = 250;

export function writeGreeting(lines, complete) {
  const characters = lines.map(({ text }) => Array.from(text));
  let line = 0;
  let length = 0;
  let timer;

  for (const { element } of lines) element.textContent = '';

  function revealNext() {
    length += 1;
    lines[line].element.textContent = characters[line].slice(0, length).join('');
    if (length < characters[line].length) {
      timer = setTimeout(revealNext, LETTER_DELAY);
    } else if (line + 1 < lines.length) {
      line += 1;
      length = 0;
      timer = setTimeout(revealNext, LINE_PAUSE);
    } else {
      complete();
    }
  }

  timer = setTimeout(revealNext, LETTER_DELAY);
  return () => clearTimeout(timer);
}

export function onGreetingResume(document, window, replay) {
  let lastReplay = -Infinity;

  function replayIfVisible() {
    const now = Date.now();
    if (document.visibilityState !== 'visible' || now - lastReplay < RESUME_DEBOUNCE) return;
    lastReplay = now;
    replay();
  }

  function handlePageShow(event) {
    if (event.persisted) replayIfVisible();
  }

  document.addEventListener('visibilitychange', replayIfVisible);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('focus', replayIfVisible);
  return () => {
    document.removeEventListener('visibilitychange', replayIfVisible);
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('focus', replayIfVisible);
  };
}
