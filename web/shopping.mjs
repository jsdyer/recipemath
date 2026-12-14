import { emptyRecipe, numeric, units, validateRecipe } from "./model.mjs";

export const exampleBatch = {
  ...emptyRecipe(),
  name: "Example · Oats with raisins",
  ingredients: [
    ["Dry oats", 300],
    ["Raisins", 45],
  ].map(([name, amount], i) => ({
    food: { id: "example-" + i, name, source: "Example", portions: [] },
    amount,
    unit: "g",
  })),
};

// Work from validated decimal inputs, including small values in exponent form.
// Ratios such as 1/3 stay exact until the user requests a pack comparison.
function decimal(number) {
  const [mantissa, exponent = 0] = String(number).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  const places = fraction.length - Number(exponent);
  return {
    n: BigInt(whole + fraction) * 10n ** BigInt(Math.max(0, -places)),
    d: 10n ** BigInt(Math.max(0, places)),
  };
}
const times = (a, b) => ({ n: a.n * b.n, d: a.d * b.d });
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const precision = 1000000n;
function decimalText(millionths, grouped = false) {
  const integer = millionths / precision;
  const digits = String(millionths % precision).padStart(6, "0").replace(/0+$/, "");
  return (grouped ? integer.toLocaleString("en-CA") : String(integer)) +
    (digits ? "." + digits : "");
}
function display({ n, d }) {
  if ((n * precision) % d === 0n) return decimalText(n * precision / d, true);
  const divisor = gcd(n, d);
  const whole = n / d;
  return (whole ? whole.toLocaleString("en-CA") + " " : "") +
    String((n % d) / divisor) + "/" + String(d / divisor);
}
function packLink({ n, d }, unit) {
  // Basket Math accepts ten whole digits and six decimal places.
  const value = (n * precision + d - 1n) / d;
  if (value > 9999999999999999n || n * precision < d) return null;
  const quantity = decimalText(value);
  return {
    label: decimalText(value, true) + " " + unit,
    rounded: value * d !== n * precision,
    href: "../basketmath/#recipe=" + quantity + "&unit=" + unit,
  };
}

export function shoppingList(input, target) {
  const recipe = validateRecipe(input);
  const original = decimal(recipe.servings);
  const servings = numeric(target, { positive: true, max: 1000 });
  const ratio = times(decimal(servings), { n: original.d, d: original.n });
  return recipe.ingredients.map(({ food, amount, unit }) => {
    const originalAmount = decimal(amount);
    const scaled = times(originalAmount, ratio);
    const measure = units(food).find((u) => u.id === unit);
    const isPortion = unit.startsWith("portion:");
    const suffix = isPortion ? " × " + measure.label : " " + unit;
    const weight = isPortion ? times(scaled, decimal(measure.grams)) : scaled;
    return {
      name: food.name,
      original: display(originalAmount) + suffix,
      needed: display(scaled) + suffix,
      edible: isPortion ? display(weight) + " g edible weight" : "",
      pack: packLink(weight, isPortion ? "g" : unit),
    };
  });
}
