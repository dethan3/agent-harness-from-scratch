export function parse(input) {
  return Object.fromEntries(
    input.split("\n").filter(Boolean).map((line) => line.split("=")),
  );
}
