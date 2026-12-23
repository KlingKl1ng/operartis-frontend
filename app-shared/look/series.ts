// Colours for things of one kind (routes, stops, goods), for each background in a fixed order. Red and gold are left
// out: they mean missed and planned everywhere else. Neighbours in the order stay apart for colour-blind readers too.
export const SERIES = {
  light: ['#1f5fe0', '#6d1e92', '#317d01', '#c03aa6', '#0b3a5e', '#087d87', '#5e5446'],
  dark: ['#8ec2fd', '#b661f5', '#a6d92e', '#ffb3e0', '#1fa88f', '#e6ecef', '#a08f7c'],
} as const;
