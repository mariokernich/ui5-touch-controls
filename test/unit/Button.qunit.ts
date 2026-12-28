import SapMButton from "sap/m/Button";
import { ButtonType } from "sap/m/library";
import type Control from "sap/ui/core/Control";
import Element from "sap/ui/core/Element";
import IconPool from "sap/ui/core/IconPool";
import Button from "ui5/touch/controls/Button";
import { SizeMode } from "ui5/touch/controls/library";
import { asIfHovered, cleanUp, EventLog, place, pointer, render } from "./helpers";

/** the icon controls there are, wherever they came from */
function countIconControls(): number {
	return Element.registry.filter((element) =>
		["sap.ui.core.Icon", "sap.m.Image"].includes(element.getMetadata().getName()),
	).length;
}

QUnit.module("Button", {
	afterEach: cleanUp,
});

QUnit.test("renders a native button with the classes of its type and size", (assert) => {
	const button = place(
		new Button({ text: "Save", type: ButtonType.Emphasized, size: SizeMode.XL }),
	);
	const dom = button.getDomRef() as HTMLButtonElement;

	assert.strictEqual(dom.tagName, "BUTTON");
	assert.strictEqual(dom.getAttribute("type"), "button", "no submit button inside a form");
	assert.ok(dom.classList.contains("sizedButtonEmphasized"));
	assert.ok(dom.classList.contains("sizedSizeXL"));
	assert.strictEqual(button.getDomRef("content")?.textContent, "Save");
	assert.notOk(dom.disabled);
});

QUnit.test("a disabled button is a disabled native button", (assert) => {
	const dom = place(new Button({ text: "Save", enabled: false })).getDomRef() as HTMLButtonElement;

	assert.ok(dom.disabled);
	assert.notOk(
		dom.classList.contains("sapMBtnDisabled"),
		"no sap.m class - in a bar it would replace the text color of the type",
	);
});

QUnit.test("the icon stands before or after the text", (assert) => {
	const button = place(new Button({ text: "Next", icon: "sap-icon://navigation-right-arrow" }));
	const children = () =>
		[...(button.getDomRef("inner")?.children ?? [])].map((child) => child.id);

	assert.deepEqual(children(), [`${button.getId()}-img`, `${button.getId()}-content`]);
	assert.ok(button.getDomRef("img")?.classList.contains("sizedButtonIconLeft"));

	button.setIconFirst(false);
	render();

	assert.deepEqual(children(), [`${button.getId()}-content`, `${button.getId()}-img`]);
	assert.ok(button.getDomRef("img")?.classList.contains("sizedButtonIconRight"));
});

QUnit.test("the icon control is made once, not on every rendering", (assert) => {
	const before = countIconControls();
	const button = place(new Button({ text: "Add", icon: "sap-icon://add" }));

	for (let i = 0; i < 5; i++) {
		button.setText(`Add ${i}`);
		render();
	}

	assert.strictEqual(countIconControls() - before, 1, "one icon control for six renderings");
	assert.ok(
		button.getDomRef("img")?.querySelector(`#${button.getId()}-icon`),
		"and it is the one on the screen",
	);
});

QUnit.test("a new icon replaces the icon control, no icon removes it", (assert) => {
	const before = countIconControls();
	const button = place(new Button({ icon: "sap-icon://add" }));
	const first = button.getAggregation("_icon") as Control | null;

	button.setIcon("sap-icon://less");
	render();

	assert.notStrictEqual(button.getAggregation("_icon"), first, "a control for the new icon");
	assert.ok(first?.isDestroyed(), "the old one is gone");
	assert.strictEqual(countIconControls() - before, 1);

	button.setIcon("");
	render();

	assert.strictEqual(button.getAggregation("_icon"), null);
	assert.strictEqual(button.getDomRef("img"), null);
	assert.strictEqual(countIconControls() - before, 0);
});

QUnit.test("the icon control goes with the button", (assert) => {
	const before = countIconControls();
	const button = place(new Button({ icon: "sap-icon://add" }));

	button.destroy();

	assert.strictEqual(countIconControls(), before);
});

QUnit.test("a pointer that goes down and up presses the button once", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown");
	assert.ok(dom.classList.contains("sizedButtonActive"), "shown as pressed while down");
	pointer(dom, "pointerup");

	assert.strictEqual(log.count("press"), 1);
	assert.notOk(dom.classList.contains("sizedButtonActive"), "and released afterwards");
});

