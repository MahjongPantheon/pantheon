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

import { I18nService } from '../services/i18n';
import * as React from 'react';
import { ChangeEvent } from 'react';
import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';

export const FileUploadButton = ({
  i18n,
  onChange,
  testId,
}: {
  i18n: I18nService;
  onChange: (file?: File) => void;
  testId: string;
}) => {
  // Create a reference to the hidden file input element
  const hiddenFileInput = React.useRef<HTMLInputElement>(null);

  // Programatically click the hidden file input element
  // when the Button component is clicked
  const handleClick = () => {
    hiddenFileInput?.current?.click();
  };
  // Call a function (passed as a prop from the parent component)
  // to handle the user-selected file
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const fileUploaded = event.target.files?.[0];
    if ((fileUploaded?.size ?? 0) > 256 * 1024) {
      notifications.show({
        title: i18n._t('File is too big'),
        message: i18n._t('Selected file is too big. Please select a file not bigger than 256KB'),
        color: 'red',
      });
    } else {
      onChange(fileUploaded);
    }
  };
  return (
    <>
      <Button data-testid={`${testId}-button`} onClick={handleClick}>
        {i18n._t('Select an avatar')}
      </Button>
      <input
        data-testid={`${testId}-input`}
        type='file'
        ref={hiddenFileInput}
        onChange={handleChange}
        style={{ display: 'none' }}
      />
    </>
  );
};
