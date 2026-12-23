// Urgency is an order, so it is one ramp of greys: the more urgent a case, the stronger it stands out from the page.
// Red and gold stay free for what is late or broken and for what moved.
const RAMP = {
  light: [['#131517', '#ffffff'], ['#474d52', '#ffffff'], ['#8f979d', '#131517'], ['#c3c9cd', '#131517'], ['#e3e6e8', '#131517']],
  dark: [['#f1f3f4', '#131517'], ['#bcc4c9', '#131517'], ['#8a9399', '#131517'], ['#596168', '#ffffff'], ['#3a4146', '#f1f3f4']],
} as const;

/** Background and text colour of the urgency class at `rank` (0 is the most urgent) of `count` classes. */
export function urgencyColor(rank: number, count: number, dark: boolean): { background: string; color: string } {
  const step = count <= 1 ? 2 : Math.round((Math.min(Math.max(rank, 0), count - 1) / (count - 1)) * 4);
  const [background, color] = RAMP[dark ? 'dark' : 'light'][step];
  return { background, color };
}
