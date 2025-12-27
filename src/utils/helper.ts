export function getRandomTwoDecimal(min = 1, max = 10) {
  return Number((Math.random() * (max - min) + min).toFixed(2));
}
