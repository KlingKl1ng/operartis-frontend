// The colours of the routes. The number on every stop and the plate beside every line tell routes apart where a colour
// comes round again.
import { SERIES } from '../../../app-shared/look/series';

export const routeColor = (index: number, dark: boolean) => SERIES[dark ? 'dark' : 'light'][index % SERIES.light.length];
/** What is written on a route's colour. */
export const onRoute = (dark: boolean) => (dark ? '#131517' : '#ffffff');
