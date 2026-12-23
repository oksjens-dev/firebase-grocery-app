import assert from 'node:assert/strict';
import test from 'node:test';
import { onGreetingResume, writeGreeting } from './writeGreeting.js';

test('writes the salutation first, pauses, then writes both names once', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const first = { textContent: 'stale' };
  const second = { textContent: 'stale' };
  const complete = context.mock.fn();
  writeGreeting([{ text: 'Good morning', element: first }, { text: 'Marie & Jens', element: second }], complete);

  assert.equal(first.textContent, '');
  assert.equal(second.textContent, '');
  context.mock.timers.tick(48);
  assert.equal(first.textContent, 'G');
  for (let i = 1; i < 12; i += 1) context.mock.timers.tick(48);
  assert.equal(first.textContent, 'Good morning');
  context.mock.timers.tick(149);
  assert.equal(second.textContent, '');
  context.mock.timers.tick(1);
  assert.equal(second.textContent, 'M');
  for (let i = 1; i < 12; i += 1) context.mock.timers.tick(48);
  assert.equal(second.textContent, 'Marie & Jens');
  assert.equal(complete.mock.callCount(), 1);
});

test('cancels a previous run before restarting the greeting', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const element = { textContent: '' };
  const complete = context.mock.fn();
  const cancel = writeGreeting([{ text: 'Morning', element }], complete);
  context.mock.timers.tick(48);
  assert.equal(element.textContent, 'M');
  cancel();
  writeGreeting([{ text: 'Evening', element }], complete);
  context.mock.timers.tick(48);
  assert.equal(element.textContent, 'E');
  for (let i = 1; i < 7; i += 1) context.mock.timers.tick(48);
  assert.equal(element.textContent, 'Evening');
  assert.equal(complete.mock.callCount(), 1);
});

test('replays on foreground, page-cache restore and focus without double replay', (context) => {
  context.mock.timers.enable({ apis: ['Date'] });
  const page = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
  const window = new EventTarget();
  let called = 0;
  const unsubscribe = onGreetingResume(page, window, () => { called += 1; });
  page.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(called, 0);
  page.visibilityState = 'visible';
  page.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
  assert.equal(called, 1);
  context.mock.timers.tick(250);
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  assert.equal(called, 2);
  context.mock.timers.tick(250);
  window.dispatchEvent(new Event('focus'));
  assert.equal(called, 3);
  unsubscribe();
  context.mock.timers.tick(250);
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(called, 3);
});
