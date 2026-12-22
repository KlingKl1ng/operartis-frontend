// The run at the top of the page. The sales are made up. Everything else is what the forecasting engine of the API
// (run_forecast_batch in the backend, commit 2a441c5) returned for them on 22 December 2026, with automatic model choice,
// 36 months of training, 12 months of testing and 6 months of forecast. Do not change single figures: run it again.
export const ITEMS = ['jackets', 'coffee', 'cream'] as const;
export type Item = (typeof ITEMS)[number];

interface Run {
  /** Units sold per month, from January 2023 to December 2026. */
  sold: number[];
  /** What the engine would have forecast for the last twelve of them. */
  tested: number[];
  /** How far these test forecasts were off, in per cent of the sales (wape_validation). */
  off: number;
  /** The forecast, from January to June 2027. */
  next: number[];
}

export const RUNS: Record<Item, Run> = {
  jackets: {
    sold: [178, 171, 127, 71, 37, 24, 22, 53, 112, 170, 228, 248, 223, 190, 129, 77, 49, 25, 22, 50, 130, 198, 231, 259, 223, 200, 147, 85, 42, 28, 23, 56, 127, 210, 242, 281, 277, 205, 154, 83, 48, 30, 26, 62, 148, 212, 277, 283],
    tested: [239, 221, 159, 91, 50, 30, 26, 61, 143, 224, 270, 304],
    off: 5.1,
    next: [270, 228, 166, 94, 52, 32],
  },
  coffee: {
    sold: [316, 301, 316, 316, 329, 321, 340, 335, 354, 353, 353, 349, 370, 372, 390, 374, 389, 394, 397, 401, 406, 402, 403, 415, 432, 448, 447, 453, 455, 460, 458, 471, 490, 467, 468, 508, 491, 506, 510, 487, 543, 539, 521, 535, 531, 521, 538, 550],
    tested: [505, 505, 517, 510, 519, 520, 528, 533, 550, 534, 534, 556],
    off: 2.4,
    next: [563, 570, 579, 564, 595, 592],
  },
  cream: {
    sold: [71, 86, 122, 172, 201, 259, 281, 233, 152, 114, 81, 67, 79, 86, 132, 180, 224, 238, 300, 286, 190, 124, 85, 71, 89, 101, 144, 203, 243, 318, 300, 270, 201, 150, 97, 77, 78, 101, 149, 197, 270, 307, 347, 297, 205, 151, 102, 84],
    tested: [94, 106, 155, 215, 256, 313, 338, 303, 209, 149, 101, 82],
    off: 3.6,
    next: [94, 111, 163, 223, 279, 333],
  },
};

export const FIRST_YEAR = 2023;
/** What the visitor sees: the sales sent, the engine testing itself, the forecast. */
export const STAGES = ['send', 'test', 'read'] as const;
export type Stage = (typeof STAGES)[number];
