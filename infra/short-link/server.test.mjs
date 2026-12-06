import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { after, test } from "node:test";

process.env.PORT = "0";
const { server } = await import("./server.mjs");
if (!server.listening) await once(server, "listening");

const address = server.address();
assert.ok(address && typeof address === "object");
const destination =
  "https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io";

after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

function probe(path, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: "127.0.0.1",
      port: address.port,
      path,
      method,
    }, (response) => {
      response.on("error", reject);
      response.on("end", () => resolve({
        status: response.statusCode,
        headers: response.headers,
      }));
      response.resume();
    });
    req.on("error", reject);
    req.setTimeout(5000, () => req.destroy(new Error("Redirect probe timed out.")));
    req.end();
  });
}

test("redirects root and deep links without losing encoded query parameters", async () => {
  for (const [path, method] of [
    ["/", "GET"],
    ["/login?next=%2Fhub&source=short-link", "GET"],
    ["/signup?code=test%2Bcode", "HEAD"],
  ]) {
    const result = await probe(path, method);
    assert.equal(result.status, 302);
    assert.equal(result.headers.location, `${destination}${path}`);
    assert.equal(result.headers["cache-control"], "no-store");
  }
});

test("a scheme-relative path cannot change the redirect destination host", async () => {
  const result = await probe("//example.invalid/login");
  assert.equal(result.status, 302);
  assert.equal(new URL(result.headers.location).origin, destination);
});

test("rejects absolute-form targets instead of becoming an open redirect", async () => {
  const result = await probe("https://example.invalid/login");
  assert.equal(result.status, 400);
  assert.equal(result.headers.location, undefined);
});
