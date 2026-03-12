'use client';

import { useState, useCallback } from 'react';

export function useCapsLock() {
  const [capsLockOn, setCapsLockOn] = useState(false);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  }, []);

  const onKeyUp = useCallback((e: React.KeyboardEvent) => {
    setCapsLockOn(e.getModifierState('CapsLock'));
  }, []);

  return { capsLockOn, onKeyDown, onKeyUp };
}
