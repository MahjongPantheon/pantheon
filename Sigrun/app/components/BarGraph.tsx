/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { lazy } from 'react';
import type { ChartProps } from 'react-chartjs-2';

const LazyBarGraph = lazy(async () => {
  const [
    { Chart, BarController, BarElement, CategoryScale, Tooltip, LinearScale, Title },
    { Bar },
  ] = await Promise.all([import('chart.js'), import('react-chartjs-2')]);
  Chart.register(Tooltip, BarElement, BarController, CategoryScale, LinearScale, Title);
  Chart.defaults.font.size = 16;
  Chart.defaults.font.family = '"PT Sans Narrow", Arial';
  return { default: Bar };
});

export default function BarGraph(props: Omit<ChartProps<'bar', unknown[]>, 'type'>) {
  return <LazyBarGraph {...props} />;
}
