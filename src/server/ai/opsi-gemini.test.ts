import { ThinkingLevel } from "@google/genai";
import { describe, expect, it } from "vitest";
import { opsiThinking } from "./opsi-gemini";

describe("opsiThinking", () => {
  it("gemini-3* -> thinkingLevel LOW", () => {
    expect(opsiThinking("gemini-3.5-flash")).toEqual({ thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } });
  });
  it("model lain -> kosong", () => {
    expect(opsiThinking("gemini-2.5-flash")).toEqual({});
  });
});
