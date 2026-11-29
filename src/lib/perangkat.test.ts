import { describe, expect, it } from "vitest";
import { adalahPerangkatMobile } from "./perangkat";

const UA_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const UA_DESKTOP =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

describe("adalahPerangkatMobile", () => {
  it("client hint sec-ch-ua-mobile ?1 -> true", () => {
    expect(adalahPerangkatMobile(new Headers({ "sec-ch-ua-mobile": "?1" }))).toBe(true);
  });
  it("UA Android -> true", () => {
    expect(adalahPerangkatMobile(new Headers({ "user-agent": UA_ANDROID }))).toBe(true);
  });
  it("UA iPhone -> true", () => {
    expect(adalahPerangkatMobile(new Headers({ "user-agent": UA_IPHONE }))).toBe(true);
  });
  it("UA desktop Chrome dengan ?0 -> false", () => {
    expect(
      adalahPerangkatMobile(new Headers({ "user-agent": UA_DESKTOP, "sec-ch-ua-mobile": "?0" })),
    ).toBe(false);
  });
  it("header kosong -> false", () => {
    expect(adalahPerangkatMobile(new Headers())).toBe(false);
  });
});
