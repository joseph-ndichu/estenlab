// Picture addresses from the database can only ever point at our own
// /assets/ folder.

import { describe, expect, it } from "vitest";
import { assetPath } from "../src/lib/format";

describe("assetPath", () => {
  it("accepts plain pictures under assets/", () => {
    expect(assetPath("assets/practice/digital-forensics.jpg")).toBe("/assets/practice/digital-forensics.jpg");
    expect(assetPath("/assets/practice/x-small.webp")).toBe("/assets/practice/x-small.webp");
  });
  it.each([
    null,
    "",
    "https://evil.example/x.jpg",
    "//evil.example/assets/x.jpg",
    "javascript:alert(1)//assets/x.jpg",
    "assets/../secret.jpg",
    "assets//x.jpg",
    "assets/x.svg",
    "assets/x.jpg?y=1",
    "data:image/png;base64,AAAA",
  ])("refuses %s", (value) => expect(assetPath(value)).toBe(""));
});
