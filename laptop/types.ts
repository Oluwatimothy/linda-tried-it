export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Thing {
  i: number;
  name: string;
  kind: 'link' | 'button' | 'box' | 'tick' | 'list' | 'file';
  view: boolean;
  covered: boolean;
  box: Box;
  off: boolean;
  here?: boolean;
  size: number;
  bold: boolean;
  loud: boolean;
  href?: string;
  type?: string;
  value?: string;
  checked?: boolean;
  required?: boolean;
  inForm?: boolean;
  options?: string[];
  method?: string;
}
export interface ThingRef {
  name: string;
  kind: string;
  css: string;
  tag: string;
  href?: string;
}
export interface Cover {
  kind: 'cookies' | 'popup' | 'chat' | 'bar';
  share: number;
  words: string;
  box: Box;
  holds: number[];
}
export interface Look {
  url: string;
  title: string;
  about: string;
  heading: string;
  lang: string;
  view: { w: number; h: number };
  scroll: { y: number; max: number };
  sideways: boolean;
  things: Thing[];
  inTheWay: Cover[];
  complaints: string[];
  crossAt?: Box | null;
  words: string;
  /** What it says while it's still fetching things. Empty when it only shows grey bars. */
  loading?: string;
  /** Where it's asking for proof that she isn't a robot. */
  robots: Box | null;
  /** That question is all there is on the page. */
  wall: boolean;
  password: boolean;
  blank: boolean;
  canvas: boolean;
  hardToRead: {
    words: string;
    size: number;
    ratio: number | null;
    pale: boolean;
    tiny: boolean;
    box: Box;
    legal: boolean;
  }[];
  brokenPictures: { src: string; alt: string; box: Box }[];
  timing: {
    fcp: number;
    lcp: number;
    dom: number;
    first: number;
    cls: number;
    jolt: { size: number; at: number } | null;
  };
  age: number;
  born: number;
  asked: { what: string; at: number; touched: boolean }[];
  sound: { at: number; tag: string } | null;
}
export type Problem =
  | 'no-such-place'
  | 'too-slow'
  | 'not-safe'
  | 'would-not-open'
  | 'robot-wall'
  | 'locked'
  | 'broken'
  | 'download'
  | 'not-welcome';
export interface Opened {
  ok: boolean;
  url: string;
  status: number;
  ms: { first: number; paint: number; ready: number };
  redirected: boolean;
  plain?: boolean; // it only opens the old way, without https
  problem?: Problem;
}
export type PressKind =
  | 'new-page'
  | 'new-tab'
  | 'changed'
  | 'scrolled'
  | 'copied'
  | 'focused'
  | 'said'
  | 'download'
  | 'files'
  | 'app'
  | 'gone'
  | 'missed'
  | 'nothing';
export interface Pressed {
  kind: PressKind;
  ms: number;
  /** How long ago the finger came down, when this was sent. */
  since?: number;
  ref?: ThingRef;
  box?: Box;
  coveredBy?: string;
  errors?: string[];
  failed?: string[];
  url?: string;
  status?: number;
  words?: string;
  squares?: number;
  restless?: number;
  added?: string[];
  structural?: number;
}
