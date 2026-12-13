export interface BackButtonContext {
  hasOpenModal: boolean;
  lastBackPressAt: number;
  now: number;
  doublePressWindowMs?: number;
}

export type BackButtonAction =
  | { kind: 'close_modal' }
  | { kind: 'prompt_exit'; nextLastBackPressAt: number }
  | { kind: 'exit_app' };

export const ANDROID_BACK_MODAL_EVENT = 'crimson-scar-back-modal';

/**
 * Pure decision helper for Android hardware back button handling:
 * 1. If any modal/drawer/sub-menu is currently open, close it first.
 * 2. Otherwise require two consecutive presses within `doublePressWindowMs` (default 2000ms)
 *    before exiting, showing a prompt toast on the first press to prevent accidental exits.
 */
export function resolveAndroidBackAction(ctx: BackButtonContext): BackButtonAction {
  if (ctx.hasOpenModal) {
    return { kind: 'close_modal' };
  }
  const windowMs = ctx.doublePressWindowMs ?? 2000;
  if (ctx.lastBackPressAt > 0 && ctx.now - ctx.lastBackPressAt <= windowMs) {
    return { kind: 'exit_app' };
  }
  return { kind: 'prompt_exit', nextLastBackPressAt: ctx.now };
}
