// Preloaded into the `stripe-setup` process: Stripe calls go to the local fake and any other
// HTTPS request is refused, so the test can never reach a real account.
import http from "node:http";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";

https.request = (options) => {
    if (options.host !== "api.stripe.com") {
        throw new Error(`unexpected HTTPS request to ${options.host}`);
    }
    const request = http.request({
        host: "127.0.0.1",
        port: Number(process.env.FAKE_STRIPE_PORT),
        method: options.method,
        path: options.path,
        headers: options.headers,
    });
    // The SDK only sends the body after `secureConnect`, which a plain socket never emits.
    request.once("socket", (socket) => {
        socket.once("connect", () => socket.emit("secureConnect"));
    });
    return request;
};
syncBuiltinESMExports();
