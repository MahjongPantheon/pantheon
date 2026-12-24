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

import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  PointElement,
  Tooltip,
  LinearScale,
  Title,
  Legend,
  Filler,
} from 'chart.js';
import { Line as LineGraph } from 'react-chartjs-2';
ChartJS.register(
  Tooltip,
  LineElement,
  CategoryScale,
  PointElement,
  LinearScale,
  Title,
  Legend,
  Filler
);
ChartJS.defaults.font.size = 16;
ChartJS.defaults.font.family = '"PT Sans Narrow", Arial';

export default LineGraph;
