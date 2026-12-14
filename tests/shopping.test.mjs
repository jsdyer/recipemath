import assert from "node:assert/strict";
import test from "node:test";
import { exampleBatch, shoppingList } from "../web/shopping.mjs";

test("scale each ingredient without changing the recipe or finished weight", () => {
  const input = { ...structuredClone(exampleBatch), final_weight_g: 529 };
  const before = structuredClone(input);
  const [oats, raisins] = shoppingList(input, "10");
  assert.equal(oats.original, "300 g");
  assert.equal(oats.needed, "750 g");
  assert.equal(raisins.needed, "112.5 g");
  assert.equal(oats.pack.href, "../basketmath/#recipe=750&unit=g");
  assert.equal(shoppingList(input, 16)[0].needed, "1,200 g");
  assert.deepEqual(input, before);
  for (const value of ["", 0, -2, 1001, Infinity]) {
    assert.throws(() => shoppingList(input, value));
  }
});

test("use only the recorded edible weight of a portion", () => {
  const input = structuredClone(exampleBatch);
  const item = input.ingredients[0];
  item.amount = 0.5;
  item.food.portions = [{ label: "1 cup", grams: 80 }];
  item.unit = "portion:0";
  const row = shoppingList(input, 10)[0];
  assert.equal(row.needed, "1.25 × 1 cup");
  assert.equal(row.edible, "100 g edible weight");
  assert.equal(row.pack.href, "../basketmath/#recipe=100&unit=g");
  item.unit = "mL";
  assert.throws(() => shoppingList(input, 10));
});

test("avoid premature rounding and keep original mass units", () => {
  const input = structuredClone(exampleBatch);
  const item = input.ingredients[0];
  input.servings = 3;
  item.amount = 1;
  for (const unit of ["g", "kg", "oz", "lb"]) {
    item.unit = unit;
    const row = shoppingList(input, 1)[0];
    assert.equal(row.needed, "1/3 " + unit);
    assert.equal(row.pack.rounded, true);
    assert.equal(row.pack.href, "../basketmath/#recipe=0.333334&unit=" + unit);
    item.amount = 0.3;
    assert.equal(shoppingList(input, 1)[0].needed, "0.1 " + unit);
    item.amount = 1;
  }
  item.amount = 1e-7;
  assert.equal(shoppingList(input, 1)[0].pack, null);
});
