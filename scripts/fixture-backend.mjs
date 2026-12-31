/** Stands in for the registration backend while the tests run, so no page depends on the live event's details. */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const read = path => readFileSync(new URL(path, import.meta.url));
const site = read("./fixture-site.json"), { products, upiId, csrf, usedUtr } = JSON.parse(read("./fixture-merch.json"));
const photo = read("../public/merch/genesis-tee-1-640.webp");
const known = ["csrfmiddlewaretoken", "payment_quote", "size", "quantity", "full_name", "email", "phone", "utr", "payment_screenshot"];

/** The merch order endpoint, as registrations/merch.py answers it. No order is kept. */
async function order(request, product) {
  const open = product.status === "open";
  const offer = { product, eventName: "TEDxCUSAT", contactEmail: "outreach@tedxcusat.in", pickup: "Test pickup desk", csrfToken: csrf, upiId: open ? upiId : "", paymentQuote: open ? "quote" : "" };
  if (request.method === "GET") return [200, { ok: true, offer }];
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const form = await new Response(Buffer.concat(chunks), { headers: { "Content-Type": request.headers["content-type"] } }).formData();
  if (request.headers.cookie !== `csrftoken=${csrf}` || form.get("csrfmiddlewaretoken") !== csrf) return [403, {}];
  if ([...form.keys()].some(name => !known.includes(name))) return [400, { ok: false, error: "Unknown field", errors: {}, offer }];
  if (form.get("utr") === usedUtr)
    return [400, { ok: false, error: "Review the highlighted fields before submitting.", errors: { utr: ["This payment reference has already been registered."] }, offer }];
  return [201, { ok: true, number: "TEST42", amount: product.price * Number(form.get("quantity")) }];
}

createServer(async (request, response) => {
  const reply = (status, body, type = "application/json") => {
    response.writeHead(status, { "Content-Type": type, "Set-Cookie": `csrftoken=${csrf}; Path=/` });
    response.end(body);
  };
  if (request.url === "/site/") return reply(200, site);
  if (request.url === "/merch/") return reply(200, JSON.stringify({ products }));
  if (products.some(product => product.images.some(({ id }) => request.url === `/merch/photos/${id}.webp`))) return reply(200, photo, "image/webp");
  const product = products.find(({ slug }) => request.url === `/merch/${slug}/order/`);
  if (!product) return reply(404, "{}");
  const [status, body] = await order(request, product);
  reply(status, JSON.stringify(body));
}).listen(Number(process.argv[2]), "127.0.0.1");
