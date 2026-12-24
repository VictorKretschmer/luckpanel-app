import { test } from "node:test";
import assert from "node:assert/strict";
import { isBinary, isArchive, joinPath, parentPath } from "../../app/src/main/assets/www/js/lib/fmt.js";

test("isBinary", () => {
  assert.equal(isBinary("x.jar"), true);
  assert.equal(isBinary("world/region/r.0.0.mca"), true);
  assert.equal(isBinary("server.properties"), false);
});

test("isArchive", () => {
  assert.equal(isArchive("a.tar.gz"), true);
  assert.equal(isArchive("b.zip"), true);
  assert.equal(isArchive("c.jar"), false);
});

test("joinPath e parentPath", () => {
  assert.equal(joinPath("/", "a"), "/a");
  assert.equal(joinPath("/a", "b"), "/a/b");
  assert.equal(parentPath("/a/b"), "/a");
  assert.equal(parentPath("/a"), "/");
  assert.equal(parentPath("/"), "/");
});
