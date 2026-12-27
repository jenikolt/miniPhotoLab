import type { Ctx, Part } from '../core/types';
import type { UIRoot } from '../ui';
import { btn } from '../ui/dom';
export function createGame(ctx: Ctx): Part {
  const ui = ctx.ui as UIRoot;
  ui.title([btn('Войти в ателье', () => ui.start())], 'Ателье под стеклянной крышей.');
  return {};
}
