import React from 'react';
import armsData from '../../data/arms.json';

/** Coats of arms. Each one is an SVG file in arms/families that can be opened and edited in any drawing program. */
export interface ArmsEntry { name: string; blazon: string; ceramelli: string; group: number; draw: string; note?: string }
export const ARMS_OF = armsData as Record<string, ArmsEntry>;
const files = import.meta.glob('./arms/families/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const armsFile = (id: string): string | undefined => files[`./arms/families/${id}.svg`];
