/** Lets the browser run whatever else is waiting (input, painting, the loading bar) before the next slice of work.
 *  A message is not slowed down in a hidden tab the way a timer is, so loading does not crawl when the page is in the background. */
export const breathe = (): Promise<void> => new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });
/** The same, but after the next picture has been drawn, so a new line on the loading screen is really seen. A hidden page draws nothing: it goes on after a moment. */
export const painted = (): Promise<void> => new Promise((done) => { let once = false; const go = () => { if (!once) { once = true; void breathe().then(done); } }; requestAnimationFrame(go); setTimeout(go, 80); });
