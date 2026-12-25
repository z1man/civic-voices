import { getCookies } from "better-auth/cookies";
import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { proxy } from "@/proxy";
import { getAuth } from "../auth";

const { name, attributes } = getCookies(getAuth().options).sessionToken;
const PAGE = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

const answerTo = (path: string, { accept = PAGE, method = "GET", cookie = name } = {}) =>
  proxy(new NextRequest(`https://club.test${path}`, { method, headers: { accept, cookie: `${cookie}=token.sign%2Bature%3D` } }));

it("starts the 30 days again when someone opens a members' page", () => {
  // The same cookie as Better Auth's own in every detail: otherwise the browser keeps two, and signing out removes only one.
  expect(answerTo("/hub").cookies.getAll()).toEqual([expect.objectContaining({ name, value: "token.sign+ature=", ...attributes, secure: false })]);
  expect(answerTo("/learn/a-course", { cookie: `__Secure-${name}` }).cookies.getAll()).toEqual([
    expect.objectContaining({ ...attributes, name: `__Secure-${name}`, value: "token.sign+ature=", secure: true, httpOnly: true, maxAge: 30 * 24 * 60 * 60 }),
  ]);
});

it("never puts the cookie into any other answer", () => {
  const others = [answerTo("/guide"), answerTo("/hub", { accept: "*/*" }), answerTo("/change-password", { method: "POST" }), answerTo("/hub", { cookie: "other" })];
  for (const answer of others) expect(answer.headers.get("set-cookie")).toBeNull();
});
