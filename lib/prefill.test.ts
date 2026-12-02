import { expect, test } from "bun:test";
import { readPrefill } from "./prefill";

test("is empty without a deep link or with unknown values", () => {
  const empty = { services: [], industry: "" as const, client: "" };
  expect(readPrefill({})).toEqual(empty);
  expect(readPrefill({ service: "constructor", from: "nope" })).toEqual(empty);
});

test("reads one or several services", () => {
  expect(readPrefill({ service: "cloud" }).services).toEqual(["cloud"]);
  expect(readPrefill({ service: ["cloud", "funnel", "cloud"] }).services).toEqual(["cloud", "funnel"]);
});

test("reads goals and industry from a case study", () => {
  expect(readPrefill({ from: "fintech-payments-evolution" })).toEqual({
    services: ["backend", "cloud"],
    industry: "finance",
    client: "GlobalPay",
  });
});
