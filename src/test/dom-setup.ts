/** Runs in every test file for components (`*.test.tsx`). */
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

// `findBy…` and `waitFor` give up after one second otherwise, which isn't enough on a busy machine.
configure({ asyncUtilTimeout: 5000 });

const nextTurn = setImmediate;

afterEach(cleanup);

// After each change, React's development build still has a small callback waiting. It reads `window`, which is gone once the
// file has ended, and then the whole run fails with "window is not defined". So let it run first.
afterAll(async () => {
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => nextTurn(resolve));
});
