/** Round tick values from 0 up past `max`, at most `count` steps, on a 1-2-2.5-5 ladder. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= raw) ?? power * 10;
  const whole = step >= 1 ? step : 1;
  const ticks: number[] = [];
  for (let value = 0; value < max + whole; value += whole) {
    ticks.push(value);
    if (value >= max) break;
  }
  return ticks;
}