QUnit.test("two fingers press it twice, however they overlap", (assert) => {
	const button = place(new Button({ text: "a" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;
	const touch = (pointerId: number): PointerEventInit => ({ pointerId, pointerType: "touch" });

	pointer(dom, "pointerdown", touch(1));
	pointer(dom, "pointerdown", touch(2));
	pointer(dom, "pointerup", touch(1));
	assert.ok(dom.classList.contains("sizedButtonActive"), "still pressed by the second finger");
	pointer(dom, "pointerup", touch(2));

	assert.strictEqual(log.count("press"), 2);
	assert.notOk(dom.classList.contains("sizedButtonActive"));
});

QUnit.test("a release without a press on the button does not press it", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");

	pointer(button.getDomRef() as HTMLElement, "pointerup");

	assert.strictEqual(log.count("press"), 0);
});

QUnit.test("a pointer that leaves the button cancels the press", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown");
	pointer(dom, "pointerleave");
	pointer(dom, "pointerup");

	assert.strictEqual(log.count("press"), 0);
	assert.notOk(dom.classList.contains("sizedButtonActive"));
});

QUnit.test("the secondary mouse button does not press it", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown", { button: 2 });
	pointer(dom, "pointerup", { button: 2 });

	assert.strictEqual(log.count("press"), 0);
});

QUnit.test("a disabled button is not pressed, whatever the browser sends", (assert) => {
	const button = place(new Button({ text: "Go", enabled: false }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown");
	pointer(dom, "pointerup");
	button.onclick(new MouseEvent("click", { detail: 0 }));

	assert.strictEqual(log.count("press"), 0);
});

QUnit.test("Enter and Space press it, through the click of the native button", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLButtonElement;

	// what a native button makes of Enter and Space: a click without a
	// pointer behind it
	dom.click();

	assert.strictEqual(log.count("press"), 1);
});

QUnit.test("the click that follows a pointer does not press it a second time", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown");
	pointer(dom, "pointerup");
	dom.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

	assert.strictEqual(log.count("press"), 1);
});

QUnit.test("the listeners survive a re-rendering and are not doubled by it", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");

	button.setText("Went");
	render();
	button.setType(ButtonType.Accept);
	render();

	const dom = button.getDomRef() as HTMLElement;
	pointer(dom, "pointerdown");
	pointer(dom, "pointerup");

	assert.strictEqual(log.count("press"), 1);
});

QUnit.test("a tooltip names a button that shows nothing but an icon", (assert) => {
	const iconOnly = place(new Button({ icon: "sap-icon://add", tooltip: "Add" }));
	const withText = place(new Button({ text: "Add", tooltip: "Adds a row" }));

	assert.strictEqual(iconOnly.getDomRef()?.getAttribute("title"), "Add");
	assert.strictEqual(iconOnly.getDomRef()?.getAttribute("aria-label"), "Add");
	assert.strictEqual(withText.getDomRef()?.getAttribute("title"), "Adds a row");
	assert.strictEqual(
		withText.getDomRef()?.getAttribute("aria-label"),
		null,
		"a button with a text is named by its text",
	);
});

/** what a button looks like, read from its box and its text */
function looks(box: HTMLElement, text: HTMLElement): Record<string, string> {
	const boxStyle = window.getComputedStyle(box);

	return {
		background: boxStyle.backgroundColor,
		border: boxStyle.borderColor,
		shadow: boxStyle.boxShadow,
		text: window.getComputedStyle(text).color,
	};
}

/**
 * What sap.m gets wrong under the mouse on a release, by release and type, so
 * the library does not follow it there: sap.m 1.130 reads the hover
 * background of Neutral from --apButton_Neutral_Hover_Background, a typo, and
 * the button turns transparent.
 */
const SAP_M_HOVER_DEFECTS: Record<string, Partial<Record<ButtonType, string[]>>> = {
	"1.130": { [ButtonType.Neutral]: ["background"] },
};

/** the looks without what sap.m gets wrong for this type on this release */
function withoutDefects(looked: Record<string, string>, type: ButtonType): Record<string, string> {
	const release = (sap.ui as unknown as { version: string }).version.split(".").slice(0, 2).join(".");
	const skipped = SAP_M_HOVER_DEFECTS[release]?.[type] ?? [];

	return Object.fromEntries(Object.entries(looked).filter(([key]) => !skipped.includes(key)));
}

