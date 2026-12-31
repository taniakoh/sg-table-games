import { Component } from 'react';
import './leaving.css';

export type Screen = 'games' | 'lobby' | 'table' | 'result';
/** How the old picture goes: you step `back` towards the games, go `in` to a lobby or a table, stay where you are and it `fade`s, or a panel lifts `up` */
export type Way = 'back' | 'in' | 'fade' | 'up';

/** Milliseconds until the picture is removed even if its animation never ended, as on a hidden page */
const GONE = 1000;

export const wayBetween = (from: Screen, to: Screen): Way => (to === 'games' ? 'back' : from === 'games' ? 'in' : to === 'lobby' ? 'back' : from === 'lobby' ? 'in' : 'fade');

interface Props<T> {
  /** What is on show. When it changes, a picture of the old one fades away over the new one. */
  shows: T | null;
  /** The element on show */
  find: () => Element | null | undefined;
  way: (from: T, to: T | null) => Way;
}
interface Picture { layer: HTMLElement; /** How far each part was scrolled, which a copy forgets */ scrolled: [Element, number][] }

/** A still copy of an element where it lies now, in a box like its parent so that the same styles apply. It cannot be clicked, focused or read out. */
function pictureOf(node: Element): Picture {
  const parent = node.parentElement!;
  const { x, y, width, height } = parent.getBoundingClientRect();
  const layer = document.createElement('div'), box = document.createElement('div');
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  box.className = parent.className;
  box.style.cssText = `position: absolute; display: block; left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px`;
  const copy = node.cloneNode(true) as Element;
  const parts = copy.querySelectorAll('*');
  const scrolled: Picture['scrolled'] = [];
  node.querySelectorAll('*').forEach((part, i) => { if (part.scrollTop) scrolled.push([parts[i], part.scrollTop]); });
  copy.querySelectorAll('[id]').forEach((part) => part.removeAttribute('id'));
  copy.querySelectorAll('.flying, .sparks').forEach((part) => part.remove());
  box.append(copy);
  layer.append(box);
  return { layer, scrolled };
}

/**
 * Lets something leave the screen instead of vanishing. The new screen is real and works at once: only a picture of the
 * old one stays behind. A class, because only `getSnapshotBeforeUpdate` sees the old one before React removes it.
 */
export class Leaving<T extends string> extends Component<Props<T>> {
  getSnapshotBeforeUpdate(was: Props<T>): Picture | null {
    if (was.shows === null || was.shows === this.props.shows || document.hidden) return null;
    const node = was.find();
    return node ? pictureOf(node) : null;
  }

  componentDidUpdate(was: Props<T>, _: unknown, picture: Picture | null) {
    if (!picture) return;
    const { layer, scrolled } = picture;
    layer.className = `gone ${this.props.way(was.shows!, this.props.shows)}`;
    // Last on the page, so that whoever looks for a tile finds the real one first
    document.body.append(layer);
    for (const [part, top] of scrolled) part.scrollTop = top;
    // Not timed, because a busy phone starts the animation late.
    layer.addEventListener('animationend', () => layer.remove());
    setTimeout(() => layer.remove(), GONE);
  }

  render() { return null; }
}
