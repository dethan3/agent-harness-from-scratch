import parser from "../vendor/parser-kit/index.js";

export function loadEnvironment(input) {
  return parser(input);
}
