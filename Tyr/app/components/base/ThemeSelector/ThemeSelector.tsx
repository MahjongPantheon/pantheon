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

import { ActionButton } from '../ActionButton/ActionButton';
import classNames from 'classnames';

import { Theme } from '../../../services/themes';
import styles from './ThemeSelector.module.css';
import { useContext } from 'react';
import { i18n } from '../../i18n';

type IProps = {
  supportedThemes: Theme[];
  currentTheme: string;
  onThemeSelect: (theme: string) => void;
};

export const ThemeSelector = ({ supportedThemes, currentTheme, onThemeSelect }: IProps) => {
  const loc = useContext(i18n);
  return (
    <div className={styles.wrapper}>
      <div className={styles.sectionTitle}>{loc._t('Theme')}</div>
      <div className={styles.themesList}>
        {supportedThemes.map((theme) => (
          <div
            key={theme.name}
            className={classNames(
              styles.theme,
              theme.name === currentTheme ? styles.selected : null
            )}
          >
            <ActionButton
              className={styles.visual}
              aria-label={theme.name}
              aria-pressed={theme.name === currentTheme}
              onClick={() => onThemeSelect(theme.name)}
              data-testid={`tyr-settings-theme-${theme.name}`}
            >
              <div
                className={styles.visualInner}
                style={{ backgroundColor: theme.backgroundColor }}
              >
                <div
                  className={styles.secondaryColor}
                  style={{ backgroundColor: theme.secondaryColor }}
                />
                <div className={styles.textColor} style={{ backgroundColor: theme.textColor }} />
                <div
                  className={styles.primaryColor}
                  style={{ backgroundColor: theme.primaryColor }}
                />
              </div>
            </ActionButton>
            <div className={styles.themeName}>{theme.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
