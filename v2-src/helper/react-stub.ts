// The helper has no screen: React is not needed there.
export const useEffect = () => {}; export const useState = (v: any) => [v, () => {}];
export const useRef = (v: any) => ({ current: v }); export const useCallback = (f: any) => f; export const useMemo = (f: any) => f(); export const useSyncExternalStore = (_s: any, g: any) => g();
export default { useEffect, useState, useRef, useCallback, useMemo, useSyncExternalStore };
