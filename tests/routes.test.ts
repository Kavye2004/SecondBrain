import assert from "node:assert/strict";
import test from "node:test";
import { destination, detail, paths, route, validId } from "../frontend/app/routes";

const id = "f077cdb8-1111-4321-a234-abcdef123456";

test("navigation and sign-in agree on every workspace path", () => {
  for (const [view,path] of Object.entries(paths)) {
    assert.equal(destination(path),path);
    assert.deepEqual(route(path),{view,id:""});
  }
});

test("saved records round trip without titles or question text", () => {
  for (const view of ["chat","filter"] as const) {
    const path = detail(view,id);
    assert.equal(destination(path),path);
    assert.deepEqual(route(path),{view,id});
    assert.equal(detail(view,"invalid"), paths[view]);
    assert.equal(route(detail(view,id.toUpperCase())).id,id);
  }
});

test("invalid destinations return to the library", () => {
  for (const value of ["//example.org","https://example.org","/login","/upload","/chat/..",
    "/chat/%2Fexample", "/search?q=private", "/settings#name", "/library/"+id+"/extra",
    "/brain-map/"+id, "/chat/123", null, ["/settings"], {}]) {
    assert.equal(destination(value),"/library");
  }
  assert.equal(validId("invalid"),false);
});
