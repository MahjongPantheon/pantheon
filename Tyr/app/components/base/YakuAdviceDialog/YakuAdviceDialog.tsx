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

import { useContext } from 'react';
import { Dispatch } from 'redux';
import { IAppState } from '../../../store/interfaces';
import { AppActionTypes, RESOLVE_YAKU_ADVICE } from '../../../store/actions/interfaces';
import { YakuId } from '../../../helpers/yaku';
import { i18n } from '../../i18n';
import { ModalDialog } from '../ModalDialog/ModalDialog';

export const YakuAdviceDialog = ({
  advice,
  dispatch,
}: {
  advice: NonNullable<IAppState['yakuAdvice']>;
  dispatch: Dispatch<AppActionTypes>;
}) => {
  const loc = useContext(i18n);
  const resolve = (approve: boolean) =>
    dispatch({ type: RESOLVE_YAKU_ADVICE, payload: { approve, advice } });
  return (
    <ModalDialog
      testIdPrefix='tyr-yaku-advice-dialog'
      onClose={() => resolve(false)}
      actionPrimary={() => resolve(true)}
      actionPrimaryLabel={loc._t('OK')}
      actionSecondary={() => resolve(false)}
      actionSecondaryLabel={loc._t('Cancel')}
    >
      {advice.expectedYaku === YakuId.SUUANKOU
        ? loc._t('Toitoi in a closed hand won by tsumo is Suuankou. Select Suuankou instead?')
        : loc._t('This combination requires Sanankou. Select Sanankou as well?')}
    </ModalDialog>
  );
};
