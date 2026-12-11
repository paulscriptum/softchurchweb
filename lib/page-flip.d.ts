/** The part of page-flip (StPageFlip) this site uses. The package ships no types of its own. */
declare module 'page-flip/dist/js/page-flip.module.js' {
  export type FlipState = 'user_fold' | 'fold_corner' | 'flipping' | 'read';

  export interface FlipSettings {
    width: number;
    height: number;
    size?: 'fixed' | 'stretch';
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    usePortrait?: boolean;
    showCover?: boolean;
    startPage?: number;
    flippingTime?: number;
    maxShadowOpacity?: number;
    drawShadow?: boolean;
    mobileScrollSupport?: boolean;
    swipeDistance?: number;
    showPageCorners?: boolean;
  }

  export class PageFlip {
    constructor(element: HTMLElement, settings: FlipSettings);
    loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    update(): void;
    destroy(): void;
    flipNext(corner?: 'top' | 'bottom'): void;
    flipPrev(corner?: 'top' | 'bottom'): void;
    getCurrentPageIndex(): number;
    getPageCollection(): { getPages(): { setDensity(density: 'soft' | 'hard'): void }[] };
    on(event: 'flip', listener: (event: { data: number }) => void): this;
    on(event: 'changeState', listener: (event: { data: FlipState }) => void): this;
  }
}
