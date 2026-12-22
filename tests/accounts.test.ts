import { test } from "node:test";
import assert from "node:assert/strict";
import { limiter, profileFields } from "../frontend/app/account-policy";

test("minimal profiles, international names, invalid and hostile metadata", () => {
  const valid = { first_name: " 李 ", username: "Uni_5", password: "ignored", user_id: "foreign" };
  assert.deepEqual(profileFields(valid), { first_name: "李", last_name: null, username: "Uni_5" });
  for (const username of ["ab", "a".repeat(31), "foo@bar", "abc.def", "a/b", "काव्य", {}])
    assert.equal(profileFields({ ...valid, username }), null);
  assert.equal(profileFields({ ...valid, first_name: " " }), null);
  assert.equal(profileFields({ ...valid, first_name: "a\nb" }), null);
});
test("local limits share case variants, cap total attempts and expire", () => {
  const allow = limiter();
  for (let i = 0; i < 8; ++i) assert.ok(allow("A", 1));
  assert.equal(allow("a", 2), false);
  assert.ok(allow("B", 3));
  for (let i = 0; i < 90; ++i) assert.ok(allow(String(i), 4));
  assert.equal(allow("next", 5), false);
  assert.ok(allow("a", 60001));
});

test("profile suggests a name and limits avatars to Google's HTTPS thumbnail hosts", async () => {
  const { googleProfile } = await import("../frontend/app/google-profile");
  const parse = (picture: string) => googleProfile([{ provider: "google", identity_data: { full_name: " Lee ", picture } }]);
  const avatar = "https://lh3.googleusercontent.com/a/photo=s96-c";
  assert.deepEqual(parse(avatar), { name: "Lee", avatar });
  for (const url of ["http://lh3.googleusercontent.com/photo","https://lh3.googleusercontent.com.evil.example/a","data:text/plain,x"])
    assert.equal(parse(url)?.avatar, null);
  assert.equal(googleProfile([]), null);
});
