/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';

export function useHorizontalSwipe(scrollStepPx = 220) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    hasDragged: false,
  });

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el || e.button !== 0) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    dragStateRef.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      hasDragged: false,
    };
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    const state = dragStateRef.current;
    if (!el || !state.isDown) return;
    const x = e.pageX - el.offsetLeft;
    const delta = x - state.startX;
    if (Math.abs(delta) > 6) {
      state.hasDragged = true;
      e.preventDefault();
      el.scrollLeft = state.scrollLeft - delta * 1.15;
    }
  };

  const stopDragging = () => {
    dragStateRef.current.isDown = false;
    setTimeout(() => {
      dragStateRef.current.hasDragged = false;
    }, 60);
  };

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.hasDragged) {
      e.preventDefault();
      e.stopPropagation();
      dragStateRef.current.hasDragged = false;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      el.scrollBy({ left: scrollStepPx, behavior: 'smooth' });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      el.scrollBy({ left: -scrollStepPx, behavior: 'smooth' });
    }
  };

  return {
    ref: containerRef,
    handlers: {
      onMouseDown,
      onMouseMove,
      onMouseUp: stopDragging,
      onMouseLeave: stopDragging,
      onClickCapture,
      onKeyDown,
      tabIndex: 0,
    },
  };
}
