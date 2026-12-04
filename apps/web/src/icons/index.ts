/**
 * Iconos SVG como componentes React, generados en build por SVGR (@svgr/webpack,
 * configurado en next.config.ts). Next declara `*.svg` como `any`, así que aquí
 * se les da su tipo real para tener autocompletado y chequeo de props.
 * Son decorativos por defecto (aria-hidden), siempre acompañan a un texto.
 */
import type { FC, SVGProps } from 'react';
import AlertSvg from './alert.svg';
import ArrowLeftSvg from './arrow-left.svg';
import PencilSvg from './pencil.svg';
import PlaySvg from './play.svg';
import PlusSvg from './plus.svg';

export type IconComponent = FC<SVGProps<SVGSVGElement>>;

export const IconAlert = AlertSvg as IconComponent;
export const IconArrowLeft = ArrowLeftSvg as IconComponent;
export const IconPencil = PencilSvg as IconComponent;
export const IconPlay = PlaySvg as IconComponent;
export const IconPlus = PlusSvg as IconComponent;
