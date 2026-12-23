// Run from the repository root with node --import tsx tests/password-arrival.mjs
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";

const { window } = new JSDOM('<div id="root"></div>', { url: "https://example.org" });
Object.assign(globalThis, { window, React, document: window.document,
  sessionStorage: window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true });
const dialog = window.HTMLDialogElement.prototype;
dialog.showModal = function () { this.open = true; };
dialog.close = function () { this.open = false; };
const { Welcome, SigningIn, rememberArrival } = await import("../frontend/app/arrival.tsx");
const root = createRoot(document.getElementById("root"));
const render = (component, props) => act(async () => root.render(
  React.createElement(React.StrictMode, null, React.createElement(component, props))));
const open = () => document.querySelector("dialog[open]");
const greet = (scope, key) => render(Welcome, { scope, key, name: "Sky" });

document.cookie = "sb-password-arrival=one; Path=/; Secure";
await greet("two", 1);
assert(!open());
await greet("one", 2);
assert.match(open().textContent, /Welcome back, Sky!/);
assert(!document.cookie.includes("sb-password-arrival"));
open().querySelector("button").click();
assert(!open());
await greet("one", 3);
assert(!open());
rememberArrival("two", true);
await greet("two", 4);
assert.match(open().textContent, /Welcome, Sky!/);
await render(SigningIn, { opening: false });
assert(!open());
await new Promise(resolve => setTimeout(resolve, 420));
assert.match(open().textContent, /Signing you in/);
await act(async () => root.unmount());
assert(!open());
console.log("PASS password arrival, provider onboarding and progress dialog");