// sap.m draws Unstyled as the button of the browser, which this library does
// not copy
Object.values(ButtonType)
	.filter((type) => type !== ButtonType.Unstyled)
	.forEach((type) => {
		QUnit.test(`${type} looks like the sap.m button, at rest and under the mouse`, (assert) => {
			const button = place(new Button({ text: type, type }));
			const original = place(new SapMButton({ text: type, type }));
			render();

			const dom = button.getDomRef() as HTMLElement;
			const content = button.getDomRef("content") as HTMLElement;
			// sap.m styles the inner box, and hovers it through the outer one
			const outer = original.getDomRef() as HTMLElement;
			const inner = outer.querySelector(".sapMBtnInner") as HTMLElement;
			const text = outer.querySelector(".sapMBtnContent") as HTMLElement;

			assert.deepEqual(looks(dom, content), looks(inner, text), "at rest");
			assert.deepEqual(
				withoutDefects(asIfHovered([dom, outer, inner], () => looks(dom, content)), type),
				withoutDefects(asIfHovered([dom, outer, inner], () => looks(inner, text)), type),
				"under the mouse",
			);
		});
	});

/**
 * What UI5 calls the handler with for a tap on a touch screen: the event of
 * the touch, renamed to a click. It only does so in a browser that has a touch
 * screen - e2e/touch.test.js taps in one.
 */
function clickMadeOfTouchEnd(): MouseEvent {
	return {
		type: "click",
		detail: 0,
		originalEvent: new UIEvent("touchend", { bubbles: true }),
	} as unknown as MouseEvent;
}

QUnit.test("the click UI5 makes of a touchend does not press it a second time", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLElement;

	pointer(dom, "pointerdown", { pointerType: "touch" });
	pointer(dom, "pointerup", { pointerType: "touch" });
	button.onclick(clickMadeOfTouchEnd());
	dom.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

	assert.strictEqual(log.count("press"), 1);
});

QUnit.test("a key still presses it after a tap", (assert) => {
	const button = place(new Button({ text: "Go" }));
	const log = new EventLog().listen(button, "press");
	const dom = button.getDomRef() as HTMLButtonElement;

	pointer(dom, "pointerdown", { pointerType: "touch" });
	pointer(dom, "pointerup", { pointerType: "touch" });
	button.onclick(clickMadeOfTouchEnd());
	dom.click();

	assert.strictEqual(log.count("press"), 2, "one of the tap, one of the key");
});

QUnit.test("an icon without a text is read out as what it stands for", (assert) => {
	const button = place(new Button({ icon: "sap-icon://delete" }));
	const name = () => button.getDomRef()?.getAttribute("aria-label");

	const { text } = IconPool.getIconInfo("sap-icon://delete") as { text: string };

	assert.ok(text, "UI5 has a word for this icon");
	assert.strictEqual(name(), text);

	button.setTooltip("Delete the order");
	render();
	assert.strictEqual(name(), "Delete the order", "a tooltip says more");

	button.setTooltip("");
	button.setText("Remove");
	render();
	assert.strictEqual(name(), null, "a text is read out by itself");
});

QUnit.test("the focus is seen when it came with a key", (assert) => {
	const button = place(new Button({ text: "Save" }));
	const dom = button.getDomRef() as HTMLElement;

	assert.strictEqual(getComputedStyle(dom).outlineStyle, "none");

	dom.focus({ focusVisible: true });
	assert.notStrictEqual(getComputedStyle(dom).outlineStyle, "none");
	assert.ok(parseFloat(getComputedStyle(dom).outlineWidth) >= 1);
});

QUnit.test("an icon is in the middle of its button", (assert) => {
	for (const size of [SizeMode.S, SizeMode.XL, SizeMode["6XL"]]) {
		const button = place(new Button({ icon: "sap-icon://add", size }));
		const outer = button.getDomRef()?.getBoundingClientRect() as DOMRect;
		const inner = button.getDomRef("icon")?.getBoundingClientRect() as DOMRect;
		const offset = inner.top + inner.height / 2 - (outer.top + outer.height / 2);

		assert.ok(Math.abs(offset) <= 0.5, `${size}: ${offset} px off`);
	}
});

QUnit.test("a text that does not fit ends within the button", (assert) => {
	const fixture = document.getElementById("qunit-fixture") as HTMLElement;

	fixture.style.width = "200px";
	try {
		const button = place(
			new Button({ text: "A text that is far too long for a button as narrow as this one" }),
		);
		const outer = button.getDomRef()?.getBoundingClientRect() as DOMRect;
		const inner = button.getDomRef("content")?.getBoundingClientRect() as DOMRect;

		assert.ok(outer.width <= 200, `${outer.width} px wide`);
		assert.ok(inner.right <= outer.right && inner.bottom <= outer.bottom);
	} finally {
		fixture.style.width = "";
	}
});
