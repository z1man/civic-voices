import { createServer } from "node:http";

const destination =
  "https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io";
const port = Number(process.env.PORT ?? 8080);

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535.");
}

export const server = createServer((request, response) => {
  if (!request.url?.startsWith("/")) {
    console.warn("Rejected a non-origin-form request target.");
    response.writeHead(400, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "close",
    });
    response.end("Invalid request target.\n");
    return;
  }

  response.writeHead(302, {
    Location: `${destination}${request.url}`,
    "Cache-Control": "no-store",
    "Content-Length": "0",
  });
  response.end();
});

server.listen(port, "0.0.0.0", () => {
  console.log("Civic Voices redirect is listening.");
});
