// node_modules/@ui-sdk/core/dist/foundation/platform/keyboard.js
var pageZoom = /* @__PURE__ */ new WeakMap();
function keyboardInset(view, size, keyboard) {
	const covered = Math.max(0, size.layoutHeight - size.offsetTop - size.height);
	if (Math.abs(size.height - size.layoutHeight) <= 1) pageZoom.set(view, size.scale);
	if (keyboard > 0) return Math.round(Math.min(keyboard, covered));
	return size.scale > (pageZoom.get(view) ?? 1) + .01 ? 0 : Math.round(covered);
}
function trackKeyboard(el, onChange) {
	const view = el.ownerDocument.defaultView;
	const viewport = view?.visualViewport;
	if (!view || !viewport) return () => {};
	let current = null;
	const apply = (size) => {
		const inset = keyboardInset(view, size, 0);
		const changed = current !== null && inset !== current;
		current = inset;
		if (changed) onChange?.before();
		el.style.setProperty("--keyboard-inset", `${inset}px`);
		el.style.setProperty("--visual-viewport-height", `${Math.round(size.height)}px`);
		if (inset > 0) el.setAttribute("data-keyboard", "");
		else el.removeAttribute("data-keyboard");
		if (changed) onChange?.after();
	};
	const measured = early.get(view);
	apply(measured && measured.layoutHeight - measured.offsetTop - measured.height <= 1 ? measured : measureViewport(view, viewport));
	const stop = followViewport(view, viewport, apply);
	return () => {
		stop();
		el.style.removeProperty("--keyboard-inset");
		el.style.removeProperty("--visual-viewport-height");
		el.removeAttribute("data-keyboard");
	};
}
function measureViewport(view, viewport) {
	return {
		width: viewport.width,
		layoutHeight: view.innerHeight,
		height: viewport.height,
		offsetTop: viewport.offsetTop,
		scale: viewport.scale
	};
}
var followersByViewport = /* @__PURE__ */ new WeakMap();
function shareViewport(view, viewport) {
	const followers = /* @__PURE__ */ new Set();
	const measure = (event) => {
		const size = measureViewport(view, viewport);
		for (const follow of followers) follow(size, event);
	};
	viewport.addEventListener("resize", measure);
	viewport.addEventListener("scroll", measure);
	const stop = () => {
		viewport.removeEventListener("resize", measure);
		viewport.removeEventListener("scroll", measure);
		followersByViewport.delete(viewport);
	};
	const shared = {
		followers,
		stop
	};
	followersByViewport.set(viewport, shared);
	return shared;
}
function followViewport(view, viewport, follower) {
	const { followers, stop } = followersByViewport.get(viewport) ?? shareViewport(view, viewport);
	followers.add(follower);
	return () => {
		if (followers.delete(follower) && !followers.size) stop();
	};
}
var early = /* @__PURE__ */ new WeakMap();
function measureViewportEarly(view) {
	const viewport = view?.visualViewport;
	if (!view || !viewport || early.has(view)) return;
	early.set(view, measureViewport(view, viewport));
	setTimeout(() => early.delete(view));
}
export { trackKeyboard as n, measureViewportEarly as t };
