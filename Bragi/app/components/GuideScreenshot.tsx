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

export function GuideScreenshot({
  name,
  alt,
  caption,
  height = 900,
  mobile = false,
}: {
  name: string;
  alt: string;
  caption: string;
  height?: number;
  mobile?: boolean;
}) {
  const src = `/assets/img/guides/en/${name}.png`;
  return (
    <figure className={mobile ? 'guideScreenshot mobile' : 'guideScreenshot'}>
      <a href={src}>
        <img
          src={src}
          width={mobile ? 390 : 1280}
          height={mobile ? 844 : height}
          alt={alt}
          loading='lazy'
        />
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
