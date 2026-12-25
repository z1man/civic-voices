/** Runs in every test file for components (`*.test.tsx`). */
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

const nextTurn = setImmediate;

afterEach(cleanup);

// After each change, React's development build still has a small callback waiting. It reads `window`, which is gone once the
// file has ended, and then the whole run fails with "window is not defined". So let it run first.
afterAll(async () => {
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => nextTurn(resolve));
});
