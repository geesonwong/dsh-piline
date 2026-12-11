// Offline ambient declarations for client TSX / CSS / JSON modules.
// The browser host provides the `react` module at runtime via window.__ModuleLoader__.

declare module '*.css' {
  const css: string;
  export default css;
}

declare module '*.json' {
  const data: any;
  export default data;
}

declare namespace React {
  type ReactNode = any;
  type ReactElement<P = any, T = any> = any;
  type CSSProperties = Record<string, any>;
  type Ref<T = any> = ((instance: T | null) => void) | { current: T | null } | null;
  type MutableRefObject<T = any> = { current: T };
  type RefObject<T = any> = { current: T | null };
  type ComponentType<P = any> = ((props: P) => ReactNode) | (new (props: P) => Component<P>);
  type FC<P = {}> = (props: P) => ReactNode;
  type MouseEvent<T = any> = any;
  type KeyboardEvent<T = any> = any;
  type ChangeEvent<T = any> = any;
  type FormEvent<T = any> = any;
  type DragEvent<T = any> = any;
  type FocusEvent<T = any> = any;
  type PointerEvent<T = any> = any;
  type SyntheticEvent<T = any> = any;
  type Dispatch<A> = (value: A) => void;
  type SetStateAction<S> = S | ((prevState: S) => S);

  class Component<P = any, S = any> {
    props: P & { children?: ReactNode };
    state: S;
    constructor(props: P);
    setState(state: Partial<S> | ((prev: S, props: P) => Partial<S> | null)): void;
    render(): ReactNode;
  }
  class PureComponent<P = any, S = any> extends Component<P, S> {}
}

declare module 'react' {
  export import ReactNode = React.ReactNode;
  export import ReactElement = React.ReactElement;
  export import CSSProperties = React.CSSProperties;
  export import Ref = React.Ref;
  export import MutableRefObject = React.MutableRefObject;
  export import RefObject = React.RefObject;
  export import ComponentType = React.ComponentType;
  export import FC = React.FC;
  export import MouseEvent = React.MouseEvent;
  export import KeyboardEvent = React.KeyboardEvent;
  export import ChangeEvent = React.ChangeEvent;
  export import FormEvent = React.FormEvent;
  export import DragEvent = React.DragEvent;
  export import FocusEvent = React.FocusEvent;
  export import PointerEvent = React.PointerEvent;
  export import SyntheticEvent = React.SyntheticEvent;
  export import Component = React.Component;
  export import PureComponent = React.PureComponent;

  export const Fragment: any;
  export function createElement(type: any, props?: any, ...children: any[]): React.ReactElement;
  export function cloneElement(el: any, props?: any, ...children: any[]): React.ReactElement;
  export function useState<T = any>(init: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void];
  export function useState<T = any>(): [T | undefined, (next: T | undefined | ((prev: T | undefined) => T | undefined)) => void];
  export function useEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useMemo<T = any>(factory: () => T, deps: readonly any[]): T;
  export function useCallback<T extends (...args: any[]) => any>(cb: T, deps: readonly any[]): T;
  export function useRef<T = any>(init: T): { current: T };
  export function useRef<T = any>(): { current: T | undefined };

  const ReactDefault: {
    Component: typeof React.Component;
    PureComponent: typeof React.PureComponent;
    Fragment: typeof Fragment;
    createElement: typeof createElement;
    cloneElement: typeof cloneElement;
    useState: typeof useState;
    useEffect: typeof useEffect;
    useLayoutEffect: typeof useLayoutEffect;
    useMemo: typeof useMemo;
    useCallback: typeof useCallback;
    useRef: typeof useRef;
  };
  export default ReactDefault;
}

declare namespace JSX {
  type Element = any;
  interface ElementAttributesProperty { props: {}; }
  interface ElementChildrenAttribute { children: {}; }
  interface IntrinsicAttributes { key?: string | number | null; }
  interface IntrinsicElements { [elemName: string]: any; }
}
