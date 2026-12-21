import { parse } from "node-html-parser";
import { render } from "svelte/server";
import { expect, test } from "vitest";
import VendorPrice from "./VendorPrice.svelte";

function price(
  price: number,
  currency_item_id: string | null = null,
  currency_item_name: string | null = null,
  amount = 1,
) {
  const { body } = render(VendorPrice, {
    props: { offer: { price, currency_item_id, currency_item_name, amount } },
  });
  const root = parse(body);
  return {
    text: root.text.trim().replace(/\s+/g, " "),
    href: root.querySelector("a")?.getAttribute("href"),
  };
}

test("gold, free offers, linked tokens and pack contents use the same price cell", () => {
  expect(price(5).text).toBe("5g");
  expect(price(0).text).toBe("Free");
  expect(price(5, "flame_token", "Flame Token")).toEqual({
    text: "5 Flame Token",
    href: "/items/flame_token",
  });
  expect(price(1, "rune_of_valor", "Rune of Valor", 10).text).toBe(
    "1 Rune of Valor for 10",
  );
});
test("a withheld currency never becomes gold or a public item link", () => {
  const value = price(5, null, "Redacted item");
  expect(value.href).toBeUndefined();
  expect(value.text).not.toContain("5g");
  expect(value.text).toContain("5");
});
