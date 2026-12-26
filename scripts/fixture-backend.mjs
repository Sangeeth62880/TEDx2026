/** Stands in for the registration backend while the tests run, so no page depends on the live event's details. */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const site = readFileSync(new URL("./fixture-site.json", import.meta.url));
createServer((request, response) => {
  const known = request.url === "/site/";
  response.writeHead(known ? 200 : 404, { "Content-Type": "application/json" });
  response.end(known ? site : "{}");
}).listen(Number(process.argv[2]), "127.0.0.1");
