// How a figure is written on any screen. It imports nothing, so that every screen and model may.

/** A score as the HUD and the screens print it, grouped in thousands. */
export const scoreText = (n) => n.toLocaleString('en-US');

/** An amount with its sign: +1,140, or −300 with a true minus. */
export const signedText = (n) => `${n < 0 ? '−' : '+'}${scoreText(Math.abs(n))}`;
