// Offline ambient declarations for client TSX / CSS / JSON modules.
declare module '*.css' { const css: string; export default css; }
declare module '*.json' { const data: any; export default data; }

declare namespace React {
  type ReactNode = any; type ReactElement<P = any, T = any> = any; type CSSProperties = Record<string, any>;
  type Ref<T = any> = ((instance: T | null) => void) | { current: T | null } | null;
  type MutableRefObject<T = any> = { current: T }; type RefObject<T = any> = { current: T | null };
  type MouseEvent<T = any> = any; type KeyboardEvent<T = any> = any; type ChangeEvent<T = any> = any; type PointerEvent<T = any> = any;
  class Component<P = any, S = any> {
    props: P & { children?: ReactNode }; state: S; constructor(props: P);
    setState(state: Partial<S> | ((prev: S, props: P) => Partial<S> | null)): void; render(): ReactNode;
  }
}

declare module 'react' {
  export import Component = React.Component;
  export const Fragment: any;
  export function createElement(type: any, props?: any, ...children: any[]): React.ReactElement;
  export function createContext<T = any>(defaultValue: T): { Provider: any; Consumer: any; displayName?: string };
  export function useContext<T>(context: { Provider: any; Consumer: any }): T;
  export function useState<T = any>(init: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void];
  export function useState<T = any>(): [T | undefined, (next: T | undefined | ((prev: T | undefined) => T | undefined)) => void];
  export function useEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useMemo<T = any>(factory: () => T, deps: readonly any[]): T;
  export function useCallback<T extends (...args: any[]) => any>(cb: T, deps: readonly any[]): T;
  export function useRef<T = any>(init: T): { current: T };
  export function useRef<T = any>(init: T | null): { current: T | null };
  export function useRef<T = any>(): { current: T | undefined };
  const ReactDefault: {
    Component: typeof React.Component; Fragment: typeof Fragment; createElement: typeof createElement;
    useState: typeof useState; useEffect: typeof useEffect; useLayoutEffect: typeof useLayoutEffect;
    useMemo: typeof useMemo; useCallback: typeof useCallback; useRef: typeof useRef;
  };
  export default ReactDefault;
}

declare namespace JSX {
  type Element = any;
  type Ev = (e: any) => any;
  interface ElementAttributesProperty { props: {}; }
  interface ElementChildrenAttribute { children: {}; }
  interface IntrinsicAttributes { key?: string | number | null; }
  interface IntrinsicElements {
    [elemName: string]: {
      onClick?: Ev; onDoubleClick?: Ev; onChange?: Ev; onInput?: Ev; onSubmit?: Ev;
      onKeyDown?: Ev; onKeyUp?: Ev; onBlur?: Ev; onFocus?: Ev; onContextMenu?: Ev;
      onMouseDown?: Ev; onMouseEnter?: Ev; onMouseLeave?: Ev; onPointerDown?: Ev;
      onDragStart?: Ev; onDragOver?: Ev; onDragLeave?: Ev; onDrop?: Ev; onDragEnd?: Ev;
      [prop: string]: any;
    };
  }
}
