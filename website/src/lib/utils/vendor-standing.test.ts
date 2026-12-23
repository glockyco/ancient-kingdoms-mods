import { expect, test } from "vitest";
import { vendorStanding } from "./vendor-standing";
test("shop access and higher item thresholds are independent", () => {
  const merchant = { roles: '{"is_faction_vendor":true}' };
  expect(vendorStanding(merchant)).toBe(15000);
  expect(vendorStanding(merchant, { faction_required_to_buy: 221000 })).toBe(
    221000,
  );
  expect(vendorStanding({ roles: { is_faction_vendor: false } })).toBe(0);
});
